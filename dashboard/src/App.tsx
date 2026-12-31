import { ErrorBoundary } from "./components/ErrorBoundary";
import payload from "./data/phytoguard.json";
import type { Payload } from "./data/types";
import { DiseaseWeather } from "./pages/DiseaseWeather";
import { FarmerCard } from "./pages/FarmerCard";
import { Models } from "./pages/Models";
import { Overview } from "./pages/Overview";
import { Transport } from "./pages/Transport";
import { TryIt } from "./pages/TryIt";
import { hrefFor, PAGES, useRoute } from "./lib/router";
import { isoDay } from "./lib/format";
import "./app.css";

const data = payload as unknown as Payload;

export default function App() {
  const { page, params, setParams } = useRoute();

  return (
    <div className="shell">
      <a className="skiplink" href="#main">
        Skip to content
      </a>

      <header className="masthead">
        <div className="masthead__bar">
          <span className="wordmark">PhytoGuard</span>
          <p className="masthead__note">
            <b>Research lab, not a forecast.</b> Every figure is read from this repository.
          </p>
        </div>
        <nav className="tabs" aria-label="Dashboard pages">
          {PAGES.map((item) => (
            <a
              key={item.id}
              className="tab"
              href={hrefFor(item.id)}
              aria-current={item.id === page ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <main className="main" id="main">
        <ErrorBoundary key={page}>
          {page === "overview" ? <Overview data={data} /> : null}
          {page === "disease" ? (
            <DiseaseWeather data={data} params={params} setParams={setParams} />
          ) : null}
          {page === "models" ? <Models data={data} params={params} setParams={setParams} /> : null}
          {page === "try" ? <TryIt data={data} params={params} setParams={setParams} /> : null}
          {page === "transport" ? <Transport data={data} /> : null}
          {page === "card" ? <FarmerCard data={data} params={params} setParams={setParams} /> : null}
        </ErrorBoundary>
      </main>

      <footer className="foot">
        <p>
          Built from <span className="measured">{data.meta.repo}</span>
          {data.meta.commit ? (
            <>
              {" at commit "}
              <span className="measured">{data.meta.commit}</span>
            </>
          ) : null}
          . Data exported {isoDay(data.meta.generated_at)} by{" "}
          <span className="measured">{data.meta.generated_by}</span>.
        </p>
        <p>
          Coffee Table S1 is CC BY 4.0, Ranjini et al. (2026),{" "}
          <a href="https://doi.org/10.3389/fclim.2026.1733203">doi.org/10.3389/fclim.2026.1733203</a>.
          Brazil wheat blast from the public r4pde BlastWheat table. CAPTEX from the NOAA ARL DATEM
          archive. Weather figures contain modified Copernicus Climate Change Service information.
        </p>
      </footer>
    </div>
  );
}
