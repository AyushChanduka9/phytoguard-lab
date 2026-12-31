import { useId } from "react";
import type { CSSProperties } from "react";

export function PlayButton({ playing, label, onClick }: { playing: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" className="play" onClick={onClick} aria-pressed={playing}>
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        {playing ? <path d="M5 3h3.4v14H5zM11.6 3H15v14h-3.4z" /> : <path d="M5.5 3v14L17 10z" />}
      </svg>
      <span>{playing ? "Pause" : label}</span>
    </button>
  );
}

/** One choice out of a few, as real radio buttons so arrow keys work. */
export function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend className="field__label">{legend}</legend>
      <div className="choice">
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span data-label={option.label}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function share(value: number, min: number, max: number) {
  return `${((value - min) / (max - min)) * 100}%`;
}

export function Slider({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const shown = `${value.toFixed(step < 1 ? 1 : 0)}${unit === "%" ? "" : " "}${unit}`;
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{shown}</output>
      <input
        id={id}
        className="range"
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        aria-valuetext={shown}
        style={{ "--fill": share(value, min, max) } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="slider__end">{min}</span>
      <span className="slider__end">{max}</span>
    </div>
  );
}

/** Two thumbs on one track: the first and last week to show. */
export function WeekRange({
  from,
  to,
  min,
  max,
  onChange,
}: {
  from: number;
  to: number;
  min: number;
  max: number;
  onChange: (from: number, to: number) => void;
}) {
  return (
    <fieldset className="field field--range">
      <legend className="field__label">
        Weeks {from} to {to}
      </legend>
      <div className="pair" style={{ "--from": share(from, min, max), "--to": share(to, min, max) } as CSSProperties}>
        <input
          type="range"
          aria-label="First week"
          value={from}
          min={min}
          max={max}
          onChange={(event) => onChange(Math.min(Number(event.target.value), to), to)}
        />
        <input
          type="range"
          aria-label="Last week"
          value={to}
          min={min}
          max={max}
          onChange={(event) => onChange(from, Math.max(Number(event.target.value), from))}
        />
      </div>
    </fieldset>
  );
}
