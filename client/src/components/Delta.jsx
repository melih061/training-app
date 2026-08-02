/* The one device the whole app states change with.
 *
 * Strength training is progressive overload — the only question that matters
 * mid-set is "besser als letztes Mal?". So wherever a number has a predecessor
 * it is rendered the same way: the value large, the change as the only colour
 * on the line, and what it beat in small type underneath. */

const fmt = n => {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

export function DeltaChip({ value, unit = '', className = '' }) {
  if (value === null || value === undefined) return null;
  const dir = value > 0 ? 'up' : value < 0 ? 'dn' : 'flat';
  const arrow = value > 0 ? '▲' : value < 0 ? '▼' : '·';
  return (
    <span className={`delta-chip ${dir} ${className}`}>
      {arrow} {value > 0 ? '+' : value < 0 ? '−' : ''}{fmt(Math.abs(value))}{unit}
    </span>
  );
}

export default function Delta({ value, previous, unit = '', label, previousLabel = 'vorher' }) {
  const diff = previous === null || previous === undefined || value === null || value === undefined
    ? null
    : Math.round((value - previous) * 10) / 10;

  return (
    <div>
      <div className="delta">
        <span className="delta-now">
          {value === null || value === undefined ? '–' : fmt(value)}
          {unit && <span className="delta-unit">{unit}</span>}
        </span>
        <DeltaChip value={diff} unit={unit} />
      </div>
      {label && <div className="stat-lbl">{label}</div>}
      {previous !== null && previous !== undefined && (
        <div className="delta-prev">{previousLabel} {fmt(previous)}{unit}</div>
      )}
    </div>
  );
}
