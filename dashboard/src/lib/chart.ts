/** Shared Recharts settings. Colours are CSS custom properties, so a chart on the deep-green
 * ground picks up the lighter steps without knowing where it is drawn. */

export const COLOR = {
  disease: "var(--chart-disease)",
  weather: "var(--chart-weather)",
  model: "var(--chart-model)",
  context: "var(--chart-context)",
  grid: "var(--chart-grid)",
  axis: "var(--chart-axis)",
} as const;

export const AXIS = {
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  stroke: COLOR.axis,
  tick: { fontSize: 15, fill: COLOR.axis },
} as const;

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

export function monthOf(date: string) {
  return date ? MONTH.format(new Date(date)) : "";
}

/** The first charted week of each month, so an axis reads in months and not week numbers. */
export function monthTicks(dates: string[]) {
  return dates.filter((date, i) => i > 0 && date && dates[i - 1] && monthOf(date) !== monthOf(dates[i - 1]));
}
