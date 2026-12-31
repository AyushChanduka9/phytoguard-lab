import { Section, Source, Table } from "../components/Page";
import { BarScale, SignedBar } from "../components/SignedBars";
import { TracerMap } from "../components/TracerMap";
import type { Payload, Transport as TransportData } from "../data/types";
import { fixed, percent, signed } from "../lib/format";
import "./transport.css";

export default function Transport({ data }: { data: Payload }) {
  const t = data.transport;
  const { ordered_holdout: test } = t;
  const persistence = test.rows.find((r) => r.label === "Station persistence")!;
  const puff = test.rows.find((r) => r.label === "Gaussian puff")!;

  return (
    <>
      <section className="release-map" aria-label="The release, hour by hour">
        <TracerMap transport={t} />
        <div className="release-map__text">
          <h1>Where the gas went</h1>
          <p className="release-map__lede">
            In 1983 an inert gas was released in Ohio and sampled at {t.n_stations} stations. The lab asked its wind
            models to say where it would turn up.
          </p>
          <p className="aside">
            This tests arithmetic about wind. A gas isn&rsquo;t a spore, so nothing here is evidence about crop disease.
          </p>
          <dl>
            <div>
              <dd>{t.n_total}</dd>
              <dt>air samples, taken 1 to {fixed(t.hour_range[1], 0)} hours after the release</dt>
            </div>
            <div>
              <dd>{percent(t.zero_frac, 0)}</dd>
              <dt>of them found no gas at all. The other {t.n_detect} found some</dt>
            </div>
            <div>
              <dd>0</dd>
              <dt>
                runs of HYSPLIT, the standard model. It isn&rsquo;t installed, and the lab won&rsquo;t fake its path
              </dt>
            </div>
          </dl>
          <Source>
            <code>{t.tracer.source_file}</code>, {t.dataset}
          </Source>
        </div>
      </section>

      <Section
        tone="deep"
        title="Repeating the last reading beat the physics"
        intro={
          <p>
            Fitted on hours {fixed(test.train_hour_range[0], 0)} to {fixed(test.train_hour_range[1], 0)}, scored on the{" "}
            {test.n_test} samples after that. Above zero, a model expects more gas where there was more gas.
          </p>
        }
      >
        <div className="lead">
          <div>
            <Table
              caption="Correlation with the measured gas, in logs. FAC2 is the share of detections within a factor of two."
              narrow
            >
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col" className="num">
                    RMSE, log
                  </th>
                  <th scope="col" className="num">
                    FAC2
                  </th>
                  <th scope="col" className="signed__column" aria-hidden="true">
                    <BarScale max={0.4} />
                  </th>
                  <th scope="col" className="num">
                    Correlation
                  </th>
                </tr>
              </thead>
              <tbody>
                {test.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td className="num">{cell(row.rmse_log)}</td>
                    <td className="num">{cell(row.fac2_detects)}</td>
                    <td className="signed__column" aria-hidden="true">
                      <SignedBar value={row.correlation_log} max={0.4} />
                    </td>
                    <td className="num">
                      {row === persistence ? <b>{cell(row.correlation_log)}</b> : cell(row.correlation_log)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          <div className="stack">
            <p>
              Station persistence knows no physics. It repeats each station&rsquo;s last reading, and it lands within a
              factor of two on {percent(persistence.fac2_detects ?? 0)} of detections. The puff manages{" "}
              {percent(puff.fac2_detects ?? 0)}.
            </p>
            <p className="aside">
              The puff does have the lowest RMSE. That alone isn&rsquo;t skill: the lab&rsquo;s test also asks for a
              positive correlation, and the puff&rsquo;s is negative.
            </p>
          </div>
        </div>
        <Source>
          <code>research/transport/captex_failure_diagnosis.json</code>
        </Source>
      </Section>

      <RealWinds transport={t} />

      <Section
        tone="tint"
        title="Change the split, change the sign"
        intro={
          <p>
            The puff&rsquo;s correlation on the same samples, held out three ways. A result that turns on the split
            isn&rsquo;t skill, so the lab reports all three.
          </p>
        }
      >
        <dl className="splits">
          {t.splits.map((split) => (
            <div key={split.key}>
              <dt>{SPLIT_NAME[split.key] ?? split.label}</dt>
              <dd className="splits__value">{signed(split.puff_correlation, 2)}</dd>
              <dd>
                <SignedBar value={split.puff_correlation} max={0.4} />
              </dd>
              <dd className="splits__note">
                Within a factor of two on {percent(split.puff_fac2 ?? 0, 1)} of detections
              </dd>
            </div>
          ))}
        </dl>
        <Source>
          <code>research/transport/captex_failure_diagnosis.md</code>
        </Source>
      </Section>

      <Section title="Why it fails">
        <ul className="reasons">
          {t.failure_mechanisms.map((key) => {
            const reason = REASON[key];
            return (
              <li key={key}>
                <h3>{reason?.[0] ?? key.replace(/_/g, " ")}</h3>
                {reason ? <p>{reason[1]}</p> : null}
              </li>
            );
          })}
        </ul>
        <div className="wind-note">
          <h3>What this page can&rsquo;t be used for</h3>
          <p>
            Transport and disease evidence stay apart until a source, a pathogen, a place and a time all line up. This
            release can&rsquo;t stand in for spores reaching a coffee nursery, and no number here belongs in a sentence
            about infection.
          </p>
        </div>
        <p className="source hash">
          Checked against <code>captex2_meas.txt</code>, sha256 <code>{t.sha256}</code>. HYSPLIT status on record:{" "}
          <code>{t.hysplit}</code>.
        </p>
      </Section>
    </>
  );
}

const SPLIT_NAME: Record<string, string> = {
  ordered_70_30: "Holding out the latest hours",
  spatial_station_70_30: "Holding out some stations",
  west_train_east_test: "Holding out the eastern half",
};

/** Plain wording for the four mechanisms src/transport/captex_diagnosis.py records. */
const REASON: Record<string, [string, string]> = {
  ordered_70_30_is_mostly_early_vs_late_hours_not_a_spatial_holdout: [
    "It learns early and is tested late",
    "The first hours teach it, and the test is the far end of the trip, where small errors have had longest to grow.",
  ],
  nearly_half_zeros_and_log_pearson_mixes_detects_with_non_detects: [
    "Half the samples are empty",
    "Nearly half found nothing, and the score mixes those with the stations that did.",
  ],
  single_constant_bearing_and_speed_no_meteorology: [
    "It has one direction and one speed",
    "Sixty degrees at twenty kilometres an hour, from release to finish, with no weather in it.",
  ],
  puff_and_wind_vector_cannot_turn_with_synoptic_flow: [
    "It can\u2019t turn",
    "When the large-scale wind swung east, the gas went with it. Neither model can follow.",
  ],
};

function cell(value: number | null) {
  return value === null ? "none" : fixed(value, 3);
}

/* --- three arrows on a compass ------------------------------------------------- */

const FULL = 150;
const FASTEST = 20;

function RealWinds({ transport: t }: { transport: TransportData }) {
  const last = t.tracer.times.filter((time) => time.centre_km).at(-1)!;
  const [east, north] = last.centre_km!;
  const gas = {
    bearing: ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360,
    speed: Math.hypot(east, north) / last.hours,
  };
  const fixedWind = t.meteo.rows.find((r) => r.label === "Constant 60\u00b0 puff")!;
  const realWind = t.meteo.rows.find((r) => r.label === "ERA5 time-varying puff")!;
  const arrows = [
    { key: "model", name: "Fitted puff", bearing: t.puff_fit.bearing_deg, speed: t.puff_fit.speed_kmh },
    {
      key: "weather",
      name: "ERA5 wind",
      bearing: t.meteo.mean_era5_bearing_holdout_deg,
      speed: t.meteo.mean_era5_speed_holdout_kmh,
    },
    { key: "tracer", name: "Measured gas", bearing: gas.bearing, speed: gas.speed },
  ];

  return (
    <Section
      title="Real winds didn&rsquo;t rescue it"
      intro={
        <p>
          The lab then steered the puff with ERA5, a record of past winds. The correlation got less bad, but the log
          error rose from {fixed(fixedWind.rmse_log, 2)} to {fixed(realWind.rmse_log, 2)}.
        </p>
      }
    >
      <div className="halves winds">
        <figure className="figure">
          <svg
            className="compass"
            viewBox="-196 -190 500 384"
            role="img"
            aria-label={arrows
              .map(
                (a) => `${a.name}: towards ${Math.round(a.bearing)} degrees at ${fixed(a.speed, 0)} kilometres an hour`,
              )
              .join(". ")}
          >
            <circle className="compass__ring" r={FULL} />
            <circle className="compass__ring" r={FULL / 2} />
            <text className="compass__pole" y={-FULL - 12}>
              N
            </text>
            <text className="compass__pole" y={FULL + 26}>
              S
            </text>
            <text className="compass__pole" x={-FULL - 18} y={6}>
              W
            </text>
            {[FASTEST / 2, FASTEST].map((speed) => {
              const at = ((speed / FASTEST) * FULL) / Math.SQRT2;
              return (
                <text key={speed} className="compass__speed" x={-at} y={at + 5}>
                  {speed} km/h
                </text>
              );
            })}
            {arrows.map((arrow) => {
              const reach = (arrow.speed / FASTEST) * FULL;
              const turn = (arrow.bearing * Math.PI) / 180;
              const x = reach * Math.sin(turn);
              const y = -reach * Math.cos(turn);
              return (
                <g key={arrow.key} className="compass__arrow" data-kind={arrow.key}>
                  <g transform={`rotate(${arrow.bearing})`}>
                    <line y1={0} y2={-reach + 10} />
                    <path d={`M0 ${-reach}l-9 18h18Z`} />
                  </g>
                  <text
                    x={x + (x < 0 ? -10 : 12)}
                    y={y + (arrow.key === "tracer" ? 22 : -4)}
                    textAnchor={x < 0 ? "end" : "start"}
                  >
                    {arrow.name}
                  </text>
                </g>
              );
            })}
            <circle className="compass__hub" r={5} />
          </svg>
          <figcaption>
            Direction is where the air was heading, length is speed. ERA5 is the average at the release point over the
            test hours. The gas arrow runs to its centre at {last.hours} hours.
          </figcaption>
        </figure>
        <Table caption="The puff and corridor, with fixed and real winds" narrow>
          <thead>
            <tr>
              <th scope="col">Variant</th>
              <th scope="col" className="num">
                Correlation
              </th>
              <th scope="col" className="num">
                RMSE, log
              </th>
              <th scope="col" className="num">
                FAC2
              </th>
            </tr>
          </thead>
          <tbody>
            {t.meteo.rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td className="num">{cell(row.correlation_log)}</td>
                <td className="num">{cell(row.rmse_log)}</td>
                <td className="num">{cell(row.fac2_detects)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <Source>
        <code>research/transport/captex_meteo_baseline.json</code>
      </Source>
    </Section>
  );
}
