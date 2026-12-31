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
import { Choice } from "../components/Controls";
import { PageHead, Section, Source, Table, Tip } from "../components/Page";
import { SeasonMiss } from "../components/SeasonMiss";
import { BarScale, SignedBar } from "../components/SignedBars";
import type { ModelResult, Payload } from "../data/types";
import { AXIS, COLOR, monthOf, monthTicks } from "../lib/chart";
import { day, fixed } from "../lib/format";
import type { PageProps } from "../lib/router";
import "./models.css";

export default function Models({ data, params, setParams }: { data: Payload } & PageProps) {
  const { models } = data;
  const { split, points } = models;
  const scored = models.models.filter((m) => !m.baseline);
  const best = lowest(scored, "rmse");
  const chosen = models.models.find((m) => m.key === params.get("model")) ?? best;
  const under = points.filter((point, i) => chosen.predictions[i] < point.actual).length;

  return (
    <>
      <PageHead title="Four models met a season they had never seen">
        <p>
          Each learned from {split.n_train} weeks of {split.train_season[0]}, then predicted {split.n_test} weeks of{" "}
          {split.test_season}, one week ahead.
        </p>
        <p className="aside">
          Inputs: rain, lowest and highest temperature, evening and morning humidity. Target: the share of leaves with
          spots the next week.
        </p>
      </PageHead>

      <Section
        tone="deep"
        title="Predicted against counted"
        intro={
          <p>
            {chosen.label} came in under the count in {under} of {points.length} weeks. The shading is how far off it
            was.
          </p>
        }
      >
        <div className="filters">
          <Choice
            legend="Model"
            value={chosen.key}
            options={models.models.map((m) => ({ value: m.key, label: short(m) }))}
            onChange={(value) => setParams({ model: value })}
          />
          <dl className="score" aria-live="polite">
            <div>
              <dt>MAE</dt>
              <dd>{fixed(chosen.mae, 2)}</dd>
            </div>
            <div>
              <dt>RMSE</dt>
              <dd>{fixed(chosen.rmse, 2)}</dd>
            </div>
            <div>
              <dt>R&sup2;</dt>
              <dd>{fixed(chosen.r2, 2)}</dd>
            </div>
          </dl>
        </div>
        <figure className="figure">
          <ul className="keys">
            <Key kind="line" color={COLOR.disease} label="Counted in 2019" />
            <Key kind="line" color={COLOR.model} label={short(chosen)} />
            <Key kind="line" color={COLOR.context} label="The other models" />
            <Key kind="dash" color={COLOR.axis} label="2018 average, and gradient boosting" />
          </ul>
          <SeasonMiss
            data={data}
            chosen={chosen}
            others={scored.filter((m) => m.key !== chosen.key && m.key !== "hgb_standin")}
          />
        </figure>
      </Section>

      <Section
        title="The scores are close, and all poor"
        intro={
          <p>
            Errors are in percentage points, so lower is better. R&sup2; needs to be above zero to be of any use, and
            none of these is.
          </p>
        }
      >
        <div className="lead scores">
          <Table caption={`Scored on ${split.test_season}, ${split.n_test} weeks`} narrow>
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
                <th scope="col" className="scores__bar" aria-hidden="true">
                  <BarScale low={2} max={1} />
                </th>
              </tr>
            </thead>
            <tbody>
              {models.models.map((model) => (
                <tr key={model.key}>
                  <th scope="row">{model.label}</th>
                  <Score value={model.mae} best={lowest(models.models, "mae").mae} />
                  <Score value={model.rmse} best={lowest(models.models, "rmse").rmse} />
                  <Score value={model.r2} best={Math.max(...models.models.map((m) => m.r2))} />
                  <td className="scores__bar" aria-hidden="true">
                    <SignedBar value={model.r2} low={2} max={1} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="stack">
            <h3>How to read R&sup2;</h3>
            <p>
              One is perfect. Zero is no better than writing down 2019&rsquo;s own average every week. Below zero is
              worse than that.
            </p>
            <p>
              The first row isn&rsquo;t a model at all. It repeats 2018&rsquo;s average, and nothing that learned from
              the weather clearly beats it.
            </p>
            <p className="aside">
              Gradient boosting scored exactly the same as that average. Its default settings want 20 weeks on each side
              of a split, and it was given {split.n_train} in all, so it never split once.
            </p>
          </div>
        </div>
        <Source>
          <code>src/disease/train_baselines.py</code>, run by the exporter
        </Source>
      </Section>

      <Outbreak data={data} />
      <Trust data={data} />
    </>
  );
}

function lowest(models: ModelResult[], key: "mae" | "rmse") {
  return models.reduce((best, m) => (m[key] < best[key] ? m : best), models[0]);
}

function short(model: ModelResult) {
  return model.baseline ? "2018 average" : model.label;
}

function Key({ kind, color, label }: { kind: "line" | "dash"; color: string; label: string }) {
  return (
    <li>
      <span className={`key key--${kind}`} style={{ color }} aria-hidden="true" />
      {label}
    </li>
  );
}

function Score({ value, best }: { value: number; best: number }) {
  return <td className="num">{value === best ? <b>{fixed(value, 3)}</b> : fixed(value, 3)}</td>;
}

/** The classifier that scores a perfect 1.0 because almost every test week was a yes. */
function Outbreak({ data }: { data: Payload }) {
  const { logistic_outbreak: logistic, points, split } = data.models;
  if (!logistic) return null;
  const weeks = points.map((point) => ({
    date: data.weekly.rows.find((r) => r.year === split.test_season && r.week === point.target_week)?.date ?? "",
    counted: point.actual,
  }));
  const over = weeks.filter((week) => week.counted >= logistic.threshold).length;

  return (
    <Section
      tone="tint"
      title="A perfect score that means nothing"
      intro={
        <p>
          A second model only had to say whether a week would reach {fixed(logistic.threshold, 0)}%, the middle of 2018.
          In 2019, {over} of {weeks.length} weeks did.
        </p>
      }
    >
      <div className="outbreak">
        <div className="stack">
          <p className="outbreak__score">{fixed(logistic.pr_auc, 2)}</p>
          <p>
            is its PR-AUC, the best score there is. A model that says yes every week, knowing nothing, scores{" "}
            {fixed(logistic.prevalence_test, 2)}.
          </p>
          <p className="aside">Its Brier score, where zero is best, is {fixed(logistic.brier, 3)}.</p>
        </div>
        <figure className="figure">
          <ul className="keys">
            <li>
              <span className="key key--bar" style={{ color: COLOR.disease }} aria-hidden="true" />
              Reached {fixed(logistic.threshold, 0)}%
            </li>
            <li>
              <span className="key key--bar" style={{ color: COLOR.context }} aria-hidden="true" />
              Stayed under
            </li>
          </ul>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeks} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="16%">
                <CartesianGrid stroke={COLOR.grid} vertical={false} />
                <XAxis
                  {...AXIS}
                  dataKey="date"
                  ticks={monthTicks(weeks.map((w) => w.date))}
                  tickFormatter={monthOf}
                  interval={0}
                />
                <YAxis {...AXIS} width={44} domain={[0, 40]} unit="%" />
                <Tooltip
                  cursor={{ fill: COLOR.grid, fillOpacity: 0.5 }}
                  content={<Tip title={(label) => `Week of ${day(String(label))}`} unit="%" />}
                />
                <Bar dataKey="counted" name="Leaves with spots" isAnimationActive={false}>
                  {weeks.map((week) => (
                    <Cell key={week.date} fill={week.counted >= logistic.threshold ? COLOR.disease : COLOR.context} />
                  ))}
                </Bar>
                <ReferenceLine y={logistic.threshold} stroke="var(--ink)" strokeWidth={2} strokeDasharray="6 5" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </figure>
      </div>
    </Section>
  );
}

function Trust({ data }: { data: Payload }) {
  const { published_paper: paper, recorded_artefact: stored, models } = data.models;
  const drift = stored.differs.xgboost;
  const same = Object.values(stored.matches_live_run).filter(Boolean).length;

  return (
    <Section title="How far to trust these numbers">
      <div className="halves">
        <div className="stack">
          <h3>The published paper scores better, on a different test</h3>
          <dl className="paper">
            <div>
              <dt>RMSE</dt>
              <dd>{fixed(paper.rmse, 2)}</dd>
            </div>
            <div>
              <dt>MAE</dt>
              <dd>{fixed(paper.mae, 2)}</dd>
            </div>
            <div>
              <dt>R&sup2;</dt>
              <dd>{fixed(paper.r2, 2)}</dd>
            </div>
          </dl>
          <p>
            Ranjini and others trained {paper.model} on weeks from the same series they tested it on. No year was held
            back and no second nursery was used, so these scores can&rsquo;t be set beside the ones above.
          </p>
          <Source>
            <code>{paper.source}</code>
          </Source>
        </div>

        <div className="stack">
          <h3>
            {same} of {Object.keys(stored.matches_live_run).length} models match the lab&rsquo;s stored run exactly
          </h3>
          <Table caption="This site refits every model and compares" narrow>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Against the stored run</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(stored.matches_live_run).map(([key, matches]) => (
                <tr key={key}>
                  <th scope="row">{models.find((m) => m.key === key)?.label ?? key}</th>
                  <td>
                    <span className={matches ? "tag" : "tag tag--no"}>{matches ? "Identical" : "Differs"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {drift ? (
            <p>
              XGBoost was stored at RMSE {fixed(drift.recorded.rmse, 3)} and R&sup2; {fixed(drift.recorded.r2, 3)}.
              Version {stored.xgboost_version} gives {fixed(drift.live.rmse, 3)} and {fixed(drift.live.r2, 3)}. The repo
              allows any version from 2.0, and the conclusion is the same.
            </p>
          ) : null}
          <Source>
            <code>{stored.file}</code>
          </Source>
        </div>
      </div>
      <p className="limits">
        One nursery, two seasons, {data.weekly.rows.length} weeks. This isn&rsquo;t independent validation, it
        isn&rsquo;t ready for a paper, and nothing here should run on a farm.
      </p>
    </Section>
  );
}
