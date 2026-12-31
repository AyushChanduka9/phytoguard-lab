import { useId } from "react";

export function Select({
  label,
  value,
  options,
  onChange,
  helper,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  helper?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span className="field__helper">{helper ?? ""}</span>
    </div>
  );
}

export function NumberField({
  label,
  value,
  min,
  max,
  onChange,
  helper,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  helper?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        value={value}
        min={min}
        max={max}
        style={{ width: "6rem" }}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)));
        }}
      />
      <span className="field__helper">{helper ?? ""}</span>
    </div>
  );
}

export function ChipGroup<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: { value: T; label: string; swatch?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="chips">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="chip"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.swatch ? (
              <span className="chip__swatch" style={{ background: option.swatch }} aria-hidden="true" />
            ) : null}
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function Slider({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
  helper,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  helper?: string;
}) {
  const id = useId();
  const helperId = `${id}-helper`;
  return (
    <div className="slider">
      <div className="slider__row">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="slider__value">
          {value.toFixed(step < 1 ? 1 : 0)}
          <span className="reading__unit">{unit}</span>
        </output>
      </div>
      <input
        id={id}
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        aria-describedby={helperId}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="slider__scale" aria-hidden="true">
        <span>{min}</span>
        <span>{max}</span>
      </div>
      <span className="field__helper" id={helperId}>
        {helper ?? ""}
      </span>
    </div>
  );
}
