import { useId } from 'react';

export default function Stepper({ label, value, onChange, step = 1, min = 0, max = 1000 }) {
  const id = useId();
  const clamp = v => {
    const n = Number(v);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, Math.round(n * 100) / 100));
  };

  return (
    <div className="stepper">
      <label className="step-lbl" htmlFor={id}>{label}</label>
      <div className="step-row">
        <button className="step-btn" type="button" onClick={() => onChange(clamp(Number(value || 0) - step))} aria-label={`${label} verringern`}>−</button>
        <input
          id={id}
          className="step-input"
          inputMode="decimal"
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={e => {
            const raw = e.target.value;
            if (raw === '') { onChange(''); return; }
            const n = Number(raw);
            if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
          }}
          onBlur={() => { if (value === '') onChange(min); }}
        />
        <button className="step-btn" type="button" onClick={() => onChange(clamp(Number(value || 0) + step))} aria-label={`${label} erhöhen`}>+</button>
      </div>
    </div>
  );
}
