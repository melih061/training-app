/* tiny inline trend line for exercise history rows */
export default function Sparkline({ values, color = '#C8FF00' }) {
  if (!values || values.length < 2) return <svg className="spark" viewBox="0 0 110 26" />;
  const W = 110, H = 26, pad = 3;
  const mn = Math.min(...values), mx = Math.max(...values);
  const span = mx - mn || 1;
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * (W - pad * 2) + pad,
    y: H - pad - ((v - mn) / span) * (H - pad * 2),
  }));
  const path = pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(' ');
  const last = pts[pts.length - 1];
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`}>
      <path d={path} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
      <circle cx={last.x} cy={last.y} r="2.2" fill={color} />
    </svg>
  );
}
