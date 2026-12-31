import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartFrame, ChartTooltip } from "../components/Charts";
import { Slider } from "../components/Controls";
import { Notice, Panel, Stat } from "../components/Panel";
import type { Payload } from "../data/types";
import { AXIS, useChartColors } from "../lib/chart";
import { fixed, signed } from "../lib/format";
import { contributions, defaultValues, predictIncidence } from "../lib/predict";

export function TryIt({
  data,
  params,
  setParams,
}: {
  data: Payload;
  params: URLSearchParams;
  setParams: (next: Record<string, string | null>) => void;
}) {
  const colors = useChartColors();
  const { models, weekly } = data;
  const model = models.linear_model;
  const linear = models.models.find((m) => m.key === "linear_regression");

  const defaults = defaultValues(model);
  const values: Record<string, number> = {};
  for (const input of model.inputs) {
    // An absent parameter means "use the median week"; Number(null) would read as zero.
    const raw = params.get(input.key);
    const parsed = raw === null || raw === "" ? Number.NaN : Number(raw);
    values[input.key] = Number.isFinite(parsed)
      ? Math.min(input.max, Math.max(input.min, parsed))
      : defaults[input.key];
  }

  const prediction = predictIncidence(model, values);
  const parts = contributions(model, values);
  const rmse = linear?.rmse ?? 0;

  const observed = weekly.rows.map((r) => r.incidence);
  const observedMin = Math.min(...observed);
  const observedMax = Math.max(...observed);
  const outsideObserved = prediction < observedMin || prediction > observedMax;

  const bars = parts
    .map((part) => ({
      feature: model.inputs.find((i) => i.key === part.feature)?.label ?? part.feature,
      value: Number(part.value.toFixed(3)),
    }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));

  return (
    <>
      <div className="pagehead">
        <h1>Move the weather and watch the fitted line</h1>
        <p className="lead">
          This is the linear regression that{" "}
          <span className="measured">src/disease/train_baselines.py</span> fits on the 2018 rows:
          the same scaler and the same coefficients, applied here in the browser. It is an
          illustration of a fitted line, not a forecast for any field.
        </p>
      </div>

      <Notice tone="warn" title="Exploratory. Not a forecast, and not advice.">
        <p>
          On the 2019 holdout this model scores RMSE {fixed(rmse, 2)} percentage points with an
          R&sup2; of {fixed(linear?.r2 ?? 0, 2)}, which is worse than predicting the season mean.
          Any number it prints carries at least that much error. Nothing here establishes that a
          pathogen is present, and nothing here supports spraying anything.
        </p>
      </Notice>

      <div className="split">
        <Panel title="A week of weather" source="src/disease/train_baselines.py">
          <p>
            Each slider is bounded by the smallest and largest value in Table S1, so the model is
            never asked about weather it has not seen.
          </p>
          {model.inputs.map((input) => (
            <Slider
              key={input.key}
              label={input.label}
              unit={input.unit}
              value={values[input.key]}
              min={input.min}
              max={input.max}
              step={input.step}
              onChange={(value) => setParams({ [input.key]: String(value) })}
              helper={`Observed ${input.min} to ${input.max}${input.unit}. Median ${input.median}.`}
            />
          ))}
          <p>
            <button
              type="button"
              className="btn"
              onClick={() =>
                setParams(Object.fromEntries(model.inputs.map((input) => [input.key, null])))
              }
            >
              Reset to the median week
            </button>
          </p>
        </Panel>

        <div style={{ display: "grid", gap: "var(--space-md)", alignContent: "start" }}>
          <Panel title="Predicted incidence, one week ahead">
            <span className="reading reading--lead reading--instrument">
              {fixed(prediction, 1)}
              <span className="reading__unit">% of leaves</span>
            </span>
            <p>
              Give or take {fixed(rmse, 1)} points, which is this model&rsquo;s root mean squared
              error on the season it was tested against.
            </p>
            <dl className="dl">
              <dt>Fitted on</dt>
              <dd>2018, n = {models.split.n_train}</dd>
              <dt>Observed range</dt>
              <dd className="measured">
                {fixed(observedMin, 2)} to {fixed(observedMax, 2)}%
              </dd>
              <dt>Evidence level</dt>
              <dd>Environmental suitability</dd>
            </dl>
            {outsideObserved ? (
              <Notice tone="warn">
                <p>
                  This prediction falls outside every incidence ever recorded in the table. The
                  linear model will keep extrapolating; the nursery did not.
                </p>
              </Notice>
            ) : null}
          </Panel>

          <div className="stats">
            <Stat
              label="2018 mean incidence"
              value={fixed(weekly.by_year["2018"].incidence_mean, 2)}
              unit="%"
            />
            <Stat
              label="2019 mean incidence"
              value={fixed(weekly.by_year["2019"].incidence_mean, 2)}
              unit="%"
              tone="field"
            />
          </div>
        </div>
      </div>

      <Panel title="What moved the number" flush source="src/disease/metrics.py">
        <p style={{ paddingInline: "var(--space-sm)" }}>
          A linear model can be taken apart exactly. Each bar is one feature&rsquo;s contribution in
          percentage points, away from the {fixed(model.intercept, 1)} percent the model predicts
          for an average 2018 week.
        </p>
        <ChartFrame
          height={240}
          caption="Positive bars push the prediction up, negative bars pull it down. The bars and the intercept sum to the prediction above."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={bars}
              layout="vertical"
              margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
            >
              <CartesianGrid stroke={colors.grid} horizontal={false} />
              <XAxis {...AXIS} type="number" stroke={colors.axis} unit="pts" />
              <YAxis
                {...AXIS}
                type="category"
                dataKey="feature"
                stroke={colors.axis}
                width={150}
              />
              <Tooltip
                cursor={{ fill: colors.grid, fillOpacity: 0.35 }}
                content={<ChartTooltip unit=" pts" places={2} />}
              />
              <ReferenceLine x={0} stroke={colors.axis} />
              <Bar dataKey="value" name="Contribution" maxBarSize={18} isAnimationActive={false}>
                {bars.map((bar) => (
                  <Cell
                    key={bar.feature}
                    fill={bar.value >= 0 ? colors.instrument : colors.context}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <div className="tablewrap" style={{ paddingInline: "var(--space-sm)" }}>
          <table>
            <caption>The fitted coefficients, on standardised features.</caption>
            <thead>
              <tr>
                <th scope="col">Feature</th>
                <th scope="col" className="num">
                  Coefficient
                </th>
                <th scope="col" className="num">
                  Your value
                </th>
                <th scope="col" className="num">
                  Contribution
                </th>
              </tr>
            </thead>
            <tbody>
              {model.inputs.map((input) => {
                const index = model.features.indexOf(input.key);
                const part = parts.find((p) => p.feature === input.key);
                return (
                  <tr key={input.key}>
                    <th scope="row" className="cell-strong">
                      {input.label}
                    </th>
                    <td className="num">{signed(model.coef[index], 3)}</td>
                    <td className="num">
                      {fixed(values[input.key], 1)}
                      {input.unit}
                    </td>
                    <td className="num">{signed(part?.value ?? 0, 2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
