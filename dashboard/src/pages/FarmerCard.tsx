import { useId } from "react";
import { LeafMark } from "../components/LeafMark";
import { Section, Source, Table } from "../components/Page";
import type { FarmerCard as Card, Payload } from "../data/types";
import { sentence } from "../lib/format";
import type { PageProps } from "../lib/router";
import { hrefFor } from "../lib/router";
import "./card.css";

const LEVELS: Record<string, { name: string; needs: string }> = {
  environmental_suitability: { name: "Environmental suitability", needs: "What the weather allows" },
  predicted_risk: { name: "Predicted risk", needs: "What a model says from weather" },
  confirmed_disease: { name: "Confirmed disease", needs: "What a person found in the field" },
};

export default function FarmerCard({ data, params, setParams }: { data: Payload } & PageProps) {
  const { product } = data;
  const levels = Object.keys(product.cards);
  const level = levels.find((key) => key === params.get("level")) ?? product.default_level;
  const card = product.cards[level];

  return (
    <>
      <header className="advice">
        <div className="advice__text">
          <h1>What a grower would be told</h1>
          <p className="advice__lede">
            The words depend on how good the evidence is. Today the lab can only reach level{" "}
            {levels.indexOf(product.default_level) + 1}.
          </p>
          <Ladder levels={levels} value={level} onChange={(next) => setParams({ level: next })} />
        </div>
        <Slip card={card} level={levels.indexOf(level) + 1} />
      </header>

      <Section tone="deep" title="No spray advice, at any level">
        <div className="halves refusal">
          <p>
            Every card carries an empty <code>chemical_advice</code> field, and{" "}
            <code>tests/test_recommendations.py</code> fails if anyone fills it in.
          </p>
          <p>
            A model&rsquo;s probability isn&rsquo;t a diagnosis. Chemical control follows the local Coffee Board, SAU or
            ICAR advisory, after a person has identified the disease in the field.
          </p>
        </div>
      </Section>

      <Section
        title="Why weather and wind stay on separate cards"
        intro={
          <p>
            Joining them takes a known source, a pathogen, a place it reached and times that match. The repo has none of
            those together, so the policy says no.
          </p>
        }
      >
        <dl className="policy">
          <div>
            <dt>Allowed to combine</dt>
            <dd>{product.fusion.allowed ? "Yes" : "No"}</dd>
          </div>
          <div>
            <dt>Mode</dt>
            <dd>{sentence(product.fusion.mode.replace(/_/g, " "))}</dd>
          </div>
          <div>
            <dt>Reason on record</dt>
            <dd>{product.fusion.reason}</dd>
          </div>
        </dl>
        <p className="policy__more">
          The <a href={hrefFor("transport")}>transport page</a> shows how the wind half did on its own.
        </p>
        <Source>
          <code>src/fusion/policy.py</code>
        </Source>
      </Section>

      <Section tone="tint" title="The three levels, side by side">
        <Table caption="Every message the repository is allowed to print" narrow>
          <thead>
            <tr>
              <th scope="col">Level</th>
              <th scope="col">Message</th>
              <th scope="col">Chemical advice</th>
            </tr>
          </thead>
          <tbody>
            {levels.map((key) => (
              <tr key={key} data-active={key === level}>
                <th scope="row">{LEVELS[key]?.name ?? key}</th>
                <td>{product.cards[key].message}</td>
                <td>None</td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Source>
          <code>{product.source_file}</code>
        </Source>
      </Section>
    </>
  );
}

/** The levels of evidence, lowest first, as one set of radio buttons. */
function Ladder({ levels, value, onChange }: { levels: string[]; value: string; onChange: (level: string) => void }) {
  const name = useId();
  return (
    <fieldset className="ladder">
      <legend className="field__label">Evidence level</legend>
      {levels.map((key, i) => (
        <label key={key}>
          <input type="radio" name={name} value={key} checked={key === value} onChange={() => onChange(key)} />
          <span className="ladder__rung">
            <span className="ladder__step" aria-hidden="true">
              {i + 1}
            </span>
            <span>
              <b>{LEVELS[key]?.name ?? key}</b>
              <span>{LEVELS[key]?.needs}</span>
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function Slip({ card, level }: { card: Card; level: number }) {
  return (
    <article className="slip" aria-live="polite">
      <p className="slip__brand">
        <LeafMark />
        PhytoGuard advice card
        <span>Evidence level {level} of 3</span>
      </p>
      <h2>{card.message}</h2>
      <h3>Do this week</h3>
      <ol>
        {card.actions.map((action) => (
          <li key={action}>{action}</li>
        ))}
      </ol>
      <dl>
        <div>
          <dt>Crop</dt>
          <dd>{sentence(card.crop)}</dd>
        </div>
        <div>
          <dt>Looks ahead</dt>
          <dd>{card.horizon_days} days</dd>
        </div>
        <div>
          <dt>Chemical advice</dt>
          <dd>None, by design</dd>
        </div>
      </dl>
    </article>
  );
}
