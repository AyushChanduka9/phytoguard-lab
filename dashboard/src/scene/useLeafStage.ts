import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { gridFor } from "./grid";
import type { Grid } from "./grid";
import type { LeafStage } from "./leafStage";

export type LeafStageState = { stage: LeafStage | null; failed: boolean; grid: Grid };

/** Any CSS colour as sRGB, by asking the browser to paint one pixel of it. */
function toRgb(color: string): [number, number, number] {
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pen) return [0.85, 0.9, 0.9];
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/**
 * Puts the leaf scene on a canvas inside `host`. three.js is fetched here and nowhere else, the
 * scene stops while it is off screen, `table` marks where the counted leaves should lie, and
 * `grounds` names the paper and ink tokens for the shoots and for the plate.
 */
export function useLeafStage(
  host: RefObject<HTMLElement | null>,
  table: RefObject<HTMLElement | null>,
  grounds: { shoots: [string, string]; plate: [string, string] },
) {
  const [shootsPaper, shootsInk] = grounds.shoots;
  const [platePaper, plateInk] = grounds.plate;
  const [state, setState] = useState<LeafStageState>({ stage: null, failed: false, grid: { columns: 20, rows: 5 } });

  useEffect(() => {
    const parent = host.current;
    if (!parent) return;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    parent.append(canvas);

    let stage: LeafStage | null = null;
    let cancelled = false;

    function place() {
      if (!stage || !parent) return;
      const outer = parent.getBoundingClientRect();
      const inner = (table.current ?? parent).getBoundingClientRect();
      if (outer.width < 2 || outer.height < 2 || inner.width < 2) return;
      const grid = gridFor(inner.width, inner.height);
      stage.setLayout({
        width: outer.width,
        height: outer.height,
        count: { left: inner.left - outer.left, top: inner.top - outer.top, width: inner.width, height: inner.height },
        ...grid,
      });
      setState((now) => (now.grid.columns === grid.columns ? now : { ...now, grid }));
    }

    const sizes = new ResizeObserver(place);
    const sight = new IntersectionObserver(([entry]) => (entry.isIntersecting ? stage?.start() : stage?.stop()));
    const brush = (event: PointerEvent) => {
      const box = parent.getBoundingClientRect();
      stage?.brush(event.clientX - box.left, event.clientY - box.top);
    };
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const settle = () => {
      stage?.setStill(calm.matches);
      if (!calm.matches) stage?.start();
    };

    import("./leafStage")
      .then(({ LeafStage }) => {
        if (cancelled) return;
        stage = new LeafStage(canvas);
        const token = (name: string) => toRgb(getComputedStyle(parent).getPropertyValue(name));
        stage.setGrounds(
          { paper: token(shootsPaper), ink: token(shootsInk) },
          { paper: token(platePaper), ink: token(plateInk) },
        );
        stage.setStill(calm.matches);
        place();
        sizes.observe(parent);
        if (table.current) sizes.observe(table.current);
        sight.observe(parent);
        window.addEventListener("pointermove", brush, { passive: true });
        calm.addEventListener("change", settle);
        setState((now) => ({ ...now, stage }));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.warn("PhytoGuard: the leaf scene needs WebGL, so the flat version is shown.", error);
        setState((now) => ({ ...now, failed: true }));
      });

    return () => {
      cancelled = true;
      sizes.disconnect();
      sight.disconnect();
      window.removeEventListener("pointermove", brush);
      calm.removeEventListener("change", settle);
      stage?.dispose();
      canvas.remove();
    };
  }, [host, table, shootsPaper, shootsInk, platePaper, plateInk]);

  return state;
}
