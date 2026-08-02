export default function Stepper({ label, value, onChange, step = 1, min = 0 }) {
  const set = v => onChange(Math.max(min, +(v).toFixed(2)));
  return (
    <div className="stepper">
      <div className="step-lbl">{label}</div>
      <div className="step-row">
        <button className="step-btn" type="button" onClick={() => set(value - step)} aria-label={`${label} verringern`}>−</button>
        <input className="step-input" inputMode="decimal" type="number" value={value}
          onChange={e => set(e.target.value === '' ? 0 : +e.target.value)}
          aria-label={label} />
        <button className="step-btn" type="button" onClick={() => set(value + step)} aria-label={`${label} erhöhen`}>+</button>
      </div>
    </div>
  );
}
