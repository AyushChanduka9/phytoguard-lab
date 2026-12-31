import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { SignedBars } from "../components/SignedBars";
import type { Payload } from "../data/types";
import { day, fixed, signed } from "../lib/format";
import { hrefFor } from "../lib/router";
import type { PageId } from "../lib/router";
import { READINGS } from "../lib/weather";
import {
  CardPreview,
  DiseasePreview,
  ModelsPreview,
  OverviewPreview,
  TransportPreview,
  TryPreview,
} from "./Previews";
import { Story } from "./Story";
import "./landing.css";

const WeekScatter = lazy(() => import("../components/WeekScatter").then((m) => ({ default: m.WeekScatter })));
const SeasonMiss = lazy(() => import("../components/SeasonMiss").then((m) => ({ default: m.SeasonMiss })));
const SeasonKeys = lazy(() => import("../components/WeekScatter").then((m) => ({ default: m.SeasonKeys })));
const TracerMap = lazy(() => import("../components/TracerMap").then((m) => ({ default: m.TracerMap })));

const PLAIN_CHANGES = [
  "More seasons or nurseries, counted the same way.",
  "Tests that only predict forward in time (already coded).",
  "A check at a nursery the models never saw.",
];

export default function Landing({ data }: { data: Payload }) {
  const { weekly, models, transport, status } = data;
  const links = READINGS.map(({ key, label }) => {
    const r = weekly.pearson_with_incidence[key];
    return { name: label, value: r, text: signed(r, 2) };
  }).sort((a, b) => b.value - a.value);

  const trees = models.models.find((m) => m.key === "random_forest")!;
  const repeat = models.models.find((m) => m.baseline)!;
  const verdict = status.gate_outcomes[0];

  const last = transport.tracer.times.filter((t) => t.centre_km).at(-1)!;
  const angle = (transport.puff_fit.bearing_deg * Math.PI) / 180;
  const reach = transport.puff_fit.speed_kmh * last.hours;
  const drift = Math.round(
    Math.hypot(last.centre_km![0] - reach * Math.sin(angle), last.centre_km![1] - reach * Math.cos(angle)),
  );

  return (
    <>
      <Story data={data} />

      <section className="promise">
        <div className="wrap promise__grid">
          <div className="promise__text">
            <h2>Wet weeks were spotted weeks.</h2>
            <p>
              That&rsquo;s why weather looked promising. Over {weekly.rows.length} weeks, rain and leaf spot rose
              together, and so did damp air.
            </p>
            <SignedBars
              label="How closely each reading moved with leaf spot, from minus one to one"
              rows={links}
              max={1}
              tone="weather"
            />
            <p className="aside">Correlation with leaf spot. Two seasons at one nursery, so treat it as a hint.</p>
          </div>
          <Suspense fallback={<div className="chart chart--square" />}>
            <figure className="figure">
              <SeasonKeys />
              <WeekScatter rows={weekly.rows} reading={READINGS[0]} />
            </figure>
          </Suspense>
        </div>
      </section>

      <section className="miss on-deep">
        <div className="wrap">
          <div className="miss__head">
            <h2>The models kept predicting 2018.</h2>
            <p>
              They learned from a season that averaged {Math.round(weekly.by_year["2018"].incidence_mean)} spotted leaves
              in a hundred. The next one averaged {Math.round(weekly.by_year["2019"].incidence_mean)}.
            </p>
          </div>
          <ul className="keys">
            <li>
              <span className="key key--line" style={{ color: "var(--chart-disease)" }} aria-hidden="true" />
              Counted in 2019
            </li>
            <li>
              <span className="key key--line" style={{ color: "var(--chart-model)" }} aria-hidden="true" />
              Random forest
            </li>
            <li>
              <span className="key key--line" style={{ color: "var(--chart-context)" }} aria-hidden="true" />
              Linear and XGBoost
            </li>
            <li>
              <span className="key key--dash" style={{ color: "var(--chart-axis)" }} aria-hidden="true" />
              2018 average
            </li>
          </ul>
          <Suspense fallback={<div className="chart chart--wide" />}>
            <SeasonMiss
              data={data}
              chosen={trees}
              others={models.models.filter((m) => m.key === "linear_regression" || m.key === "xgboost")}
            />
          </Suspense>
          <dl className="versus">
            <div>
              <dd>{fixed(trees.mae, 1)}</dd>
              <dt>points off on average, for the random forest</dt>
            </div>
            <div>
              <dd>{fixed(repeat.mae, 1)}</dd>
              <dt>points off if you just repeat 2018&rsquo;s average every week</dt>
            </div>
          </dl>
          <a className="button button--deep" href={hrefFor("models")}>
            Compare all four models
          </a>
        </div>
      </section>

      <section className="wind">
        <div className="wrap wind__grid">
          <div className="wind__text">
            <h2>The wind model flew straight. The gas didn&rsquo;t.</h2>
            <p>
              The lab tested it on a gas released in Ohio in 1983. After {last.hours} hours it was {drift} km off.
            </p>
            <p className="aside">An inert gas says nothing about crop disease.</p>
            <a className="button button--plain" href={hrefFor("transport")}>
              See the wind test
            </a>
          </div>
          <Suspense fallback={<div className="tracer" />}>
            <TracerMap transport={transport} />
          </Suspense>
        </div>
      </section>

      <section className="verdict-section">
        <div className="wrap verdict-section__grid">
          <h2>So the lab&rsquo;s own answer is</h2>
          <p className="verdict-section__word">{verdict.decision}</p>
          <div className="verdict-section__text">
            <p>
              That is its call on publishing any disease forecast, as of {day(status.gate_date.slice(0, 10))}. Three things would
              change it.
            </p>
            <ol className="changes">
              {PLAIN_CHANGES.map((change) => (
                <li key={change}>{change}</li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="index">
        <div className="wrap">
          <h2>Check it yourself</h2>
          <ul>
            <Row page="overview" name="Overview" text="The question, the sites, the progress." preview={<OverviewPreview data={data} />} />
            <Row page="disease" name="Disease and weather" text="Every week counted, against the weather." preview={<DiseasePreview data={data} />} />
            <Row page="models" name="Models" text="Four models, scored on an unseen season." preview={<ModelsPreview data={data} />} />
            <Row page="try" name="Try it" text="Set the weather, watch a hundred leaves." preview={<TryPreview data={data} />} />
            <Row page="transport" name="Transport" text="The 1983 gas release, hour by hour." preview={<TransportPreview data={data} />} />
            <Row page="card" name="Farmer card" text="What a grower would be told." preview={<CardPreview />} />
          </ul>
        </div>
      </section>
    </>
  );
}

function Row({ page, name, text, preview }: { page: PageId; name: string; text: string; preview: ReactNode }) {
  return (
    <li>
      <a className="index__row" href={hrefFor(page)}>
        <span className="index__name">{name}</span>
        <span className="index__text">{text}</span>
        {preview}
      </a>
    </li>
  );
}
