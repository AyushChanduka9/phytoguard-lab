# The PhytoGuard site: what it is and how to run it

A website over this repository's own data and results: a landing page that tells the story, and six pages for exploring it. It shows what the lab has already produced. It doesn't forecast anything, and every figure on it traces back to a file in this repo.

## Run it

From the repository root. The first command is needed once.

```text
npm install --prefix dashboard
npm run dev --prefix dashboard
```

Then open <http://localhost:5173>. Opening `index.html` as a file won't work, because the site needs its server.

It is designed for a laptop or a projector. A narrower window, down to about 640 pixels, keeps the same layout with smaller text, and a phone gets the laptop page zoomed out.

The data is already exported. Run these only after the data or a model changes:

```text
python -m pip install -r requirements.txt
python dashboard/scripts/export_data.py
```

| Other commands | What they do |
| --- | --- |
| `npm run build --prefix dashboard` | Check the types and build into `dashboard/dist` |
| `npm run preview --prefix dashboard` | Serve that build on port 4173 |
| `npm run lint --prefix dashboard` | Lint with oxlint |
| `python -m pytest` | Run the repo's own 30 tests |

## The stack

| Part | Choice | Why |
| --- | --- | --- |
| Build | Vite 8 | Quick dev server, and a static folder at the end |
| Pages | React 19, TypeScript 7 | The types keep the pages honest about the shape of the data |
| Charts | Recharts 3 | Bars, lines and scatter plots with tooltips |
| Leaves | three.js | A hundred moving leaves is too much for SVG. Only the two pages that draw them load it |
| Data | One JSON file, bundled into the site | No API, database or network at run time |
| Routing | `src/lib/router.ts`, 68 lines | Pages and filters live in the link, so a link reopens the same view |
| Styling | Plain CSS, with the colours, fonts and type sizes named in `src/tokens.css` | No framework to learn |

## How the parts fit

```text
data/raw/coffee/table_s1.csv ─┐
src/disease, src/transport    ├─> scripts/export_data.py ─> src/data/phytoguard.json
research/ (json and md) ──────┘                                      │
                                                                     v
                         src/main.tsx ─> App.tsx ─┬─> landing/       the story, at #/
                                                  └─> pages/         the six pages
                                                         │
                                        both use ────────┴─> components/   charts, maps, controls
                                                             scene/        the leaves
                                                             lib/          router, formatting, the linear model
```

`export_data.py` is the only Python the site adds. It imports the repo's own loaders and models and runs them again, so the scores come from the same code as `python -m src.disease.train_baselines --coffee-s1`. It writes one file, inside `dashboard/`, and uses no network.

**The look is an engraved plate.** Leaves, coastlines and rain are drawn in ruled lines, in one green ink. Colour is kept for data: rust is disease, blue is weather, and plum is the tracer gas. The leaf lines are drawn by a small shader in `src/scene/leafShader.ts`, and the rest is SVG and CSS.

**The leaves are a chart.** On the landing page and on Try it there are always a hundred, and as many have spots as the nursery counted in every hundred that week. How many is data. Which ones is drawn at random. A browser without 3D graphics gets flat leaves with the same counts, and the scene keeps still for anyone who has asked their computer for less motion.

**The drawing game is scored like the models.** The landing page asks the visitor to draw 2019 from 2018's counts and 2019's rain. Their score is the mean absolute error over the same 21 weeks the models were tested on, so it can sit in one list with theirs. It comes before the page shows the 2019 counts, and nothing drawn is saved or sent.

### One change, start to finish

Moving a slider on **Try it**:

1. The slider passes its value to `setParams` in `src/lib/router.ts`, which writes it into the link.
2. The link has changed, so React draws the page again with the new value.
3. `predictIncidence` in `src/lib/predict.ts` scales the five readings, multiplies them by the coefficients the export wrote out, and adds the intercept.
4. The page prints the answer and gives it to the leaf scene, which spots that many leaves.

No model is trained in the browser. It repeats the arithmetic of the linear regression that scikit-learn fitted on 2018.

## The pages

| Page | What it shows | Where it comes from |
| --- | --- | --- |
| Landing | The question, the worst week as a hundred leaves, 2019 to draw yourself, both seasons as rings, how far the wind model strayed, and the NO-GO | The same sources as the pages below |
| Overview | The research question, the seven go or no-go decisions, both maps, and progress | `README.md`, `research/decisions/go_nogo.md`, `research/STATUS.md`, `data/catalog.csv` |
| Disease and weather | 44 weekly counts against rain, temperature and humidity, with filters | `data/raw/coffee/table_s1.csv` |
| Models | MAE, RMSE and R² on 2019, and predicted against counted | `src/disease/train_baselines.py`, `src/disease/metrics.py` |
| Try it | Five weather sliders and the linear model's answer, labelled exploratory | The fitted scaler and linear regression |
| Transport | The 1983 gas release, how each wind model scored, and why they fail | `research/transport/`, `third_party/phytoguard/data/noaa/captex2_meas.txt` |
| Farmer card | What a grower would be told at each level of evidence | `src/disease/recommendations.py`, `src/fusion/policy.py` |

## Rules the pages keep

- **Weak results are shown as weak.** Every R² on 2019 is negative, which is worse than writing down 2019's own average every week. Random forest has the lowest RMSE, 10.73 against 11.08 for repeating the 2018 average. On MAE nothing beats that average.
- **It isn't a forecast.** There is no live weather and no risk level for a real place.
- **No pesticide advice.** The farmer card prints what `recommendations.py` returns, and its chemical advice is always none.
- **The gas release isn't evidence about disease.** CAPTEX tracked an inert gas over North America in 1983. The Transport page says so at the top, and the landing page says it beside the map.
- **Brazil isn't India.** The eleven wheat sites are labelled as Brazil wherever they appear.

## What doesn't come from the repo

- **Coastlines and lakes** are from Natural Earth (1:50m, public domain), trimmed into `src/data/outlines.json`. They only draw the maps. No political borders are drawn for India or Brazil.
- **The typefaces** are Besley for headings and Anek Latin for everything else, both under the SIL Open Font License. They are bundled, so the site contacts no other server.
- **The centre of the gas** on the Transport map is worked out by the export: the average position of the stations that found gas, weighted by how much they found. It is left out for hours with fewer than three detections, or where the peak is under ten times the smallest reading in the file. Distances use the lab's own flat map.

## Known gaps

- **XGBoost doesn't match the stored run.** Version 3.2.0 gives RMSE 11.037 and R² −1.742. `research/data/coffee_s1_exploratory_baselines.json` has 11.141 and −1.794. `requirements.txt` allows any version from 2.0, so the version is the likely cause. The other three models match exactly, and the Models page shows both results.
- **Gradient boosting never learns anything.** Its default settings want 20 weeks on each side of a split and it is given 21 in all, so it returns the 2018 average every time.
- **The outbreak classifier's perfect score means nothing.** Its PR-AUC is 1.00, but 20 of the 21 test weeks were outbreaks, and saying yes every week scores 0.95.
- **Two completion figures differ, on purpose.** `research/STATUS.md` says 65% for the demo and `src/product.py` says 60. Both stay as they are, and the site uses `STATUS.md`.
- **It is one nursery and two seasons.** Nothing here is independent validation.

## What wasn't changed

Nothing under `src/`, `data/`, `research/`, `tests/` or `paper/`. The site lives in `dashboard/`. Outside it are only this file and `.claude/launch.json`.
