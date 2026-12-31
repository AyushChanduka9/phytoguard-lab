import { Spot } from "./Inks";

/** The outline is the shader's own leaf (scene/leafShader.ts), traced once as a path. */
const LEAF =
  "M51 100C51.6 99.5 53.2 98.3 54.3 97C55.3 95.7 56.1 94.2 57.5 92C58.8 89.8 60.7 87.3 62.5 84C64.2 80.7 66.5 76.3 67.9 72C69.3 67.7 70.6 62.7 71.1 58C71.5 53.3 71.4 48.7 70.8 44C70.1 39.3 68.9 34 67.3 30C65.6 26 63.1 23 61 20C59 17 56.4 14.3 54.9 12C53.4 9.7 52.8 7.7 52.1 6C51.4 4.3 50 0 50 0C50 0 48.6 4.3 47.9 6C47.2 7.7 46.6 9.7 45.1 12C43.6 14.3 41 17 39 20C36.9 23 34.4 26 32.7 30C31.1 34 29.9 39.3 29.2 44C28.6 48.7 28.5 53.3 28.9 58C29.4 62.7 30.7 67.7 32.1 72C33.5 76.3 35.8 80.7 37.5 84C39.3 87.3 41.2 89.8 42.5 92C43.9 94.2 44.7 95.7 45.7 97C46.8 98.3 48.4 99.5 49 100Z";

/** The mark is one leaf spot. */
export function LeafMark() {
  return (
    <svg className="mark" viewBox="-16 -16 32 32" aria-hidden="true">
      <Spot r={11} />
    </svg>
  );
}

/** One hundred flat leaves, each in its own cell: what the 3D scene shows, for browsers without WebGL. */
export function FlatLeaves({ count, columns, rows }: { count: number; columns: number; rows: number }) {
  const spotted = Math.round(count);
  return (
    <div
      className="flatleaves"
      style={{ gridTemplate: `repeat(${rows}, minmax(0, 1fr)) / repeat(${columns}, minmax(0, 1fr))` }}
      aria-hidden="true"
    >
      {Array.from({ length: columns * rows }, (_, rank) => (
        <svg key={rank} viewBox="26 -4 48 108">
          <path d={LEAF} className="flatleaves__leaf" />
          <path d="M50 4V100" className="flatleaves__rib" />
          {rank < spotted ? (
            <g transform={`translate(${44 + ((rank * 7) % 12)} ${34 + ((rank * 11) % 30)})`}>
              <Spot r={8} />
            </g>
          ) : null}
        </svg>
      ))}
    </div>
  );
}
