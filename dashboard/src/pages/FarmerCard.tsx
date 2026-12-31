import { ChipGroup } from "../components/Controls";
import { Notice, Panel } from "../components/Panel";
import type { Payload } from "../data/types";
import { hrefFor } from "../lib/router";

const LEVEL_LABEL: Record<string, string> = {
  environmental_suitability: "Environmental suitability",
  predicted_risk: "Predicted risk",
  confirmed_disease: "Confirmed disease",
};

const LEVEL_NOTE: Record<string, string> = {
  environmental_suitability: "What the weather allows. The only level this repository can reach today.",
  predicted_risk: "What a model says, from weather features alone.",
  confirmed_disease: "What someone saw and identified in the field.",
};

export function FarmerCard({
  data,
  params,
  setParams,
}: {
  data: Payload;
  params: URLSearchParams;
  setParams: (next: Record<string, string | null>) => void;
}) {
  const { product } = data;
  const levels = Object.keys(product.cards);
  const level = params.get("level") ?? product.default_level;
  const card = product.cards[level] ?? product.cards[product.default_level];

  return (
    <>
      <div className="pagehead">
        <h1>What a grower would actually be told</h1>
        <p className="lead">
          The card comes from <span className="measured">{product.source_file}</span>, which maps a
          level of evidence to language and refuses to turn any of it into a chemical
          recommendation. Three levels exist; they are not interchangeable.
        </p>
      </div>

      <section className="panel" aria-labelledby="card-head">
        <div className="controls">
          <ChipGroup
            legend="Evidence level"
            value={level}
            onChange={(value) => setParams({ level: value })}
            options={levels.map((key) => ({ value: key, label: LEVEL_LABEL[key] ?? key }))}
          />
        </div>
        <div className="panel__head">
          <h2 id="card-head">{LEVEL_LABEL[card.evidence_level] ?? card.evidence_level}</h2>
          <span className="panel__source">{product.source_file}</span>
        </div>
        <div className="panel__body">
          <p style={{ color: "var(--color-muted)" }}>{LEVEL_NOTE[card.evidence_level]}</p>
          <p style={{ fontSize: "var(--text-lg)", color: "var(--color-ink)", maxWidth: "60ch" }}>
            {card.message}
          </p>
          <dl className="dl">
            <dt>Crop</dt>
            <dd>{card.crop}</dd>
            <dt>Horizon</dt>
            <dd className="measured">{card.horizon_days} days</dd>
            <dt>Chemical advice</dt>
            <dd className="measured" style={{ color: "var(--color-accent)" }}>
              none, by design
            </dd>
          </dl>

          <h3>What to do</h3>
          <ol className="list">
            {card.actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ol>
        </div>
      </section>

      <div className="split">
        <Notice tone="warn" title="No card prescribes a pesticide">
          <p>
            <span className="measured">chemical_advice</span> is null at every level, and{" "}
            <span className="measured">tests/test_recommendations.py</span> fails the build if that
            changes. A model probability is not a diagnosis, and a diagnosis is not a prescription:
            chemical control follows the local Coffee Board, SAU or ICAR advisory, after someone has
            identified the disease in the field.
          </p>
        </Notice>

        <Panel title="Why the two halves are not combined" source="src/fusion/policy.py">
          <p>
            Combining weather risk with transport exposure would need a pathogen observation, a
            source, a receptor and compatible times. The policy returns:
          </p>
          <dl className="dl">
            <dt>Mode</dt>
            <dd>
              <span className="verdict verdict--no">{product.fusion.mode.replace(/_/g, " ")}</span>
            </dd>
            <dt>Reason</dt>
            <dd>{product.fusion.reason}</dd>
          </dl>
          <p>
            So the product may show two independent cards, and must never multiply them into one
            confident-looking number. See <a href={hrefFor("transport")}>Transport</a> for the
            evidence behind that refusal.
          </p>
        </Panel>
      </div>

      <Panel title="The three levels, side by side" source={product.source_file}>
        <div className="tablewrap">
          <table>
            <caption>
              Every level the repository defines, with the message it is allowed to print.
            </caption>
            <thead>
              <tr>
                <th scope="col">Level</th>
                <th scope="col">What it means</th>
                <th scope="col">Chemical advice</th>
              </tr>
            </thead>
            <tbody>
              {levels.map((key) => (
                <tr key={key} data-current={key === level}>
                  <th scope="row" className="cell-strong">
                    {LEVEL_LABEL[key] ?? key}
                  </th>
                  <td>{product.cards[key].message}</td>
                  <td>none</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
