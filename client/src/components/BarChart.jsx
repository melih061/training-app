import { useState } from 'react';

/* Weekly bar chart with inline non-clipping readout header & tap-to-toggle touch support */

const PAD_L = 34, PAD_R = 8, PAD_T = 10, PAD_B = 18;

function niceStep(span, target = 2) {
  const raw = span / target;
  if (!(raw > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return step * mag;
}

const compact = n => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(Math.round(n * 10) / 10));

export default function BarChart({ bars, color = 'var(--acc)', unit = '', height = 120 }) {
  const [hover, setHover] = useState(null);

  if (!bars?.length) return <div className="chart-empty" style={{ minHeight: height }}>Noch keine Daten</div>;

  const W = 340, H = height;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const max = Math.max(...bars.map(b => b.value));
  const step = niceStep(max || 1);
  const hi = Math.max(step, Math.ceil(max / step) * step);

  const ticks = [];
  for (let v = 0; v <= hi + 1e-9; v += step) ticks.push(+v.toFixed(6));

  const yAt = v => PAD_T + plotH - (v / hi) * plotH;
  const gap = 3;
  const bw = Math.max(3, (plotW - gap * (bars.length - 1)) / bars.length);
  const xAt = i => PAD_L + i * (bw + gap);

  const active = hover != null ? bars[hover] : bars[bars.length - 1];

  return (
    <div className="chart-wrap">
      <div className="chart-readout">
        <strong>{compact(active.value)}{unit}</strong>
        <span>{hover != null ? active.label : `Letzte Woche (${active.label})`}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart-svg"
        role="img"
        aria-label={`Balkendiagramm, ${bars.length} Wochen, Höchstwert ${compact(max)}${unit}`}
        onMouseLeave={() => setHover(null)}
        onTouchCancel={() => setHover(null)}
      >
        {ticks.map(v => (
          <g key={v}>
            <line className="grid" x1={PAD_L} y1={yAt(v)} x2={W - PAD_R} y2={yAt(v)} />
            <text className="tick" x={PAD_L - 6} y={yAt(v) + 3} textAnchor="end">{compact(v)}</text>
          </g>
        ))}

        {bars.map((b, i) => {
          const isHover = hover === i;
          const h = b.value > 0 ? Math.max(3, (b.value / hi) * plotH) : 0;
          return (
            <g key={i}>
              <rect
                x={xAt(i)} y={PAD_T} width={bw} height={plotH} fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHover(i)}
                onClick={() => setHover(prev => (prev === i ? null : i))}
              />
              {h > 0 && (
                <rect
                  x={xAt(i)} y={PAD_T + plotH - h} width={bw} height={h} rx={Math.min(3, bw / 2)}
                  fill={b.isDeload ? 'var(--gold)' : color}
                  opacity={hover === null || isHover ? 1 : 0.4}
                  style={{ pointerEvents: 'none', transition: 'opacity 120ms' }}
                />
              )}
            </g>
          );
        })}

        <text className="tick" x={PAD_L} y={H - 4} textAnchor="start">{bars[0].label}</text>
        <text className="tick" x={W - PAD_R} y={H - 4} textAnchor="end">{bars[bars.length - 1].label}</text>
      </svg>
    </div>
  );
}
