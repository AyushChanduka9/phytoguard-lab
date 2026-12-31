import { useMemo } from "react";
import type { ReactNode } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Choice, WeekRange } from "../components/Controls";
import { PageHead, Section, Source, Table } from "../components/Page";
import { SignedBars } from "../components/SignedBars";
import { SeasonKeys, WeekScatter, WeekTip } from "../components/WeekScatter";
import type { Payload, WeekRow, YearSummary } from "../data/types";
import { AXIS, COLOR, monthOf, monthTicks, useNarrow } from "../lib/chart";
import { clamp, day, fixed, signed } from "../lib/format";
import type { PageProps } from "../lib/router";
import { pearson, READINGS } from "../lib/weather";
import type { Reading } from "../lib/weather";
import "./disease.css";

const SEASONS = [
  { value: "both", label: "Both" },
  { value: "2018", label: "2018" },
  { value: "2019", label: "2019" },
] as const;

type Season = (typeof SEASONS)[number]["value"];

export default function DiseaseWeather({ data, params, setParams }: { data: Payload } & PageProps) {
  const { weekly } = data;
  const [firstWeek, lastWeek] = weekly.week_range;

  // Every filter lives in the URL. An absent or odd value falls back to the whole record.
  const season: Season = SEASONS.find((s) => s.value === params.get("year"))?.value ?? "both";
  const reading = READINGS.find((r) => r.key === params.get("weather")) ?? READINGS[0];
  const week = (key: string, otherwise: number) => {
    const asked = Number(params.get(key) ?? otherwise);
    return Number.isFinite(asked) ? clamp(asked, firstWeek, lastWeek) : otherwise;
  };
  const [from, to] = [week("from", firstWeek), week("to", lastWeek)].sort((x, y) => x - y);

  const rows = useMemo(
    () => weekly.rows.filter((r) => r.week >= from && r.week <= to && (season === "both" || String(r.year) === season)),
    [weekly, from, to, season],
  );

  const chooseReading = (
    <Choice
      legend="Weather reading"
      value={reading.key}
      options={READINGS.map((r) => ({ value: r.key, label: r.label }))}
      onChange={(value) => setParams({ weather: value })}
    />
  );

  return (
    <>
      <PageHead
        title="Two seasons, week by week"
        foot={
          <div className="filters filters--head">
            <Choice legend="Season" value={season} options={[...SEASONS]} onChange={(value) => setParams({ year: value })} />
            {chooseReading}
            <WeekRange
              from={from}
              to={to}
              min={firstWeek}
              max={lastWeek}
              onChange={(nextFrom, nextTo) => setParams({ from: String(nextFrom), to: String(nextTo) })}
            />
          </div>
        }
      >
        <p>What one coffee nursery counted each week, under the weather it counted in.</p>
      </PageHead>

      <Record rows={rows} reading={reading} />

      <Section
        title="2019 was wetter, and far more spotted"
        intro={<p>The models learn from 2018 and are tested on 2019, so they start out expecting a milder year.</p>}
      >
        <Seasons years={weekly.by_year} />
        <Source>
          <code>{weekly.source_file}</code>
        </Source>
      </Section>

      <Section
        tone="tint"
        title="Did they move together?"
        intro={
          <p>
            Each dot is a week. If weather and leaf spot rose together, the dots climb to the right.
          </p>
        }
      >
        <Together rows={rows} reading={reading} all={weekly.pearson_with_incidence} total={weekly.rows.length}>
          {chooseReading}
        </Together>
      </Section>

      <Section title="Every week, in numbers" intro={<p>{rows.length === 1 ? "1 week matches" : `${rows.length} weeks match`} the filters above.</p>}>
        <details className="numbers">
          <summary>Show the table</summary>
          <Table caption="Table S1, one row per counted week">
            <thead>
              <tr>
                <th scope="col">Week of</th>
                <th scope="col" className="num">
                  Leaves with spots, %
                </th>
                <th scope="col" className="num">
                  Severity, %
                </th>
                {READINGS.map((r) => (
                  <th key={r.key} scope="col" className="num">
                    {r.label}, {r.unit.trim()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.date}>
                  <th scope="row">{day(row.date, { month: "short", year: "numeric" })}</th>
                  <td className="num">{fixed(row.incidence, 2)}</td>
                  <td className="num">{fixed(row.severity, 2)}</td>
                  {READINGS.map((r) => (
                    <td key={r.key} className="num">
                      {fixed(row[r.key], r.key === "rainfall" ? 1 : 2)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        </details>
      </Section>
    </>
  );
}

type Point = Partial<WeekRow> & { id: string };

/** Weather over disease, one column per week. Rain hangs from the sky; everything else is a line. */
function Record({ rows, reading }: { rows: WeekRow[]; reading: Reading }) {
  const years = [...new Set(rows.map((r) => r.year))];
  const seasons = years.map((year) => rows.filter((r) => r.year === year));
  const points: Point[] = seasons.flatMap((season, i) => [
    ...(i ? [{ id: "between seasons" }] : []),
    ...season.map((row) => ({ ...row, id: row.date })),
  ]);
  const rain = reading.key === "rainfall";
  const ticks = rain ? reading.ticks.slice(0, -1) : reading.ticks;
  const narrow = useNarrow();
  const shared = { data: points, syncId: "record" } as const;
  const sides = { left: 0, right: 0 };
  const months = monthTicks(points.map((p) => p.date ?? ""));

  return (
    <section className="record" aria-label="The season record">
      <div className="wrap">
        <div className="record__weather">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart {...shared} margin={{ ...sides, top: rain ? 0 : 20, bottom: 6 }} barCategoryGap="16%">
              <CartesianGrid stroke={COLOR.grid} vertical={false} />
              <XAxis dataKey="id" scale="band" hide />
              <YAxis
                {...AXIS}
                width={52}
                reversed={rain}
                ticks={ticks}
                domain={[ticks[0], rain ? 700 : ticks[ticks.length - 1]]}
                tickFormatter={(value: number) => (rain && value === 0 ? "" : String(value))}
              />
              <Tooltip cursor={{ fill: COLOR.grid, stroke: COLOR.grid, fillOpacity: 0.5 }} content={() => null} />
              {rain ? (
                <Bar dataKey="rainfall" fill={COLOR.weather} isAnimationActive={false} />
              ) : (
                <Line
                  dataKey={reading.key}
                  stroke={COLOR.weather}
                  strokeWidth={3}
                  dot={{ r: 4, fill: COLOR.weather, strokeWidth: 0 }}
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <ul className="keys record__keys">
          <li>
            <span className="key key--bar" style={{ color: COLOR.weather }} aria-hidden="true" />
            {reading.axis}
          </li>
          <li>
            <span className="key key--bar" style={{ color: COLOR.disease }} aria-hidden="true" />
            Leaves with spots, %
          </li>
          <li>
            <span className="key key--dash" style={{ color: "var(--color-ink)" }} aria-hidden="true" />
            Average of the weeks shown
          </li>
        </ul>

        <div className="record__disease">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart {...shared} margin={{ ...sides, top: 8, bottom: 0 }} barCategoryGap="16%">
              <CartesianGrid stroke={COLOR.grid} vertical={false} />
              <XAxis {...AXIS} dataKey="id" ticks={months} tickFormatter={(id: string) => (narrow ? monthOf(id).charAt(0) : monthOf(id))} interval={0} />
              <YAxis {...AXIS} width={52} domain={[0, 40]} ticks={[0, 10, 20, 30, 40]} />
              <Tooltip
                cursor={{ fill: COLOR.grid, fillOpacity: 0.5 }}
                content={<WeekTip reading={reading} />}
                wrapperStyle={{ zIndex: 5 }}
              />
              <Bar dataKey="incidence" fill={COLOR.disease} isAnimationActive={false} />
              {seasons.map((season) => (
                <ReferenceLine
                  key={season[0].year}
                  segment={[
                    { x: season[0].date, y: average(season) },
                    { x: season[season.length - 1].date, y: average(season) },
                  ]}
                  stroke="var(--color-ink)"
                  strokeDasharray="6 5"
                  strokeWidth={2}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="record__years" style={{ gridTemplateColumns: seasons.map((s, i) => `${s.length + (i < seasons.length - 1 ? 1 : 0)}fr`).join(" ") }}>
          {seasons.map((season) => (
            <p key={season[0].year}>
              <b>{season[0].year}</b>
              <span>averaging {fixed(average(season), 1)}%</span>
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

function average(rows: WeekRow[]) {
  return rows.reduce((total, row) => total + row.incidence, 0) / rows.length;
}

function Seasons({ years }: { years: Record<string, YearSummary> }) {
  const before = years["2018"];
  const after = years["2019"];
  const lines = [
    { label: "Leaves with spots, average week", tone: "disease", a: fixed(before.incidence_mean, 1), b: fixed(after.incidence_mean, 1), unit: "%" },
    { label: "Leaves with spots, worst week", tone: "disease", a: fixed(before.incidence_peak, 1), b: fixed(after.incidence_peak, 1), unit: "%" },
    { label: "Rain over the season", tone: "weather", a: thousands(before.rainfall_total), b: thousands(after.rainfall_total), unit: "mm" },
  ];
  return (
    <table className="seasons">
      <caption>The two seasons side by side, {before.n} weeks each</caption>
      <thead>
        <tr>
          <td />
          <th scope="col">2018</th>
          <th scope="col">2019</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.label} data-tone={line.tone}>
            <th scope="row">{line.label}</th>
            <td>
              {line.a}
              <span>{line.unit}</span>
            </td>
            <td>
              {line.b}
              <span>{line.unit}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function thousands(value: number) {
  return Math.round(value).toLocaleString("en-GB");
}

function Together({
  rows,
  reading,
  all,
  total,
  children,
}: {
  rows: WeekRow[];
  reading: Reading;
  all: Record<string, number>;
  total: number;
  children: ReactNode;
}) {
  const r = pearson(
    rows.map((row) => row[reading.key]),
    rows.map((row) => row.incidence),
  );
  return (
    <div className="together">
      <figure className="figure">
        {children}
        <SeasonKeys />
        <WeekScatter rows={rows} reading={reading} />
      </figure>
      <div className="stack">
        <div>
          <p className="together__r">{r === null ? "Too few weeks" : signed(r, 2)}</p>
          <p>
            {r === null
              ? "Widen the filters to at least three weeks to see a correlation."
              : `is the correlation between ${reading.label.toLowerCase()} and leaf spot over the ${rows.length} weeks shown. One would be a perfect climb, zero no link at all.`}
          </p>
        </div>
        <h3>Every reading, all {total} weeks</h3>
        <SignedBars
          label="Correlation of each weather reading with leaf spot, all weeks"
          max={1}
          tone="weather"
          rows={READINGS.map((item) => ({
            name: item.label,
            value: all[item.key],
            text: signed(all[item.key], 3),
            current: item.key === reading.key,
          })).sort((x, y) => (y.value ?? 0) - (x.value ?? 0))}
        />
        <p className="aside">
          Treat these as hints. Neighbouring weeks resemble each other, so {total} weeks hold less evidence than they seem to.
          Severity also tracks leaf spot ({signed(all.severity, 3)}), but it is read off the same leaves, so that only
          checks the record against itself.
        </p>
      </div>
    </div>
  );
}
