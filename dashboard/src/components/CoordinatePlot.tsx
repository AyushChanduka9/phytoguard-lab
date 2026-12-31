/** Sites plotted on a latitude–longitude grid. Real coordinates, not a political map. */

type Point = {
  name: string;
  lat: number;
  lon: number;
  tone: "field" | "context";
  n?: number;
};

const W = 760;
const H = 300;
const PAD = { top: 16, right: 18, bottom: 28, left: 42 };

const LON = { min: -70, max: 95 };
const LAT = { min: -32, max: 22 };

export function CoordinatePlot({ points }: { points: Point[] }) {
  const x = (lon: number) =>
    PAD.left + ((lon - LON.min) / (LON.max - LON.min)) * (W - PAD.left - PAD.right);
  const y = (lat: number) =>
    PAD.top + ((LAT.max - lat) / (LAT.max - LAT.min)) * (H - PAD.top - PAD.bottom);

  const lonTicks = [-60, -30, 0, 30, 60, 90];
  const latTicks = [-30, -20, -10, 0, 10, 20];

  // One label for the Brazil cluster rather than eleven overlapping ones.
  const context = points.filter((p) => p.tone === "context");
  const field = points.filter((p) => p.tone === "field");
  const clusterX = context.length
    ? context.reduce((sum, p) => sum + x(p.lon), 0) / context.length
    : 0;
  const clusterY = context.length ? Math.max(...context.map((p) => y(p.lat))) : 0;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={`Latitude and longitude of every site in this repository: ${field
        .map((p) => p.name)
        .join(", ")} in India, and ${context.length} wheat sites in Brazil.`}
      style={{ maxWidth: "100%" }}
    >
      {lonTicks.map((lon) => (
        <g key={`lon-${lon}`}>
          <line className="plot__grid" x1={x(lon)} y1={PAD.top} x2={x(lon)} y2={H - PAD.bottom} />
          <text className="plot__tick" x={x(lon)} y={H - PAD.bottom + 16} textAnchor="middle">
            {lon}
          </text>
        </g>
      ))}
      {latTicks.map((lat) => (
        <g key={`lat-${lat}`}>
          <line
            className="plot__grid"
            x1={PAD.left}
            y1={y(lat)}
            x2={W - PAD.right}
            y2={y(lat)}
            strokeWidth={lat === 0 ? 1.5 : 1}
          />
          <text className="plot__tick" x={PAD.left - 8} y={y(lat) + 4} textAnchor="end">
            {lat}
          </text>
        </g>
      ))}

      <text className="plot__tick" x={W - PAD.right} y={y(0) - 6} textAnchor="end">
        equator
      </text>

      {context.map((point) => (
        <circle
          key={`${point.name}-${point.lat}-${point.lon}`}
          className="plot__site plot__site--context"
          cx={x(point.lon)}
          cy={y(point.lat)}
          r={4}
        >
          <title>{`${point.name}: ${point.lat.toFixed(2)}, ${point.lon.toFixed(2)}`}</title>
        </circle>
      ))}

      {context.length ? (
        <text className="plot__label" x={clusterX} y={clusterY + 20} textAnchor="middle">
          {context.length} wheat sites, Brazil
        </text>
      ) : null}

      {field.map((point) => (
        <g key={point.name}>
          <circle className="plot__site" cx={x(point.lon)} cy={y(point.lat)} r={6}>
            <title>{`${point.name}: ${point.lat.toFixed(2)}, ${point.lon.toFixed(2)}`}</title>
          </circle>
          <text className="plot__label" x={x(point.lon)} y={y(point.lat) - 12} textAnchor="middle">
            {point.name}
          </text>
        </g>
      ))}

      <rect
        className="plot__frame"
        x={PAD.left}
        y={PAD.top}
        width={W - PAD.left - PAD.right}
        height={H - PAD.top - PAD.bottom}
      />
    </svg>
  );
}
