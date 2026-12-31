import type { ReactNode } from "react";
import { fixed } from "../lib/format";

export function PageHead({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="pagehead">
      <h1>{title}</h1>
      <div className="pagehead__lede">{children}</div>
    </header>
  );
}

export function Section({
  title,
  intro,
  children,
  tone = "paper",
}: {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
  tone?: "paper" | "tint" | "deep";
}) {
  return (
    <section className={tone === "deep" ? "section section--deep on-deep" : `section section--${tone}`}>
      <div className="section__head">
        <h2>{title}</h2>
        {intro}
      </div>
      {children}
    </section>
  );
}

export function Table({ caption, children, narrow }: { caption: string; children: ReactNode; narrow?: boolean }) {
  return (
    <div
      className={narrow ? "tablewrap tablewrap--narrow" : "tablewrap"}
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table>
        <caption>{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Source({ children }: { children: ReactNode }) {
  return <p className="source">From {children}</p>;
}

type TipRow = { name?: string | number; value?: unknown; color?: string; dataKey?: unknown };

export function Tip({
  active,
  payload,
  label,
  title = (value) => String(value),
  unit = "",
  places = 1,
}: {
  active?: boolean;
  payload?: readonly TipRow[];
  label?: string | number;
  title?: (label: string | number) => string;
  unit?: string;
  places?: number;
}) {
  const rows = payload?.filter((row) => typeof row.value === "number") ?? [];
  if (!active || !rows.length) return null;
  return (
    <div className="tip">
      {label !== undefined ? <p>{title(label)}</p> : null}
      {rows.map((row) => (
        <p key={String(row.name)}>
          <span className="key key--bar" style={{ color: row.color }} aria-hidden="true" />
          {row.name}
          <b>
            {fixed(row.value as number, places)}
            {unit}
          </b>
        </p>
      ))}
    </div>
  );
}
