import type { CSSProperties } from "react";
import { PlayButton } from "../components/Controls";
import type { WeekRow } from "../data/types";
import { day } from "../lib/format";

const HALF = 46;

/** Both seasons in one strip: rain hangs from the top, spotted leaves rise from the bottom.
 * It is also the control. A native range input lies over the chart, one step per week. */
export function SeasonStrip({
  rows,
  index,
  onChange,
  calls,
  playing,
  onPlay,
}: {
  rows: WeekRow[];
  index: number;
  onChange: (index: number) => void;
  /** The model's prediction for each week, once the story reaches it. */
  calls: (number | null)[] | null;
  playing: boolean;
  onPlay: () => void;
}) {
  const row = rows[index];
  const maxRain = Math.max(...rows.map((r) => r.rainfall));
  const maxSpots = Math.max(...rows.map((r) => r.incidence));
  const split = rows.findIndex((r) => r.year !== rows[0].year);
  const spotted = Math.round(row.incidence);

  return (
    <div className="season" style={{ "--weeks": rows.length } as CSSProperties}>
      <div className="wrap season__grid">
        <div className="season__reading">
          <p className="season__week">Week of {day(row.date)}</p>
          <p className="season__figure" data-tone="disease">
            <b>{spotted}</b> of 100 leaves spotted
          </p>
          <p className="season__figure" data-tone="weather">
            <b>{Math.round(row.rainfall)}</b> mm of rain
          </p>
        </div>

        <PlayButton playing={playing} label="Play both seasons" onClick={onPlay} />

        <div className="season__chart">
          <div className="season__plot">
            <svg viewBox={`0 0 ${rows.length * 10} 100`} preserveAspectRatio="none" aria-hidden="true">
              {rows.map((week, i) => {
                const rain = (week.rainfall / maxRain) * HALF;
                const spots = (week.incidence / maxSpots) * HALF;
                const call = calls?.[i];
                return (
                  <g key={week.date} className={i === index ? "is-now" : undefined} data-quiet={calls ? i < split : undefined}>
                    <rect className="season__rain" x={i * 10 + 1.2} y={0} width={7.6} height={rain} />
                    <rect className="season__spots" x={i * 10 + 1.2} y={100 - spots} width={7.6} height={spots} />
                    {typeof call === "number" ? (
                      <rect className="season__call" x={i * 10} y={100 - (call / maxSpots) * HALF - 1.4} width={10} height={2.8} />
                    ) : null}
                  </g>
                );
              })}
            </svg>
            <span className="season__marker" style={{ "--at": index } as CSSProperties} aria-hidden="true">
              <svg viewBox="0 0 28 28" width="28" height="28">
                <circle cx="14" cy="14" r="14" />
                <path d="M11 9l-5 5 5 5M17 9l5 5-5 5" />
              </svg>
            </span>
            <input
              type="range"
              min={0}
              max={rows.length - 1}
              step={1}
              value={index}
              aria-label="Week"
              aria-valuetext={`Week of ${day(row.date)}: ${spotted} of 100 leaves spotted, ${Math.round(row.rainfall)} millimetres of rain`}
              onChange={(event) => onChange(Number(event.target.value))}
            />
          </div>
          <p className="season__years" aria-hidden="true">
            <span>2018</span>
            <span>2019</span>
          </p>
        </div>
      </div>
    </div>
  );
}
