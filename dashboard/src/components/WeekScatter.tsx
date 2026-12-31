import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import type { WeekRow } from "../data/types";
import { AXIS, COLOR } from "../lib/chart";
import { day, fixed } from "../lib/format";
import type { Reading } from "../lib/weather";

/** One dot per counted week: a weather reading across, spotted leaves up. */
export function WeekScatter({ rows, reading }: { rows: WeekRow[]; reading: Reading }) {
  return (
    <div className="chart chart--square">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 12, bottom: 28, left: 4 }}>
          <CartesianGrid stroke={COLOR.grid} />
          <XAxis
            {...AXIS}
            type="number"
            dataKey={reading.key}
            domain={[reading.ticks[0], reading.ticks[reading.ticks.length - 1]]}
            ticks={reading.ticks}
            label={{ value: reading.axis, position: "insideBottom", offset: -18, fill: COLOR.axis, fontSize: 13 }}
          />
          <YAxis {...AXIS} type="number" dataKey="incidence" domain={[0, 40]} width={44} unit="%" />
          <Tooltip cursor={false} content={<WeekTip reading={reading} />} />
          {[2018, 2019].map((year) => (
            <Scatter
              key={year}
              name={String(year)}
              data={rows.filter((row) => row.year === year)}
              fill={year === 2019 ? COLOR.disease : "var(--color-paper)"}
              stroke={COLOR.disease}
              strokeWidth={2}
              isAnimationActive={false}
            />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WeekTip({
  active,
  payload,
  reading,
}: {
  active?: boolean;
  payload?: readonly { payload?: Partial<WeekRow> }[];
  reading: Reading;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row?.date) return null;
  return (
    <div className="tip">
      <p>Week of {day(row.date)}</p>
      <p>
        <span className="key key--bar" style={{ color: COLOR.disease }} aria-hidden="true" />
        Leaves with spots<b>{fixed(row.incidence, 1)}%</b>
      </p>
      <p>
        <span className="key key--bar" style={{ color: COLOR.weather }} aria-hidden="true" />
        {reading.label}
        <b>
          {fixed(row[reading.key], 1)}
          {reading.unit}
        </b>
      </p>
    </div>
  );
}

export function SeasonKeys() {
  return (
    <ul className="keys">
      <li>
        <span className="key key--hollow" aria-hidden="true" />
        2018 weeks
      </li>
      <li>
        <span className="key key--dot" style={{ color: COLOR.disease }} aria-hidden="true" />
        2019 weeks
      </li>
    </ul>
  );
}
