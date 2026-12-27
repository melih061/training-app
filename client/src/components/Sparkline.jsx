/* Tiny inline trend line for exercise history and weight cards */
export default function Sparkline({ values, data, color = 'var(--acc)' }) {
  const nums = Array.isArray(values)
    ? values
    : Array.isArray(data)
      ? data.map(d => (typeof d === 'number' ? d : Number(d?.v)))
      : [];
  const clean = nums.filter(n => Number.isFinite(n));
  if (clean.length < 2) return <svg className="spark" viewBox="0 0 110 26" />;
  const W = 110, H = 26, pad = 3;
  const mn = Math.min(...clean), mx = Math.max(...clean);
  const span = mx - mn || 1;
  const pts = clean.map((v, i) => ({
    x: (i / (clean.length - 1)) * (W - pad * 2) + pad,
    y: H - pad - ((v - mn) / span) * (H - pad * 2),
  }));
  const path = pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(' ');
  const last = pts[pts.length - 1];
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 26, display: 'block' }}>
      <path d={path} fill="none" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
      <circle cx={last.x} cy={last.y} r="2.3" fill={color} />
    </svg>
  );
}
