import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import type { Meta } from "../data/types";
import { day } from "../lib/format";
import { HOME, hrefFor, PAGES } from "../lib/router";
import type { PageId } from "../lib/router";
import { LeafMark } from "./LeafMark";

export function SkipLink() {
  function skip(event: MouseEvent) {
    // The hash is the route, so a plain #main link would leave the page.
    event.preventDefault();
    document.getElementById("main")?.focus();
  }
  return (
    <a className="skiplink" href="#main" onClick={skip}>
      Skip to content
    </a>
  );
}

export function SiteHeader({ page }: { page: PageId }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className={page === HOME ? "site-header site-header--over" : "site-header"} data-open={open}>
      <div className="wrap site-header__bar">
        <a className="wordmark" href={hrefFor(HOME)} aria-current={page === HOME ? "page" : undefined}>
          <LeafMark />
          PhytoGuard
        </a>
        <button
          type="button"
          className="menu"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <nav className="site-nav" id="site-nav" aria-label="Pages">
          {PAGES.map((item) => (
            <a
              key={item.id}
              href={hrefFor(item.id)}
              aria-current={item.id === page ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** The pages in reading order, so the end of one leads into the next. */
export function NextPage({ page }: { page: PageId }) {
  const at = PAGES.findIndex((item) => item.id === page);
  const next = PAGES[(at + 1) % PAGES.length];
  return (
    <nav className="next" aria-label="Next page">
      <a className="wrap" href={hrefFor(next.id)}>
        <span>Next page</span>
        <b>{next.label}</b>
      </a>
    </nav>
  );
}

const SOURCES = [
  {
    name: "Coffee leaf spot",
    text: "Table S1, CCRI Balehonnur. Ranjini and others, 2026. CC BY 4.0.",
    href: "https://doi.org/10.3389/fclim.2026.1733203",
    link: "Read the paper",
  },
  {
    name: "Brazil wheat blast",
    text: "BlastWheat, from the r4pde package. Not India.",
    href: "https://emdelponte.r-universe.dev/r4pde",
    link: "See the package",
  },
  {
    name: "Tracer release",
    text: "CAPTEX release 2, 1983. NOAA ARL DATEM archive.",
    href: "https://www.arl.noaa.gov/hysplit/datem/",
    link: "See the archive",
  },
  {
    name: "Winds and coastlines",
    text: "Contains modified Copernicus Climate Change Service information. Coastlines from Natural Earth.",
    href: "https://www.naturalearthdata.com/",
    link: "See the map data",
  },
];

export function SiteFooter({ meta }: { meta: Meta }) {
  return (
    <footer className="site-footer on-deep">
      <div className="wrap">
        <div className="site-footer__top">
          <p className="site-footer__line">A student research lab. It doesn&rsquo;t forecast disease for any real farm.</p>
          <dl className="sources">
            {SOURCES.map((source) => (
              <div key={source.name}>
                <dt>{source.name}</dt>
                <dd>{source.text}</dd>
                <dd>
                  <a href={source.href}>{source.link}</a>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="site-footer__meta">
          Every figure is from {meta.repo}
          {meta.commit ? <>, commit {meta.commit}</> : null}, exported {day(meta.generated_at)}.
        </p>
      </div>
    </footer>
  );
}
