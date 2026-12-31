"""Turn this repo's own data and results into one JSON file for the dashboard.

Read-only. It imports the repo's loaders, splits and models and re-runs them, so
every number the dashboard shows is produced by the same code the lab runs:

    python dashboard/scripts/export_data.py

Writes dashboard/src/data/phytoguard.json. It changes nothing under src/ or data/.
No network: the Brazil panel is read from the committed JSON for site coordinates
only, because src.disease.blastwheat.load_panel fetches NASA POWER.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from datetime import date, datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve()
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT))

import pandas as pd  # noqa: E402

from src.disease import train_baselines  # noqa: E402
from src.disease.coffee_s1 import S1_PATH, load_s1  # noqa: E402
from src.disease.metrics import brier, pr_auc, regression_report  # noqa: E402
from src.disease.recommendations import farmer_card  # noqa: E402
from src.disease.splits import leave_last_season_out  # noqa: E402
from src.fusion.policy import fusion_allowed  # noqa: E402
from src.transport.captex_eval import DEFAULT_FILE, SOURCE_LAT, SOURCE_LON, load_captex  # noqa: E402

OUT = ROOT / "dashboard" / "src" / "data" / "phytoguard.json"

FEATURES = train_baselines.FEATURE_COLS
FEATURE_LABELS = {
    "rainfall": {"label": "Weekly rainfall", "unit": "mm", "step": 1},
    "tmin": {"label": "Minimum temperature", "unit": "\u00b0C", "step": 0.1},
    "tmax": {"label": "Maximum temperature", "unit": "\u00b0C", "step": 0.1},
    "rh_min": {"label": "Evening relative humidity", "unit": "%", "step": 0.1},
    "rh_max": {"label": "Morning relative humidity", "unit": "%", "step": 0.1},
}
MODEL_LABELS = {
    "linear_regression": "Linear regression",
    "random_forest": "Random forest",
    "hgb_standin": "Hist. gradient boosting",
    "xgboost": "XGBoost",
    "no_skill_mean": "No skill (train mean)",
}


# --- small helpers -----------------------------------------------------------


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def load_json(rel: str) -> dict:
    return json.loads(read(rel))


def git_commit() -> str | None:
    try:
        out = subprocess.run(
            ["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"],
            capture_output=True,
            text=True,
            timeout=20,
            check=True,
        )
        return out.stdout.strip() or None
    except Exception:
        return None


def plain(cell: str) -> str:
    """Markdown emphasis out, so a table cell reads as text in the dashboard."""
    return re.sub(r"[*`]+", "", cell).strip()


def md_table_rows(text: str, heading: str) -> list[list[str]]:
    """Rows of the first markdown table under a heading, as plain cells."""
    body = text.split(heading, 1)[1] if heading in text else text
    rows: list[list[str]] = []
    started = False
    for line in body.splitlines():
        line = line.strip()
        if line.startswith("|"):
            started = True
            cells = [plain(c) for c in line.strip("|").split("|")]
            if set("".join(cells)) <= {"-", ":", " "}:
                continue
            rows.append(cells)
        elif started and not line:
            break
    return rows


def nan_to_none(value):
    if isinstance(value, float) and (value != value):
        return None
    return value


# --- 1. the question, the gate, how complete ---------------------------------


def status_block() -> dict:
    status = read("research/STATUS.md")
    gate = read("research/decisions/go_nogo.md")
    readme = read("README.md")

    completion = []
    for row in md_table_rows(status, "| Slice |"):
        if len(row) < 2 or row[0].lower() == "slice":
            continue
        pct = re.search(r"(\d+)\s*%", row[1])
        if not pct or not row[0].lower().startswith("overall"):
            continue
        completion.append(
            {
                "slice": row[0].replace("Overall ", "").strip().strip("\u201c\u201d"),
                "percent": int(pct.group(1)),
                "blocker": row[-1] if len(row) >= 4 else "",
            }
        )

    gate_rows = []
    for row in md_table_rows(gate, "## Gate outcomes"):
        if len(row) < 3 or row[0].lower() == "track":
            continue
        gate_rows.append({"track": row[0], "decision": row[1], "why": row[2]})

    flip = re.search(r"## What would flip Paper A to GO\s+(.+?)\n## ", gate, re.S)
    would_change = [plain(line) for line in re.findall(r"^\d+\.\s+(.+)$", flip.group(1), re.M)] if flip else []

    question = ""
    match = re.search(r"\*\*Question:\*\*\s*(.+)", readme)
    if match:
        question = match.group(1).strip()

    return {
        "question": question,
        "completion": completion,
        "gate_outcomes": gate_rows,
        "would_change_decision": would_change,
        "gate_date": re.search(r"# Go / no-go — (.+)", gate).group(1).strip(),
        "status_date": re.search(r"# Completion \(honest, (.+?)\)", status).group(1).strip(),
        "publication_scoring_refused": "**NO-GO**" in gate,
    }


# --- 2. sites ----------------------------------------------------------------


def sites_block() -> dict:
    catalog = pd.read_csv(ROOT / "data" / "catalog.csv")
    coffee_row = catalog.loc[catalog["dataset_id"] == "coffee_s1_frontiers"].iloc[0]
    geo = str(coffee_row["geography"])  # CCRI_Balehonnur_13.22N_75.28E
    lat, lon = re.search(r"([\d.]+)N_([\d.]+)E", geo).groups()

    brazil_raw = pd.DataFrame(load_json("data/raw/public/blastwheat.json"))
    brazil_raw["date"] = pd.to_datetime(brazil_raw["heading"], dayfirst=True, errors="coerce")
    grouped = (
        brazil_raw.dropna(subset=["latitude", "longitude", "inc_mean"])
        .groupby(["location", "state"], as_index=False)
        .agg(
            lat=("latitude", "first"),
            lon=("longitude", "first"),
            n=("inc_mean", "size"),
            incidence_mean=("inc_mean", "mean"),
            first_year=("date", lambda s: int(s.min().year)),
            last_year=("date", lambda s: int(s.max().year)),
        )
        .sort_values("n", ascending=False)
    )

    return {
        "coffee": {
            "name": "CCRI Balehonnur",
            "detail": "Central Coffee Research Institute, Chikkamagaluru, Karnataka",
            "lat": float(lat),
            "lon": float(lon),
            "country": "India",
            "crop": "Coffee (Coffea arabica cv. Chandragiri) seedlings",
            "disease": "Myrothecium roridum leaf spot",
            "n": int(coffee_row["n_records"]),
            "date_range": str(coffee_row["date_range"]),
            "licence": str(coffee_row["licence"]),
            "source": "https://doi.org/10.3389/fclim.2026.1733203",
            "intended_use": str(coffee_row["intended_use"]),
        },
        "brazil": {
            "label": "Brazil wheat blast, public stand-in. Not India.",
            "crop": "Wheat",
            "disease": "Wheat blast",
            "n": int(len(brazil_raw)),
            "source": "r4pde BlastWheat, https://emdelponte.r-universe.dev/r4pde/data/BlastWheat/json",
            "note": str(
                catalog.loc[catalog["dataset_id"] == "blastwheat_r4pde", "intended_use"].iloc[0]
            ),
            "sites": [
                {
                    "name": str(r.location),
                    "state": str(r.state),
                    "lat": float(r.lat),
                    "lon": float(r.lon),
                    "n": int(r.n),
                    "incidence_mean": round(float(r.incidence_mean), 2),
                    "first_year": int(r.first_year),
                    "last_year": int(r.last_year),
                }
                for r in grouped.itertuples()
            ],
        },
    }


# --- 3. the weekly coffee series --------------------------------------------


def weekly_block() -> dict:
    raw = pd.read_csv(S1_PATH, comment="#")
    rows = []
    for r in raw.itertuples():
        iso = date.fromisocalendar(int(r.year), int(r.standard_week), 1)
        rows.append(
            {
                "year": int(r.year),
                "week": int(r.standard_week),
                "date": iso.isoformat(),
                "incidence": float(r.incidence_pct),
                "severity": float(r.severity_pct),
                "tmin": float(r.temp_min_c),
                "tmax": float(r.temp_max_c),
                "rh_morning": float(r.rh_morning_pct),
                "rh_evening": float(r.rh_evening_pct),
                "rainfall": float(r.rainfall_weekly_mm),
            }
        )

    by_year = {}
    for year, frame in raw.groupby("year"):
        by_year[str(int(year))] = {
            "n": int(len(frame)),
            "incidence_mean": round(float(frame["incidence_pct"].mean()), 2),
            "incidence_peak": round(float(frame["incidence_pct"].max()), 2),
            "incidence_peak_week": int(
                frame.loc[frame["incidence_pct"].idxmax(), "standard_week"]
            ),
            "rainfall_total": round(float(frame["rainfall_weekly_mm"].sum()), 1),
        }

    corr = {
        key: round(float(raw["incidence_pct"].corr(raw[col])), 3)
        for key, col in {
            "rainfall": "rainfall_weekly_mm",
            "tmin": "temp_min_c",
            "tmax": "temp_max_c",
            "rh_morning": "rh_morning_pct",
            "rh_evening": "rh_evening_pct",
            "severity": "severity_pct",
        }.items()
    }

    return {
        "rows": rows,
        "by_year": by_year,
        "pearson_with_incidence": corr,
        "correlation_note": (
            "Pearson on a weekly series is exploratory: adjacent weeks are autocorrelated."
        ),
        "week_range": [int(raw["standard_week"].min()), int(raw["standard_week"].max())],
        "source_file": "data/raw/coffee/table_s1.csv",
    }


# --- 4. the models -----------------------------------------------------------


def models_block() -> dict:
    frame = load_s1()
    train, test, season = leave_last_season_out(frame, min_test=1)

    x_train, y_train = train[FEATURES], train["incidence"]
    x_test, y_test = test[FEATURES], test["incidence"]
    outbreak_train = (y_train >= y_train.median()).astype(int)
    outbreak_test = (y_test >= y_train.median()).astype(int)

    # Each test row's target is the incidence of the week after the feature week.
    points = [
        {
            "feature_week": int(r.standard_week),
            "target_week": int(r.standard_week) + 1,
            "actual": round(float(r.incidence), 3),
        }
        for r in test.itertuples()
    ]

    models = []
    mean_pred = [float(y_train.mean())] * len(y_test)
    models.append(
        {
            "key": "no_skill_mean",
            "label": MODEL_LABELS["no_skill_mean"],
            "baseline": True,
            **{k: round(v, 3) for k, v in regression_report(y_test, mean_pred).items()},
            "predictions": [round(v, 3) for v in mean_pred],
        }
    )

    linear_export = None
    for name, model in train_baselines._models().items():
        model.fit(x_train, y_train)
        pred = model.predict(x_test)
        models.append(
            {
                "key": name,
                "label": MODEL_LABELS.get(name, name),
                "baseline": False,
                **{k: round(v, 3) for k, v in regression_report(y_test, pred).items()},
                "predictions": [round(float(v), 3) for v in pred],
            }
        )
        if name == "linear_regression":
            scaler = model.named_steps["scaler"]
            linear = model.named_steps["model"]
            linear_export = {
                "features": list(FEATURES),
                "mean": [float(v) for v in scaler.mean_],
                "scale": [float(v) for v in scaler.scale_],
                "coef": [float(v) for v in linear.coef_],
                "intercept": float(linear.intercept_),
            }

    logistic = None
    if outbreak_train.nunique() >= 2:
        from sklearn.linear_model import LogisticRegression
        from sklearn.pipeline import Pipeline
        from sklearn.preprocessing import StandardScaler

        logit = Pipeline(
            [("scaler", StandardScaler()), ("model", LogisticRegression(max_iter=400))]
        )
        logit.fit(x_train, outbreak_train)
        prob = logit.predict_proba(x_test)[:, 1]
        logistic = {
            "pr_auc": round(pr_auc(outbreak_test, prob), 3),
            "brier": round(brier(outbreak_test, prob), 3),
            "prevalence_test": round(float(outbreak_test.mean()), 3),
            "threshold": round(float(y_train.median()), 3),
        }

    try:
        import xgboost

        xgboost_version = str(xgboost.__version__)
    except ImportError:
        xgboost_version = None

    recorded = load_json("research/data/coffee_s1_exploratory_baselines.json")
    recorded_models = {
        key: {k: round(v, 3) for k, v in value["regression"].items()}
        for key, value in recorded["models"].items()
        if "regression" in value
    }
    live = {m["key"]: {k: m[k] for k in ("mae", "rmse", "r2")} for m in models}
    matches = {
        key: recorded_models[key] == live[key] for key in recorded_models if key in live
    }

    # Observed ranges drive the slider bounds on the "Try it" page.
    full = pd.read_csv(S1_PATH, comment="#")
    observed = {
        "rainfall": full["rainfall_weekly_mm"],
        "tmin": full["temp_min_c"],
        "tmax": full["temp_max_c"],
        "rh_min": full["rh_evening_pct"],
        "rh_max": full["rh_morning_pct"],
    }
    inputs = [
        {
            "key": key,
            **FEATURE_LABELS[key],
            "min": round(float(series.min()), 1),
            "max": round(float(series.max()), 1),
            "median": round(float(series.median()), 1),
            "train_mean": round(float(train[key].mean()), 2),
        }
        for key, series in observed.items()
    ]

    return {
        "split": {
            "protocol": "leave-last-season-out, chronological",
            "train_season": sorted({int(s) for s in train["season"]}),
            "test_season": int(season),
            "n_train": int(len(train)),
            "n_test": int(len(test)),
            "target": "one-week-ahead weekly leaf-spot incidence (%)",
            "features": list(FEATURES),
        },
        "note": train_baselines.S1_DISCLAIMER,
        "models": models,
        "points": points,
        "logistic_outbreak": logistic,
        "linear_model": {
            **linear_export,
            "inputs": inputs,
            "trained_on": "2018 rows of Table S1 (n=21), the same pipeline as the repo's baselines",
        },
        "recorded_artefact": {
            "file": "research/data/coffee_s1_exploratory_baselines.json",
            "matches_live_run": matches,
            "all_match": all(matches.values()) if matches else False,
            "models_recorded": sorted(recorded_models),
            "differs": {
                key: {"live": live[key], "recorded": recorded_models[key]}
                for key, same in matches.items()
                if not same
            },
            "xgboost_version": xgboost_version,
        },
        "published_paper": {
            "label": "Ranjini et al. (2026), the paper this table comes from",
            "model": "XGBoost",
            "rmse": 5.85,
            "mae": 4.70,
            "r2": 0.63,
            "caveat": (
                "Published on sequential weeks of the same series, with no held-out year "
                "and no independent site. Not comparable with the 2018\u21922019 holdout above."
            ),
            "source": "research/data/coffee_s1_audit.md",
        },
    }


# --- 5. transport ------------------------------------------------------------


def cloud_centre(group: pd.DataFrame, smallest: float) -> list[float] | None:
    """Concentration-weighted mean position of the measured gas, in km east and north of the
    release. Left out when a sampling time is too thin to have a centre: fewer than three
    detections, or a peak under ten times the smallest value the file ever records."""
    found = group[group["measured"] > 0]
    if len(found) < 3 or found["measured"].max() < 10 * smallest:
        return None
    weight = found["measured"] / found["measured"].sum()
    return [round(float((found[axis] * weight).sum()), 1) for axis in ("east_km", "north_km")]


def tracer_samples() -> dict:
    """The CAPTEX release 2 samples themselves, grouped by sampling time, for the map."""
    frame = load_captex(DEFAULT_FILE)
    smallest = float(frame.loc[frame["measured"] > 0, "measured"].min())
    stations = frame.drop_duplicates("station").set_index("station")[["lat", "lon"]]
    order = {name: i for i, name in enumerate(stations.index)}
    return {
        "source_file": DEFAULT_FILE.relative_to(ROOT).as_posix(),
        "release": {"lat": SOURCE_LAT, "lon": SOURCE_LON, "time": "1983-09-25T17:00:00"},
        "stations": [[round(row.lat, 2), round(row.lon, 2)] for row in stations.itertuples()],
        "times": [
            {
                "hours": float(group["hours"].iloc[0]),
                "time": time.isoformat(),
                "samples": [[order[row.station], float(row.measured)] for row in group.itertuples()],
                "centre_km": cloud_centre(group, smallest),
            }
            for time, group in frame.groupby("time")
        ],
    }


def transport_block() -> dict:
    baseline = load_json("research/transport/captex_baseline_results.json")
    diagnosis = load_json("research/transport/captex_failure_diagnosis.json")
    meteo = load_json("research/transport/captex_meteo_baseline.json")
    ordered = diagnosis["ordered_70_30"]

    def row(label, data, source):
        return {
            "label": label,
            "correlation_log": nan_to_none(data.get("correlation_log")),
            "rmse_log": nan_to_none(data.get("rmse_log")),
            "fac2_detects": nan_to_none(data.get("fac2_detects")),
            "mae": nan_to_none(data.get("mae")),
            "source": source,
        }

    ordered_rows = [
        row("Always zero", ordered["zero"], "captex_failure_diagnosis.json"),
        row("Train mean", ordered["train_mean"], "captex_failure_diagnosis.json"),
        row("Station persistence", ordered["persistence_station"], "captex_failure_diagnosis.json"),
        row("Wind-vector corridor", ordered["wind_vector"], "captex_failure_diagnosis.json"),
        row("Gaussian puff", ordered["gaussian_puff"], "captex_failure_diagnosis.json"),
    ]

    splits = [
        {
            "key": key,
            "label": label,
            "n_train": diagnosis[key]["n_train"],
            "n_test": diagnosis[key]["n_test"],
            "puff_correlation": nan_to_none(diagnosis[key]["gaussian_puff"]["correlation_log"]),
            "wind_correlation": nan_to_none(diagnosis[key]["wind_vector"]["correlation_log"]),
            "puff_fac2": nan_to_none(diagnosis[key]["gaussian_puff"]["fac2_detects"]),
            "puff_corr_positive": diagnosis[key]["puff_corr_positive"],
        }
        for key, label in [
            ("ordered_70_30", "Ordered rows 70/30 (a late-time split)"),
            ("spatial_station_70_30", "Stations sorted by id, 70/30"),
            ("west_train_east_test", "West longitude train, east test"),
        ]
    ]

    meteo_rows = [
        row("Constant 60\u00b0 puff", meteo["constant_60_puff"], "captex_meteo_baseline.json"),
        row("ERA5 time-varying puff", meteo["meteo_time_varying_puff"], "captex_meteo_baseline.json"),
        row("Euler trajectory puff", meteo["meteo_euler_trajectory_puff"], "captex_meteo_baseline.json"),
        row("Constant 60\u00b0 wind-vector", meteo["constant_60_wind_vector"], "captex_meteo_baseline.json"),
        row(
            "ERA5 time-varying wind-vector",
            meteo["meteo_time_varying_wind_vector"],
            "captex_meteo_baseline.json",
        ),
    ]

    return {
        "dataset": baseline["dataset"],
        "biological_validity": baseline["biological_validity"],
        "hysplit": baseline["hysplit"],
        "sha256": baseline["sha256"],
        "n_total": diagnosis["n_total"],
        "n_stations": diagnosis["n_stations"],
        "n_detect": diagnosis["n_detect"],
        "zero_frac": round(diagnosis["zero_frac"], 4),
        "hour_range": diagnosis["hour_range"],
        "measured_max": diagnosis["measured_max"],
        "zero_baseline_rmse_log": baseline["zero_baseline_rmse_log"],
        "ordered_holdout": {
            "n_train": ordered["n_train"],
            "n_test": ordered["n_test"],
            "train_hour_range": ordered["train_hour_range"],
            "test_hour_range": ordered["test_hour_range"],
            "rows": ordered_rows,
        },
        "splits": splits,
        "puff_fit": {
            "bearing_deg": ordered["gaussian_puff"]["parameters"]["bearing"],
            "speed_kmh": ordered["gaussian_puff"]["parameters"]["speed"],
            "crosswind_growth": ordered["gaussian_puff"]["parameters"]["growth"],
        },
        "tracer": tracer_samples(),
        "meteo": {
            "mean_era5_bearing_holdout_deg": round(meteo["mean_era5_bearing_holdout_deg"], 1),
            "mean_era5_speed_holdout_kmh": round(meteo["mean_era5_speed_holdout_kmh"], 2),
            "fitted_constant_bearing_deg": meteo["constant_bearing_deg"],
            "rows": meteo_rows,
        },
        "failure_mechanisms": diagnosis["failure_mechanisms"],
        "limitations": baseline["limitations"] + meteo["limitations"],
        "hour_bins": diagnosis["hour_bins_ordered_holdout"],
    }


# --- 6. the farmer card ------------------------------------------------------


def product_block() -> dict:
    cards = {
        level: farmer_card("coffee seedling (illustrative)", 7, level)
        for level in ("environmental_suitability", "predicted_risk", "confirmed_disease")
    }
    decision = fusion_allowed(
        pathogen_observation=False,
        source_coords=False,
        receptor_coords=True,
        time_compatible=False,
        dispersal_mode_airborne=False,
        exposure_from_forecast_origin_only=True,
    )
    return {
        "cards": cards,
        "default_level": "environmental_suitability",
        "fusion": {"allowed": decision.allowed, "mode": decision.mode, "reason": decision.reason},
        "operational": False,
        "source_file": "src/disease/recommendations.py",
    }


# --- main --------------------------------------------------------------------


def build() -> dict:
    return {
        "meta": {
            "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "repo": "phytoguard-lab",
            "commit": git_commit(),
            "generated_by": "dashboard/scripts/export_data.py",
            "operational": False,
            "publication_run": False,
        },
        "status": status_block(),
        "sites": sites_block(),
        "weekly": weekly_block(),
        "models": models_block(),
        "transport": transport_block(),
        "product": product_block(),
    }


def main() -> int:
    payload = build()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    models = payload["models"]
    print(f"wrote {OUT.relative_to(ROOT)}")
    print(f"  coffee weeks      {len(payload['weekly']['rows'])}")
    print(f"  models scored     {', '.join(m['key'] for m in models['models'])}")
    print(f"  holdout           {models['split']['train_season']} -> {models['split']['test_season']}")
    print(f"  matches artefact  {models['recorded_artefact']['matches_live_run']}")
    print(f"  brazil sites      {len(payload['sites']['brazil']['sites'])}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
