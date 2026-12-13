import os
import sys
import json
import math
import threading
import traceback
from datetime import datetime

from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
import pandas as pd
import joblib
import tensorflow as tf

ENABLE_GPU = os.environ.get("ENABLE_GPU", "false").lower() == "true"
if not ENABLE_GPU:
    try:
        tf.config.set_visible_devices([], "GPU")
    except Exception:
        pass
else:
    for gpu_dev in tf.config.list_physical_devices("GPU"):
        try:
            tf.config.experimental.set_memory_growth(gpu_dev, True)
        except Exception:
            pass
from sklearn.metrics import (
    mean_absolute_error,
    mean_absolute_percentage_error,
    mean_squared_error,
    r2_score,
)
from sklearn.model_selection import KFold

if "/model" not in sys.path:
    sys.path.insert(0, "/model")

from modules import preprocessing, division, modeling, train as train_mod, optimization

DEFAULT_MODEL_DIR = "/model/best_results/Halstead_20251117_232305-opt_False-opt_ep_5-train_ep_100/"
DEFAULT_MODEL_FILE = "model_BLSTM.keras"

app = Flask(__name__)
CORS(app)

model_lock = threading.Lock()
active_artifact_dir = DEFAULT_MODEL_DIR
active_model_file = DEFAULT_MODEL_FILE

model = tf.keras.models.load_model(os.path.join(active_artifact_dir, active_model_file))
encoders = joblib.load(os.path.join(active_artifact_dir, "encoders.pkl"))
scaler = joblib.load(os.path.join(active_artifact_dir, "scaler.pkl"))
feature_order = joblib.load(os.path.join(active_artifact_dir, "feature_order.pkl"))

TRAINING_JOBS = {}
TRAINING_LOCK = threading.Lock()
MODEL_CACHE = {}


def load_model_file(model_path):
    if model_path.endswith(".pkl") or model_path.endswith(".joblib"):
        return joblib.load(model_path)
    return tf.keras.models.load_model(model_path)


def predict_raw_model(m_model, X_in):
    if isinstance(m_model, tf.keras.Model):
        return np.asarray(m_model.predict(X_in, verbose=0)).reshape(-1)
    return np.asarray(m_model.predict(X_in)).reshape(-1)


def get_cached_artifacts(artifact_dir, model_file):
    key = (artifact_dir, model_file)
    with model_lock:
        if key == (active_artifact_dir, active_model_file):
            return model, encoders, scaler, feature_order
        if key in MODEL_CACHE:
            return MODEL_CACHE[key]
    model_path = os.path.join(artifact_dir, model_file)
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Model file not found: {model_path}")
    m_model = load_model_file(model_path)
    m_encoders = joblib.load(os.path.join(artifact_dir, "encoders.pkl"))
    m_scaler = joblib.load(os.path.join(artifact_dir, "scaler.pkl"))
    fo_path = os.path.join(artifact_dir, "feature_order.pkl")
    m_fo = joblib.load(fo_path) if os.path.exists(fo_path) else list(m_scaler.feature_names_in_)
    with model_lock:
        MODEL_CACHE[key] = (m_model, m_encoders, m_scaler, m_fo)
    return m_model, m_encoders, m_scaler, m_fo


def load_active_artifacts(artifact_dir, model_file):
    global model, encoders, scaler, feature_order, active_artifact_dir, active_model_file
    model_path = os.path.join(artifact_dir, model_file)
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"Model file not found: {model_path}")
    new_model = load_model_file(model_path)
    new_encoders = joblib.load(os.path.join(artifact_dir, "encoders.pkl"))
    new_scaler = joblib.load(os.path.join(artifact_dir, "scaler.pkl"))
    fo_path = os.path.join(artifact_dir, "feature_order.pkl")
    new_feature_order = joblib.load(fo_path) if os.path.exists(fo_path) else list(new_scaler.feature_names_in_)
    with model_lock:
        model = new_model
        encoders = new_encoders
        scaler = new_scaler
        feature_order = new_feature_order
        active_artifact_dir = artifact_dir
        active_model_file = model_file


PROVIDER_ALIASES = {
    "lambda": "aws",
    "aws": "lambda",
    "gcf": "gcp",
    "gcp": "gcf",
    "azf": "azure",
    "azure": "azf",
    "afc": "alibaba",
    "alibaba": "afc",
    "ice": "ibm",
    "ibm": "ice",
}


def categorize_with(data, encs):
    for column in ["provider", "input_level"]:
        if column in data.columns and column in encs:
            classes = list(encs[column].classes_)
            if column == "provider":
                data[column] = data[column].apply(
                    lambda v: v if v in classes else PROVIDER_ALIASES.get(str(v).lower(), v)
                )
            elif column == "input_level":
                fallback = "none" if "none" in classes else (classes[0] if classes else None)
                if fallback is not None:
                    data[column] = data[column].apply(lambda v: v if v in classes else fallback)
            data[column] = encs[column].transform(data[column])
    return data


def decategorize_with(data, encs):
    for column, label_encoder in encs.items():
        if column in data.columns:
            data[column] = label_encoder.inverse_transform(data[column].astype(int))
    return data


def normalize_with(data, sc):
    normalized_data = data.copy()
    feature_names = list(sc.feature_names_in_)
    for idx, col in enumerate(feature_names):
        if col not in normalized_data.columns:
            normalized_data[col] = float(sc.mean_[idx]) if hasattr(sc, "mean_") else 0.0
    normalized_data = normalized_data[feature_names]
    normalized_data[feature_names] = sc.transform(normalized_data[feature_names])
    return normalized_data


def denormalize_with(normalized_data, sc):
    normalized_data = normalized_data.copy()
    normalized_data = normalized_data[sc.feature_names_in_]
    columns_to_normalize = [col for col in normalized_data.columns]
    denormalized_data = normalized_data.copy()
    denormalized_data[columns_to_normalize] = sc.inverse_transform(normalized_data[columns_to_normalize])
    return denormalized_data


def run_prediction_with_artifacts(data, m_model, m_encoders, m_scaler, m_feature_order):
    df = pd.DataFrame([data])
    df = categorize_with(df, m_encoders)
    df["duration"] = 0
    norm_df = normalize_with(df, m_scaler)
    input_cols = [c for c in (m_feature_order or list(norm_df.columns)) if c != "duration" and c in norm_df.columns]
    X_in = norm_df[input_cols]
    preds_arr = predict_raw_model(m_model, X_in)
    norm_df["duration"] = float(preds_arr[0])
    result = denormalize_with(norm_df, m_scaler)
    result = decategorize_with(result, m_encoders)
    pred_val = abs(float(result["duration"].iloc[0]))
    conc_val = result["concurrency"].iloc[0]
    prov_val = result["provider"].iloc[0]
    return {
        "predicted_duration": pred_val,
        "concurrency": float(conc_val) if isinstance(conc_val, (np.floating, np.integer)) else conc_val,
        "provider": str(prov_val),
    }


def categorize(data):
    return categorize_with(data, encoders)


def decategorize(data):
    return decategorize_with(data, encoders)


def normalize(data):
    return normalize_with(data, scaler)


def denormalize(normalized_data):
    return denormalize_with(normalized_data, scaler)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200


@app.route("/model/info", methods=["GET"])
def model_info():
    with model_lock:
        providers = list(encoders["provider"].classes_) if "provider" in encoders else []
        input_levels = list(encoders["input_level"].classes_) if "input_level" in encoders else []
        return jsonify({
            "artifact_dir": active_artifact_dir,
            "model_file": active_model_file,
            "supported_providers": [str(p) for p in providers],
            "supported_input_levels": [str(l) for l in input_levels],
            "feature_order": list(feature_order) if feature_order is not None else [],
            "gpu_enabled": ENABLE_GPU,
            "compute_devices": [d.name for d in tf.config.list_logical_devices()],
        }), 200


@app.route("/reload_model", methods=["POST"])
def reload_model_route():
    try:
        payload = request.get_json(silent=True) or {}
        artifact_dir = payload.get("artifact_dir")
        model_file = payload.get("model_file")
        if not artifact_dir or not model_file:
            return jsonify({"error": "artifact_dir and model_file are required"}), 400
        load_active_artifacts(artifact_dir, model_file)
        return jsonify({
            "status": "reloaded",
            "artifact_dir": active_artifact_dir,
            "model_file": active_model_file,
        }), 200
    except Exception as e:
        app.logger.error(e)
        return jsonify({"error": str(e)}), 500


@app.route("/predict_duration", methods=["POST"])
def predict_latency():
    try:
        data = request.json
        expected_fields = [
            "concurrency", "provider", "input_level",
            "total_operands", "distinct_operands",
            "total_operators", "distinct_operators",
            "time", "bugs", "effort", "volume",
            "difficulty", "vocabulary", "length", "success",
        ]

        if not data or not all(field in data for field in expected_fields):
            return jsonify({"error": "Missing fields in input data"}), 400

        with model_lock:
            out = run_prediction_with_artifacts(data, model, encoders, scaler, feature_order)
            return jsonify(out), 200
    except Exception as e:
        app.logger.error(e)
        return jsonify({"error": str(e)}), 500


@app.route("/predict_compare", methods=["POST"])
def predict_compare():
    try:
        payload = request.get_json(silent=True) or {}
        models_list = payload.get("models") or []
        items = payload.get("items") or []
        if not models_list or not items:
            return jsonify({"error": "models and items are required"}), 400

        comparisons = []
        for m_spec in models_list:
            label = m_spec.get("label") or m_spec.get("model_file")
            a_dir = m_spec.get("artifact_dir")
            m_file = m_spec.get("model_file")
            preds = {}
            try:
                m_model, m_encoders, m_scaler, m_fo = get_cached_artifacts(a_dir, m_file)
                for item in items:
                    prov = str(item.get("provider", ""))
                    try:
                        res = run_prediction_with_artifacts(item, m_model, m_encoders, m_scaler, m_fo)
                        preds[prov] = round(res["predicted_duration"], 3)
                    except Exception:
                        preds[prov] = None
            except Exception as err:
                app.logger.warning(f"Compare model load failed ({label}): {err}")
                for item in items:
                    preds[str(item.get("provider", ""))] = None
            comparisons.append({
                "label": label,
                "artifact_dir": a_dir,
                "model_file": m_file,
                "predictions": preds,
            })

        return jsonify({"comparisons": comparisons}), 200
    except Exception as e:
        app.logger.error(e)
        return jsonify({"error": str(e)}), 500


def compute_critical_difference(models_folds):
    """
    Compute Friedman + Nemenyi Critical Difference (alpha=0.05) across models
    using per-fold RMSE (lower is better).
    """
    names = list(models_folds.keys())
    k = len(names)
    if k < 2:
        return {"k": k, "n": 0, "cd": 0.0, "ranks": {n: 1.0 for n in names}, "pairs": []}

    n = min(len(models_folds[name]) for name in names)
    if n < 2:
        return {"k": k, "n": n, "cd": 0.0, "ranks": {n_: 1.0 for n_ in names}, "pairs": []}

    # Nemenyi critical values q_alpha for alpha=0.05, k=2..10
    q_table = {2: 1.960, 3: 2.343, 4: 2.569, 5: 2.728, 6: 2.850, 7: 2.949, 8: 3.031, 9: 3.102, 10: 3.164}
    q_alpha = q_table.get(k, 3.164)

    rank_sums = {name: 0.0 for name in names}
    for fold_idx in range(n):
        fold_vals = sorted([(models_folds[name][fold_idx], name) for name in names], key=lambda x: x[0])
        for rank_pos, (_, name) in enumerate(fold_vals, start=1):
            rank_sums[name] += rank_pos

    avg_ranks = {name: round(rank_sums[name] / n, 4) for name in names}
    cd = round(q_alpha * math.sqrt((k * (k + 1)) / (6.0 * n)), 4)

    pairs = []
    for i in range(k):
        for j in range(i + 1, k):
            m1, m2 = names[i], names[j]
            diff = round(abs(avg_ranks[m1] - avg_ranks[m2]), 4)
            pairs.append({
                "model_a": m1,
                "model_b": m2,
                "rank_a": avg_ranks[m1],
                "rank_b": avg_ranks[m2],
                "rank_diff": diff,
                "significant": diff > cd,
            })

    return {"k": k, "n": n, "cd": cd, "ranks": avg_ranks, "pairs": pairs}


def update_job(run_id, **kwargs):
    with TRAINING_LOCK:
        job = TRAINING_JOBS.setdefault(str(run_id), {})
        job.update(kwargs)


def append_log(run_id, message):
    ts = datetime.utcnow().strftime("%H:%M:%S")
    line = f"[{ts}] {message}"
    with TRAINING_LOCK:
        job = TRAINING_JOBS.setdefault(str(run_id), {})
        logs = job.setdefault("logs", [])
        logs.append(line)


def run_training_worker(run_id, payload):
    run_key = str(run_id)
    try:
        update_job(run_key, status="training", current_step="Loading dataset...")
        gpus_active = tf.config.list_logical_devices("GPU")
        device_desc = f"GPU ({len(gpus_active)} device(s))" if (ENABLE_GPU and gpus_active) else "CPU"
        append_log(run_key, f"Starting training round #{run_key} on {device_desc}")
        cfg = payload.get("preprocessing_config") or {}
        models_spec = payload.get("models") or []
        if not models_spec:
            raise ValueError("At least one model must be selected for training.")

        sub_dir = os.path.join("/trained_runs", f"run_{run_id}")
        os.makedirs(sub_dir, exist_ok=True)

        if payload.get("dataset_csv_path"):
            append_log(run_key, f"Loading CSV dataset from {payload['dataset_csv_path']}")
            df = pd.read_csv(payload["dataset_csv_path"])
        elif payload.get("records"):
            append_log(run_key, f"Loading {len(payload['records'])} system execution records")
            df = pd.DataFrame(payload["records"])
        else:
            raise ValueError("No dataset_csv_path or records provided.")

        append_log(run_key, f"Dataset loaded: {len(df)} rows, {len(df.columns)} columns")
        if df.empty or len(df) < 10:
            raise ValueError(f"Dataset has too few rows ({len(df)}). At least 10 rows are required.")

        # Prepare duration target if dataset came in raw JMeter format
        if "duration" not in df.columns:
            if "elapsed" in df.columns and "Connect" in df.columns:
                df["duration"] = df["elapsed"] - df["Connect"]
            elif "elapsed" in df.columns:
                df["duration"] = df["elapsed"]
            else:
                raise ValueError("Dataset must contain 'duration' or 'elapsed' column.")
        df.loc[df["duration"] <= 0, "duration"] = 1

        # Drop non-feature columns while preserving Halstead/TIOBE according to config
        base_drop = ["timeStamp", "label", "usecase", "usecase_acronym", "usecase_type", "Connect", "elapsed", "success"]
        halstead_cols = [
            "length", "vocabulary", "difficulty", "volume", "effort", "bugs", "time",
            "distinct_operators", "total_operators", "distinct_operands", "total_operands",
        ]
        tiobe_cols = [
            "maintainability_index", "tiobe", "tiobe_compiler", "tiobe_complexity",
            "tiobe_coverage", "tiobe_duplication", "tiobe_fanout", "tiobe_functional",
            "tiobe_security", "tiobe_standard",
        ]
        to_drop = list(base_drop)
        if cfg.get("remove_halstead_metrics"):
            to_drop += halstead_cols
        if cfg.get("remove_tiobe_metrics"):
            to_drop += tiobe_cols
        df = df.drop(columns=[c for c in to_drop if c in df.columns], errors="ignore")

        update_job(run_key, current_step="Preprocessing & encoding features...")
        df, run_encoders = preprocessing.categorize(df)
        non_numeric_cols = [c for c in df.select_dtypes(include=["object", "string", "category"]).columns]
        if non_numeric_cols:
            append_log(run_key, f"Dropping non-numeric columns before scaling: {', '.join(non_numeric_cols)}")
            df = df.drop(columns=non_numeric_cols, errors="ignore")
        joblib.dump(run_encoders, os.path.join(sub_dir, "encoders.pkl"))

        if cfg.get("clean_duplicates", True):
            df = df.drop_duplicates()
        if cfg.get("remove_missing_values", True):
            df = df.dropna()
        if cfg.get("remove_spikes", False) and len(df) >= 30:
            try:
                df = preprocessing.remove_spikes(df)
            except Exception:
                pass
        if cfg.get("winsorize", False) and len(df) >= 20:
            try:
                df = preprocessing.winsorization(df)
            except Exception:
                pass
        if cfg.get("replace_outliers_with_median", False) and len(df) >= 20:
            try:
                df = preprocessing.replace_outliers_with_median(df)
            except Exception:
                pass

        run_scaler = None
        if cfg.get("normalize", True):
            df, run_scaler = preprocessing.normalize(df)
        else:
            from sklearn.preprocessing import StandardScaler
            run_scaler = StandardScaler()
            run_scaler.fit(df)
        joblib.dump(run_scaler, os.path.join(sub_dir, "scaler.pkl"))

        feature_cols = [c for c in df.columns if c != "duration"]
        joblib.dump(feature_cols, os.path.join(sub_dir, "feature_order.pkl"))
        append_log(run_key, f"Preprocessing complete: {len(df)} rows, {len(feature_cols)} features ({', '.join(feature_cols)})")

        if len(df) < 8:
            raise ValueError(f"Only {len(df)} rows remained after preprocessing; relax outlier/spike filters or add more data.")

        test_size = float(cfg.get("test_size", 0.25))
        test_size = min(max(test_size, 0.1), 0.4)
        X_train, X_test, y_train, y_test = division.divide(df, test_size)

        epochs_training = int(cfg.get("epochs_training", 30))
        batch_size = int(cfg.get("batch_size", 32))
        opt_enabled = bool(cfg.get("optimization_enabled", False))
        epochs_opt = int(cfg.get("epochs_optimization", 5))
        attempts_opt = int(cfg.get("optimization_attempts", 5))

        with open(os.path.join(sub_dir, "config.json"), "w", encoding="utf-8") as f:
            json.dump({"preprocessing": cfg, "models": models_spec}, f, indent=2)

        model_results = {}
        folds_rmse_for_cd = {}

        # Helper to inverse-transform duration column cleanly
        dur_idx = list(run_scaler.feature_names_in_).index("duration")
        dur_mean = float(run_scaler.mean_[dur_idx]) if hasattr(run_scaler, "mean_") else 0.0
        dur_scale = float(run_scaler.scale_[dur_idx]) if hasattr(run_scaler, "scale_") else 1.0

        def inv_duration(arr):
            arr_np = np.squeeze(np.asarray(arr, dtype=float))
            if cfg.get("normalize", True):
                return arr_np * dur_scale + dur_mean
            return arr_np

        for m_spec in models_spec:
            m_name = m_spec.get("name") or m_spec.get("architecture")
            arch = m_spec.get("architecture") or "BLSTM"
            hp = dict(m_spec.get("hyperparameters") or {})
            update_job(run_key, current_step=f"Training {m_name} ({arch})...")
            append_log(run_key, f"Training model '{m_name}' (arch={arch}, epochs={epochs_training}, batch_size={batch_size}, opt={opt_enabled})")

            X_test_np = np.asarray(X_test)
            y_test_raw_all = inv_duration(y_test)
            safe_slug = "".join(ch if ch.isalnum() or ch in ("_", "-") else "_" for ch in m_name)
            joblib.dump(X_train.columns.tolist(), os.path.join(sub_dir, "feature_order.pkl"))

            if arch == "Random Forest":
                from sklearn.ensemble import RandomForestRegressor

                n_estimators = int(hp.get("n_estimators", 100))
                max_depth_val = hp.get("max_depth", None)
                max_depth = int(max_depth_val) if max_depth_val not in (None, "", "null") else None
                min_samples_split = int(hp.get("min_samples_split", 2))
                append_log(
                    run_key,
                    f"[{m_name}] Fitting RandomForestRegressor (n_estimators={n_estimators}, max_depth={max_depth}, min_samples_split={min_samples_split})...",
                )
                rf_model = RandomForestRegressor(
                    n_estimators=n_estimators,
                    max_depth=max_depth,
                    min_samples_split=min_samples_split,
                    random_state=42,
                    n_jobs=-1,
                )
                rf_model.fit(X_train, y_train)
                trained_model = rf_model
                model_filename = f"model_{safe_slug}.pkl"
                joblib.dump(trained_model, os.path.join(sub_dir, model_filename))

                class DummyHistory:
                    history = {"loss": [], "val_loss": []}

                history = DummyHistory()
                y_pred_raw = inv_duration(trained_model.predict(X_test))
            elif arch == "GBDT":
                regressor_name = str(hp.get("regressor", "HistGradientBoosting")).strip()
                n_estimators = int(hp.get("n_estimators", 200))
                learning_rate = float(hp.get("learning_rate", 0.05))
                max_depth_val = hp.get("max_depth", 6)
                max_depth = int(max_depth_val) if max_depth_val not in (None, "", "null") else None
                min_samples_leaf = int(hp.get("min_samples_leaf", 10))
                subsample = float(hp.get("subsample", 0.8))
                l2_reg = float(hp.get("l2_regularization", 0.1))
                loss_name = str(hp.get("loss", "squared_error")).strip()

                append_log(
                    run_key,
                    f"[{m_name}] Fitting GBDT ({regressor_name}: n_estimators={n_estimators}, lr={learning_rate}, max_depth={max_depth}, min_samples_leaf={min_samples_leaf}, subsample={subsample}, l2={l2_reg}, loss={loss_name})...",
                )

                reg_lower = regressor_name.lower()
                if reg_lower in ("histgradientboosting", "hist_gradient_boosting", "hgb"):
                    from sklearn.ensemble import HistGradientBoostingRegressor

                    hgb_loss = "absolute_error" if loss_name == "absolute_error" else "squared_error"
                    gbdt_model = HistGradientBoostingRegressor(
                        max_iter=n_estimators,
                        learning_rate=learning_rate,
                        max_depth=max_depth,
                        min_samples_leaf=min_samples_leaf,
                        l2_regularization=l2_reg,
                        loss=hgb_loss,
                        random_state=42,
                    )
                elif reg_lower in ("gradientboosting", "gradient_boosting", "gbr", "sklearn"):
                    from sklearn.ensemble import GradientBoostingRegressor

                    gbr_loss = loss_name if loss_name in ("squared_error", "absolute_error", "huber", "quantile") else "squared_error"
                    gbdt_model = GradientBoostingRegressor(
                        n_estimators=n_estimators,
                        learning_rate=learning_rate,
                        max_depth=max_depth if max_depth is not None else 3,
                        min_samples_leaf=min_samples_leaf,
                        subsample=subsample,
                        loss=gbr_loss,
                        random_state=42,
                    )
                elif reg_lower in ("xgboost", "xgb", "xgbregressor"):
                    from xgboost import XGBRegressor

                    xgb_obj_map = {
                        "squared_error": "reg:squarederror",
                        "absolute_error": "reg:absoluteerror",
                        "huber": "reg:pseudohubererror",
                    }
                    gbdt_model = XGBRegressor(
                        n_estimators=n_estimators,
                        learning_rate=learning_rate,
                        max_depth=max_depth if max_depth is not None else 6,
                        min_child_weight=min_samples_leaf,
                        subsample=subsample,
                        reg_lambda=l2_reg,
                        objective=xgb_obj_map.get(loss_name, "reg:squarederror"),
                        random_state=42,
                        n_jobs=-1,
                    )
                elif reg_lower in ("lightgbm", "lgbm", "lgbmregressor"):
                    from lightgbm import LGBMRegressor

                    lgb_obj_map = {
                        "squared_error": "regression",
                        "absolute_error": "regression_l1",
                        "huber": "huber",
                    }
                    gbdt_model = LGBMRegressor(
                        n_estimators=n_estimators,
                        learning_rate=learning_rate,
                        max_depth=max_depth if max_depth is not None else -1,
                        min_child_samples=min_samples_leaf,
                        subsample=subsample,
                        subsample_freq=1 if subsample < 1.0 else 0,
                        reg_lambda=l2_reg,
                        objective=lgb_obj_map.get(loss_name, "regression"),
                        random_state=42,
                        n_jobs=-1,
                        verbose=-1,
                    )
                else:
                    raise ValueError(
                        f"Unsupported GBDT regressor '{regressor_name}'. Choose from: HistGradientBoosting, GradientBoosting, XGBoost, LightGBM."
                    )

                gbdt_model.fit(X_train, y_train)
                trained_model = gbdt_model
                model_filename = f"model_{safe_slug}.pkl"
                joblib.dump(trained_model, os.path.join(sub_dir, model_filename))

                class DummyHistory:
                    history = {"loss": [], "val_loss": []}

                history = DummyHistory()
                y_pred_raw = inv_duration(trained_model.predict(X_test))
            elif arch == "SVR":
                from sklearn.svm import SVR

                kernel = str(hp.get("kernel", "rbf")).strip()
                c_val = float(hp.get("C", 10.0))
                epsilon = float(hp.get("epsilon", 0.1))
                gamma_raw = hp.get("gamma", "scale")
                try:
                    gamma = float(gamma_raw) if str(gamma_raw) not in ("scale", "auto") else str(gamma_raw)
                except (TypeError, ValueError):
                    gamma = "scale"
                degree = int(hp.get("degree", 3))

                append_log(
                    run_key,
                    f"[{m_name}] Fitting SVR (kernel={kernel}, C={c_val}, epsilon={epsilon}, gamma={gamma}, degree={degree})...",
                )
                svr_model = SVR(
                    kernel=kernel,
                    C=c_val,
                    epsilon=epsilon,
                    gamma=gamma,
                    degree=degree,
                )
                svr_model.fit(X_train, y_train)
                trained_model = svr_model
                model_filename = f"model_{safe_slug}.pkl"
                joblib.dump(trained_model, os.path.join(sub_dir, model_filename))

                class DummyHistory:
                    history = {"loss": [], "val_loss": []}

                history = DummyHistory()
                y_pred_raw = inv_duration(trained_model.predict(X_test))
            else:
                if opt_enabled:
                    try:
                        append_log(run_key, f"[{m_name}] Running Hyperopt optimization ({attempts_opt} attempts, {epochs_opt} epochs)...")
                        hp = optimization.optimize(
                            sub_dir, X_train, y_train, X_test, y_test, arch, batch_size,
                            loss_functions=["mean_squared_error", "mean_absolute_error", "huber"],
                            start_neurons={"min": 8, "max": 32, "step": 8},
                            max_neurons={"min": 16, "max": 64, "step": 8},
                            learning_rate_start=-5,
                            dropout={"min": 0.1, "max": 0.4},
                            epochs=epochs_opt,
                            attempts=attempts_opt,
                        )
                        append_log(run_key, f"[{m_name}] Hyperopt best params: {json.dumps({k: str(v) for k, v in hp.items()})}")
                    except Exception as opt_err:
                        app.logger.warning(f"Optimization fallback for {m_name}: {opt_err}")
                        append_log(run_key, f"[{m_name}] Hyperopt fallback to default params: {opt_err}")

                build_params = {
                    "learning_rate": float(hp.get("learning_rate", 0.012)),
                    "loss_function": hp.get("loss_function", "mean_squared_error"),
                    "start_neurons": int(hp.get("start_neurons", 32)),
                    "max_neurons": int(hp.get("max_neurons", 32)),
                    "dropout": hp.get("dropout", False),
                    "X_train": X_train,
                    "y_train": y_train,
                    "X_test": X_test,
                    "y_test": y_test,
                    "dir": sub_dir,
                    "type": "train",
                    "epochs": epochs_training,
                    "architecture": arch,
                    "batch_size": batch_size,
                }

                built_model = modeling.build(build_params)

                class EpochLogCallback(tf.keras.callbacks.Callback):
                    def on_epoch_end(self, epoch, logs=None):
                        logs = logs or {}
                        loss_v = float(logs.get("loss", 0.0))
                        val_loss_v = float(logs.get("val_loss", 0.0))
                        update_job(
                            run_key,
                            current_step=f"Training {m_name} ({arch}) — Epoch {epoch + 1}/{epochs_training}",
                        )
                        try:
                            y_pred_ep = inv_duration(self.model.predict(X_test_np, verbose=0))
                            ep_mae = float(mean_absolute_error(y_test_raw_all, y_pred_ep))
                            ep_mse = float(mean_squared_error(y_test_raw_all, y_pred_ep))
                            ep_rmse = float(np.sqrt(ep_mse))
                            ep_mask = y_test_raw_all != 0
                            ep_mape = (
                                float(np.mean(np.abs((y_test_raw_all[ep_mask] - y_pred_ep[ep_mask]) / y_test_raw_all[ep_mask])) * 100.0)
                                if np.any(ep_mask)
                                else 0.0
                            )
                            ep_r2 = float(r2_score(y_test_raw_all, y_pred_ep)) if len(y_test_raw_all) > 1 else 0.0
                            extra = f" | val_MAE={ep_mae:.4f} | val_MSE={ep_mse:.4f} | val_RMSE={ep_rmse:.4f} | val_MAPE={ep_mape:.2f}% | val_R2={ep_r2:.4f}"
                        except Exception:
                            extra = ""
                        append_log(
                            run_key,
                            f"[{m_name}] Epoch {epoch + 1}/{epochs_training} — loss={loss_v:.6f} | val_loss={val_loss_v:.6f}{extra}",
                        )

                history = built_model.fit(
                    X_train,
                    y_train,
                    epochs=epochs_training,
                    batch_size=batch_size,
                    verbose=0,
                    validation_data=(X_test, y_test),
                    callbacks=[EpochLogCallback()],
                )
                trained_model = built_model
                model_filename = f"model_{safe_slug}.keras"
                trained_model.save(os.path.join(sub_dir, model_filename))
                y_pred_raw = inv_duration(trained_model.predict(X_test_np, verbose=0))

            update_job(run_key, current_step=f"Evaluating {m_name}...")
            y_test_raw = y_test_raw_all

            mae = float(mean_absolute_error(y_test_raw, y_pred_raw))
            mse = float(mean_squared_error(y_test_raw, y_pred_raw))
            rmse = float(np.sqrt(mse))
            mask = y_test_raw != 0
            mape = (
                float(np.mean(np.abs((y_test_raw[mask] - y_pred_raw[mask]) / y_test_raw[mask])) * 100.0)
                if np.any(mask)
                else 0.0
            )
            r2 = float(r2_score(y_test_raw, y_pred_raw)) if len(y_test_raw) > 1 else 0.0

            n_splits = min(10, max(2, len(X_test_np)))
            kf = KFold(n_splits=n_splits, shuffle=True, random_state=42)
            r2_folds, rmse_folds, mse_folds, mae_folds, mape_folds = [], [], [], [], []
            for fold_i, (_, test_idx) in enumerate(kf.split(X_test_np), start=1):
                yt = y_test_raw[test_idx]
                yp = y_pred_raw[test_idx]
                f_mse = float(np.mean((yt - yp) ** 2))
                f_rmse = float(np.sqrt(f_mse))
                f_mae = float(np.mean(np.abs(yt - yp)))
                f_r2 = float(r2_score(yt, yp)) if len(yt) > 1 else 0.0
                f_mask = yt != 0
                f_mape = (
                    float(np.mean(np.abs((yt[f_mask] - yp[f_mask]) / yt[f_mask])) * 100.0)
                    if np.any(f_mask)
                    else 0.0
                )
                mse_folds.append(f_mse)
                rmse_folds.append(f_rmse)
                mae_folds.append(f_mae)
                r2_folds.append(f_r2)
                mape_folds.append(f_mape)
                append_log(
                    run_key,
                    f"[{m_name}] Fold {fold_i}/{n_splits} — MAE={f_mae:.4f} | MSE={f_mse:.4f} | RMSE={f_rmse:.4f} | MAPE={f_mape:.2f}% | R2={f_r2:.4f}",
                )

            folds_rmse_for_cd[m_name] = rmse_folds

            # Sample up to 150 points for Observations vs Predictions plot
            total_pts = len(y_test_raw)
            step = max(1, total_pts // 150)
            obs_pred_pairs = [
                {"index": int(i), "obs": round(float(y_test_raw[i]), 3), "pred": round(float(y_pred_raw[i]), 3)}
                for i in range(0, total_pts, step)
            ][:150]

            model_results[m_name] = {
                "id_ml_model": m_spec.get("id"),
                "name": m_name,
                "architecture": arch,
                "artifact_dir": sub_dir,
                "model_file": model_filename,
                "metrics": {
                    "mae": round(mae, 4),
                    "mse": round(mse, 4),
                    "rmse": round(rmse, 4),
                    "mape": round(mape, 4),
                    "r2": round(r2, 4),
                },
                "folds": {
                    "r2": r2_folds,
                    "rmse": rmse_folds,
                    "mse": mse_folds,
                    "mae": mae_folds,
                    "mape": mape_folds,
                },
                "loss_curve": {
                    "loss": [round(float(v), 6) for v in history.history.get("loss", [])],
                    "val_loss": [round(float(v), 6) for v in history.history.get("val_loss", [])],
                },
                "observations_vs_predictions": obs_pred_pairs,
            }
            append_log(
                run_key,
                f"Finished {m_name} ({arch}): R2={r2:.4f}, RMSE={rmse:.4f}, MAE={mae:.4f}, MAPE={mape:.4f}",
            )

        cd_summary = compute_critical_difference(folds_rmse_for_cd)
        append_log(run_key, f"Computed Critical Difference (k={cd_summary.get('k')}, cd={cd_summary.get('cd')})")
        append_log(run_key, "Training round completed successfully.")

        update_job(
            run_key,
            status="finished",
            current_step="Training completed",
            results={"models": model_results, "critical_difference": cd_summary},
            finished_at=datetime.utcnow().isoformat() + "Z",
        )
    except Exception as exc:
        tb = traceback.format_exc()
        app.logger.error(tb)
        append_log(run_key, f"ERROR: {exc}\n{tb}")
        update_job(
            run_key,
            status="error",
            current_step=f"Error: {exc}",
            error=str(exc),
            finished_at=datetime.utcnow().isoformat() + "Z",
        )


@app.route("/train", methods=["POST"])
def start_training():
    payload = request.get_json(silent=True) or {}
    run_id = payload.get("run_id")
    if not run_id:
        return jsonify({"error": "run_id is required"}), 400
    update_job(str(run_id), status="training", current_step="Queued...", error=None, results=None, logs=[])
    t = threading.Thread(target=run_training_worker, args=(run_id, payload), daemon=True)
    t.start()
    return jsonify({"status": "started", "run_id": run_id}), 202


@app.route("/train/<run_id>/status", methods=["GET"])
def training_status(run_id):
    with TRAINING_LOCK:
        job = TRAINING_JOBS.get(str(run_id))
        if not job:
            return jsonify({"error": "Training job not found"}), 404
        out = dict(job)
        if isinstance(out.get("logs"), list):
            out["logs"] = "\n".join(out["logs"])
        return jsonify(out), 200


PREDICTOR_OPENAPI = {
    "openapi": "3.0.3",
    "info": {
        "title": "Orama Predictor API",
        "version": "1.1.0",
        "description": "ML runtime prediction and model training API for serverless functions.",
    },
    "servers": [{"url": "/predictor", "description": "Nginx Gateway"}],
    "components": {
        "securitySchemes": {
            "basicAuth": {"type": "http", "scheme": "basic"}
        }
    },
    "security": [{"basicAuth": []}],
    "paths": {
        "/health": {
            "get": {"tags": ["Health"], "summary": "Health check", "responses": {"200": {"description": "OK"}}}
        },
        "/model/info": {
            "get": {"tags": ["Model"], "summary": "Get currently loaded predictor model info", "responses": {"200": {"description": "Model info"}}}
        },
        "/reload_model": {
            "post": {"tags": ["Model"], "summary": "Hot-reload active predictor model from artifact_dir", "responses": {"200": {"description": "Reloaded"}}}
        },
        "/train": {
            "post": {"tags": ["Training"], "summary": "Start asynchronous model training job", "responses": {"202": {"description": "Started"}}}
        },
        "/train/{run_id}/status": {
            "get": {"tags": ["Training"], "summary": "Poll training job status and evaluation metrics", "responses": {"200": {"description": "Status"}}}
        },
        "/predict_duration": {
            "post": {
                "tags": ["Prediction"],
                "summary": "Predict function execution duration (ms)",
                "requestBody": {
                    "required": True,
                    "content": {
                        "application/json": {
                            "schema": {
                                "type": "object",
                                "required": [
                                    "concurrency", "provider", "input_level",
                                    "total_operands", "distinct_operands",
                                    "total_operators", "distinct_operators",
                                    "time", "bugs", "effort", "volume",
                                    "difficulty", "vocabulary", "length", "success",
                                ],
                            }
                        }
                    },
                },
                "responses": {
                    "200": {"description": "Predicted duration and concurrency"},
                    "400": {"description": "Missing fields in input data"},
                    "500": {"description": "Prediction error"},
                },
            }
        },
    },
}


@app.route("/openapi.json", methods=["GET"])
def openapi_spec():
    return jsonify(PREDICTOR_OPENAPI), 200


@app.route("/api-doc", methods=["GET"])
@app.route("/api-doc/", methods=["GET"])
def swagger_ui():
    html = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Orama Predictor API — Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    const specUrl = window.location.pathname.replace(/\\/api-doc\\/?$/, '/openapi.json');
    SwaggerUIBundle({ url: specUrl, dom_id: '#swagger-ui' });
  </script>
</body>
</html>"""
    return html, 200, {"Content-Type": "text/html; charset=utf-8"}


if __name__ == "__main__":
    app.run(host="0.0.0.0", debug=True)
