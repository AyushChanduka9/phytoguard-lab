/** Number and text formatting. Every figure keeps its unit and its decimals. */

const MINUS = "\u2212";

function sign(text: string) {
  return text.replace("-", MINUS);
}

export function fixed(value: number | null | undefined, places = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "not computed";
  // A value that rounds to zero prints as 0.00, never as minus zero or 7e-17.
  const text = value.toFixed(places);
  return Number(text) === 0 ? text.replace("-", "") : sign(text);
}

export function signed(value: number | null | undefined, places = 2): string {
  const text = fixed(value, places);
  return value && value > 0 && Number(text) !== 0 ? `+${text}` : text;
}

export function percent(value: number, places = 0): string {
  return `${fixed(value * 100, places)}%`;
}

export function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function clamp(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
}

export function day(iso: string, options: Intl.DateTimeFormatOptions = { year: "numeric" }): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC", ...options });
}
