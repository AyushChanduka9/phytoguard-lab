import type { ReactNode } from "react";
import { fixed } from "../lib/format";

/** A legend the page draws itself, so identity is never colour alone. */
export function Legend({
  items,
}: {
  items: { label: string; color: string; shape?: "line" | "dot" }[];
}) {
  return (
    <p className="chart__legend">
      {items.map((item) => (
        <span key={item.label}>
          <span
            className={item.shape === "dot" ? "chart__key chart__key--dot" : "chart__key"}
            style={{ background: item.color }}
            aria-hidden="true"
          />
          {item.label}
        </span>
      ))}
    </p>
  );
}

type TooltipRow = { name?: string; value?: number | string; color?: string; unit?: string };

export function ChartTooltip({
  active,
  payload,
  label,
  titlePrefix = "",
  unit = "",
  places = 2,
}: {
  active?: boolean;
  payload?: TooltipRow[];
  label?: string | number;
  titlePrefix?: string;
  unit?: string;
  places?: number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tooltip">
      <p className="tooltip__title">
        {titlePrefix}
        {label}
      </p>
      {payload.map((row) => (
        <span className="tooltip__row" key={`${row.name}`}>
          <span>{row.name}</span>
          <b>
            {typeof row.value === "number" ? fixed(row.value, places) : row.value}
            {unit}
          </b>
        </span>
      ))}
    </div>
  );
}

export function ChartFrame({
  children,
  caption,
  height,
}: {
  children: ReactNode;
  caption?: string;
  height: number;
}) {
  return (
    <figure style={{ margin: 0, display: "grid", gap: "var(--space-2xs)" }}>
      <div className="chart" style={{ height }}>
        {children}
      </div>
      {caption ? (
        <figcaption style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", maxWidth: "80ch" }}>
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
