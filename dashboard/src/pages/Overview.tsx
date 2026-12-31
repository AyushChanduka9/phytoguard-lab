import { useState } from "react";
import type { ReactNode } from "react";
import { Coast } from "../components/Coast";
import { Spot as LeafSpot } from "../components/Inks";
import { Section, Source, Table } from "../components/Page";
import outlines from "../data/outlines.json";
import type { GateOutcome, Payload } from "../data/types";
import { day, fixed, sentence } from "../lib/format";
import { plane, toPath, toPlane } from "../lib/geo";
import type { Plane } from "../lib/geo";
import "./overview.css";

export default function Overview({ data }: { data: Payload }) {
  const { status } = data;
  const refused = status.gate_outcomes.filter((gate) => gate.decision.startsWith("NO-GO"));
  const agreed = status.gate_outcomes.filter((gate) => !gate.decision.startsWith("NO-GO"));

  return (
    <>
      <header className="question">
        <h1>If you know where the wind blew, can you predict crop disease better than from weather alone?</h1>
        <div>
          <p>
            The lab can&rsquo;t say yet. It has one coffee nursery, two seasons and a wind model that fails its own
            test.
          </p>
          <p className="aside">In its own words: &ldquo;{status.question}&rdquo;</p>
        </div>
      </header>

      <section className="rulings" aria-label="What the lab will and won&rsquo;t claim">
        <Rulings call="NO-GO" gates={refused}>
          <h3 className="rulings__turn">What would change the first one</h3>
          <ol className="changes">
            {status.would_change_decision.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </Rulings>
        <Rulings call="GO" gates={agreed} />
        <Source>
          <code>research/decisions/go_nogo.md</code>, {day(status.gate_date.slice(0, 10))}. The first ruling is enforced
          in code: <code>train_baselines.py --publication</code> stops with an error.
        </Source>
      </section>

      <WhereFrom data={data} />

      <Section
        title="How close it is"
        intro={
          <p>
            The lab&rsquo;s own rough estimates, {day(status.status_date)}, with its note on each. They measure
            evidence, so finished code doesn&rsquo;t count for much.
          </p>
        }
      >
        <ul className="progress">
          {status.completion.map((slice) => (
            <li key={slice.slice}>
              <h3>{sentence(slice.slice)}</h3>
              <span className="progress__bar" aria-hidden="true">
                <span style={{ width: `${slice.percent}%` }} />
              </span>
              <b>{slice.percent}%</b>
              <p>{slice.blocker}</p>
            </li>
          ))}
        </ul>
        <Source>
          <code>research/STATUS.md</code>
        </Source>
      </Section>
    </>
  );
}

function Rulings({ call, gates, children }: { call: string; gates: GateOutcome[]; children?: ReactNode }) {
  return (
    <div className="rulings__side" data-call={call}>
      <h2>{call}</h2>
      <ul>
        {gates.map((gate) => {
          const limit = gate.decision.split(" (")[1];
          return (
            <li key={gate.track}>
              <h3>{gate.track}</h3>
              <p>
                {asWritten(gate.why)}.{limit ? ` ${sentence(limit.replace(")", ""))}.` : null}
              </p>
            </li>
          );
        })}
      </ul>
      {children}
    </div>
  );
}

/** Capitalises prose, and leaves "n = 44" and file paths the way the record has them. */
function asWritten(text: string) {
  return /^[a-z]{2,}[ -]/.test(text) ? sentence(text) : text;
}

/* --- the two maps ------------------------------------------------------------- */

/** Both maps show the same number of kilometres, so distances can be compared by eye. */
const WIDE_KM = 2800;
const TALL_KM = 2550;

function frame(west: number, north: number): Plane {
  const south = north - TALL_KM / 111;
  const perLon = 111.32 * Math.cos((((north + south) / 2) * Math.PI) / 180);
  return plane({ west, east: west + WIDE_KM / perLon, south, north }, perLon);
}

const INDIA = frame(66.4, 26.5);
const BRAZIL = frame(-62.5, -9.5);

type Spot = { id: string; name: string; lat: number; lon: number; n: number; at?: Side };

type Side = "left" | "right" | "above" | "above left" | "below left";

/** Where each name sits beside its dot, chosen by hand so none of them touch. */
const LABEL_AT: Record<string, Side> = {
  "Patos de Minas": "right",
  Uberaba: "left",
  Planaltina: "right",
  "Campo Verde": "left",
  Dourados: "left",
  Londrina: "above",
  Palotina: "left",
  "Campo Mourão": "above left",
  Itaberá: "right",
  Guarapuava: "below left",
  Palmeira: "right",
};

function WhereFrom({ data }: { data: Payload }) {
  const { coffee, brazil } = data.sites;
  const [active, setActive] = useState<string | null>(null);

  const nursery: Spot = {
    id: coffee.name,
    name: coffee.name,
    lat: coffee.lat,
    lon: coffee.lon,
    n: coffee.n,
    at: "right",
  };
  const wheat: Spot[] = brazil.sites.map((site) => ({
    id: `${site.name}, ${site.state}`,
    name: site.name,
    lat: site.lat,
    lon: site.lon,
    n: site.n,
    at: LABEL_AT[site.name] ?? "right",
  }));

  return (
    <Section
      tone="tint"
      title="Where the numbers come from"
      intro={
        <p>
          Both maps share one scale, and show coastlines only. A larger mark means more rows. The coffee is the study.
          The wheat only tests the code.
        </p>
      }
    >
      <div className="atlas">
        <SiteMap
          title="Coffee, Karnataka, India"
          note={`${coffee.n} weekly counts of Myrothecium leaf spot.`}
          view={INDIA}
          land={outlines.india.land}
          spots={[nursery]}
          waters={[
            { name: "Arabian Sea", lon: 69.4, lat: 14.6 },
            { name: "Bay of Bengal", lon: 87.2, lat: 15.2 },
          ]}
          kind="study"
          active={active}
          onActive={setActive}
        />
        <SiteMap
          title="Wheat, Brazil. Not India"
          note={`${brazil.n} records of wheat blast, from the public r4pde table.`}
          view={BRAZIL}
          land={outlines.brazil.land}
          spots={wheat}
          waters={[{ name: "Atlantic Ocean", lon: -41.6, lat: -28.6 }]}
          kind="standin"
          active={active}
          onActive={setActive}
        />
        <Table caption="Every labelled site in the repository" narrow>
          <thead>
            <tr>
              <th scope="col">Site</th>
              <th scope="col" className="num">
                Latitude
              </th>
              <th scope="col" className="num">
                Longitude
              </th>
              <th scope="col" className="num">
                Rows
              </th>
            </tr>
          </thead>
          <SiteRows
            heading="India. Coffee, Myrothecium leaf spot"
            spots={[nursery]}
            active={active}
            onActive={setActive}
          />
          <SiteRows
            heading="Brazil, not India. Wheat, wheat blast"
            spots={wheat}
            active={active}
            onActive={setActive}
          />
        </Table>
      </div>
      <Source>
        <code>data/catalog.csv</code>, and the r4pde BlastWheat table
      </Source>
    </Section>
  );
}

function SiteRows({
  heading,
  spots,
  active,
  onActive,
}: {
  heading: string;
  spots: Spot[];
  active: string | null;
  onActive: (id: string | null) => void;
}) {
  return (
    <tbody>
      <tr className="group">
        <th scope="rowgroup" colSpan={4}>
          {heading}
        </th>
      </tr>
      {spots.map((spot) => (
        <tr
          key={spot.id}
          data-active={active === spot.id}
          onPointerEnter={() => onActive(spot.id)}
          onPointerLeave={() => onActive(null)}
        >
          <th scope="row">{spot.id}</th>
          <td className="num">{fixed(spot.lat, 2)}</td>
          <td className="num">{fixed(spot.lon, 2)}</td>
          <td className="num">{spot.n}</td>
        </tr>
      ))}
    </tbody>
  );
}

function SiteMap({
  title,
  note,
  view,
  land,
  spots,
  waters,
  kind,
  active,
  onActive,
}: {
  title: string;
  note: string;
  view: Plane;
  land: number[][];
  spots: Spot[];
  waters: { name: string; lon: number; lat: number }[];
  kind: "study" | "standin";
  active: string | null;
  onActive: (id: string | null) => void;
}) {
  return (
    <figure className="figure sites" data-kind={kind}>
      <h3>{title}</h3>
      <svg
        className="map"
        viewBox={`0 0 ${view.width} ${view.height}`}
        role="img"
        aria-label={`${title}. ${spots.length === 1 ? "One site" : `${spots.length} sites`}, listed in the table below.`}
      >
        <Coast land={toPath(view, land, true)} gap={15} />
        {waters.map((water) => {
          const [x, y] = toPlane(view, water.lon, water.lat);
          return (
            <text key={water.name} className="sites__water" x={x} y={y}>
              {water.name}
            </text>
          );
        })}
        {spots.map((spot) => {
          const [x, y] = toPlane(view, spot.lon, spot.lat);
          const r = 17 + 4.6 * Math.sqrt(spot.n);
          return (
            <g
              key={spot.id}
              className="sites__mark"
              data-active={active === spot.id}
              transform={`translate(${x} ${y})`}
              onPointerEnter={() => onActive(spot.id)}
              onPointerLeave={() => onActive(null)}
            >
              <title>
                {spot.id}, {spot.n} rows
              </title>
              {kind === "study" ? <LeafSpot r={r} /> : <circle r={r} />}
            </g>
          );
        })}
        {spots.map((spot) => {
          const [x, y] = toPlane(view, spot.lon, spot.lat);
          const r = 17 + 4.6 * Math.sqrt(spot.n);
          const at = spot.at ?? "right";
          const gap = r + 22;
          const start = at === "right";
          const end = at.endsWith("left");
          return (
            <text
              key={spot.id}
              className="sites__name"
              data-active={active === spot.id}
              data-minor={spots.length > 1 && spot.n < 100}
              x={start ? x + gap : at === "left" ? x - gap : end ? x - 8 : x}
              y={at.startsWith("above") ? y - gap : at.startsWith("below") ? y + gap + 38 : y + 18}
              textAnchor={start ? "start" : end ? "end" : "middle"}
            >
              {spot.name}
            </text>
          );
        })}
        <g className="sites__scale" transform={`translate(${view.width - 620} ${view.height - 90})`}>
          <path d="M0 -22V0H500V-22" />
          <text x={250} y={-34}>
            500 km
          </text>
        </g>
      </svg>
      <figcaption>{note}</figcaption>
    </figure>
  );
}
