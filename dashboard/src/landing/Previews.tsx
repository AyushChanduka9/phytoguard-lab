/** The figure beside the contents list. Each is drawn from the data of the page it stands for. */

import type { ReactNode } from "react";
import { Spot } from "../components/Inks";
import type { Payload } from "../data/types";
import { fixed } from "../lib/format";
import { defaultValues, predictIncidence } from "../lib/predict";
import type { PageId } from "../lib/router";

const W = 600;
const H = 440;

export function Preview({ page, data }: { page: PageId; data: Payload }) {
  const draw: Partial<Record<PageId, (data: Payload) => ReactNode>> = {
    overview: decisions,
    disease: weeks,
    models: misses,
    try: sliders,
    transport: paths,
    card: advice,
  };
  return (
    <svg className="preview" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" key={page}>
      {draw[page]?.(data)}
    </svg>
  );
}

function decisions({ status }: Payload) {
  return status.gate_outcomes.map((gate, i) => {
    const call = gate.decision.split(" (")[0];
    return (
      <g key={gate.track} transform={`translate(0 ${46 + i * 60})`}>
        <text className={call === "GO" ? "preview__go" : "preview__no"}>{call}</text>
        <text className="preview__track" x={196} y={-6}>
          {gate.track}
        </text>
      </g>
    );
  });
}

function weeks({ weekly: { rows } }: Payload) {
  const step = W / rows.length;
  const most = Math.max(...rows.map((r) => r.rainfall));
  return rows.map((row, i) => (
    <g key={row.date} transform={`translate(${i * step} 0)`}>
      <rect fill="url(#ink-rain)" width={step - 3} height={(row.rainfall / most) * 190} />
      <rect className="preview__spot" y={H - row.incidence * 5.8} width={step - 3} height={row.incidence * 5.8} />
    </g>
  ));
}

function misses({ models: { points, models } }: Payload) {
  const forest = models.find((m) => m.key === "random_forest")!;
  const x = (i: number) => (i / (points.length - 1)) * (W - 24) + 12;
  const y = (v: number) => H - 20 - (v / 36) * (H - 50);
  return (
    <>
      {points.map((p, i) => (
        <path key={p.target_week} className="preview__miss" d={`M${x(i)} ${y(p.actual)}V${y(forest.predictions[i])}`} />
      ))}
      <path className="preview__line" d={`M${forest.predictions.map((v, i) => `${x(i)} ${y(v)}`).join("L")}`} />
      {points.map((p, i) => (
        <g key={p.target_week} transform={`translate(${x(i)} ${y(p.actual)})`}>
          <Spot r={8} />
        </g>
      ))}
    </>
  );
}

function sliders({ models: { linear_model: model } }: Payload) {
  const values = defaultValues(model);
  return (
    <>
      <text className="preview__figure" x={-6} y={150}>
        {fixed(predictIncidence(model, values), 1)}%
      </text>
      {model.inputs.map((input, i) => {
        const at = ((values[input.key] - input.min) / (input.max - input.min)) * W;
        return (
          <g key={input.key} transform={`translate(0 ${222 + i * 46})`}>
            <path className="preview__rule" d={`M0 0H${W}`} />
            <circle className="preview__knob" cx={Math.max(12, at)} r={12} />
          </g>
        );
      })}
    </>
  );
}

function paths({ transport: { tracer, puff_fit: fit } }: Payload) {
  const found = tracer.times.filter((t) => t.centre_km);
  const angle = (fit.bearing_deg * Math.PI) / 180;
  const reach = found.at(-1)!.hours * fit.speed_kmh;
  const scale = (W - 60) / Math.max(reach * Math.sin(angle), ...found.map((t) => t.centre_km![0]));
  const at = (east: number, north: number) => [24 + east * scale, H - 30 - north * scale] as const;
  const end = at(reach * Math.sin(angle), reach * Math.cos(angle));
  return (
    <>
      <path className="preview__line preview__line--dash" d={`M${at(0, 0).join(" ")}L${end.join(" ")}`} />
      <circle className="preview__puff" cx={end[0]} cy={end[1]} r={10} />
      <path
        className="preview__gas"
        d={`M${[at(0, 0), ...found.map((t) => at(...t.centre_km!))].map((p) => p.join(" ")).join("L")}`}
      />
      {found.map((t) => {
        const [cx, cy] = at(...t.centre_km!);
        return <circle key={t.hours} className="preview__cloud" cx={cx} cy={cy} r={9 + t.hours / 2.6} />;
      })}
    </>
  );
}

function advice({ product }: Payload) {
  const card = product.cards[product.default_level];
  return (
    <foreignObject width={W} height={H}>
      <div className="preview__card">
        <p>{card.message}</p>
        <ul>
          {card.actions.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ul>
      </div>
    </foreignObject>
  );
}
