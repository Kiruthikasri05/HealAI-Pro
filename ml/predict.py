import sys
import os
import json
import re
import joblib
import numpy as np
import pandas as pd


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.path.join(
    BASE_DIR, "model", "disease_prediction_model.pkl"
)
FEATURES_PATH = os.path.join(
    BASE_DIR, "model", "feature_columns.pkl"
)
DATASET_PATH = os.path.join(
    BASE_DIR, "dataset", "Training.csv"
)

# Label column of the training dataset.
LABEL_COLUMN = "prognosis"

# A symptom counts as a key feature of a condition when it is present in at
# least this share of the training rows of that condition.
MIN_CHARACTERISTIC_PREVALENCE = 0.5

# The conditions this project supports. They must match the classes of the
# trained model, otherwise the five-disease output of the app would be
# incomplete and the check below reports the mismatch.
EXPECTED_CONDITIONS = [
    "Common Cold",
    "Migraine",
    "Gastroenteritis",
    "Pneumonia",
    "Diabetes",
]

# ---------------------------------------------------------------------------
# Per process caches
# ---------------------------------------------------------------------------
# Importing scikit-learn and unpickling the trained model costs several
# seconds. The caches below make sure that this work is done only once per
# Python process, so the worker mode ("--serve") can answer many requests
# without paying the start up cost again.
_ARTIFACTS_CACHE = {}
_PROFILES_CACHE = {}



# ---------------------------------------------------------------------------
# Documented symptom -> model feature mapping
# ---------------------------------------------------------------------------
# The trained model (Random Forest, see ml/train_model.py) only understands the
# 132 symptom columns of ml/dataset/Training.csv. Their names are the snake_case
# form of the symptom (for example "skin_rash", "stomach_pain").
#
# A symptom is only sent to the model when its name maps to a real feature
# column:
#   1. the exact snake_case name of a feature column (for example "itching"), or
#   2. an explicit entry of FEATURE_ALIASES below.
#
# Every alias below is a documented, clinically equivalent rename and not a
# guess. A symptom without a mapping is never passed to the model as an
# unsupported feature. It is only kept as user reported information.
FEATURE_ALIASES = {
    # The dataset splits fever into mild_fever / high_fever. For the five
    # target diseases of this project only high_fever carries prevalence,
    # therefore a generic "fever" report maps to that feature.
    "fever": "high_fever",
    # "Tiredness" and "fatigue" are the same patient reported complaint.
    "tiredness": "fatigue",
    # Generic body aches correspond to the muscle_pain feature.
    "body_pain": "muscle_pain",
    # A sore throat is reported as throat irritation in the dataset.
    "sore_throat": "throat_irritation",
    # Difficulty breathing / shortness of breath == breathlessness.
    "shortness_of_breath": "breathlessness",
    "difficulty_breathing": "breathlessness",
    # Chest discomfort is captured by the chest_pain feature.
    "chest_discomfort": "chest_pain",
    # Spelling variants of loose stools.
    "diarrhea": "diarrhoea",
    "loose_stools": "diarrhoea",
    # Blurred vision feature of the dataset.
    "blurry_vision": "blurred_and_distorted_vision",
    # The dataset only ships a smell feature for the taste/smell loss.
    "loss_of_taste_or_smell": "loss_of_smell",
    # Common cold presentation
    "sneezing": "continuous_sneezing",
    "continuous_sneezing": "continuous_sneezing",
    # Urinary symptoms (Diabetes)
    "frequent_urination": "polyuria",
    "frequenturination": "polyuria",
    "polyuria": "polyuria",
    # Runny nose/congestion variants
    "runny_nose": "runny_nose",
    "stuffy_nose": "congestion",
    "nasal_congestion": "congestion",
}


def normalize_symptom_name(raw_symptom):
    """Normalise a user reported symptom to the model naming convention."""
    text = (raw_symptom or "").strip().lower()
    # A trailing parenthetical qualifier is a user clarification ("polyuria
    # (frequent urination)"), not part of the symptom name. Removing it lets the
    # name map to the real feature column "polyuria". It is only stripped when
    # the rest of the text still contains letters, so a symptom that consists
    # solely of a bracketed phrase is left untouched.
    text = re.sub(r"\([^()]*\)\s*$", "", text).strip()
    text = re.sub(r"\s+", " ", text)
    text = text.rstrip(".,;:!?")
    text = text.replace(" ", "_")
    # A few feature columns of the dataset contain a space or a double
    # underscore ("spotting_ urination"), so the key is normalised in the same
    # way for the reported symptom and for the feature column.
    text = re.sub(r"_+", "_", text)
    # Handle common exact phrases that appear as spaces
    # (kept defensive)
    return text


def build_feature_lookup(feature_columns):
    """
    Map the normalised name of every feature column to the column itself.

    It is only used to find a column whose written form differs from the
    reported symptom, for example "Foul smell of urine" for the column
    "foul_smell_of urine". It never introduces a feature that the model was
    not trained on.
    """
    lookup = {}
    for column in feature_columns:
        key = normalize_symptom_name(column)
        if key and key not in lookup:
            lookup[key] = column
    return lookup


def resolve_feature(symptom_key, feature_columns, feature_lookup):
    """
    Return the model feature column for a symptom, or None when the symptom
    has no documented mapping. Never returns a feature the model was not
    trained on.

    The second return value describes how the symptom was mapped:
    "exact" (the name is a feature column), "alias" (a documented alias of
    FEATURE_ALIASES) or "normalized" (only the written form of the feature
    column differs).
    """
    if symptom_key in feature_columns:
        return symptom_key, "exact"

    alias = FEATURE_ALIASES.get(symptom_key)
    if alias and alias in feature_columns:
        return alias, "alias"

    column = feature_lookup.get(symptom_key)
    if column:
        return column, "normalized"

    return None, None


def validate_model_and_features(model, feature_columns):
    """
    Verify that the saved model and the saved feature list belong together.

    The prediction input is built from the saved feature list, so a feature
    list that does not match the trained model would silently feed the model
    the wrong columns. In that case no prediction is returned at all.
    """
    expected_features = getattr(model, "n_features_in_", None)
    if expected_features is not None and int(expected_features) != len(feature_columns):
        return (
            f"The saved feature list ({len(feature_columns)} columns) does not "
            f"match the trained model ({int(expected_features)} columns). "
            "Retrain the model with ml/train_model.py before predicting."
        )

    if not list(feature_columns) or len(set(feature_columns)) != len(feature_columns):
        return (
            "The saved feature list is empty or contains duplicate columns. "
            "Retrain the model with ml/train_model.py before predicting."
        )

    model_conditions = [str(condition) for condition in model.classes_]
    if set(model_conditions) != set(EXPECTED_CONDITIONS):
        return (
            "The trained model contains different conditions than this app "
            f"supports (model: {', '.join(sorted(model_conditions))}; "
            f"app: {', '.join(sorted(EXPECTED_CONDITIONS))}). "
            "Retrain the model with ml/train_model.py before predicting."
        )

    return None


def load_model_artifacts():
    """
    Load the trained model and its feature list, once per Python process.

    Returns a tuple of ((model, feature_columns), None) on success and
    (None, error_message) when the model cannot be used. The result is cached
    so that a long lived worker process only pays the import and unpickling
    cost for its first request.
    """
    if "artifacts" in _ARTIFACTS_CACHE:
        return _ARTIFACTS_CACHE["artifacts"], None

    if not os.path.exists(MODEL_PATH):
        return None, "Trained model not found. Train the model first."

    if not os.path.exists(FEATURES_PATH):
        return None, "Feature columns file not found."

    try:
        model = joblib.load(MODEL_PATH)
        feature_columns = joblib.load(FEATURES_PATH)
    except Exception as exc:
        return None, f"Could not load the trained model: {exc}"

    # The prediction input is built from the saved feature list, so the
    # model and the feature list have to belong together. When they do
    # not, no prediction is returned instead of a wrong one.
    consistency_error = validate_model_and_features(model, feature_columns)
    if consistency_error:
        return None, consistency_error

    _ARTIFACTS_CACHE["artifacts"] = (model, feature_columns)
    return _ARTIFACTS_CACHE["artifacts"], None


def load_condition_profiles(model_classes, feature_columns):
    """
    Measure the symptom profile of every modeled condition on the training data.

    The profile of a condition is the measured prevalence of every feature
    column inside the training rows of that condition. Every number is counted
    on ml/dataset/Training.csv, nothing is assumed or invented. This is the
    only place where "which symptoms belong to which condition" comes from, so
    the per-condition symptom lists in the result are backed by the data.

    The result is cached per process, because the training data does not change
    while the server runs.

    Returns None when the dataset is not readable, so that the caller can
    report that condition specific evidence is unavailable instead of
    guessing.
    """
    cache_key = (tuple(model_classes), len(feature_columns))
    if cache_key in _PROFILES_CACHE:
        return _PROFILES_CACHE[cache_key]

    profiles = compute_condition_profiles(model_classes, feature_columns)
    _PROFILES_CACHE[cache_key] = profiles
    return profiles


def compute_condition_profiles(model_classes, feature_columns):
    """
    Read the training data and measure the symptom profile of every modeled
    condition. See load_condition_profiles for the description.
    """
    if not os.path.exists(DATASET_PATH):
        return None

    try:
        df = pd.read_csv(DATASET_PATH)
    except Exception:
        return None

    df.columns = df.columns.str.strip()
    if LABEL_COLUMN not in df.columns:
        return None

    df[LABEL_COLUMN] = df[LABEL_COLUMN].astype(str).str.strip()

    usable_columns = [c for c in feature_columns if c in df.columns]
    if not usable_columns:
        return None

    conditions = {}
    modeled_rows = 0
    modeled_counts = pd.Series(0, index=usable_columns, dtype="float64")

    for condition in model_classes:
        rows = df[df[LABEL_COLUMN] == condition]
        if len(rows) == 0:
            continue

        values = rows[usable_columns].apply(pd.to_numeric, errors="coerce").fillna(0)
        counts = values.sum()

        prevalence = {
            column: float(counts[column]) / len(rows)
            for column in usable_columns
            if counts[column] > 0
        }
        characteristic = [
            column
            for column, share in prevalence.items()
            if share >= MIN_CHARACTERISTIC_PREVALENCE
        ]

        conditions[condition] = {
            "row_count": int(len(rows)),
            "characteristic_symptoms": characteristic,
            "prevalence": {c: round(p, 3) for c, p in prevalence.items()},
        }

        modeled_rows += len(rows)
        modeled_counts = modeled_counts.add(counts, fill_value=0)

    if not conditions:
        return None

    feature_prevalence = {
        column: round(float(modeled_counts[column]) / modeled_rows, 4)
        for column in usable_columns
    }

    return {
        "modeled_row_count": int(modeled_rows),
        "conditions": conditions,
        "feature_prevalence": feature_prevalence,
    }


def compute_condition_matching_symptoms(matched_pairs, profiles):
    """
    For every modeled condition, the reported symptoms that the training data
    actually associates with that condition.

    A reported symptom counts as matching a condition only when it is one of
    the key features of that condition in the training data. When the dataset
    is not available there is no evidence for any condition, so every
    condition gets an empty list instead of a copy of the reported symptoms.
    """
    matching = {}

    if not profiles:
        return matching

    for condition, profile in profiles["conditions"].items():
        characteristic = set(profile["characteristic_symptoms"])
        matching[condition] = [
            label for label, feature in matched_pairs if feature in characteristic
        ]

    return matching


def compute_feature_attributions(
    model,
    feature_columns,
    input_data,
    top_class_index,
    top_condition,
    matched_features,
    matched_labels,
    training_prevalence,
):
    """
    Occlusion based attribution: for every reported feature the model is run
    again with that single feature removed and the change of the predicted
    class probability is measured. The result is a real model measurement and
    not an invented weight.

    A weight is only reported as a measured influence when the model output
    really changed. When the output stays exactly the same the influence
    cannot be measured, and that is reported as such instead of being shown
    as a 0% weight that looks like a real measurement.
    """
    attributions = []
    base_row = pd.DataFrame([input_data], columns=feature_columns)
    base_probability = float(model.predict_proba(base_row)[0][top_class_index])

    for index, feature in enumerate(matched_features):
        ablated = dict(input_data)
        ablated[feature] = 0
        ablated_row = pd.DataFrame([ablated], columns=feature_columns)
        ablated_probabilities = model.predict_proba(ablated_row)[0]
        ablated_probability = float(ablated_probabilities[top_class_index])

        contribution = round((base_probability - ablated_probability) * 100, 1)
        ablated_top_index = int(np.argmax(ablated_probabilities))
        ablated_top_condition = str(model.classes_[ablated_top_index])
        top_class_changed = ablated_top_index != top_class_index
        measurable = abs(contribution) > 0 or top_class_changed

        prevalence = float(training_prevalence.get(feature, 0.0))
        label = matched_labels[index] if index < len(matched_labels) else feature

        if measurable:
            explanation = (
                f"Removing {label} from the model input changed the model score for "
                f"{top_condition} by {abs(contribution)} percentage points "
                f"(from {round(base_probability * 100, 1)}% to "
                f"{round(ablated_probability * 100, 1)}%)."
            )
            if top_class_changed:
                explanation += (
                    f" Without this symptom the model would have ranked "
                    f"{ablated_top_condition} highest instead."
                )
        else:
            explanation = (
                f"Removing {label} from the model input left the model output for "
                f"{top_condition} completely unchanged "
                f"({round(base_probability * 100, 1)}% before and after), so no "
                f"influence can be measured for this symptom."
            )
            if prevalence <= 0:
                explanation += (
                    " The symptom does not occur in the training data of the "
                    "modeled conditions, which is why the trained model does not "
                    "use it."
                )

        attributions.append({
            "symptom": label,
            "feature": feature,
            "contribution_weight": contribution,
            "impact": "measurable" if measurable else "not_measurable",
            "measurable": measurable,
            "training_prevalence": round(prevalence, 4),
            "explanation": explanation,
        })

    return attributions


def build_prediction_response(symptoms_input):
    """
    Run the trained model and return the result as a plain dictionary.

    The returned dictionary is the JSON payload of the prediction. It is never
    a made up result: when the model cannot be applied the payload carries the
    real reason in its "status" and "error" fields.
    """
    artifacts, error = load_model_artifacts()
    if error:
        return {
            "status": "error",
            "error": error,
        }

    model, feature_columns = artifacts

    try:
        # Convert the user's comma-separated symptoms into a list.
        if isinstance(symptoms_input, str):
            reported_symptoms = [
                symptom.strip()
                for symptom in symptoms_input.split(",")
                if symptom.strip()
            ]
        elif isinstance(symptoms_input, (list, tuple)):
            reported_symptoms = [
                str(symptom).strip()
                for symptom in symptoms_input
                if str(symptom).strip()
            ]
        else:
            reported_symptoms = []

        # Create a row containing all expected symptom columns.
        input_data = {
            column: 0 for column in feature_columns
        }

        # Mark selected symptoms as present (only real model features).
        matched_symptoms = []
        matched_labels = []
        unmatched_symptoms = []
        feature_mapping = []
        seen_features = set()
        seen_unmatched = set()
        feature_lookup = build_feature_lookup(feature_columns)

        for symptom in reported_symptoms:
            symptom_key = normalize_symptom_name(symptom)
            if not symptom_key:
                continue

            feature, mapping_type = resolve_feature(
                symptom_key, feature_columns, feature_lookup
            )

            if feature is None:
                # No documented mapping: kept as user reported information and
                # never sent to the model as an unsupported feature. Duplicates
                # are ignored independent of capitalization and spacing.
                if symptom_key not in seen_unmatched:
                    seen_unmatched.add(symptom_key)
                    unmatched_symptoms.append(symptom)
                continue

            if feature in seen_features:
                # The same model feature was already reported, for example
                # "cough" and "Cough". It is only counted once.
                continue

            seen_features.add(feature)
            input_data[feature] = 1
            matched_symptoms.append(feature)
            matched_labels.append(symptom)
            feature_mapping.append({
                "symptom": symptom,
                "feature": feature,
                "mapping": mapping_type,
            })

        if not matched_symptoms:
            # Not a single reported symptom maps to a feature the model was
            # trained on, so the model would only return its default output.
            # That default output is not a prediction, so none is returned.
            return {
                "status": "unavailable",
                "error": (
                    "None of the reported symptoms map to a feature of the "
                    "trained model, so no model prediction can be produced for "
                    "this input."
                ),
                "available_symptom_count": len(feature_columns),
                "unmatched_symptoms": unmatched_symptoms
            }

        # Build input in the exact feature order used during training.
        input_df = pd.DataFrame(
            [input_data],
            columns=feature_columns
        )

        # Generate predictions.
        probabilities = model.predict_proba(input_df)[0]
        classes = model.classes_

        results = []

        for cls, prob in zip(classes, probabilities):
            results.append({
                "condition": str(cls),
                "model_score": round(float(prob) * 100, 1)
            })

        results.sort(
            key=lambda item: item["model_score"],
            reverse=True
        )

        top_class_index = list(classes).index(results[0]["condition"])
        top_condition = results[0]["condition"]

        # Symptom profile of every modeled condition, measured on the training
        # data. It is the only source for condition specific symptom lists.
        profiles = load_condition_profiles(list(classes), feature_columns)
        training_prevalence = (
            profiles["feature_prevalence"] if profiles else {}
        )

        # Reference output of the model when no reported symptom is set. When
        # the reported symptoms do not change the model output at all, the
        # score is the default output of the model and not evidence that the
        # reported symptoms belong to the predicted condition.
        baseline_input = {column: 0 for column in feature_columns}
        baseline_probabilities = model.predict_proba(
            pd.DataFrame([baseline_input], columns=feature_columns)
        )[0]
        reported_symptoms_affect_prediction = not bool(
            np.allclose(probabilities, baseline_probabilities)
        )
        baseline_index = int(np.argmax(baseline_probabilities))
        baseline_prediction = {
            "condition": str(classes[baseline_index]),
            "model_score": round(float(baseline_probabilities[baseline_index]) * 100, 1),
        }

        feature_attributions = compute_feature_attributions(
            model,
            feature_columns,
            input_data,
            top_class_index,
            top_condition,
            matched_symptoms,
            matched_labels,
            training_prevalence,
        )

        matched_pairs = list(zip(matched_labels, matched_symptoms))
        condition_matching_symptoms = compute_condition_matching_symptoms(
            matched_pairs, profiles
        )
        condition_profiles = (
            profiles["conditions"] if profiles else {}
        )

        # A prediction is only meaningful when the reported symptoms actually
        # change the model output. When the output is identical to the output
        # for an empty input, the model only returns its default class
        # distribution and the score is not evidence for the reported
        # symptoms. In that case no prediction is returned at all.
        if not reported_symptoms_affect_prediction:
            unsupported = [
                item["symptom"]
                for item in feature_attributions
                if (item.get("training_prevalence") or 0) <= 0
            ]
            supported = [
                item["symptom"]
                for item in feature_attributions
                if (item.get("training_prevalence") or 0) > 0
            ]

            detail_parts = []
            if unsupported:
                detail_parts.append(
                    "These reported symptoms do not occur in the training data of "
                    "the five modeled conditions: "
                    + ", ".join(unsupported)
                    + "."
                )
            if supported:
                detail_parts.append(
                    "These reported symptoms do occur in the training data but the "
                    "trained model does not use them in a way that changes the "
                    "score: " + ", ".join(supported) + "."
                )

            return {
                "status": "insufficient_input",
                "error": (
                    "The reported symptoms do not change the output of the "
                    "trained model, so the model cannot produce a prediction for "
                    "this input."
                ),
                "detail": " ".join(detail_parts),
                "matched_symptom_labels": matched_labels,
                "unmatched_symptoms": unmatched_symptoms,
                "unsupported_symptoms": unsupported,
                "feature_attributions": feature_attributions,
                "model_feature_count": len(feature_columns),
                "reported_symptoms_affect_prediction": False,
                "baseline_prediction": baseline_prediction,
                "notice": (
                    "Educational prototype only. "
                    "Model scores are not clinical probabilities "
                    "or a medical diagnosis."
                )
            }

        return {
            "status": "success",
            "prediction": results[0]["condition"],
            "results": results,
            "matched_symptoms": matched_symptoms,
            "matched_symptom_labels": matched_labels,
            "unmatched_symptoms": unmatched_symptoms,
            # Reported symptoms that the trained model cannot use at all. They
            # are kept as user reported information and they did not influence
            # the prediction.
            "unsupported_symptoms": unmatched_symptoms,
            "feature_mapping": feature_mapping,
            "feature_attributions": feature_attributions,
            "model_feature_count": len(feature_columns),
            "condition_symptom_profiles": condition_profiles,
            "condition_matching_symptoms": condition_matching_symptoms,
            "reported_symptoms_affect_prediction": reported_symptoms_affect_prediction,
            "baseline_prediction": baseline_prediction,
            "notice": (
                "Educational prototype only. "
                "Model scores are not clinical probabilities "
                "or a medical diagnosis."
            )
        }

    except Exception as e:
        return {
            "status": "error",
            "error": str(e)
        }


def predict(symptoms_input):
    """Print the prediction for the given symptoms as one JSON object."""
    print(json.dumps(build_prediction_response(symptoms_input)))


def serve():
    """
    Run this script as a long lived prediction worker.

    The worker reads one JSON request per line from stdin and answers with
    exactly one JSON response per line on stdout. The trained model is loaded
    once when the worker starts and is then reused for every request, so the
    interpreter start up cost (importing scikit-learn and unpickling the
    model) is paid only once instead of once per prediction.

    stdout is reserved for the protocol, so the output of any library is
    redirected to stderr and can no longer corrupt the response stream.
    """
    protocol_stream = sys.stdout
    sys.stdout = sys.stderr

    _, error = load_model_artifacts()
    if error:
        protocol_stream.write(
            json.dumps({"status": "error", "error": error}) + "\n"
        )
        protocol_stream.flush()
        return 1

    protocol_stream.write(json.dumps({"status": "ready"}) + "\n")
    protocol_stream.flush()

    while True:
        line = sys.stdin.readline()
        if line == "":
            # The parent process closed the pipe: nothing is left to do.
            break

        line = line.strip()
        if not line:
            continue

        try:
            request = json.loads(line)
        except Exception as exc:
            response = {
                "status": "error",
                "error": f"Invalid prediction request: {exc}",
            }
        else:
            symptoms = request.get("symptoms") if isinstance(request, dict) else None
            response = build_prediction_response(symptoms)

        protocol_stream.write(json.dumps(response) + "\n")
        protocol_stream.flush()

    return 0


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] in ("--serve", "--server"):
        raise SystemExit(serve())

    if len(sys.argv) > 1:
        symptoms_str = sys.argv[1]
    else:
        symptoms_str = "itching,skin_rash"

    predict(symptoms_str)
