/** Thumbnails for the page list. Each one is drawn from the same data as the page it opens. */

import type { ReactNode } from "react";
import type { Payload } from "../data/types";
import { fixed } from "../lib/format";
import { defaultValues, predictIncidence } from "../lib/predict";

const W = 260;
const H = 72;

function Frame({ children }: { children: ReactNode }) {
  return (
    <svg className="preview" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {children}
    </svg>
  );
}

export function OverviewPreview({ data }: { data: Payload }) {
  return (
    <Frame>
      {data.status.completion.map((slice, i) => (
        <g key={slice.slice} transform={`translate(0 ${12 + i * 22})`}>
          <rect className="p-track" width={W} height={8} rx={4} />
          <rect className="p-leaf" width={(W * slice.percent) / 100} height={8} rx={4} />
        </g>
      ))}
    </Frame>
  );
}

export function DiseasePreview({ data }: { data: Payload }) {
  const { rows } = data.weekly;
  const rain = Math.max(...rows.map((r) => r.rainfall));
  const spots = Math.max(...rows.map((r) => r.incidence));
  const step = W / rows.length;
  /** One bar per week, from the top or bottom edge, drawn as a single path. */
  const bars = (from: number, lengths: number[]) =>
    lengths.map((length, i) => `M${(i * step).toFixed(1)} ${from}v${length.toFixed(1)}h${(step - 1.4).toFixed(1)}V${from}z`).join("");
  return (
    <Frame>
      <path className="p-weather" d={bars(0, rows.map((r) => (r.rainfall / rain) * 32))} />
      <path className="p-disease" d={bars(H, rows.map((r) => (r.incidence / spots) * -34))} />
    </Frame>
  );
}

export function ModelsPreview({ data }: { data: Payload }) {
  const { points, models } = data.models;
  const best = models.find((m) => m.key === "random_forest")!;
  const line = (values: number[]) =>
    values.map((v, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * (W - 6) + 3).toFixed(1)} ${(H - 4 - (v / 36) * (H - 8)).toFixed(1)}`).join("");
  return (
    <Frame>
      <path className="p-line p-line--disease" d={line(points.map((p) => p.actual))} />
      <path className="p-line" d={line(best.predictions)} />
    </Frame>
  );
}

export function TryPreview({ data }: { data: Payload }) {
  const model = data.models.linear_model;
  const values = defaultValues(model);
  const result = predictIncidence(model, values);
  return (
    <Frame>
      {model.inputs.slice(0, 3).map((input, i) => {
        const at = ((values[input.key] - input.min) / (input.max - input.min)) * 150;
        return (
          <g key={input.key} transform={`translate(0 ${14 + i * 22})`}>
            <rect className="p-track" width={150} height={4} rx={2} />
            <rect className="p-weather" width={at} height={4} rx={2} />
            <circle className="p-weather" cx={Math.max(7, at)} cy={2} r={7} />
          </g>
        );
      })}
      <text className="p-figure" x={W} y={50} textAnchor="end">
        {fixed(result, 1)}%
      </text>
    </Frame>
  );
}

export function TransportPreview({ data }: { data: Payload }) {
  const { tracer, puff_fit: fit } = data.transport;
  const centres = tracer.times.filter((t) => t.centre_km).map((t) => t.centre_km!);
  const angle = (fit.bearing_deg * Math.PI) / 180;
  const reach = tracer.times.filter((t) => t.centre_km).at(-1)!.hours * fit.speed_kmh;
  const north = Math.max(reach * Math.cos(angle), ...centres.map(([, n]) => n));
  const scale = (H - 12) / north;
  const last = reach * scale;
  return (
    <Frame>
      <path
        className="p-line p-line--dash"
        d={`M6 ${H - 6}L${(6 + last * Math.sin(angle)).toFixed(1)} ${(H - 6 - last * Math.cos(angle)).toFixed(1)}`}
      />
      <path className="p-line p-line--tracer" d={`M6 ${H - 6}${centres.map(([e, n]) => `L${(6 + e * scale).toFixed(1)} ${(H - 6 - n * scale).toFixed(1)}`).join("")}`} />
      <circle className="p-ink" cx={6} cy={H - 6} r={4} />
    </Frame>
  );
}

export function CardPreview() {
  return (
    <Frame>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(0 ${10 + i * 23})`}>
          <circle className={i === 0 ? "p-leaf" : "p-ring"} cx={8} cy={6} r={7} />
          <rect className="p-track" x={26} y={2} width={[214, 176, 196][i]} height={8} rx={4} />
        </g>
      ))}
    </Frame>
  );
}
