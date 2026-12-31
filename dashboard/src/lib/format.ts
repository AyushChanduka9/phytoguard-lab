/** Number and text formatting. Every figure keeps its unit and its decimals. */

export function fixed(value: number | null | undefined, places = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "not computed";
  return value.toFixed(places);
}

export function signed(value: number | null | undefined, places = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "not computed";
  const text = value.toFixed(places);
  return value > 0 ? `+${text}` : text;
}

export function percent(value: number, places = 0): string {
  return `${(value * 100).toFixed(places)}%`;
}

/** Near-zero values print as 0, not as 7e-17. */
export function tidy(value: number | null, places = 3): number | null {
  if (value === null || Number.isNaN(value)) return null;
  return Math.abs(value) < 1e-9 ? 0 : Number(value.toFixed(places));
}

export function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function isoDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
