#!/usr/bin/env python3
import os, json
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, precision_recall_fscore_support, classification_report, confusion_matrix
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.ensemble import RandomForestClassifier

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "dataset", "Training.csv")
RESULTS_PATH = os.path.join(BASE_DIR, "evaluation_results.json")

SELECTED_DISEASES = ["Common Cold", "Migraine", "Gastroenteritis", "Pneumonia", "Diabetes"]
RANDOM_STATE = 42
N_SPLITS = 5

def load_and_prepare():
    df = pd.read_csv(DATASET_PATH)
    df.columns = [str(c).strip() for c in df.columns]
    unnamed = [c for c in df.columns if not c or str(c).lower().startswith('unnamed')]
    if unnamed:
        df = df.loc[:, ~df.columns.isin(unnamed)].copy()
    target = None
    for cand in ("prognosis","Disease","disease"):
        if cand in df.columns:
            target = cand
            break
    df[target] = df[target].astype(str).str.strip()
    df = df[df[target].isin(SELECTED_DISEASES)].copy()
    feature_cols = [c for c in df.columns if c != target]
    numeric = df[feature_cols].apply(pd.to_numeric, errors='coerce').fillna(0)
    binary = numeric.astype(int)
    binary = binary.where(binary.isin([0,1]), 0)
    return df, target, feature_cols, binary

def profile_level_split(X,y):
    keys = X.astype(str).agg(''.join, axis=1)
    profiles = pd.DataFrame({'key': keys.to_numpy(), 'label': y.to_numpy()})
    profiles = profiles.drop_duplicates(subset='key').reset_index(drop=True)
    splitter = StratifiedGroupKFold(n_splits=N_SPLITS, shuffle=True, random_state=RANDOM_STATE)
    best_fold = None; best_score = None
    for fold,(train_idx,test_idx) in enumerate(splitter.split(profiles['key'], profiles['label'], groups=profiles['key'])):
        test_labels = profiles['label'].iloc[test_idx]
        share = test_labels.value_counts(normalize=True)
        overall = y.value_counts(normalize=True)
        deviation = sum(abs(float(share.get(d,0))-float(overall.get(d,0))) for d in SELECTED_DISEASES)
        if best_score is None or deviation < best_score:
            best_score = deviation; best_fold = (fold,train_idx,test_idx)
    fold,train_idx,test_idx = best_fold
    train_keys = set(profiles['key'].iloc[train_idx]); test_keys = set(profiles['key'].iloc[test_idx])
    train_mask = keys.isin(train_keys).to_numpy(); test_mask = keys.isin(test_keys).to_numpy()
    leakage = len(train_keys & test_keys)
    return train_mask,test_mask,keys,leakage,fold

def build_partial(X,y,variants_per_row,seed):
    rng = np.random.default_rng(seed)
    base = X.to_numpy(); labels = list(y.to_numpy())
    rows=[base]; new_labels=labels[:]
    for i in range(len(base)):
        pos = np.flatnonzero(base[i])
        if pos.size == 0: continue
        for _ in range(variants_per_row):
            size = int(rng.integers(1,pos.size+1))
            kept = rng.choice(pos,size=size,replace=False)
            partial = np.zeros(base.shape[1],dtype=int)
            partial[kept]=1
            rows.append(partial); new_labels.append(labels[i])
    return np.vstack(rows), np.array(new_labels)

def main():
    df,target,feature_cols,X = load_and_prepare()
    y = df[target]
    keys_all = X.astype(str).agg(''.join,axis=1)
    train_mask,test_mask,keys_split,leakage,fold = profile_level_split(X,y)
    X_train_full = X[train_mask]; y_train_full = y[train_mask]
    X_test_full = X[test_mask]; y_test_full = y[test_mask]
    X_train,y_train = build_partial(X_train_full,y_train_full,24,RANDOM_STATE)
    clf = RandomForestClassifier(n_estimators=100,random_state=RANDOM_STATE,n_jobs=-1,class_weight='balanced')
    clf.fit(X_train,y_train)
    results = {
        "evaluation_date": pd.Timestamp.now().isoformat(),
        "dataset": str(DATASET_PATH),
        "methodology": "Profile-level stratified group split (prevents exact duplicate leakage). Training augmented with partial symptom reports (1-24 per training profile). RandomForestClassifier with fixed seed.",
        "random_state": RANDOM_STATE,
        "classes": SELECTED_DISEASES,
        "dataset_stats": {"total_rows": int(len(df)), "distinct_profiles": int(keys_all.nunique()), "duplicate_rows": int(len(df)-keys_all.nunique())},
        "split": {"method": "StratifiedGroupKFold on distinct profiles", "fold_used": int(fold), "train_rows": int(train_mask.sum()), "train_profiles": int(len(set(keys_split[train_mask]))), "test_rows": int(test_mask.sum()), "test_profiles": int(len(set(keys_split[test_mask]))), "profile_leakage": int(leakage)},
        "evaluations": {}
    }
    y_pred_full = clf.predict(X_test_full)
    acc_full = accuracy_score(y_test_full,y_pred_full)
    prec_full,rec_full,f1_full,sup_full = precision_recall_fscore_support(y_test_full,y_pred_full,labels=SELECTED_DISEASES,zero_division=0)
    cm_full = confusion_matrix(y_test_full,y_pred_full,labels=SELECTED_DISEASES)
    results["evaluations"]["full_profiles"] = {"description": "Held-out complete symptom profiles", "n_samples": int(len(y_test_full)), "accuracy": float(acc_full), "macro_precision": float(prec_full.mean()), "macro_recall": float(rec_full.mean()), "macro_f1": float(f1_full.mean()), "per_class": {SELECTED_DISEASES[i]: {"precision": float(prec_full[i]),"recall": float(rec_full[i]),"f1": float(f1_full[i]),"support": int(sup_full[i])} for i in range(len(SELECTED_DISEASES))}, "confusion_matrix": cm_full.tolist()}
    print("FULL:", acc_full, prec_full.mean(), rec_full.mean(), f1_full.mean())
    X_test_partial,y_test_partial = build_partial(X_test_full,y_test_full,10,RANDOM_STATE+123)
    y_pred_partial = clf.predict(X_test_partial)
    acc_part = accuracy_score(y_test_partial,y_pred_partial)
    prec_part,rec_part,f1_part,sup_part = precision_recall_fscore_support(y_test_partial,y_pred_partial,labels=SELECTED_DISEASES,zero_division=0)
    cm_part = confusion_matrix(y_test_partial,y_pred_partial,labels=SELECTED_DISEASES)
    results["evaluations"]["partial_reports"] = {"description": "Partial symptom reports matching app usage", "n_samples": int(len(y_test_partial)), "accuracy": float(acc_part), "macro_precision": float(prec_part.mean()), "macro_recall": float(rec_part.mean()), "macro_f1": float(f1_part.mean()), "per_class": {SELECTED_DISEASES[i]: {"precision": float(prec_part[i]),"recall": float(rec_part[i]),"f1": float(f1_part[i]),"support": int(sup_part[i])} for i in range(len(SELECTED_DISEASES))}, "confusion_matrix": cm_part.tolist()}
    print("PARTIAL:", acc_part, prec_part.mean(), rec_part.mean(), f1_part.mean())
    with open(RESULTS_PATH,'w') as f:
        json.dump(results,f,indent=2)
    print("SAVED")

if __name__=='__main__':
    main()
