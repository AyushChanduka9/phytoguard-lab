import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Spot } from "../components/Inks";
import type { WeekRow } from "../data/types";
import { monthOf } from "../lib/chart";
import { day, fixed } from "../lib/format";

const WIDTH = 1440;
const HEIGHT = 480;
const LEFT = 150;
const LANES: Record<number, number> = { 2018: 100, 2019: 330 };
const WIDEST = 88;

/** Areas carry the values, so a week with four times the rain covers four times the paper. */
const rainRadius = (mm: number, most: number) => WIDEST * Math.sqrt(mm / most);
const spotRadius = (percent: number) => 44 * Math.sqrt(percent / 100);

/** Every counted week as a raindrop's ripple, with the leaf spot it was counted beside. */
export function Rings({ rows }: { rows: WeekRow[] }) {
  const wettest = rows.reduce((top, row) => (row.rainfall > top.rainfall ? row : top), rows[0]);
  const [picked, setPicked] = useState<WeekRow | null>(null);
  const [landed, setLanded] = useState(false);
  const figure = useRef<HTMLElement>(null);
  const shown = picked ?? wettest;

  const years = [...new Set(rows.map((row) => row.year))];
  const longest = Math.max(...years.map((year) => rows.filter((row) => row.year === year).length));
  const step = (WIDTH - LEFT - 50) / (longest - 1);

  useEffect(() => {
    const target = figure.current;
    if (!target) return;
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setLanded(true), { threshold: 0.35 });
    seen.observe(target);
    return () => seen.disconnect();
  }, []);

  return (
    <figure className="rings" ref={figure} data-landed={landed}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Rain and leaf spot in ${rows.length} weeks. The widest ring, ${fixed(wettest.rainfall, 0)} millimetres, is the week of ${day(wettest.date)}. The same numbers are in the table on the Disease and weather page.`}
        onPointerLeave={() => setPicked(null)}
      >
        {years.map((year) => {
          const lane = rows.filter((row) => row.year === year);
          return (
            <g key={year} transform={`translate(${LEFT} ${LANES[year]})`}>
              <text className="rings__year" x={-LEFT} y={14}>
                {year}
              </text>
              {lane.map((row, i) =>
                i && monthOf(row.date) !== monthOf(lane[i - 1].date) ? (
                  <text key={row.date} className="rings__month" x={i * step} y={112}>
                    {monthOf(row.date)}
                  </text>
                ) : null,
              )}
              {lane.map((row, i) => {
                const rain = rainRadius(row.rainfall, wettest.rainfall);
                const ripples = [];
                for (let r = rain; r > 3; r -= 6.2) ripples.push(<circle key={r} r={r} />);
                return (
                  <g
                    key={row.date}
                    className="week"
                    data-on={shown === row}
                    transform={`translate(${i * step} 0)`}
                    style={{ "--i": i } as CSSProperties}
                  >
                    <g className="week__rain">{ripples}</g>
                    <g className="week__spot">
                      <Spot r={spotRadius(row.incidence)} />
                    </g>
                  </g>
                );
              })}
              {lane.map((row, i) => (
                <rect
                  key={row.date}
                  className="week__target"
                  x={i * step - step / 2}
                  y={-105}
                  width={step}
                  height={225}
                  onPointerEnter={() => setPicked(row)}
                />
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption>
        <b>Week of {day(shown.date)}</b>
        <span className="is-rain">{fixed(shown.rainfall, 0)} mm of rain</span>
        <span className="is-spot">{fixed(shown.incidence, 0)} in 100 leaves spotted</span>
        <span className="rings__hint">Move along the weeks to read each one.</span>
      </figcaption>
    </figure>
  );
}
