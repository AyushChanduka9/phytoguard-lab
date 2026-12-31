import { lazy, Suspense } from "react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Inks } from "./components/Inks";
import { NextPage, SiteFooter, SiteHeader, SkipLink } from "./components/Site";
import payload from "./data/phytoguard.json";
import type { Payload } from "./data/types";
import { HOME, useRoute } from "./lib/router";

const Landing = lazy(() => import("./landing/Landing"));
const Overview = lazy(() => import("./pages/Overview"));
const DiseaseWeather = lazy(() => import("./pages/DiseaseWeather"));
const Models = lazy(() => import("./pages/Models"));
const TryIt = lazy(() => import("./pages/TryIt"));
const Transport = lazy(() => import("./pages/Transport"));
const FarmerCard = lazy(() => import("./pages/FarmerCard"));

const data = payload as unknown as Payload;

export default function App() {
  const { page, params, setParams } = useRoute();
  const route = { params, setParams };

  return (
    <>
      <SkipLink />
      <Inks />
      <SiteHeader page={page} />
      <main id="main" tabIndex={-1}>
        <ErrorBoundary key={page}>
          <Suspense
            fallback={
              <p className="loading" role="status">
                Loading the page
              </p>
            }
          >
            {page === HOME ? <Landing data={data} /> : null}
            {page === "overview" ? <Overview data={data} /> : null}
            {page === "disease" ? <DiseaseWeather data={data} {...route} /> : null}
            {page === "models" ? <Models data={data} {...route} /> : null}
            {page === "try" ? <TryIt data={data} {...route} /> : null}
            {page === "transport" ? <Transport data={data} /> : null}
            {page === "card" ? <FarmerCard data={data} {...route} /> : null}
            {page === HOME ? null : <NextPage page={page} />}
          </Suspense>
        </ErrorBoundary>
      </main>
      <SiteFooter meta={data.meta} />
    </>
  );
}
