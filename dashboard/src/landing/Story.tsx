import { useEffect, useRef, useState } from "react";
import { FlatLeaves } from "../components/LeafMark";
import type { Payload } from "../data/types";
import { clamp, day, fixed } from "../lib/format";
import { hrefFor } from "../lib/router";
import { useLeafStage } from "../scene/useLeafStage";

const GROUNDS = { shoots: ["--deep", "--shoot-ink"], plate: ["--paper", "--plate-ink"] } as {
  shoots: [string, string];
  plate: [string, string];
};

/** The cover, and the counting plate its hundred leaves fly to when you scroll. */
export function Story({ data }: { data: Payload }) {
  const { rows } = data.weekly;
  const worst = rows.reduce((top, row) => (row.incidence > top.incidence ? row : top), rows[0]);
  const spotted = Math.round(worst.incidence);

  const track = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const { stage, failed, grid } = useLeafStage(view, table, GROUNDS);
  const [counting, setCounting] = useState(false);

  useEffect(() => {
    if (!stage) return;
    stage.watchTurn((turn) => view.current?.style.setProperty("--turn", String(turn)));
    stage.setTargets({ count: worst.incidence, severity: worst.severity, rain: worst.rainfall });
  }, [stage, worst]);

  useEffect(() => {
    const follow = () => {
      if (!track.current || !view.current) return;
      const { top, height } = track.current.getBoundingClientRect();
      const p = clamp(-top / (height - window.innerHeight), 0, 1);
      const flight = clamp((p - 0.08) / 0.5, 0, 1);
      stage?.setProgress(flight);
      if (!stage) view.current.style.setProperty("--turn", flight > 0.5 ? "1" : "0");
      setCounting(flight > 0.5);
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
  }, [stage]);

  return (
    <div className="story" ref={track}>
      <section className="stage" ref={view} data-step={counting ? "count" : "cover"}>
        <div className="cover on-deep" inert={counting}>
          <h1>
            <span className="cover__cause">
              Rain
              <br />
              this week.
            </span>{" "}
            <span className="cover__effect">
              Leaf spot
              <br />
              next week?
            </span>
          </h1>
          <div className="cover__lede">
            <p>
              PhytoGuard is a student lab. It tests whether one week&rsquo;s weather can warn a coffee nursery about the
              next. So far, it can&rsquo;t.
            </p>
            <a href={hrefFor("overview")}>Open the lab</a>
          </div>
        </div>

        <div className="plate" inert={!counting}>
          <div className="plate__text">
            <h2>At its worst, {spotted} leaves in every 100 had spots.</h2>
            <p>
              A nursery in Karnataka counted its seedlings every week for two monsoons. This is the week of{" "}
              {day(worst.date)}, when {fixed(worst.rainfall, 0)} mm of rain fell. How many leaves are spotted is their
              count. Which ones is our guess.
            </p>
          </div>
        </div>
        <div className="plate__table" ref={table}>
          {failed ? <FlatLeaves count={worst.incidence} {...grid} /> : null}
        </div>
      </section>
    </div>
  );
}
