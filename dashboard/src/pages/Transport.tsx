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
import { Notice, Panel, Stat } from "../components/Panel";
import type { Payload } from "../data/types";
import { AXIS, useChartColors } from "../lib/chart";
import { fixed, percent, tidy } from "../lib/format";

export function Transport({ data }: { data: Payload }) {
  const colors = useChartColors();
  const t = data.transport;
  const puff = t.ordered_holdout.rows.find((r) => r.label === "Gaussian puff");
  const persistence = t.ordered_holdout.rows.find((r) => r.label === "Station persistence");

  const bars = t.ordered_holdout.rows
    .filter((r) => r.correlation_log !== null)
    .map((r) => ({ label: r.label, value: tidy(r.correlation_log, 3) ?? 0 }));

  return (
    <>
      <div className="pagehead">
        <h1>The transport baseline, and how it fails</h1>
        <p className="lead">
          {t.dataset}: {t.n_total} tracer samples at {t.n_stations} stations in eastern North
          America, 1983. The lab reproduced the published puff proxy on this archive and recorded
          where it breaks.
        </p>
      </div>

      <Notice tone="warn" title="An inert tracer, not a pathogen">
        <p>
          CAPTEX released perfluorocarbon gas. It tests transport arithmetic, nothing biological.
          Skill here would not be skill at predicting crop disease, and failure here is not evidence
          about coffee. HYSPLIT is recorded as{" "}
          <span className="measured">{t.hysplit}</span>: the stub refuses to invent trajectories.
        </p>
      </Notice>

      <div className="stats">
        <Stat
          label="Puff correlation"
          value={fixed(puff?.correlation_log, 3)}
          tone="bad"
          note="Log-space Pearson on the ordered holdout. The skill gate needs this above zero."
        />
        <Stat
          label="Puff FAC2"
          value={fixed(puff?.fac2_detects, 3)}
          tone="bad"
          note={`Fraction of detections within a factor of two. Station persistence reaches ${fixed(persistence?.fac2_detects, 2)}.`}
        />
        <Stat
          label="Samples that are zero"
          value={percent(t.zero_frac, 1)}
          note={`${t.n_detect} of ${t.n_total} samples detected anything at all.`}
        />
        <Stat
          label="Hours after release"
          value={`${t.hour_range[0]}\u2013${t.hour_range[1]}`}
          note="The holdout is the far field: later hours, not a separate place."
        />
      </div>

      <Panel title="Every baseline on the ordered holdout" flush source="research/transport/captex_failure_diagnosis.json">
        <p style={{ paddingInline: "var(--space-sm)" }}>
          Fitted on hours {t.ordered_holdout.train_hour_range[0]} to{" "}
          {t.ordered_holdout.train_hour_range[1]} (n = {t.ordered_holdout.n_train}), scored on hours{" "}
          {t.ordered_holdout.test_hour_range[0]} to {t.ordered_holdout.test_hour_range[1]} (n ={" "}
          {t.ordered_holdout.n_test}).
        </p>
        <ChartFrame
          height={260}
          caption="Log-space correlation. Both physical models sit below zero, while a baseline that simply repeats each station's last reading sits above it."
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bars} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }}>
              <CartesianGrid stroke={colors.grid} horizontal={false} />
              <XAxis {...AXIS} type="number" stroke={colors.axis} domain={[-0.4, 0.2]} />
              <YAxis {...AXIS} type="category" dataKey="label" stroke={colors.axis} width={150} />
              <Tooltip
                cursor={{ fill: colors.grid, fillOpacity: 0.35 }}
                content={<ChartTooltip places={3} />}
              />
              <ReferenceLine x={0} stroke={colors.axis} />
              <Bar dataKey="value" name="Log correlation" maxBarSize={18} isAnimationActive={false}>
                {bars.map((bar) => (
                  <Cell key={bar.label} fill={bar.value >= 0 ? colors.instrument : colors.bad} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
        <div className="tablewrap" style={{ paddingInline: "var(--space-sm)" }}>
          <table>
            <caption>
              Zero baseline RMSE is {fixed(t.zero_baseline_rmse_log, 3)}. A lower RMSE alone is not
              skill: the gate also needs a positive correlation.
            </caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col" className="num">
                  Log correlation
                </th>
                <th scope="col" className="num">
                  RMSE log
                </th>
                <th scope="col" className="num">
                  FAC2
                </th>
              </tr>
            </thead>
            <tbody>
              {t.ordered_holdout.rows.map((row) => (
                <tr key={row.label} data-current={row.label === "Gaussian puff"}>
                  <th scope="row" className="cell-strong">
                    {row.label}
                  </th>
                  <td className="num">{cell(row.correlation_log)}</td>
                  <td className="num">{cell(row.rmse_log)}</td>
                  <td className="num">{cell(row.fac2_detects)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid grid--wide">
        <Panel title="The sign of the correlation depends on the split" source="research/transport/captex_failure_diagnosis.md">
          <div className="tablewrap">
            <table>
              <caption>The same model and archive, three ways of holding data out.</caption>
              <thead>
                <tr>
                  <th scope="col">Split</th>
                  <th scope="col" className="num">
                    Puff r
                  </th>
                  <th scope="col" className="num">
                    FAC2
                  </th>
                </tr>
              </thead>
              <tbody>
                {t.splits.map((split) => (
                  <tr key={split.key}>
                    <th scope="row" className="cell-strong">
                      {split.label}
                    </th>
                    <td className="num">{cell(split.puff_correlation)}</td>
                    <td className="num">{cell(split.puff_fac2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            A split by station flips the correlation positive while FAC2 stays near zero. A skill
            gate that can be passed by choosing a split is not a skill gate, which is why the lab
            reports all three.
          </p>
        </Panel>

        <Panel title="Real winds did not rescue it" source="research/transport/captex_meteo_baseline.json">
          <p>
            The fitted constant bearing is {t.meteo.fitted_constant_bearing_deg} degrees. ERA5 says
            the mean transport bearing over the holdout was{" "}
            {fixed(t.meteo.mean_era5_bearing_holdout_deg, 0)} degrees at{" "}
            {fixed(t.meteo.mean_era5_speed_holdout_kmh, 1)} km/h.
          </p>
          <div className="tablewrap">
            <table>
              <caption>Steering the puff with reanalysis winds instead of one fixed bearing.</caption>
              <thead>
                <tr>
                  <th scope="col">Variant</th>
                  <th scope="col" className="num">
                    Log correlation
                  </th>
                  <th scope="col" className="num">
                    FAC2
                  </th>
                </tr>
              </thead>
              <tbody>
                {t.meteo.rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="cell-strong">
                      {row.label}
                    </th>
                    <td className="num">{cell(row.correlation_log)}</td>
                    <td className="num">{cell(row.fac2_detects)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Correlation becomes less negative; RMSE and FAC2 get worse. Meteorology is not a
            substitute for the dispersion model the lab does not yet have.
          </p>
        </Panel>
      </div>

      <Panel title="Why it fails" source="src/transport/captex_diagnosis.py">
        <ul className="list">
          {t.failure_mechanisms.map((mechanism) => (
            <li key={mechanism}>{humanise(mechanism)}</li>
          ))}
        </ul>
        <Notice title="What this page must not be used for">
          <p>
            Transport evidence and disease evidence stay separate until a source, a pathogen, a
            receptor and a time line up. CAPTEX cannot stand in for spore arrival over an Indian
            coffee nursery, and no number on this page belongs in a sentence about crop infection.
          </p>
          <p className="measured" style={{ fontSize: "var(--text-xs)" }}>
            captex2_meas.txt sha256 {t.sha256}
          </p>
        </Notice>
      </Panel>
    </>
  );
}

function cell(value: number | null) {
  const clean = tidy(value, 3);
  return clean === null ? "not defined" : fixed(clean, 3);
}

function humanise(key: string) {
  const text = key.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}
