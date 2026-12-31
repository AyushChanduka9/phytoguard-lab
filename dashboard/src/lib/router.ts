/** A small hash router, so the page and every filter live in the URL and survive a reload. */

import { useCallback, useEffect, useSyncExternalStore } from "react";

export const PAGES = [
  { id: "overview", label: "Overview" },
  { id: "disease", label: "Disease and weather" },
  { id: "models", label: "Models" },
  { id: "try", label: "Try it" },
  { id: "transport", label: "Transport" },
  { id: "card", label: "Farmer card" },
] as const;

export type PageId = (typeof PAGES)[number]["id"];

const DEFAULT_PAGE: PageId = "overview";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function snapshot() {
  return window.location.hash;
}

function parse(hash: string): { page: PageId; params: URLSearchParams } {
  const raw = hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const page = PAGES.find((p) => p.id === path)?.id ?? DEFAULT_PAGE;
  return { page, params: new URLSearchParams(query) };
}

export function hrefFor(page: PageId, params?: Record<string, string>) {
  const query = params ? new URLSearchParams(params).toString() : "";
  return `#/${page}${query ? `?${query}` : ""}`;
}

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, snapshot, () => "");
  const { page, params } = parse(hash);

  useEffect(() => {
    document.title = `${PAGES.find((p) => p.id === page)?.label} · PhytoGuard research lab`;
    // A new page starts at its own heading, not at the last page's scroll position.
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [page]);

  const setParams = useCallback(
    (next: Record<string, string | null>) => {
      const current = parse(window.location.hash);
      const merged = new URLSearchParams(current.params);
      for (const [key, value] of Object.entries(next)) {
        if (value === null) merged.delete(key);
        else merged.set(key, value);
      }
      const query = merged.toString();
      window.location.hash = `#/${current.page}${query ? `?${query}` : ""}`;
    },
    [],
  );

  return { page, params, setParams };
}
