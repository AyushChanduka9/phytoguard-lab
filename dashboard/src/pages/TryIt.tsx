import { useEffect, useMemo, useRef } from "react";
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { Slider } from "../components/Controls";
import { FlatLeaves } from "../components/LeafMark";
import { Section, Source, Table } from "../components/Page";
import { BarScale, SignedBar } from "../components/SignedBars";
import type { Payload, WeekRow } from "../data/types";
import { AXIS, COLOR } from "../lib/chart";
import { clamp, day, fixed, signed } from "../lib/format";
import { contributions, defaultValues, predictIncidence } from "../lib/predict";
import type { PageProps } from "../lib/router";
import { pearson } from "../lib/weather";
import { useLeafStage } from "../scene/useLeafStage";
import "./try.css";

const NAME: Record<string, string> = {
  rainfall: "Rain",
  tmin: "Night low",
  tmax: "Day high",
  rh_min: "Evening humidity",
  rh_max: "Morning humidity",
};

/** The model's names for the readings in Table S1. */
function asInputs(row: WeekRow): Record<string, number> {
  return { rainfall: row.rainfall, tmin: row.tmin, tmax: row.tmax, rh_min: row.rh_evening, rh_max: row.rh_morning };
}

export default function TryIt({ data, params, setParams }: { data: Payload } & PageProps) {
  const { models, weekly } = data;
  const model = models.linear_model;
  const scores = models.models.find((m) => m.key === "linear_regression")!;

  const typical = defaultValues(model);
  const values: Record<string, number> = {};
  for (const input of model.inputs) {
    // An absent parameter means the median week. Number(null) would read as zero.
    const raw = params.get(input.key);
    const parsed = raw ? Number(raw) : Number.NaN;
    values[input.key] = Number.isFinite(parsed) ? clamp(parsed, input.min, input.max) : typical[input.key];
  }
  const prediction = predictIncidence(model, values);
  const parts = contributions(model, values);
  const reach = furthestPush(model);

  const counts = weekly.rows.map((r) => r.incidence);
  const fewest = Math.min(...counts);
  const most = Math.max(...counts);
  const outside = prediction < fewest || prediction > most;

  const wettest = weekly.rows.reduce((top, row) => (row.rainfall > top.rainfall ? row : top), weekly.rows[0]);
  const after = weekly.rows.find((r) => r.year === wettest.year && r.week === wettest.week + 1);
  const wettestInputs = asInputs(wettest);
  const isWettest = model.inputs.every((input) => Math.abs(values[input.key] - wettestInputs[input.key]) < 0.05);

  const stageBox = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const { stage, failed, grid } = useLeafStage(stageBox, table);

  useEffect(() => {
    stage?.setRainOver(true);
    stage?.setProgress(1);
  }, [stage]);

  useEffect(() => {
    stage?.setTargets({ count: clamp(prediction, 0, 100), severity: 6, rain: values.rainfall });
  }, [stage, prediction, values.rainfall]);

  const spotted = Math.round(clamp(prediction, 0, 100));

  return (
    <>
      <div className="try">
        <div className="wrap try__grid">
          <header className="try__intro">
            <h1>Set the weather</h1>
            <p>The lab&rsquo;s straight-line model answers with next week&rsquo;s leaf spot, on a hundred leaves.</p>
            <p className="try__warning">
              <span className="tag tag--no">Exploratory</span> It was fitted to {models.split.n_train} weeks at one nursery. It
              isn&rsquo;t a forecast, and it isn&rsquo;t advice.
            </p>
          </header>

          <div className="try__result">
            <div
              className={stage ? "try__scene is-ready" : "try__scene"}
              ref={stageBox}
              role="img"
              aria-label={`One hundred coffee leaves. ${spotted} of them have spots.`}
            />
            <div className="try__reading">
              <p className="try__value" role="status">
                {fixed(prediction, 1)}
                <span>%</span>
              </p>
              <p className="try__meaning">
                of leaves with spots, one week later. On 2019 this model was typically {fixed(scores.rmse, 1)} points off.
              </p>
              {isWettest && after ? (
                <p className="try__check">
                  This was the week of {day(wettest.date)}. A week later the nursery counted {fixed(after.incidence, 1)}%.
                </p>
              ) : null}
              {outside ? (
                <p className="try__check">
                  The nursery never counted a week like this. Its record runs from {fixed(fewest, 1)}% to {fixed(most, 1)}%, so
                  don&rsquo;t believe the line out here.
                </p>
              ) : null}
            </div>
            <div className="try__table" ref={table}>
              {failed ? <FlatLeaves count={prediction} {...grid} /> : null}
            </div>
          </div>

          <form className="try__panel" onSubmit={(event) => event.preventDefault()}>
            <h2>This week&rsquo;s weather</h2>
            {model.inputs.map((input) => (
              <Slider
                key={input.key}
                label={NAME[input.key] ?? input.label}
                unit={input.unit}
                value={values[input.key]}
                min={input.min}
                max={input.max}
                step={input.step}
                onChange={(value) => setParams({ [input.key]: String(value) })}
              />
            ))}
            <div className="actions">
              <button
                type="button"
                className="button button--plain"
                onClick={() => setParams(Object.fromEntries(model.inputs.map((input) => [input.key, null])))}
              >
                A typical week
              </button>
              <button
                type="button"
                className="button button--plain"
                onClick={() =>
                  setParams(Object.fromEntries(Object.entries(wettestInputs).map(([key, value]) => [key, String(value)])))
                }
              >
                The wettest week
              </button>
            </div>
          </form>
        </div>
      </div>

      <Section
        title="Where the number comes from"
        intro={
          <p>
            The model starts at {fixed(model.intercept, 1)}%, its average for 2018. Each reading then pushes the answer up or
            down.
          </p>
        }
      >
        <div className="bartable" data-tone="weather">
          <Table caption="What each reading adds, in percentage points. Coefficients are per standard deviation." narrow>
            <thead>
              <tr>
                <th scope="col">Reading</th>
                <th scope="col" className="num bartable__wide">
                  Your week
                </th>
                <th scope="col" className="num bartable__wide">
                  Coefficient
                </th>
                <th scope="col" className="bartable__bar" aria-hidden="true">
                  <BarScale max={reach} />
                </th>
                <th scope="col" className="num">
                  Adds
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">2018 average</th>
                <td className="bartable__wide" />
                <td className="bartable__wide" />
                <td className="bartable__bar" />
                <td className="num">{fixed(model.intercept, 2)}</td>
              </tr>
              {parts.map(({ feature, value }, i) => {
                const reading = `${fixed(values[feature], 1)}${unitOf(model, feature)}`;
                const coefficient = signed(model.coef[i], 3);
                return (
                  <tr key={feature}>
                    <th scope="row">
                      {NAME[feature] ?? feature}
                      <span className="bartable__fold">
                        {reading}, coef. {coefficient}
                      </span>
                    </th>
                    <td className="num bartable__wide">{reading}</td>
                    <td className="num bartable__wide">{coefficient}</td>
                    <td className="bartable__bar" aria-hidden="true">
                      <SignedBar value={value} max={reach} />
                    </td>
                    <td className="num">{signed(value, 2)}</td>
                  </tr>
                );
              })}
              <tr className="total">
                <th scope="row">Prediction</th>
                <td className="bartable__wide" />
                <td className="bartable__wide" />
                <td className="bartable__bar" />
                <td className="num">{fixed(prediction, 2)}%</td>
              </tr>
            </tbody>
          </Table>
        </div>
        <Source>
          <code>src/disease/train_baselines.py</code>, the same scaler and coefficients
        </Source>
      </Section>

      <RainPuzzle data={data} />
    </>
  );
}

type LinearModel = Payload["models"]["linear_model"];

function unitOf(model: LinearModel, feature: string) {
  const unit = model.inputs.find((input) => input.key === feature)?.unit ?? "";
  return unit === "%" ? unit : ` ${unit}`;
}

/** The largest push any slider can give, rounded up, so the bars keep one scale while they move. */
function furthestPush(model: LinearModel) {
  const ends = model.inputs.flatMap((input) =>
    [input.min, input.max].flatMap((value) => contributions(model, { [input.key]: value })),
  );
  return Math.ceil(Math.max(...ends.map((part) => Math.abs(part.value))));
}

/** Why the fitted line takes points away for rain, when the wet weeks were the spotted ones. */
function RainPuzzle({ data }: { data: Payload }) {
  const { linear_model: model, split } = data.models;
  const season = split.train_season[0];
  const weeks = useMemo(
    () => data.weekly.rows.filter((r) => r.year === season).slice(0, split.n_train),
    [data, season, split.n_train],
  );
  const together = pearson(
    weeks.map((r) => r.rainfall),
    weeks.map((r) => r.rh_evening),
  );
  const at = model.features.indexOf("rainfall");

  return (
    <Section tone="tint" title="More rain, fewer spots?">
      <div className="puzzle">
        <div className="stack">
          <p>
            Push the rain slider up and the answer falls: {signed(model.coef[at], 2)} points for every{" "}
            {fixed(model.scale[at], 0)} mm. Yet the wet weeks were the spotted ones, with a correlation of{" "}
            {signed(data.weekly.pearson_with_incidence.rainfall, 2)}.
          </p>
          <p>
            In {season} rain and evening humidity rose together. The line gave humidity the credit and left rain with a small
            minus. {split.n_train} weeks can&rsquo;t tell the two apart, so the sign isn&rsquo;t a finding.
          </p>
        </div>
        <figure className="figure">
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 24, bottom: 28, left: 4 }}>
                <CartesianGrid stroke={COLOR.grid} />
                <XAxis
                  {...AXIS}
                  type="number"
                  dataKey="rh_evening"
                  domain={[60, 100]}
                  ticks={[60, 70, 80, 90, 100]}
                  unit="%"
                  label={{ value: "Evening humidity", position: "insideBottom", offset: -18, fill: COLOR.axis, fontSize: 13 }}
                />
                <YAxis {...AXIS} type="number" dataKey="rainfall" domain={[0, 600]} ticks={[0, 200, 400, 600]} width={44} />
                <Tooltip cursor={false} content={<WeatherTip />} />
                <Scatter data={weeks} fill={COLOR.weather} isAnimationActive={false} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <figcaption>
            Each dot is one of the {weeks.length} weeks the model learned from, with rain in mm going up. Correlation{" "}
            {signed(together, 2)}.
          </figcaption>
        </figure>
      </div>
    </Section>
  );
}

function WeatherTip({ active, payload }: { active?: boolean; payload?: readonly { payload?: WeekRow }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="tip">
      <p>Week of {day(row.date)}</p>
      <p>
        Rain<b>{fixed(row.rainfall, 1)} mm</b>
      </p>
      <p>
        Evening humidity<b>{fixed(row.rh_evening, 1)}%</b>
      </p>
    </div>
  );
}
