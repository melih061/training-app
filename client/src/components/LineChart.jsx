import { useRef, useState } from 'react';
import { fmtShort } from '../util.js';

/* Single-series line chart with inline non-clipping readout header & optional overlay series (e.g. 7-day trend). */

const PAD_L = 34, PAD_R = 10, PAD_T = 10, PAD_B = 18;

function niceStep(span, target = 3) {
  const raw = span / target;
  if (!(raw > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return step * mag;
}

export default function LineChart({ points, trendPoints = null, color = 'var(--acc)', unit = '', height = 120 }) {
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null);

  if (!points || points.length < 2) {
    return (
      <div className="chart-empty" style={{ minHeight: height }}>
        {points?.length === 1 ? 'Ab dem zweiten Eintrag entsteht hier ein Verlauf' : 'Noch keine Daten'}
      </div>
    );
  }

  const W = 340, H = height;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const vals = [...points.map(p => p.y), ...(trendPoints || []).map(p => p.y)];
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

  const trendPath = trendPoints?.length === points.length
    ? trendPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i)},${yAt(p.y)}`).join(' ')
    : null;

  function locate(clientX) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    let nearest = 0, best = Infinity;
    pts.forEach((p, i) => { const d = Math.abs(p.x - relX); if (d < best) { best = d; nearest = i; } });
    setHover(nearest);
  }

  const fmt = n => (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10);
  const activeIdx = hover ?? (points.length - 1);
  const activePt = points[activeIdx];
  const activeTrend = trendPoints?.[activeIdx];

  return (
    <div className="chart-wrap">
      <div className="chart-readout">
        <span>
          <strong>{fmt(activePt.y)}{unit}</strong>
          {activeTrend && <span> · Ø 7T: {fmt(activeTrend.y)}{unit}</span>}
        </span>
        <span>{hover != null ? fmtShort(activePt.x) : `Aktuell (${fmtShort(activePt.x)})`}</span>
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="chart-svg"
        role="img"
        aria-label={`Verlauf von ${fmt(points[0].y)}${unit} auf ${fmt(points[points.length - 1].y)}${unit}`}
        onMouseMove={e => locate(e.clientX)}
        onMouseLeave={() => setHover(null)}
        onTouchStart={e => e.touches[0] && locate(e.touches[0].clientX)}
        onTouchMove={e => e.touches[0] && locate(e.touches[0].clientX)}
        onTouchEnd={() => setHover(null)}
        onTouchCancel={() => setHover(null)}
      >
        {ticks.map(v => (
          <g key={v}>
            <line className="grid" x1={PAD_L} y1={yAt(v)} x2={W - PAD_R} y2={yAt(v)} />
            <text className="tick" x={PAD_L - 6} y={yAt(v) + 3} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}

        <path d={area} fill={color} fillOpacity="0.07" />
        <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {trendPath && (
          <path d={trendPath} fill="none" stroke="var(--ink-1)" strokeWidth="1.5" strokeDasharray="4 3" strokeLinecap="round" />
        )}

        {hover != null && (
          <line className="crosshair" x1={pts[hover].x} y1={PAD_T} x2={pts[hover].x} y2={PAD_T + plotH} />
        )}
        <circle cx={last.x} cy={last.y} r="3.5" fill={color} stroke="var(--s-1)" strokeWidth="2" />
        {hover != null && (
          <circle cx={pts[hover].x} cy={pts[hover].y} r="4.5" fill={color} stroke="var(--s-1)" strokeWidth="2" />
        )}

        <text className="tick" x={PAD_L} y={H - 4} textAnchor="start">{fmtShort(points[0].x)}</text>
        <text className="tick" x={W - PAD_R} y={H - 4} textAnchor="end">{fmtShort(points[points.length - 1].x)}</text>
      </svg>
    </div>
  );
}
