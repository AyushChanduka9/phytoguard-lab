import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartFrame, ChartTooltip, Legend } from "../components/Charts";
import { ChipGroup, NumberField, Select } from "../components/Controls";
import { Empty, Notice, Panel, Stat } from "../components/Panel";
import type { Payload, WeekRow } from "../data/types";
import { AXIS, LINE_WIDTH, useChartColors } from "../lib/chart";
import { fixed } from "../lib/format";

const WEATHER = [
  { key: "rainfall", label: "Rainfall", unit: " mm", form: "bar", places: 1 },
  { key: "tmin", label: "Minimum temperature", unit: " \u00b0C", form: "line", places: 1 },
  { key: "tmax", label: "Maximum temperature", unit: " \u00b0C", form: "line", places: 1 },
  { key: "rh_morning", label: "Morning humidity", unit: "%", form: "line", places: 1 },
  { key: "rh_evening", label: "Evening humidity", unit: "%", form: "line", places: 1 },
] as const;

type WeatherKey = (typeof WEATHER)[number]["key"];

const CORRELATION_LABEL: Record<string, string> = {
  rainfall: "Weekly rainfall",
  tmin: "Minimum temperature",
  tmax: "Maximum temperature",
  rh_morning: "Morning humidity",
  rh_evening: "Evening humidity",
  severity: "Leaf-spot severity",
};

export function DiseaseWeather({
  data,
  params,
  setParams,
}: {
  data: Payload;
  params: URLSearchParams;
  setParams: (next: Record<string, string | null>) => void;
}) {
  const colors = useChartColors();
  const { weekly } = data;
  const [firstWeek, lastWeek] = weekly.week_range;

  const year = (params.get("year") ?? "both") as "2018" | "2019" | "both";
  const weather = (params.get("weather") ?? "rainfall") as WeatherKey;
  const from = clamp(Number(params.get("from") ?? firstWeek), firstWeek, lastWeek);
  const to = clamp(Number(params.get("to") ?? lastWeek), firstWeek, lastWeek);

  const spec = WEATHER.find((w) => w.key === weather) ?? WEATHER[0];
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);

  const inRange = weekly.rows.filter((row) => row.week >= lo && row.week <= hi);
  const shown = inRange.filter((row) => year === "both" || String(row.year) === year);

  const weeks = Array.from(new Set(shown.map((row) => row.week))).sort((a, b) => a - b);
  const series = weeks.map((week) => ({
    week,
    inc2018: pick(shown, 2018, week, "incidence"),
    inc2019: pick(shown, 2019, week, "incidence"),
    wx2018: pick(shown, 2018, week, weather),
    wx2019: pick(shown, 2019, week, weather),
  }));

  const show2018 = year !== "2019";
  const show2019 = year !== "2018";

  const incidenceKeys = [
    show2018 ? { label: "2018 incidence", color: colors.context, shape: "line" as const } : null,
    show2019 ? { label: "2019 incidence", color: colors.field, shape: "line" as const } : null,
  ].filter(Boolean) as { label: string; color: string; shape: "line" }[];

  const weatherKeys = [
    show2018
      ? { label: `2018 ${spec.label.toLowerCase()}`, color: colors.context, shape: spec.form === "bar" ? ("dot" as const) : ("line" as const) }
      : null,
    show2019
      ? { label: `2019 ${spec.label.toLowerCase()}`, color: colors.instrument, shape: spec.form === "bar" ? ("dot" as const) : ("line" as const) }
      : null,
  ].filter(Boolean) as { label: string; color: string; shape: "line" | "dot" }[];

  return (
    <>
      <div className="pagehead">
        <h1>Leaf spot, week by week, against the weather</h1>
        <p className="lead">
          Every observed week in Supplementary Table S1: one coffee nursery, two monsoon seasons,
          standard weeks {firstWeek} to {lastWeek}. Disease and weather are drawn on separate axes
          of their own, never on one chart with two scales.
        </p>
      </div>

      <section className="panel" aria-labelledby="record-head">
        <div className="controls">
          <Select
            label="Season"
            value={year}
            onChange={(value) => setParams({ year: value })}
            options={[
              { value: "both", label: "2018 and 2019" },
              { value: "2018", label: "2018 only" },
              { value: "2019", label: "2019 only" },
            ]}
            helper="2018 trains the models; 2019 is the holdout."
          />
          <NumberField
            label="From week"
            value={lo}
            min={firstWeek}
            max={lastWeek}
            onChange={(value) => setParams({ from: String(value) })}
          />
          <NumberField
            label="To week"
            value={hi}
            min={firstWeek}
            max={lastWeek}
            onChange={(value) => setParams({ to: String(value) })}
            helper={`Standard weeks ${firstWeek} to ${lastWeek}.`}
          />
          <ChipGroup
            legend="Weather series"
            value={weather}
            onChange={(value) => setParams({ weather: value })}
            options={WEATHER.map((w) => ({ value: w.key, label: w.label }))}
          />
        </div>

        <div className="panel__head">
          <h2 id="record-head">The season record</h2>
          <span className="panel__source">{weekly.source_file}</span>
        </div>

        {series.length === 0 ? (
          <Empty
            what="No weeks in this range."
            why={`Table S1 holds standard weeks ${firstWeek} to ${lastWeek} for 2018 and 2019 only.`}
            action={
              <button
                type="button"
                className="btn btn--primary"
                onClick={() =>
                  setParams({ from: String(firstWeek), to: String(lastWeek), year: "both" })
                }
              >
                Show every week
              </button>
            }
          />
        ) : (
          <div className="panel__body">
            <Legend items={incidenceKeys} />
            <ChartFrame
              height={260}
              caption={`Observed weekly mean leaf-spot incidence, in percent of leaves infected. ${shown.length} weeks shown.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 4, right: 12, bottom: 4, left: 4 }}>
                  <CartesianGrid stroke={colors.grid} vertical={false} />
                  <XAxis
                    {...AXIS}
                    dataKey="week"
                    stroke={colors.axis}
                    label={{
                      value: "standard week",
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
                  {show2018 ? (
                    <Line
                      type="monotone"
                      dataKey="inc2018"
                      name="2018 incidence"
                      stroke={colors.context}
                      strokeWidth={LINE_WIDTH}
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  ) : null}
                  {show2019 ? (
                    <Line
                      type="monotone"
                      dataKey="inc2019"
                      name="2019 incidence"
                      stroke={colors.field}
                      strokeWidth={LINE_WIDTH}
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                  ) : null}
                </LineChart>
              </ResponsiveContainer>
            </ChartFrame>

            <Legend items={weatherKeys} />
            <ChartFrame
              height={220}
              caption={`${spec.label} for the same weeks, on its own axis. Recorded on site at CCRI; rainfall comes from a nearby IMD-approved station.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                {spec.form === "bar" ? (
                  <BarChart data={series} margin={{ top: 4, right: 12, bottom: 4, left: 4 }}>
                    <CartesianGrid stroke={colors.grid} vertical={false} />
                    <XAxis {...AXIS} dataKey="week" stroke={colors.axis} />
                    <YAxis {...AXIS} stroke={colors.axis} width={56} />
                    <Tooltip
                      cursor={{ fill: colors.grid, fillOpacity: 0.35 }}
                      content={<ChartTooltip titlePrefix="Week " unit={spec.unit} places={spec.places} />}
                    />
                    {show2018 ? (
                      <Bar
                        dataKey="wx2018"
                        name={`2018 ${spec.label.toLowerCase()}`}
                        fill={colors.context}
                        radius={[2, 2, 0, 0]}
                        maxBarSize={14}
                        isAnimationActive={false}
                      />
                    ) : null}
                    {show2019 ? (
                      <Bar
                        dataKey="wx2019"
                        name={`2019 ${spec.label.toLowerCase()}`}
                        fill={colors.instrument}
                        radius={[2, 2, 0, 0]}
                        maxBarSize={14}
                        isAnimationActive={false}
                      />
                    ) : null}
                  </BarChart>
                ) : (
                  <LineChart data={series} margin={{ top: 4, right: 12, bottom: 4, left: 4 }}>
                    <CartesianGrid stroke={colors.grid} vertical={false} />
                    <XAxis {...AXIS} dataKey="week" stroke={colors.axis} />
                    <YAxis {...AXIS} stroke={colors.axis} width={56} domain={["auto", "auto"]} />
                    <Tooltip
                      cursor={{ stroke: colors.grid }}
                      content={<ChartTooltip titlePrefix="Week " unit={spec.unit} places={spec.places} />}
                    />
                    {show2018 ? (
                      <Line
                        type="monotone"
                        dataKey="wx2018"
                        name={`2018 ${spec.label.toLowerCase()}`}
                        stroke={colors.context}
                        strokeWidth={LINE_WIDTH}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    ) : null}
                    {show2019 ? (
                      <Line
                        type="monotone"
                        dataKey="wx2019"
                        name={`2019 ${spec.label.toLowerCase()}`}
                        stroke={colors.instrument}
                        strokeWidth={LINE_WIDTH}
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    ) : null}
                  </LineChart>
                )}
              </ResponsiveContainer>
            </ChartFrame>
          </div>
        )}
      </section>

      <div className="stats">
        {(["2018", "2019"] as const).map((season) => {
          const summary = weekly.by_year[season];
          return (
            <Stat
              key={season}
              label={`${season} mean incidence`}
              value={fixed(summary.incidence_mean, 2)}
              unit="%"
              tone={season === "2019" ? "field" : undefined}
              note={`Peak ${fixed(summary.incidence_peak, 2)}% in week ${summary.incidence_peak_week}. Season rainfall ${fixed(summary.rainfall_total, 0)} mm.`}
            />
          );
        })}
        <Stat
          label="Rainfall against incidence"
          value={fixed(weekly.pearson_with_incidence.rainfall, 3)}
          tone="instrument"
          note="Pearson r across all 44 weeks. The source paper reports 0.76 for the same pair."
        />
        <Stat
          label="Minimum temperature"
          value={fixed(weekly.pearson_with_incidence.tmin, 3)}
          note="Negative: cooler nights came with more disease, in these two seasons."
        />
      </div>

      <Panel title="Correlation with incidence" source="data/raw/coffee/table_s1.csv">
        <div className="tablewrap">
          <table>
            <caption>Pearson r across all {weekly.rows.length} weeks, both seasons pooled.</caption>
            <thead>
              <tr>
                <th scope="col">Series</th>
                <th scope="col" className="num">
                  Pearson r
                </th>
                <th scope="col">Direction</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(weekly.pearson_with_incidence).map(([key, value]) => (
                <tr key={key}>
                  <th scope="row" className="cell-strong">
                    {CORRELATION_LABEL[key] ?? key}
                  </th>
                  <td className="num">{fixed(value, 3)}</td>
                  <td>{value > 0 ? "rises with incidence" : "falls as incidence rises"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Notice title="Read these as exploratory">
          <p>{weekly.correlation_note}</p>
          <p>
            Severity is measured on the same leaves as incidence, so its r of{" "}
            {fixed(weekly.pearson_with_incidence.severity, 3)} is a consistency check, not a finding.
          </p>
        </Notice>
      </Panel>
    </>
  );
}

function pick(rows: WeekRow[], year: number, week: number, key: keyof WeekRow): number | null {
  const row = rows.find((r) => r.year === year && r.week === week);
  return row ? (row[key] as number) : null;
}

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
