import { useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import type { Payload } from "../data/types";
import { monthOf } from "../lib/chart";
import { clamp, fixed } from "../lib/format";

const W = 1000;
const H = 470;
const LEFT = 46;
const BASE = 436;
const TOP = 150;
const MOST = 40;
const RAIN = 118;

const y = (percent: number) => BASE - (percent / MOST) * (BASE - TOP);

/** Draw 2019 yourself, then see it counted. Scored exactly like the models, on the same weeks. */
export function DrawIt({ data }: { data: Payload }) {
  const { models, weekly } = data;
  const weeks = useMemo(() => {
    const seasons = (year: number, week: number) => weekly.rows.find((r) => r.year === year && r.week === week);
    return models.points.map((point) => {
      const row = seasons(models.split.test_season, point.target_week)!;
      return {
        date: row.date,
        rain: row.rainfall,
        counted: point.actual,
        before: seasons(2018, point.target_week)?.incidence ?? 0,
      };
    });
  }, [models, weekly]);
  const wettest = Math.max(...weeks.map((week) => week.rain));
  const forest = models.models.find((m) => m.key === "random_forest")!;

  const [guess, setGuess] = useState<(number | null)[]>(() => weeks.map(() => null));
  // Read when the pointer lifts, which can be before the last stroke has rendered.
  const latest = useRef(guess);
  const [open, setOpen] = useState(false);
  const last = useRef<number | null>(null);
  const [cursor, setCursor] = useState(0);
  const drawn = guess.filter((value) => value !== null).length;
  const complete = drawn === weeks.length;

  function keep(next: (number | null)[]) {
    latest.current = next;
    setGuess(next);
  }

  const step = (W - LEFT) / weeks.length;
  const x = (i: number) => LEFT + (i + 0.5) * step;

  /** Fills the weeks a fast drag jumped over, in a straight line from the last one drawn. */
  function put(now: (number | null)[], from: number | null, i: number, value: number) {
    const next = [...now];
    next[i] = value;
    const start = from === null ? null : now[from];
    if (from !== null && start !== null) {
      const way = Math.sign(i - from);
      for (let k = from + way; way && k !== i; k += way) next[k] = start + ((value - start) * (k - from)) / (i - from);
    }
    return next;
  }

  function draw(event: PointerEvent<SVGSVGElement>) {
    if (open || event.buttons !== 1) return;
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    const py = ((event.clientY - box.top) / box.height) * H;
    const i = clamp(Math.floor((px - LEFT) / step), 0, weeks.length - 1);
    const value = clamp(((BASE - py) / (BASE - TOP)) * MOST, 0, MOST);
    setCursor(i);
    keep(put(latest.current, last.current, i, value));
    last.current = i;
  }

  function lift() {
    last.current = null;
    if (latest.current.every((value) => value !== null)) setOpen(true);
  }

  function type(event: KeyboardEvent) {
    if (open) return;
    const now = guess[cursor] ?? guess[cursor - 1] ?? 10;
    const set = (i: number, value: number) => keep(latest.current.map((v, k) => (k === i ? clamp(value, 0, MOST) : v)));
    if (event.key === "ArrowUp") set(cursor, now + 1);
    else if (event.key === "ArrowDown") set(cursor, now - 1);
    else if (event.key === "ArrowRight") {
      const next = Math.min(weeks.length - 1, cursor + 1);
      set(cursor, now);
      if (guess[next] === null) set(next, now);
      setCursor(next);
    } else if (event.key === "ArrowLeft") setCursor(Math.max(0, cursor - 1));
    else if (event.key === "Enter" && complete) setOpen(true);
    else return;
    event.preventDefault();
  }

  function restart() {
    keep(weeks.map(() => null));
    setOpen(false);
    setCursor(0);
    last.current = null;
  }

  const mine = complete
    ? guess.reduce<number>((sum, value, i) => sum + Math.abs(value! - weeks[i].counted), 0) / weeks.length
    : null;
  const board = [
    ...models.models.map((m) => ({
      name: m.baseline ? "Repeating 2018\u2019s average" : m.label,
      miss: m.mae,
      you: false,
    })),
    ...(mine === null ? [] : [{ name: "You", miss: mine, you: true }]),
  ].sort((a, b) => a.miss - b.miss);
  const beaten = mine === null ? 0 : models.models.filter((m) => !m.baseline && mine < m.mae).length;
  const line = (values: (number | null)[]) => {
    let pen = "M";
    return values
      .map((value, i) => {
        if (value === null) {
          pen = "M";
          return "";
        }
        const piece = `${pen}${x(i).toFixed(1)} ${y(value).toFixed(1)}`;
        pen = "L";
        return piece;
      })
      .join("");
  };

  return (
    <div className="draw">
      <div className="draw__chart">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          data-open={open}
          tabIndex={0}
          role="application"
          aria-label="Draw your guess for 2019. Right and left arrows change the week, up and down arrows change the share of leaves with spots, Enter shows the count."
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            draw(event);
          }}
          onPointerMove={draw}
          onPointerUp={lift}
          onKeyDown={type}
        >
          {[0, 10, 20, 30, 40].map((tick) => (
            <g key={tick} className="draw__tick">
              <path d={`M${LEFT} ${y(tick)}H${W}`} />
              <text x={LEFT - 10} y={y(tick) + 5}>
                {tick === 40 ? "40%" : tick}
              </text>
            </g>
          ))}
          {weeks.map((week, i) => {
            const wide = step * 0.74;
            return (
              <g key={week.date} transform={`translate(${x(i) - wide / 2} 0)`} style={{ "--i": i } as CSSProperties}>
                <rect fill="url(#ink-rain)" width={wide} height={(week.rain / wettest) * RAIN} />
                <rect className="draw__past" y={y(week.before)} width={wide} height={BASE - y(week.before)} />
                <rect className="draw__count" y={y(week.counted)} width={wide} height={BASE - y(week.counted)} />
              </g>
            );
          })}
          {weeks.map((week, i) =>
            i && monthOf(week.date) !== monthOf(weeks[i - 1].date) ? (
              <text key={week.date} className="draw__month" x={x(i)} y={H - 8}>
                {monthOf(week.date)}
              </text>
            ) : null,
          )}
          {open ? <path className="draw__line draw__line--forest" d={line(forest.predictions)} pathLength={1} /> : null}
          <path className="draw__line" d={line(guess)} />
          {drawn === 0 && !open ? (
            <g className="draw__start" transform={`translate(${x(0)} ${y(28)})`}>
              <circle r={9} />
              <text x={44} y={7}>
                Press here and drag to October
              </text>
            </g>
          ) : null}
        </svg>
        <ul className="keys">
          <li>
            <svg className="key" aria-hidden="true">
              <rect width="100%" height="100%" fill="url(#ink-rain)" />
            </svg>
            Rain in 2019
          </li>
          {open ? null : (
            <li>
              <svg className="key" aria-hidden="true">
                <rect width="100%" height="100%" fill="url(#ink-past)" />
              </svg>
              Leaf spot in 2018
            </li>
          )}
          <li>
            <span className="key key--line" style={{ color: "var(--ink)" }} />
            Your guess
          </li>
          {open ? (
            <>
              <li>
                <span className="key" style={{ background: "var(--rust)" }} />
                Leaf spot counted in 2019
              </li>
              <li>
                <span className="key key--line" style={{ color: "var(--green)" }} />
                Random forest
              </li>
            </>
          ) : null}
        </ul>
      </div>

      <div className="draw__side" aria-live="polite">
        {open ? (
          <>
            <h3>
              {mine === null
                ? "The rust bars are the real count."
                : beaten === 4
                  ? "You beat all four models."
                  : beaten
                    ? `You beat ${beaten} of the four models.`
                    : "The models got closer than you."}
            </h3>
            <ol className="board">
              {board.map((row) => (
                <li key={row.name} data-you={row.you}>
                  <span>{row.name}</span>
                  <b>{fixed(row.miss, 1)}</b>
                </li>
              ))}
            </ol>
            <p className="aside">
              Average miss in percentage points, over the same {weeks.length} weeks. No model clearly beats writing down
              2018&rsquo;s average every time.
            </p>
            <button type="button" className="button" onClick={restart}>
              Draw it again
            </button>
          </>
        ) : (
          <>
            <p>
              The models learned from 2018, then had to call 2019 from its weather. You get 2018&rsquo;s counts and
              2019&rsquo;s rain. Drag across the chart to draw the share of leaves with spots in each week.
            </p>
            {drawn > 0 && !complete ? <p className="draw__left">{weeks.length - drawn} weeks left to draw.</p> : null}
            <button type="button" className="textlink" onClick={() => setOpen(true)}>
              Skip the drawing, show me
            </button>
          </>
        )}
      </div>
    </div>
  );
}
