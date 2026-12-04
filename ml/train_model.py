"""Training script for the HealAI Pro five-disease Random Forest classifier.

The classifier is trained on ml/dataset/Training.csv and only on the five
diseases that HealAI Pro supports. Two properties of the data drive the
training design:

1. Every row of the dataset contains the *complete* symptom profile of its
   disease (a Common Cold row lists all 17 cold symptoms, a Gastroenteritis row
   lists its 4 symptoms). A user of the app, however, only reports the
   symptoms they noticed, so the model is always asked to classify a *partial*
   report. A model that has only ever seen complete profiles routes such a
   partial report into a leaf of the disease with the sparsest profile
   (Gastroenteritis) instead of the disease the reported symptoms belong to.
   To remove that train/serve mismatch, every training row is additionally
   presented to the classifier as several partial reports that contain a
   random subset of the symptoms that really occur for that disease. No new
   clinical information is created: every generated row is a subset of the
   symptoms of a real dataset row of the same disease.

2. The dataset contains a lot of duplicated records (600 rows share only 42
   distinct symptom profiles). A plain row level split would put identical
   records into the training and the test data and report an accuracy that is
   far too optimistic. The split below therefore keeps duplicated records
   together (a stratified group split) and the amount of duplication is
   reported.

The script prints its diagnostics, evaluates the classifier on held-out data
(full symptom profiles and partial reports) and only reports success after the
model file and the feature file really exist on disk.

This is an educational prototype. Model scores are not clinical probabilities
and the model does not provide a medical diagnosis.
"""

import os

import joblib
import numpy as np
import pandas as pd

from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import StratifiedGroupKFold


# Find the project folders
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "dataset", "Training.csv")
MODEL_DIR = os.path.join(BASE_DIR, "model")
MODEL_PATH = os.path.join(MODEL_DIR, "disease_prediction_model.pkl")
FEATURES_PATH = os.path.join(MODEL_DIR, "feature_columns.pkl")

# Five diseases selected for HealAI Pro
SELECTED_DISEASES = [
    "Common Cold",
    "Migraine",
    "Gastroenteritis",
    "Pneumonia",
    "Diabetes",
]

# A disease needs a reasonable amount of training examples, otherwise the
# stratified split below cannot be built.
MIN_ROWS_PER_DISEASE = 20

# Share of the data that is held out for the evaluation.
TEST_SIZE = 0.20
N_SPLITS = 5

# Random Forest hyper parameters (kept stable so results are reproducible).
N_ESTIMATORS = 100
RANDOM_STATE = 42

# Number of partial reports (subsets of the symptoms of a real row) that are
# generated per training row. They make the classifier work with the partial
# symptom reports that the app actually sends.
MASKED_VARIANTS_PER_ROW = 24

# Number of partial reports that are generated per held-out row for the
# evaluation of the partial report behaviour.
EVAL_MASKED_VARIANTS_PER_ROW = 10


def load_dataset():
    """Load, clean and verify the training data.

    Returns a tuple of (dataframe, target column, feature columns).
    """
    if not os.path.exists(DATASET_PATH):
        print("ERROR: Training.csv was not found.")
        print("Expected location:", DATASET_PATH)
        return None

    df = pd.read_csv(DATASET_PATH)

    # Clean the column names (the dataset contains a few names with trailing
    # spaces) and drop the empty trailing column of the CSV file.
    df.columns = [str(column).strip() for column in df.columns]
    unnamed_columns = [
        column
        for column in df.columns
        if not column or column.lower().startswith("unnamed")
    ]
    if unnamed_columns:
        print("Removed unnamed/empty columns:", unnamed_columns)
        df = df.loc[:, ~df.columns.isin(unnamed_columns)].copy()

    # Find the disease label column.
    target_column = None
    for candidate in ("prognosis", "Disease", "disease"):
        if candidate in df.columns:
            target_column = candidate
            break

    if target_column is None:
        print("ERROR: Disease label column was not found.")
        print("Available columns:", df.columns.tolist())
        return None

    # Clean the disease names. The dataset contains labels with trailing
    # spaces (for example "Diabetes "), which would silently create a sixth
    # class if they were not normalised.
    df[target_column] = df[target_column].astype(str).str.strip()
    df = df[df[target_column] != ""].copy()
    df = df[df[target_column].str.lower() != "nan"].copy()

    # Keep only the five selected diseases.
    df = df[df[target_column].isin(SELECTED_DISEASES)].copy()

    if df.empty:
        print("ERROR: None of the five selected diseases is present in the dataset.")
        return None

    # Feature columns: every column except the target column.
    feature_columns = [column for column in df.columns if column != target_column]

    if not feature_columns:
        print("ERROR: The dataset does not contain any symptom column.")
        return None

    print("\nSelected disease counts:")
    counts = (
        df[target_column]
        .value_counts()
        .reindex(SELECTED_DISEASES, fill_value=0)
    )
    print(counts.to_string())

    missing = [disease for disease in SELECTED_DISEASES if counts.get(disease, 0) == 0]
    if missing:
        print("\nERROR: Missing disease labels:", missing)
        print("Please check the dataset labels.")
        return None

    too_small = [
        disease
        for disease in SELECTED_DISEASES
        if counts.get(disease, 0) < MIN_ROWS_PER_DISEASE
    ]
    if too_small:
        print(
            "\nERROR: Not enough training examples for:",
            too_small,
            f"(at least {MIN_ROWS_PER_DISEASE} rows per disease are required).",
        )
        return None

    return df, target_column, feature_columns


def build_feature_matrix(df, target_column, feature_columns):
    """Convert the symptom columns into a clean binary feature matrix.

    Invalid values (text, empty cells, values other than 0/1) are counted and
    replaced by 0, which means "symptom not reported".
    """
    raw = df[feature_columns]

    numeric = raw.apply(pd.to_numeric, errors="coerce")
    invalid = numeric.isna().sum().sum()
    if invalid:
        print(f"Invalid or missing feature values replaced by 0: {invalid}")

    binary = numeric.fillna(0)
    # Only 0 and 1 are meaningful for this dataset.
    out_of_range = int(((binary != 0) & (binary != 1)).to_numpy().sum())
    if out_of_range:
        print(f"Feature values outside 0/1 replaced by 0: {out_of_range}")
        binary = binary.where(binary.isin([0, 1]), 0)

    return binary.astype(int)


def duplicate_diagnostics(X, y):
    """Report how many duplicated records the dataset contains."""
    keys = X.astype(str).agg("".join, axis=1)
    unique_records = int(keys.nunique())
    total_rows = int(len(X))
    duplicated_rows = total_rows - unique_records

    print("\nDuplicate record diagnostics:")
    print(f"  Rows in the selected five diseases: {total_rows}")
    print(f"  Distinct symptom profiles: {unique_records}")
    print(f"  Rows that repeat a profile: {duplicated_rows}")

    for disease in SELECTED_DISEASES:
        disease_keys = keys[y.to_numpy() == disease]
        print(
            f"  {disease}: {len(disease_keys)} rows / "
            f"{disease_keys.nunique()} distinct profiles"
        )

    return keys


def split_train_test(X, y, keys):
    """Stratified split that keeps duplicated records together.

    A plain stratified row split would copy identical records into the test
    data, so the split is done on the distinct profiles and every row of a
    profile stays on the same side of the split.
    """
    profiles = pd.DataFrame({"key": keys.to_numpy(), "label": y.to_numpy()})
    profiles = profiles.drop_duplicates(subset="key")
    profiles = profiles.reset_index(drop=True)

    splitter = StratifiedGroupKFold(n_splits=N_SPLITS, shuffle=True, random_state=RANDOM_STATE)

    best_fold = None
    best_score = None
    for fold, (train_idx, test_idx) in enumerate(
        splitter.split(profiles["key"], profiles["label"], groups=profiles["key"])
    ):
        test_labels = profiles["label"].iloc[test_idx]
        share = test_labels.value_counts(normalize=True)
        overall = y.value_counts(normalize=True)
        deviation = float(
            sum(
                abs(float(share.get(disease, 0.0)) - float(overall.get(disease, 0.0)))
                for disease in SELECTED_DISEASES
            )
        )
        if best_score is None or deviation < best_score:
            best_score = deviation
            best_fold = (fold, train_idx, test_idx)

    fold, train_idx, test_idx = best_fold

    train_keys = set(profiles["key"].iloc[train_idx])
    test_keys = set(profiles["key"].iloc[test_idx])

    train_mask = keys.isin(train_keys).to_numpy()
    test_mask = keys.isin(test_keys).to_numpy()

    leakage = len(train_keys & test_keys)
    print("\nSplit diagnostics:")
    print(f"  Fold used: {fold} of {N_SPLITS}")
    print(f"  Training rows: {int(train_mask.sum())} (distinct profiles: {len(train_keys)})")
    print(f"  Test rows: {int(test_mask.sum())} (distinct profiles: {len(test_keys)})")
    print(f"  Distinct profiles present in both splits: {leakage}")

    return train_mask, test_mask


def build_partial_reports(X, y, variants_per_row, seed):
    """Create partial reports from real training rows.

    A partial report contains a random, non empty subset of the symptoms that
    really occur for the disease of that row. This mirrors the way the app
    uses the model: the user reports a few of the symptoms of a disease, not
    the complete clinical profile.
    """
    generator = np.random.default_rng(seed)
    base = X.to_numpy()
    labels = list(y.to_numpy())

    rows = [base]
    for index in range(len(base)):
        positive = np.flatnonzero(base[index])
        if positive.size == 0:
            continue
        for _ in range(variants_per_row):
            size = int(generator.integers(1, positive.size + 1))
            kept = generator.choice(positive, size=size, replace=False)
            partial = np.zeros(base.shape[1], dtype=int)
            partial[kept] = 1
            rows.append(partial)
            labels.append(labels[index])

    return np.vstack(rows), np.array(labels)


def evaluate(model, X, y, title):
    """Print accuracy and a classification report for a labelled data set."""
    predictions = model.predict(X)
    accuracy = accuracy_score(y, predictions)
    print(f"\n{title}")
    print(f"  Examples: {len(y)}")
    print(f"  Accuracy: {round(float(accuracy), 4)}")
    print("  Classification report:")
    print(
        classification_report(
            y,
            predictions,
            labels=SELECTED_DISEASES,
            zero_division=0,
        )
    )
    return float(accuracy)


def train():
    loaded = load_dataset()
    if loaded is None:
        return 1

    df, target_column, feature_columns = loaded

    X = build_feature_matrix(df, target_column, feature_columns)
    y = df[target_column].reset_index(drop=True)

    keys = duplicate_diagnostics(X, y)
    train_mask, test_mask = split_train_test(X, y, keys)

    X_train = X.loc[train_mask].reset_index(drop=True)
    y_train = y.loc[train_mask].reset_index(drop=True)
    X_test = X.loc[test_mask].reset_index(drop=True)
    y_test = y.loc[test_mask].reset_index(drop=True)

    # Partial reports are only generated from the training rows, the held out
    # rows stay untouched until the evaluation.
    X_augmented, y_augmented = build_partial_reports(
        X_train, y_train, MASKED_VARIANTS_PER_ROW, RANDOM_STATE
    )
    print("\nTraining data:")
    print(f"  Real training rows: {len(X_train)}")
    print(f"  Partial reports added per row: {MASKED_VARIANTS_PER_ROW}")
    print(f"  Total training examples: {len(X_augmented)}")

    model = RandomForestClassifier(
        n_estimators=N_ESTIMATORS,
        random_state=RANDOM_STATE,
        class_weight="balanced",
        n_jobs=-1,
    )

    print("\nTraining the Random Forest model...")
    model.fit(
        pd.DataFrame(X_augmented, columns=feature_columns),
        y_augmented,
    )

    # Evaluation 1: complete symptom profiles of the held out rows.
    evaluate(
        model,
        pd.DataFrame(X_test.to_numpy(), columns=feature_columns),
        y_test.to_numpy(),
        "Evaluation on held-out rows (complete symptom profiles)",
    )

    # Evaluation 2: partial reports of the held out rows. This is the
    # situation the app is in when a user reports a few symptoms.
    X_partial, y_partial = build_partial_reports(
        X_test, y_test, EVAL_MASKED_VARIANTS_PER_ROW, RANDOM_STATE + 1
    )
    evaluate(
        model,
        pd.DataFrame(X_partial, columns=feature_columns),
        y_partial,
        "Evaluation on held-out rows (partial symptom reports, as used by the app)",
    )

    # Save the trained model and its feature names.
    os.makedirs(MODEL_DIR, exist_ok=True)
    joblib.dump(model, MODEL_PATH)
    joblib.dump(feature_columns, FEATURES_PATH)

    if not (os.path.exists(MODEL_PATH) and os.path.exists(FEATURES_PATH)):
        print("\nERROR: The model files could not be written to disk.")
        return 1

    print("\nSUCCESS: Model training completed.")
    print("Model saved to:", MODEL_PATH, f"({os.path.getsize(MODEL_PATH)} bytes)")
    print(
        "Feature columns saved to:",
        FEATURES_PATH,
        f"({os.path.getsize(FEATURES_PATH)} bytes, {len(feature_columns)} columns)",
    )
    print("\nNote: This is an educational prototype, not a medical diagnostic tool.")
    print("The reported accuracy describes the behaviour of the classifier on this")
    print("dataset. It is not a statement about clinical accuracy.")

    return 0


if __name__ == "__main__":
    raise SystemExit(train())
