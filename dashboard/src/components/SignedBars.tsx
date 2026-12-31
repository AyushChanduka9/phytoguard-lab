import type { CSSProperties } from "react";
import { fixed } from "../lib/format";

/** Signed values on one shared zero line: correlations, and what each input adds or takes away. */
export function SignedBars({
  label,
  rows,
  max,
  tone,
}: {
  label: string;
  rows: { name: string; value: number | null; text: string }[];
  /** The value that fills one side of the bar. */
  max: number;
  tone: Tone;
}) {
  return (
    <div role="group" aria-label={label}>
      <dl className="signed" data-tone={tone}>
        {rows.map((row) => (
          <div key={row.name}>
            <dt>{row.name}</dt>
            <dd>
              <SignedBar value={row.value} max={max} />
              <span>{row.text}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type Tone = "weather" | "model";

/** `low` is how far the scale runs below zero. It matches `max` unless the caller says otherwise. */
type Scale = { max: number; low?: number };

function zeroLine({ max, low = max }: Scale) {
  return { "--zero": `${(low / (low + max)) * 100}%` } as CSSProperties;
}

export function SignedBar({ value, max, low = max }: Scale & { value: number | null }) {
  return (
    <span className="signed__bar" style={zeroLine({ max, low })} aria-hidden="true">
      {value === null ? null : (
        <span
          data-sign={value < 0 ? "down" : "up"}
          style={{ transform: `scaleX(${Math.min(1, Math.abs(value) / (value < 0 ? low : max))})` }}
        />
      )}
    </span>
  );
}

/** Heads a table column of signed bars: the two ends of the scale, and its zero. */
export function BarScale({ max, low = max }: Scale) {
  const places = Number.isInteger(max) ? 0 : 1;
  return (
    <span className="barscale" style={zeroLine({ max, low })}>
      <span>{fixed(-low, places)}</span>
      <span>0</span>
      <span>{fixed(max, places)}</span>
    </span>
  );
}
