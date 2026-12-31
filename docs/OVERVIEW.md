# The dashboard: what it is and how to run it

A six-page React screen that reads this repository's own data and results and shows them as they are. It is a **reading room for one research lab**, not a forecasting product: nothing in it predicts anything in the field, and every figure on screen is traceable to a file in this repo.

## How to run it

Three commands, from the repository root.

```text
python -m pip install -r requirements.txt
npm install --prefix dashboard
python dashboard/scripts/export_data.py
npm run dev --prefix dashboard
```

Then open <http://localhost:5173/>.

The export step is only needed once, and again whenever the data or the models change. It writes `dashboard/src/data/phytoguard.json`; the dev server and the build both read that file, so the dashboard needs no Python at run time.

| Command | What it does |
| --- | --- |
| `python dashboard/scripts/export_data.py` | Re-runs the repo's loaders and models, writes the JSON |
| `npm run dev --prefix dashboard` | Dev server on port 5173 |
| `npm run build --prefix dashboard` | Type-check and build to `dashboard/dist` |
| `npm run lint --prefix dashboard` | oxlint |
| `python -m pytest` | The repo's own 30 tests, unchanged |

## The stack

| Part | Choice | Why |
| --- | --- | --- |
| Build | Vite 8 | Fast dev server, one static `dist/` at the end |
| UI | React 19 + TypeScript 7 | The brief asked for React; types keep the JSON shape honest |
| Charts | Recharts 3 | Asked for by name |
| Data | One JSON file, bundled at build time | No API, no server, no network at run time |
| Routing | Hash routes, hand-rolled (`src/lib/router.ts`) | Six static pages; a router library would be more moving parts than routes |
| Styling | Plain CSS with custom properties (`tokens.css`, `base.css`, `app.css`) | Hallmark's token scaffold; no CSS framework |

## How the parts fit

```text
data/raw/coffee/table_s1.csv ─┐
src/disease/*.py              ├─> dashboard/scripts/export_data.py ─> src/data/phytoguard.json
research/transport/*.json     │        (read-only, re-runs the models)              │
research/STATUS.md, go_nogo.md┘                                                     │
                                                                                    v
                                      src/pages/*.tsx  <──  src/data/types.ts  <──  bundled by Vite
                                             │
                                      src/components/*  (Panel, Controls, Charts, CoordinatePlot)
                                             │
                                      src/lib/*  (router, format, chart colours, predict)
```

`export_data.py` is the **only** Python the dashboard adds, and it writes nothing outside `dashboard/`. It imports the repo's own loaders and model code and re-runs them, rather than copying numbers out of result files, so the metrics on screen are produced by the same code path as `python -m src.disease.train_baselines --coffee-s1`. It also re-reads the stored artefact at `research/data/coffee_s1_exploratory_baselines.json` and records, per model, whether the live run still matches it.

It takes no network. The Brazil wheat site coordinates come from the committed `blastwheat.json`, because `src.disease.blastwheat.load_panel` would fetch NASA POWER.

### One request, traced end to end

Moving the rainfall slider on **Try it**:

1. `Slider` writes the value into the URL hash (`src/components/Controls.tsx`).
2. `useRoute` in `src/lib/router.ts` re-reads the hash through `useSyncExternalStore`, so the state lives in the address bar and a link reproduces the screen.
3. `predictIncidence` in `src/lib/predict.ts` standardises the five inputs with the scaler means and scales exported from the fitted `Pipeline`, multiplies by the exported coefficients and adds the intercept.
4. The page prints the result, the per-feature contributions, and the label saying it is exploratory.

No model runs in the browser. The arithmetic is the linear model's own, with the coefficients that `scikit-learn` fitted on 2018 and the export wrote out.

## The six pages

| Page | What it shows | Source |
| --- | --- | --- |
| Overview | The research question, the NO-GO gate as recorded, completion by slice, and the twelve study sites plotted by coordinate | `README.md`, `research/decisions/go_nogo.md`, `research/STATUS.md`, `data/catalog.csv` |
| Disease and weather | 44 weekly rows of leaf-spot incidence for 2018 and 2019 against rainfall, temperature and humidity, with year and week filters | `data/raw/coffee/table_s1.csv` |
| Models | MAE, RMSE and R² for five models on the 2019 holdout, and predicted against actual | `src/disease/train_baselines.py`, `src/disease/metrics.py` |
| Try it | Five weather sliders and the linear model's predicted incidence, labelled exploratory | the fitted `Pipeline(StandardScaler, LinearRegression)` |
| Transport | The CAPTEX baselines, where they fail, and why | `research/transport/*.json` |
| Farmer card | The advice text the repo would issue at each evidence level | `src/disease/recommendations.py`, `src/fusion/policy.py` |

## The rules the pages keep

- **Every number comes from this repo.** Nothing is typed in by hand, estimated, or rounded for effect. The JSON records the commit it was built from.
- **Weak results are shown as weak.** Every R² on the 2019 holdout is negative: no model beats predicting the training mean. The Models page says so in the largest type on the page rather than in a footnote.
- **It is not a forecast.** There is no live weather feed, no horizon, no risk level for a real place. The masthead says "research lab, not a forecast" on every page.
- **No pesticide advice.** The farmer card shows what `recommendations.py` actually returns, including `chemical_advice: none, by design`.
- **CAPTEX is not disease evidence.** It released an inert perfluorocarbon tracer in eastern North America in 1983. The Transport page says, on the page, that skill or failure there says nothing about coffee.
- **Brazil is not India.** The eleven wheat-blast sites are labelled as Brazil wherever they appear, and the Overview carries the gate's own wording: a Brazil stand-in does not count as an India label.

## Known gaps, found while building this

- **XGBoost drifts from the stored artefact.** The live run here (xgboost 3.2.0) gives MAE 9.663 / RMSE 11.037 / R² −1.742; `research/data/coffee_s1_exploratory_baselines.json` records 9.771 / 11.141 / −1.794. The other three recorded models match exactly. `requirements.txt` pins only `xgboost>=2.0`, so this is a version difference, not a code change. The Models page shows both numbers rather than hiding the gap.
- **Two different completion figures for the same slice.** `research/STATUS.md` puts "lab you can demo to a supervisor" at 65%; `src/product.py`'s `snapshot()` returns `overall_lab_demo_pct: 60`. The dashboard uses `STATUS.md`. Worth reconciling in the repo.
- **The logistic outbreak classifier reports PR-AUC 1.0**, which is an artefact of a 0.952 positive rate on 21 test weeks, not skill. The page says this beside the number.
- **One site, two seasons, 44 rows.** Nothing here is independent validation, and the gate file already says so.

## What was not changed

No file under `src/`, `data/`, `research/`, `tests/` or `paper/` was modified. The dashboard lives entirely in `dashboard/`, plus this file and `.claude/launch.json`.
