import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import outlines from "../data/outlines.json";
import type { Transport } from "../data/types";
import { plane, toPath, toPlane } from "../lib/geo";
import { Coast } from "./Coast";
import { PlayButton } from "./Controls";

const KM_PER_LON = 85;
const VIEW = plane({ west: -86.2, east: -69.6, south: 38.4, north: 47.3 }, KM_PER_LON);
const LAND = toPath(VIEW, outlines.east.land, true);
const LAKES = toPath(VIEW, outlines.east.lakes, true);
const STATES = toPath(VIEW, outlines.east.states, false);

const LAKE_NAMES = [
  { name: "Lake Erie", lon: -80.9, lat: 42.35 },
  { name: "Lake Ontario", lon: -77.7, lat: 43.52 },
];

const [NEW_YORK_X, NEW_YORK_Y] = toPlane(VIEW, -74.0, 40.71);
const [MONTREAL_X, MONTREAL_Y] = toPlane(VIEW, -73.57, 45.5);

/** The real 1983 release, station by station, with the fitted puff drawn over it. */
export function TracerMap({ transport, opensAt = 40 }: { transport: Transport; opensAt?: number }) {
  const { tracer, puff_fit: fit } = transport;
  const { times, stations, release } = tracer;
  const strongest = transport.measured_max;

  const [index, setIndex] = useState(() => times.findIndex((t) => t.hours === opensAt));
  const [playing, setPlaying] = useState(false);
  const now = times[Math.max(0, index)];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % times.length), 900);
    return () => window.clearInterval(timer);
  }, [playing, times.length]);

  const [x0, y0] = toPlane(VIEW, release.lon, release.lat);
  const angle = (fit.bearing_deg * Math.PI) / 180;
  const puffAt = (hours: number) => {
    const reach = fit.speed_kmh * hours;
    return [x0 + reach * Math.sin(angle), y0 - reach * Math.cos(angle)] as const;
  };

  const path = useMemo(
    () =>
      times
        .filter((t) => t.centre_km)
        .map((t) => ({ hours: t.hours, x: x0 + t.centre_km![0], y: y0 - t.centre_km![1] })),
    [times, x0, y0],
  );

  const readings = new Map(now.samples);
  const travelled = path.filter((p) => p.hours <= now.hours);
  const centre = now.centre_km ? travelled.at(-1) : undefined;
  const [px, py] = puffAt(now.hours);
  const [endX, endY] = puffAt(times[times.length - 1].hours);
  const gap = centre ? Math.round(Math.hypot(centre.x - px, centre.y - py)) : null;
  const hours = now.hours === 1 ? "1 hour" : `${now.hours} hours`;
  const found = now.samples.filter(([, value]) => value > 0).length;

  return (
    <div className="tracer">
      <svg
        className="map"
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
        role="img"
        aria-label={`Map of the northeastern United States, ${hours} after the release. Gas was found at ${found} of ${now.samples.length} stations sampled.`}
      >
        <Coast land={LAND} lakes={LAKES} gap={7} />
        <path className="map__lines" d={STATES} />
        <circle className="map__town" cx={MONTREAL_X} cy={MONTREAL_Y} r={5} />
        <circle className="map__town" cx={NEW_YORK_X} cy={NEW_YORK_Y} r={5} />
        <line className="map__leader" x1={NEW_YORK_X} y1={NEW_YORK_Y} x2={NEW_YORK_X + 66} y2={NEW_YORK_Y + 62} />
        <line className="puff__course" x1={x0} y1={y0} x2={endX} y2={endY} />
        <ellipse
          className="puff__body"
          cx={px}
          cy={py}
          rx={35 + now.hours * 5}
          ry={15 + now.hours * fit.crosswind_growth}
          transform={`rotate(${fit.bearing_deg - 90} ${px} ${py})`}
        />

        {stations.map(([lat, lon], i) => {
          const [x, y] = toPlane(VIEW, lon, lat);
          const value = readings.get(i);
          if (value === undefined) return <circle key={i} className="station" cx={x} cy={y} r={4} />;
          if (value === 0) return <circle key={i} className="station station--none" cx={x} cy={y} r={8} />;
          const size = 10 + 26 * (Math.log1p(value) / Math.log1p(strongest));
          return (
            <g key={i} className="station--gas">
              <circle cx={x} cy={y} r={size} />
              {size > 16 ? <circle cx={x} cy={y} r={size * 0.62} /> : null}
              <circle cx={x} cy={y} r={size * 0.28} />
            </g>
          );
        })}

        {travelled.length > 1 ? (
          <polyline className="cloud__path" points={travelled.map((p) => `${p.x},${p.y}`).join(" ")} />
        ) : null}
        {centre ? <circle className="cloud__centre" cx={centre.x} cy={centre.y} r={13} /> : null}
        <circle className="puff__centre" cx={px} cy={py} r={13} />

        {LAKE_NAMES.map((lake) => {
          const [x, y] = toPlane(VIEW, lake.lon, lake.lat);
          return (
            <text key={lake.name} className="map__place" data-over="water" x={x} y={y} textAnchor="middle">
              {lake.name}
            </text>
          );
        })}
        <text className="map__place" x={MONTREAL_X - 24} y={MONTREAL_Y + 8} textAnchor="end">
          Montreal
        </text>
        <text className="map__place" data-over="water" x={NEW_YORK_X + 74} y={NEW_YORK_Y + 76}>
          New York City
        </text>

        <g className="release">
          <circle cx={x0} cy={y0} r={11} />
          <text x={x0 - 11} y={y0 + 46}>
            Released here
          </text>
        </g>
      </svg>

      <div className="tracer__controls">
        <PlayButton playing={playing} label="Play" onClick={() => setPlaying(!playing)} />
        <input
          className="range"
          type="range"
          min={0}
          max={times.length - 1}
          step={1}
          value={index}
          aria-label="Hours after the release"
          aria-valuetext={`${hours} after the release`}
          style={{ "--fill": `${(index / (times.length - 1)) * 100}%` } as CSSProperties}
          onChange={(event) => {
            setPlaying(false);
            setIndex(Number(event.target.value));
          }}
        />
        <p className="tracer__reading">
          <b>{hours} after release</b>
          <span>{gap === null ? "Too few readings to place the gas." : `The puff is ${gap} km off the gas.`}</span>
        </p>
      </div>

      <ul className="keys">
        <li>
          <span className="key key--dot" style={{ color: "var(--plum)" }} aria-hidden="true" />
          Gas measured, larger is stronger
        </li>
        <li>
          <span className="key key--ring" aria-hidden="true" />
          Sampled, no gas
        </li>
        <li>
          <span className="key key--line" style={{ color: "var(--plum)" }} aria-hidden="true" />
          Centre of the gas
        </li>
        <li>
          <span className="key key--dash" style={{ color: "var(--ink)" }} aria-hidden="true" />
          Fitted puff
        </li>
      </ul>
    </div>
  );
}
