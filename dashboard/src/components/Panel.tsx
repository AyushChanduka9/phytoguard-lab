import type { ReactNode } from "react";

type Props = {
  title: string;
  /** Where the numbers came from: a path in this repo. */
  source?: string;
  children: ReactNode;
  /** Charts sit closer to the panel edge than prose does. */
  flush?: boolean;
  level?: 2 | 3;
  id?: string;
};

export function Panel({ title, source, children, flush, level = 2, id }: Props) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section className={flush ? "panel panel--flush" : "panel"} id={id}>
      <div className="panel__head">
        <Heading>{title}</Heading>
        {source ? <span className="panel__source">{source}</span> : null}
      </div>
      <div className="panel__body">{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  unit,
  note,
  tone,
}: {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  tone?: "field" | "instrument" | "bad";
}) {
  const toneClass = tone ? ` reading--${tone}` : "";
  return (
    <div className="stat">
      <span className="stat__label">{label}</span>
      <span className={`reading${toneClass}`}>
        {value}
        {unit ? <span className="reading__unit">{unit}</span> : null}
      </span>
      {note ? <span className="stat__note">{note}</span> : null}
    </div>
  );
}

export function Notice({
  title,
  children,
  tone = "plain",
}: {
  title?: string;
  children: ReactNode;
  tone?: "plain" | "warn" | "field";
}) {
  const cls = tone === "plain" ? "notice" : `notice notice--${tone}`;
  return (
    <aside className={cls}>
      <span className="notice__mark" aria-hidden="true" />
      <div className="notice__body">
        {title ? <p className="notice__title">{title}</p> : null}
        {children}
      </div>
    </aside>
  );
}

export function Empty({ what, why, action }: { what: string; why: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{what}</strong>
      <p>{why}</p>
      {action}
    </div>
  );
}
