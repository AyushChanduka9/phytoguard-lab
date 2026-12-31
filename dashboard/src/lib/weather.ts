/** The five weather readings in Table S1, and how to name and draw each one. */

export type Reading = {
  key: "rainfall" | "tmin" | "tmax" | "rh_morning" | "rh_evening";
  label: string;
  axis: string;
  unit: string;
  ticks: number[];
};

export const READINGS: Reading[] = [
  { key: "rainfall", label: "Rain", axis: "Rain in the week, mm", unit: " mm", ticks: [0, 200, 400, 600, 800] },
  {
    key: "rh_evening",
    label: "Evening humidity",
    axis: "Evening humidity, %",
    unit: "%",
    ticks: [60, 70, 80, 90, 100],
  },
  {
    key: "rh_morning",
    label: "Morning humidity",
    axis: "Morning humidity, %",
    unit: "%",
    ticks: [60, 70, 80, 90, 100],
  },
  {
    key: "tmin",
    label: "Night low",
    axis: "Lowest temperature, \u00b0C",
    unit: " \u00b0C",
    ticks: [12, 16, 20, 24, 28],
  },
  {
    key: "tmax",
    label: "Day high",
    axis: "Highest temperature, \u00b0C",
    unit: " \u00b0C",
    ticks: [20, 24, 28, 32, 36],
  },
];

/** Pearson correlation, or null when there are too few weeks to mean anything. */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const mean = (values: number[]) => values.reduce((total, v) => total + v, 0) / n;
  const mx = mean(xs);
  const my = mean(ys);
  let xy = 0;
  let xx = 0;
  let yy = 0;
  for (let i = 0; i < n; i += 1) {
    xy += (xs[i] - mx) * (ys[i] - my);
    xx += (xs[i] - mx) ** 2;
    yy += (ys[i] - my) ** 2;
  }
  return xx && yy ? xy / Math.sqrt(xx * yy) : null;
}
