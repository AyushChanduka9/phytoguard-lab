import { useId } from "react";

/** Land and water the way engraved charts show them: lines that follow the shore and thin out.
 * Each line is the shore stroked wide in ink, then slightly narrower in paper. */
export function Coast({ land, lakes, gap }: { land: string; lakes?: string; gap: number }) {
  const id = useId();
  const lines = [6, 5, 4, 3, 2, 1].map((n) => n * gap * (1 + n * 0.09));
  const shore = (d: string) =>
    lines.map((far) => (
      <g key={far}>
        <path d={d} className="coast__line" strokeWidth={far * 2 + gap * 0.17} />
        <path d={d} className="coast__gap" strokeWidth={far * 2 - gap * 0.17} />
      </g>
    ));
  return (
    <g className="coast">
      {shore(land)}
      <path d={land} className="coast__land" />
      {lakes ? (
        <>
          <clipPath id={id}>
            <path d={lakes} />
          </clipPath>
          <g clipPath={`url(#${id})`}>{shore(lakes)}</g>
          <path d={lakes} className="coast__edge" strokeWidth={gap * 0.3} />
        </>
      ) : null}
      <path d={land} className="coast__edge" strokeWidth={gap * 0.3} />
    </g>
  );
}
