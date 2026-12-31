/** Ruled fills, shared by every chart and map: rain in upright strokes, land in slanted ones. */
export function Inks() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <pattern id="ink-rain" width="4" height="8" patternUnits="userSpaceOnUse">
          <path d="M1.5 0V8" stroke="var(--blue)" strokeWidth="2.3" />
        </pattern>
        <pattern id="ink-past" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M1 0V5" stroke="var(--rust)" strokeWidth="1.1" />
        </pattern>
        <pattern id="ink-land" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
          <path d="M0 4.5H9" stroke="var(--plate-ink)" strokeWidth="1.3" />
        </pattern>
      </defs>
    </svg>
  );
}

/** One leaf spot, drawn as Myrothecium draws it: a halo, then rings. */
export function Spot({ r }: { r: number }) {
  const rings = [];
  for (let at = r - 3.6; at > 1.6; at -= 4.2) rings.push(<circle key={at} r={at} className="spot__ring" />);
  return (
    <g className="spot">
      <circle className="spot__halo" r={r * 1.2 + 1.5} />
      <circle className="spot__body" r={r} />
      {rings}
    </g>
  );
}
