import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ModelResult, Payload } from "../data/types";
import { AXIS, COLOR, monthOf, monthTicks } from "../lib/chart";
import { day } from "../lib/format";
import { Tip } from "./Page";

/** 2019 as counted against one model's call, with the shortfall shaded and the rest behind it. */
export function SeasonMiss({ data, chosen, others }: { data: Payload; chosen: ModelResult; others: ModelResult[] }) {
  const { models, weekly } = data;
  const average = models.models.find((m) => m.baseline)!.predictions[0];

  const series = models.points.map((point, i) => {
    const row = weekly.rows.find((r) => r.year === models.split.test_season && r.week === point.target_week);
    return {
      date: row?.date ?? "",
      counted: point.actual,
      chosen: chosen.predictions[i],
      gap: [chosen.predictions[i], point.actual],
      ...Object.fromEntries(others.map((m) => [m.key, m.predictions[i]])),
    };
  });

  return (
    <div className="chart chart--wide">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={series} margin={{ top: 12, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid stroke={COLOR.grid} vertical={false} />
          <XAxis {...AXIS} dataKey="date" ticks={monthTicks(series.map((s) => s.date))} tickFormatter={monthOf} />
          <YAxis {...AXIS} domain={[0, 40]} width={44} unit="%" />
          <Tooltip
            cursor={{ stroke: COLOR.axis }}
            content={<Tip title={(label) => `Week of ${day(String(label))}`} unit="%" />}
          />
          <Area
            dataKey="gap"
            name="Shortfall"
            stroke="none"
            fill={COLOR.disease}
            fillOpacity={0.2}
            isAnimationActive={false}
          />
          <ReferenceLine y={average} stroke={COLOR.axis} strokeDasharray="2 5" />
          {others.map((m) => (
            <Line
              key={m.key}
              dataKey={m.key}
              name={m.label}
              stroke={COLOR.context}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          ))}
          <Line
            dataKey="chosen"
            name={chosen.label}
            stroke={COLOR.model}
            strokeWidth={3}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            dataKey="counted"
            name="Counted"
            stroke={COLOR.disease}
            strokeWidth={3}
            dot={{ r: 4, fill: COLOR.disease, strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
