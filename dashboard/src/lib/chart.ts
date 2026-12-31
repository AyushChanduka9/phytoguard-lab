/** Chart colours come from the token block, read once from the document. */


export type ChartColors = {
  field: string;
  instrument: string;
  context: string;
  grid: string;
  axis: string;
  ink: string;
  bad: string;
};

const TOKENS: Record<keyof ChartColors, string> = {
  field: "--chart-field",
  instrument: "--chart-instrument",
  context: "--chart-context",
  grid: "--chart-grid",
  axis: "--chart-axis",
  ink: "--color-ink-2",
  bad: "--color-bad",
};

function read(): ChartColors {
  const style = getComputedStyle(document.documentElement);
  const out = {} as ChartColors;
  for (const [key, token] of Object.entries(TOKENS)) {
    out[key as keyof ChartColors] = style.getPropertyValue(token).trim();
  }
  return out;
}

/**
 * Read once, on first use. The token block is in the document before React renders, and
 * nothing on these pages changes it afterwards, so there is no state to keep.
 */
let cached: ChartColors | null = null;

export function useChartColors(): ChartColors {
  cached ??= read();
  return cached;
}

/** Shared Recharts geometry: thin marks, hairline grid, recessive axes. */
export const AXIS = {
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  style: { fontSize: 12 },
} as const;

export const LINE_WIDTH = 2;
