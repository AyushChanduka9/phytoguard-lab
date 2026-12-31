import { CoordinatePlot } from "../components/CoordinatePlot";
import { Notice, Panel, Stat } from "../components/Panel";
import type { Payload } from "../data/types";
import { sentence } from "../lib/format";
import { hrefFor } from "../lib/router";

export function Overview({ data }: { data: Payload }) {
  const { status, sites, weekly, transport, models } = data;
  const q1 = status.gate_outcomes.find((g) => g.track.startsWith("Paper A Q1"));

  const points = [
    {
      name: sites.coffee.name,
      lat: sites.coffee.lat,
      lon: sites.coffee.lon,
      tone: "field" as const,
    },
    ...sites.brazil.sites.map((s) => ({
      name: `${s.name}, ${s.state}`,
      lat: s.lat,
      lon: s.lon,
      tone: "context" as const,
      n: s.n,
    })),
  ];

  return (
    <>
      <div className="pagehead">
        <h1>Does transport evidence improve disease prediction?</h1>
        <p className="lead">{status.question}</p>
      </div>

      <div className="split">
        <Panel title="The gate, as the lab recorded it" source="research/decisions/go_nogo.md">
          <p>
            A paper claim is allowed only when the data supports it. This is the standing verdict
            on the Q1 disease-forecast claim, dated {status.gate_date}.
          </p>
          <span className="reading reading--lead reading--bad">{q1?.decision ?? "NO-GO"}</span>
          <p style={{ color: "var(--color-ink-2)" }}>{q1?.why}</p>
          <p>
            Publication scoring stays refused in code while this holds:{" "}
            <span className="measured">train_baselines.py --publication</span> exits non-zero.
          </p>
        </Panel>

        <Panel title="What this dashboard is" source="README.md">
          <p>
            A reading room for one research repository. Every number on these six pages is computed
            from the repository&rsquo;s own data by{" "}
            <span className="measured">dashboard/scripts/export_data.py</span>, which runs the same
            loaders, splits and models the lab runs.
          </p>
          <Notice tone="warn" title="Not a forecast">
            <p>
              Nothing here is live, operational, or a prediction for any real field. The coffee
              result is exploratory and the transport result is a failure analysis.
            </p>
          </Notice>
        </Panel>
      </div>

      <div className="stats">
        <Stat
          label="Coffee weeks observed"
          value={String(weekly.rows.length)}
          tone="field"
          note="CCRI Balehonnur, standard weeks 22 to 43, 2018 and 2019."
        />
        <Stat
          label="Nurseries"
          value="1"
          note="One net-house cohort of 50 polybag seedlings, measured repeatedly."
        />
        <Stat
          label="Brazil wheat rows"
          value={String(sites.brazil.n)}
          tone="instrument"
          note={`${sites.brazil.sites.length} sites, 2012 to 2020. A public stand-in, not India.`}
        />
        <Stat
          label="CAPTEX samples"
          value={String(transport.n_total)}
          tone="instrument"
          note={`${transport.n_stations} stations, 1983. An inert tracer, not a pathogen.`}
        />
      </div>

      <Panel title="How complete the lab is" source="research/STATUS.md">
        <p>
          The lab&rsquo;s own estimate, dated {status.status_date}, against a defensible paper rather
          than against lines of Python.
        </p>
        <div className="grid">
          {status.completion.map((slice) => (
            <div key={slice.slice} style={{ display: "grid", gap: "var(--space-xs)" }}>
              <span className="stat__label">{sentence(slice.slice)}</span>
              <span className="reading">
                {slice.percent}
                <span className="reading__unit">%</span>
              </span>
              <div className="bar">
                <span style={{ width: `${slice.percent}%` }} />
              </div>
              <span className="stat__note">Blocked by: {slice.blocker}</span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Where the data comes from" source="data/catalog.csv">
        <p>
          Plotted by coordinate on a latitude and longitude grid, not a political map. The coffee
          nursery is in Karnataka; the wheat sites are in Brazil and stand in only for the pipeline.
        </p>
        <CoordinatePlot points={points} />
        <div className="tablewrap">
          <table>
            <caption>Every labelled site in the repository.</caption>
            <thead>
              <tr>
                <th scope="col">Site</th>
                <th scope="col">Country</th>
                <th scope="col">Crop and disease</th>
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
            <tbody>
              <tr data-current="true">
                <th scope="row" className="cell-strong">
                  {sites.coffee.name}
                </th>
                <td>{sites.coffee.country}</td>
                <td>Coffee, Myrothecium leaf spot</td>
                <td className="num">{sites.coffee.lat.toFixed(2)}</td>
                <td className="num">{sites.coffee.lon.toFixed(2)}</td>
                <td className="num">{sites.coffee.n}</td>
              </tr>
              {sites.brazil.sites.map((site) => (
                <tr key={`${site.name}-${site.lat}`}>
                  <th scope="row">
                    {site.name}, {site.state}
                  </th>
                  <td>Brazil</td>
                  <td>Wheat, wheat blast</td>
                  <td className="num">{site.lat.toFixed(2)}</td>
                  <td className="num">{site.lon.toFixed(2)}</td>
                  <td className="num">{site.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Notice title="The Brazil rows are not India">
          <p>
            {sites.brazil.label} They share the column schema in{" "}
            <span className="measured">src/disease/schema.py</span> so an Indian table can replace
            them later. They cannot support any claim about Indian coffee or rice.
          </p>
        </Notice>
      </Panel>

      <Panel title="Every gate decision" source="research/decisions/go_nogo.md">
        <div className="tablewrap">
          <table>
            <caption>What the lab may and may not claim, as of {status.gate_date}.</caption>
            <thead>
              <tr>
                <th scope="col">Track</th>
                <th scope="col">Decision</th>
                <th scope="col">Why</th>
              </tr>
            </thead>
            <tbody>
              {status.gate_outcomes.map((gate) => (
                <tr key={gate.track}>
                  <th scope="row" className="cell-strong">
                    {gate.track}
                  </th>
                  <td>
                    <span
                      className={
                        gate.decision.startsWith("NO-GO") ? "verdict verdict--no" : "verdict verdict--go"
                      }
                    >
                      {gate.decision}
                    </span>
                  </td>
                  <td>{gate.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Read next">
        <ul className="list">
          <li>
            <a href={hrefFor("disease")}>Disease and weather</a> plots the {weekly.rows.length}{" "}
            observed weeks against rain, temperature and humidity.
          </li>
          <li>
            <a href={hrefFor("models")}>Models</a> scores {models.models.length} models on the{" "}
            {models.split.test_season} holdout. Every R&sup2; is negative.
          </li>
          <li>
            <a href={hrefFor("transport")}>Transport</a> shows why the CAPTEX puff proxy fails its
            own skill gate.
          </li>
        </ul>
      </Panel>
    </>
  );
}
