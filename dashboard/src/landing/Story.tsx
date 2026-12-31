import { useEffect, useMemo, useRef, useState } from "react";
import { FlatLeaves } from "../components/LeafMark";
import type { Payload } from "../data/types";
import { clamp, day } from "../lib/format";
import { hrefFor } from "../lib/router";
import { boundary } from "../scene/grid";
import { useLeafStage } from "../scene/useLeafStage";
import { SeasonStrip } from "./SeasonStrip";

/** Where each part of the scroll starts, as a share of the pinned distance. */
const LAY_OUT = [0.08, 0.42] as const;
const STEPS = [0.2, 0.68] as const;

/** The pinned opening. Scrolling moves the same hundred leaves from the branch to the counting
 * table, then singles out the ones the model missed. The season strip picks the week throughout. */
export function Story({ data }: { data: Payload }) {
  const { rows } = data.weekly;
  const worst = rows.reduce((best, row, i) => (row.incidence > rows[best].incidence ? i : best), 0);

  const [index, setIndex] = useState(worst);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(0);

  const track = useRef<HTMLDivElement>(null);
  const stageBox = useRef<HTMLDivElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const headline = useRef<HTMLHeadingElement>(null);
  const { stage, failed, grid } = useLeafStage(stageBox, table, headline);

  const model = useMemo(() => {
    const scored = data.models.models.filter((m) => !m.baseline);
    return scored.reduce((best, m) => (m.rmse < best.rmse ? m : best), scored[0]);
  }, [data]);

  const calls = useMemo(
    () =>
      rows.map((row) => {
        if (row.year !== data.models.split.test_season) return null;
        const at = data.models.points.findIndex((p) => p.target_week === row.week);
        return at === -1 ? null : model.predictions[at];
      }),
    [rows, data, model],
  );

  const row = rows[index];
  const counted = Math.round(row.incidence);
  const call = calls[index];
  const called = call === null ? null : Math.round(call);

  useEffect(() => {
    stage?.setTargets({ count: row.incidence, severity: row.severity, rain: row.rainfall });
  }, [stage, row]);

  const showsMiss = step === 2 && called !== null && counted > called;
  useEffect(() => {
    stage?.setMiss(called ?? 0, counted, showsMiss ? 1 : 0);
  }, [stage, called, counted, showsMiss]);

  useEffect(() => {
    let frame = 0;
    function read() {
      frame = 0;
      if (!track.current || !stageBox.current) return;
      const box = track.current.getBoundingClientRect();
      const along = clamp(-box.top / (box.height - stageBox.current.offsetHeight), 0, 1);
      stage?.setProgress((along - LAY_OUT[0]) / (LAY_OUT[1] - LAY_OUT[0]));
      setStep(along < STEPS[0] ? 0 : along < STEPS[1] ? 1 : 2);
    }
    const queue = () => {
      frame ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [stage]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setIndex((now) => (now + 1) % rows.length);
    }, 750);
    return () => window.clearInterval(timer);
  }, [playing, rows.length]);

  function pick(next: number) {
    setPlaying(false);
    setIndex(next);
  }

  function play() {
    if (!playing && index === worst) setIndex(0);
    setPlaying(!playing);
  }

  return (
    <div className="story" ref={track}>
      <section className="story__stage" data-step={step} aria-label="One hundred leaves, week by week">
        <div
          className={stage ? "story__scene is-ready" : "story__scene"}
          ref={stageBox}
          role="img"
          aria-label={`One hundred coffee leaves in the rain. ${counted} of them have brown spots, the share the nursery counted in the week of ${day(row.date)}.`}
        />

        <div className="story__copy wrap">
          <div className={step === 0 ? "story__hero" : "story__hero is-away"} inert={step !== 0}>
            <h1 ref={headline}>Can we see leaf disease coming?</h1>
            <p>PhytoGuard tests whether weather can warn a coffee nursery one week ahead. So far, it can&rsquo;t.</p>
            <div className="actions">
              <a className="button" href={hrefFor("overview")}>
                Open the dashboard
              </a>
              <a className="button button--plain" href={hrefFor("try")}>
                Try the model
              </a>
            </div>
          </div>

          <div className={step === 1 ? "story__step" : "story__step is-away"} data-at="1" inert={step !== 1}>
            <h2>{counted} of every 100 leaves had spots.</h2>
            <p>
              The nursery checked its seedlings each week and counted. How many leaves are spotted here is the record.
              Which ones is our guess.
            </p>
          </div>

          <div className={step === 2 ? "story__step" : "story__step is-away"} data-at="2" inert={step !== 2}>
            {called === null ? (
              <>
                <h2>No prediction for this week.</h2>
                <p>The models learned from 2018, so only 2019 tests them. Drag into the second season.</p>
              </>
            ) : (
              <>
                <h2>The best model said {called}.</h2>
                <p>
                  A {model.label.toLowerCase()} trained on 2018, shown only the week before.{" "}
                  {counted > called
                    ? `The bright leaves are the ${counted - called} it missed.`
                    : "This week it came close."}
                </p>
              </>
            )}
          </div>

          <div className="story__table" ref={table}>
            {failed ? (
              <FlatLeaves
                count={row.incidence}
                missed={showsMiss ? { from: called, to: counted } : undefined}
                {...grid}
              />
            ) : null}
            <div className="story__marks" data-shown={step === 2 && called !== null} aria-hidden="true">
              <svg viewBox={`0 0 ${grid.columns} ${grid.rows}`} preserveAspectRatio="none">
                <path className="is-count" d={boundary(counted, grid)} />
                {called !== null ? <path className="is-call" d={boundary(called, grid)} /> : null}
              </svg>
              {called !== null ? (
                <span className="mark mark--call" style={{ insetInlineStart: `${edge(called, grid.rows, grid.columns, "top")}%` }}>
                  model {called}
                </span>
              ) : null}
              <span className="mark mark--count" style={{ insetInlineStart: `${edge(counted, grid.rows, grid.columns, "bottom")}%` }}>
                counted {counted}
              </span>
            </div>
          </div>
        </div>

        <SeasonStrip
          rows={rows}
          index={index}
          onChange={pick}
          calls={step === 2 ? calls : null}
          playing={playing}
          onPlay={play}
        />
      </section>
    </div>
  );
}

/** Where a boundary line meets the top or the bottom of the table, in percent of its width. */
function edge(count: number, rows: number, columns: number, end: "top" | "bottom") {
  const column = Math.floor(count / rows) + (end === "top" && count % rows ? 1 : 0);
  return (column / columns) * 100;
}
