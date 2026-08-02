import { useId, useRef, useState } from 'react';
import { fmtShort } from '../util.js';

/* Single-series line chart with a real y-scale, hairline grid and a
   crosshair tooltip. points: [{ x: isoDate, y: number }], ascending by date.

   The previous version stretched a fixed viewBox with preserveAspectRatio="none",
   which scaled the 2px stroke non-uniformly — the line rendered visibly fatter
   vertically than horizontally and the endpoint dot was an ellipse. This keeps
   the aspect ratio and reserves gutters for the axis labels instead. */

const PAD_L = 34;   // y-axis label gutter
const PAD_R = 10;
const PAD_T = 10;
const PAD_B = 18;   // x-axis label band

/* round step so gridlines land on numbers a human would choose */
function niceStep(span, target = 3) {
  const raw = span / target;
  if (!(raw > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return step * mag;
}

export default function LineChart({ points, color = 'var(--acc)', unit = '', height = 132 }) {
  const gradId = useId();
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

  if (!points || points.length < 2) {
    return (
      <div className="chart-empty" style={{ height }}>
        {points?.length === 1 ? 'Ab dem zweiten Eintrag entsteht hier ein Verlauf' : 'Noch keine Daten'}
      </div>
    );
  }

  const W = 340, H = height;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const vals = points.map(p => p.y);
  const mn = Math.min(...vals), mx = Math.max(...vals);
  const step = niceStep((mx - mn) || Math.max(1, Math.abs(mx) * 0.1));
  const lo = mx === mn ? Math.floor(mn / step) * step - step : Math.floor(mn / step) * step;
  const hi = mx === mn ? Math.ceil(mx / step) * step + step : Math.ceil(mx / step) * step;
  const span = hi - lo || 1;

  const xAt = i => PAD_L + (i / (points.length - 1)) * plotW;
  const yAt = v => PAD_T + plotH - ((v - lo) / span) * plotH;

  const ticks = [];
  for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(+v.toFixed(6));

  const pts = points.map((p, i) => ({ x: xAt(i), y: yAt(p.y) }));
  const path = pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`)).join(' ');
  const area = `${path} L${pts[pts.length - 1].x},${PAD_T + plotH} L${pts[0].x},${PAD_T + plotH} Z`;
  const last = pts[pts.length - 1];

  function locate(clientX) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    let nearest = 0, best = Infinity;
    pts.forEach((p, i) => { const d = Math.abs(p.x - relX); if (d < best) { best = d; nearest = i; } });
    setHover(nearest);
  }

  const h = hover != null ? points[hover] : null;
  const fmt = n => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10);

  return (
    <div className="chart" style={{ height }}>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img"
        aria-label={`Verlauf von ${fmt(points[0].y)}${unit} auf ${fmt(points[points.length - 1].y)}${unit}`}
        onMouseMove={e => locate(e.clientX)} onMouseLeave={() => setHover(null)}
        onTouchStart={e => e.touches[0] && locate(e.touches[0].clientX)}
        onTouchMove={e => e.touches[0] && locate(e.touches[0].clientX)}
        onTouchEnd={() => setHover(null)}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* solid hairline grid one shade off the surface — never dashed */}
        {ticks.map(v => (
          <g key={v}>
            <line className="grid" x1={PAD_L} y1={yAt(v)} x2={W - PAD_R} y2={yAt(v)} />
            <text className="tick" x={PAD_L - 6} y={yAt(v) + 3} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}

        <path d={area} fill={`url(#${gradId})`} />
        <path d={path} fill="none" stroke={color} strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />

        {hover != null && (
          <line className="crosshair" x1={pts[hover].x} y1={PAD_T} x2={pts[hover].x} y2={PAD_T + plotH} />
        )}
        {/* the endpoint is the value that matters most, so it is always marked */}
        <circle cx={last.x} cy={last.y} r="4" fill={color} stroke="var(--s-1)" strokeWidth="2" />
        {hover != null && (
          <circle cx={pts[hover].x} cy={pts[hover].y} r="5" fill={color} stroke="var(--s-1)" strokeWidth="2" />
        )}

        <text className="tick" x={PAD_L} y={H - 5} textAnchor="start">{fmtShort(points[0].x)}</text>
        <text className="tick" x={W - PAD_R} y={H - 5} textAnchor="end">
          {fmtShort(points[points.length - 1].x)}
        </text>
      </svg>

      {h && (
        <div className="chart-tip" style={{ left: `${(pts[hover].x / W) * 100}%`, top: `${(pts[hover].y / H) * 100}%` }}>
          <b>{fmt(h.y)}{unit}</b>
          <small>{fmtShort(h.x)}</small>
        </div>
      )}
    </div>
  );
}
