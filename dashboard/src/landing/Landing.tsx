import { lazy, Suspense, useState } from "react";
import type { Payload } from "../data/types";
import { day } from "../lib/format";
import { hrefFor } from "../lib/router";
import type { PageId } from "../lib/router";
import { DrawIt } from "./DrawIt";
import { Preview } from "./Previews";
import { Rings } from "./Rings";
import { Story } from "./Story";
import "./landing.css";

const TracerMap = lazy(() => import("../components/TracerMap").then((m) => ({ default: m.TracerMap })));

const PLAIN_CHANGES = [
  "More seasons or nurseries, counted the same way.",
  "Tests that only ever predict forward in time. These are already coded.",
  "A check at a nursery the models never saw.",
];

const CONTENTS: { page: PageId; name: string; text: string }[] = [
  { page: "overview", name: "Overview", text: "Seven decisions, two maps and how far along it is" },
  { page: "disease", name: "Disease and weather", text: "All 44 weeks, against five weather readings" },
  { page: "models", name: "Models", text: "What each one predicted, and by how much it missed" },
  { page: "try", name: "Try it", text: "Set the weather and watch a hundred leaves" },
  { page: "transport", name: "Transport", text: "A gas release in 1983, played hour by hour" },
  { page: "card", name: "Farmer card", text: "What a grower would be told, and what they never would" },
];

export default function Landing({ data }: { data: Payload }) {
  const { weekly, transport, status } = data;
  const [open, setOpen] = useState<PageId>("overview");

  const last = transport.tracer.times.filter((t) => t.centre_km).at(-1)!;
  const angle = (transport.puff_fit.bearing_deg * Math.PI) / 180;
  const reach = transport.puff_fit.speed_kmh * last.hours;
  const drift = Math.round(
    Math.hypot(last.centre_km![0] - reach * Math.sin(angle), last.centre_km![1] - reach * Math.cos(angle)),
  );

  return (
    <div className="landing">
      <Story data={data} />

      <section className="yours">
        <h2>Can you beat the models? Draw 2019.</h2>
        <DrawIt data={data} />
      </section>

      <section className="monsoons">
        <div className="monsoons__head">
          <h2>Two monsoons, as rings on water</h2>
          <p>
            Each blue ripple is a week&rsquo;s rain. The rust spot inside it is the share of leaves with spots. 2019 was
            wetter, and far more spotted.
          </p>
        </div>
        <Rings rows={weekly.rows} />
      </section>

      <section className="gas">
        <Suspense fallback={<div className="tracer" />}>
          <TracerMap transport={transport} opensAt={last.hours} />
        </Suspense>
        <div className="gas__text">
          <h2>Then the lab asked the wind.</h2>
          <p className="gas__miss">
            {drift}
            <span> km</span>
          </p>
          <p>
            is how far its wind model had strayed from a real gas cloud after {last.hours} hours. The gas was let go in
            Ohio in 1983 to test exactly this. It&rsquo;s an inert gas, so it says nothing about crop disease.
          </p>
        </div>
      </section>

      <section className="verdict on-deep">
        <h2>Is it ready to publish a disease forecast?</h2>
        <p className="verdict__word">{status.gate_outcomes[0].decision}</p>
        <div className="verdict__text">
          <p>The lab&rsquo;s own ruling, {day(status.gate_date.slice(0, 10))}. Three things would change it.</p>
          <ol>
            {PLAIN_CHANGES.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ol>
        </div>
      </section>

      <section className="contents">
        <ul>
          {CONTENTS.map(({ page, name, text }) => (
            <li key={page}>
              <a
                href={hrefFor(page)}
                data-open={page === open}
                onPointerEnter={() => setOpen(page)}
                onFocus={() => setOpen(page)}
              >
                <b>{name}</b>
                <span>{text}</span>
              </a>
            </li>
          ))}
        </ul>
        <Preview page={open} data={data} />
      </section>
    </div>
  );
}
