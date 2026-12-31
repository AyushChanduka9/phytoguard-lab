import type { ReactNode } from "react";
import { fixed } from "../lib/format";

export function PageHead({
  title,
  children,
  foot,
}: {
  title: string;
  children: ReactNode;
  /** Sits under the title, still on the sky: filters, or the page's key figures. */
  foot?: ReactNode;
}) {
  return (
    <header className="pagehead">
      <div className="wrap">
        <div className="pagehead__grid">
          <h1>{title}</h1>
          <div className="pagehead__lede">{children}</div>
        </div>
        {foot ? <div className="pagehead__foot">{foot}</div> : null}
      </div>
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
      <div className="wrap">
        <div className="section__head">
          <h2>{title}</h2>
          {intro ? <div className="section__intro">{intro}</div> : null}
        </div>
        {children}
      </div>
    </section>
  );
}

/** Headline numbers. No boxes: the size of the figure does the work. */
export function Facts({
  items,
}: {
  items: { value: string; unit?: string; label: string; note?: string; tone?: "disease" | "weather" | "tracer" }[];
}) {
  return (
    <dl className="facts">
      {items.map((item) => (
        <div key={item.label} data-tone={item.tone}>
          <dt>{item.label}</dt>
          <dd className="facts__value">
            {item.value}
            {item.unit ? <span>{item.unit}</span> : null}
          </dd>
          {item.note ? <dd className="facts__note">{item.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="note">
      <h3>{title}</h3>
      {children}
    </aside>
  );
}

export function Figure({
  title,
  keys,
  children,
  caption,
}: {
  title?: string;
  keys?: { label: string; color: string; shape?: "line" | "dot" | "bar" | "dash" }[];
  children: ReactNode;
  caption?: ReactNode;
}) {
  return (
    <figure className="figure">
      {title || keys ? (
        <div className="figure__head">
          {title ? <h3>{title}</h3> : null}
          {keys ? (
            <ul className="keys">
              {keys.map((key) => (
                <li key={key.label}>
                  <span className={`key key--${key.shape ?? "line"}`} style={{ color: key.color }} aria-hidden="true" />
                  {key.label}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {children}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

export function Table({ caption, children, narrow }: { caption: string; children: ReactNode; narrow?: boolean }) {
  return (
    <div className={narrow ? "tablewrap tablewrap--narrow" : "tablewrap"} role="region" aria-label={caption} tabIndex={0}>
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
