import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartFrame, ChartTooltip, Legend } from "../components/Charts";
import { ChipGroup } from "../components/Controls";
import { Notice, Panel, Stat } from "../components/Panel";
import type { Payload } from "../data/types";
import { AXIS, LINE_WIDTH, useChartColors } from "../lib/chart";
import { fixed } from "../lib/format";

export function Models({
  data,
  params,
  setParams,
}: {
  data: Payload;
  params: URLSearchParams;
  setParams: (next: Record<string, string | null>) => void;
}) {
  const colors = useChartColors();
  const { models } = data;
  const { split, points, logistic_outbreak: logistic, recorded_artefact: artefact } = models;

  const scored = models.models.filter((m) => !m.baseline);
  const chosenKey = params.get("model") ?? bestBy(scored, "rmse").key;
  const chosen = models.models.find((m) => m.key === chosenKey) ?? scored[0];

  const bestRmse = bestBy(scored, "rmse");
  const bestMae = bestBy(scored, "mae");
  const everyR2Negative = scored.every((m) => m.r2 < 0);

  const series = points.map((point, i) => ({
    week: point.target_week,
    actual: point.actual,
    predicted: chosen.predictions[i],
  }));

  const xgboostDiff = artefact.differs.xgboost;

  return (
    <>
      <div className="pagehead">
        <h1>What the models score on the held-out season</h1>
        <p className="lead">
          {split.protocol}: trained on {split.train_season.join(" and ")} (n ={" "}
          {split.n_train}), scored on {split.test_season} (n = {split.n_test}). The target is{" "}
          {split.target}, from five weather features.
        </p>
      </div>

      <div className="stats">
        <Stat
          label="Lowest RMSE"
          value={fixed(bestRmse.rmse, 2)}
          unit="pts"
          tone="instrument"
          note={`${bestRmse.label}. Incidence itself spans about 4 to 35 percent.`}
        />
        <Stat
          label="Lowest MAE"
          value={fixed(bestMae.mae, 2)}
          unit="pts"
          note={`${bestMae.label}.`}
        />
        <Stat
          label="Best R&sup2;"
          value={fixed(Math.max(...scored.map((m) => m.r2)), 2)}
          tone="bad"
          note="Below zero: no model beats the mean of the season it is scored on."
        />
        <Stat
          label="Training rows"
          value={String(split.n_train)}
          note="One nursery, one season. The 2019 rows are never seen during fitting."
        />
      </div>

      {everyR2Negative ? (
        <Notice tone="warn" title="Every R&sup2; here is negative">
          <p>
            A negative R&sup2; means the model does worse than a flat line at the 2019 mean. 2019 was
            wetter and sicker than 2018, so a model fitted on 2018 does not transfer. This is the
            evidence the lab uses to keep the Q1 claim at NO-GO, not a result to improve on.
          </p>
        </Notice>
      ) : null}

      <Panel title="Metrics on the 2019 holdout" source="src/disease/train_baselines.py">
        <div className="tablewrap">
          <table>
            <caption>
              Lower MAE and RMSE are better; R&sup2; above zero would beat the holdout mean. Figures
              in percentage points of incidence.
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col" className="num">
                  MAE
                </th>
                <th scope="col" className="num">
                  RMSE
                </th>
                <th scope="col" className="num">
                  R&sup2;
                </th>
              </tr>
            </thead>
            <tbody>
              {models.models.map((model) => (
                <tr
                  key={model.key}
                  data-current={model.key === chosen.key}
                  data-baseline={model.baseline}
                >
                  <th scope="row" className={model.baseline ? undefined : "cell-strong"}>
                    {model.label}
                    {model.baseline ? " (baseline)" : ""}
                  </th>
                  <td className="num">{fixed(model.mae, 3)}</td>
                  <td className="num">{fixed(model.rmse, 3)}</td>
                  <td className="num">{fixed(model.r2, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          The baseline predicts the 2018 training mean for every week. A model that cannot beat it
          has learned nothing usable from the weather features.
        </p>
      </Panel>

      <section className="panel" aria-labelledby="pva-head">
        <div className="controls">
          <ChipGroup
            legend="Model to draw against the observed series"
            value={chosen.key}
            onChange={(value) => setParams({ model: value })}
            options={models.models.map((m) => ({
              value: m.key,
              label: m.label,
              swatch: m.key === chosen.key ? colors.instrument : undefined,
            }))}
          />
        </div>
        <div className="panel__head">
          <h2 id="pva-head">Predicted against actual, {split.test_season}</h2>
          <span className="panel__source">{artefact.file}</span>
        </div>
        <div className="panel__body">
          <Legend
            items={[
              { label: `Observed ${split.test_season} incidence`, color: colors.field, shape: "line" },
              { label: `${chosen.label} prediction`, color: colors.instrument, shape: "line" },
            ]}
          />
          <ChartFrame
            height={300}
            caption={`Each point is one week's incidence predicted from the week before it. ${chosen.label}: MAE ${fixed(chosen.mae, 2)}, RMSE ${fixed(chosen.rmse, 2)}, R\u00b2 ${fixed(chosen.r2, 2)}.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 4, right: 12, bottom: 4, left: 4 }}>
                <CartesianGrid stroke={colors.grid} vertical={false} />
                <XAxis
                  {...AXIS}
                  dataKey="week"
                  stroke={colors.axis}
                  label={{
                    value: "standard week predicted",
                    position: "insideBottomRight",
                    offset: -2,
                    fill: colors.axis,
                    fontSize: 12,
                  }}
                />
                <YAxis {...AXIS} stroke={colors.axis} width={56} unit="%" />
                <Tooltip
                  cursor={{ stroke: colors.grid }}
                  content={<ChartTooltip titlePrefix="Week " unit="%" places={2} />}
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Observed"
                  stroke={colors.field}
                  strokeWidth={LINE_WIDTH}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="predicted"
                  name={chosen.label}
                  stroke={colors.instrument}
                  strokeWidth={LINE_WIDTH}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartFrame>
          <p>
            The predictions sit in a narrow band while the observed series climbs past 30 percent.
            That flatness is the negative R&sup2;, drawn.
          </p>
        </div>
      </section>

      <div className="split">
        {logistic ? (
          <Panel title="The outbreak classifier, and why its score is empty">
            <p>
              A logistic model on the same features, predicting whether a week lands at or above the
              2018 median of {fixed(logistic.threshold, 1)} percent.
            </p>
            <div className="grid">
              <Stat label="PR-AUC" value={fixed(logistic.pr_auc, 3)} tone="instrument" />
              <Stat label="Brier score" value={fixed(logistic.brier, 3)} />
              <Stat
                label="Prevalence in 2019"
                value={fixed(logistic.prevalence_test, 3)}
                tone="bad"
                note="A no-skill classifier already scores about this."
              />
            </div>
            <Notice tone="warn">
              <p>
                {Math.round(logistic.prevalence_test * 100)} percent of 2019 weeks are above the 2018
                median, so almost every week is &ldquo;high&rdquo;. A PR-AUC of{" "}
                {fixed(logistic.pr_auc, 2)} on that split is arithmetic, not skill.
              </p>
            </Notice>
          </Panel>
        ) : null}

        <Panel title="Against the published paper" source={models.published_paper.source}>
          <p>{models.published_paper.label}.</p>
          <dl className="dl">
            <dt>Model</dt>
            <dd>{models.published_paper.model}</dd>
            <dt>RMSE</dt>
            <dd className="measured">{fixed(models.published_paper.rmse, 2)}</dd>
            <dt>MAE</dt>
            <dd className="measured">{fixed(models.published_paper.mae, 2)}</dd>
            <dt>R&sup2;</dt>
            <dd className="measured">{fixed(models.published_paper.r2, 2)}</dd>
          </dl>
          <Notice tone="warn" title="Not the same test">
            <p>{models.published_paper.caveat}</p>
          </Notice>
        </Panel>
      </div>

      <Panel title="Does this run match the stored result?" source={artefact.file}>
        <p>
          The lab stored its own run of these baselines. This dashboard refits them and compares,
          so a drift in the environment shows rather than hides.
        </p>
        <div className="tablewrap">
          <table>
            <caption>Live refit against the artefact committed in the repository.</caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Matches the stored run</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(artefact.matches_live_run).map(([key, same]) => (
                <tr key={key}>
                  <th scope="row" className="cell-strong">
                    {models.models.find((m) => m.key === key)?.label ?? key}
                  </th>
                  <td>
                    <span className={same ? "verdict verdict--go" : "verdict verdict--no"}>
                      {same ? "identical" : "differs"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {xgboostDiff ? (
          <Notice title="XGBoost differs, and the reason is the library">
            <p>
              Stored: MAE {fixed(xgboostDiff.recorded.mae, 3)}, RMSE{" "}
              {fixed(xgboostDiff.recorded.rmse, 3)}, R&sup2; {fixed(xgboostDiff.recorded.r2, 3)}. This
              machine, running XGBoost {artefact.xgboost_version}: MAE {fixed(xgboostDiff.live.mae, 3)},
              RMSE {fixed(xgboostDiff.live.rmse, 3)}, R&sup2; {fixed(xgboostDiff.live.r2, 3)}. The
              repository pins only <span className="measured">xgboost&gt;=2.0</span>, so a newer
              build changes the fit slightly. The conclusion, a negative R&sup2;, is unchanged.
            </p>
          </Notice>
        ) : null}
        <Notice title="What this split can and cannot show">
          <p>{models.note}</p>
        </Notice>
      </Panel>
    </>
  );
}

function bestBy(models: Payload["models"]["models"], key: "rmse" | "mae") {
  return models.reduce((best, model) => (model[key] < best[key] ? model : best), models[0]);
}
