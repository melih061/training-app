import { useId, useMemo, useState } from 'react';
import { fmtNum, fmtShort } from '../util.js';
import { formatDuration, formatPace } from '../../../shared/gps.js';
import { IconChevronDown, IconChevronRight, IconDumbbell, IconPlay, IconRun, IconBolt } from './Icons.jsx';

const RUN_TYPE_LABELS = {
  run: 'Lauf',
  walk: 'Spaziergang',
  ride: 'Radfahrt',
  hike: 'Wanderung',
  cardio: 'Ausdauer',
};

const WORKOUT_TYPE_LABELS = {
  locker: 'Locker',
  tempo: 'Tempo',
  intervall: 'Intervall',
  lang: 'Langer Lauf',
  wettkampf: 'Wettkampf',
};

/* Sharp vertical volume bars for strength sessions */
function StrengthMiniGraphic({ bars = [], sets = 0 }) {
  const gradId = useId();
  const data = bars.length
    ? bars
    : Array.from({ length: Math.min(5, Math.max(2, Math.round(sets / 3))) }, (_, i) => ({
        volume: 1 + ((i * 3) % 4),
        sets: 1,
      }));
  const useSets = data.every(b => !b.volume);
  const vals = data.map(b => (useSets ? b.sets : b.volume) || 0);
  const maxV = Math.max(1, ...vals);
  const W = 104, H = 44;
  const gap = 4;
  const count = Math.max(1, data.length);
  const bw = Math.min(18, Math.max(6, (W - 8 - gap * (count - 1)) / count));
  const totalW = count * bw + (count - 1) * gap;
  const startX = (W - totalW) / 2;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="act-mini-svg" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FF7A3D" />
          <stop offset="100%" stopColor="#D93D00" />
        </linearGradient>
      </defs>
      <line x1="4" y1={H - 4} x2={W - 4} y2={H - 4} stroke="var(--line-2)" strokeWidth="1" />
      <line x1="4" y1="12" x2={W - 4} y2="12" stroke="var(--line)" strokeWidth="0.7" strokeDasharray="2 3" />
      {vals.map((v, i) => {
        const h = Math.max(4, (v / maxV) * (H - 11));
        const isPeak = v === maxV;
        return (
          <rect
            key={i}
            x={startX + i * (bw + gap)}
            y={H - 4 - h}
            width={bw}
            height={h}
            rx="2"
            fill={isPeak ? `url(#${gradId})` : 'var(--acc)'}
            fillOpacity={isPeak ? 1 : 0.34 + 0.38 * (v / maxV)}
          />
        );
      })}
    </svg>
  );
}

/* Sharp normalized GPS route polyline (cosine-corrected) with split-bar fallback */
function RunMiniGraphic({ points = [], splits = [] }) {
  const gradId = useId();
  const W = 104, H = 44;

  const route = useMemo(() => {
    if (!Array.isArray(points) || points.length < 2) return null;
    const valid = points.filter(p => Number.isFinite(p?.lat) && Number.isFinite(p?.lon));
    if (valid.length < 2) return null;
    const minLat = Math.min(...valid.map(p => p.lat));
    const maxLat = Math.max(...valid.map(p => p.lat));
    const minLon = Math.min(...valid.map(p => p.lon));
    const maxLon = Math.max(...valid.map(p => p.lon));
    const midLat = (minLat + maxLat) / 2;
    const cos = Math.cos((midLat * Math.PI) / 180) || 1;
    const rawW = (maxLon - minLon) * cos;
    const rawH = maxLat - minLat;
    if (rawW <= 1e-6 && rawH <= 1e-6) return null;
    const pad = 7;
    const scale = Math.min((W - pad * 2) / Math.max(rawW, 1e-6), (H - pad * 2) / Math.max(rawH, 1e-6));
    const drawW = rawW * scale;
    const drawH = rawH * scale;
    const ox = (W - drawW) / 2;
    const oy = (H - drawH) / 2;
    const coords = valid.map(p => ({
      x: ox + (p.lon - minLon) * cos * scale,
      y: oy + drawH - (p.lat - minLat) * scale,
    }));
    const d = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    return { d, start: coords[0], end: coords[coords.length - 1] };
  }, [points]);

  if (route) {
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="act-mini-svg" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF7A3D" />
            <stop offset="100%" stopColor="#FC4C02" />
          </linearGradient>
        </defs>
        {/* Subtle map grid */}
        <line x1={W / 2} y1="3" x2={W / 2} y2={H - 3} stroke="var(--line)" strokeWidth="0.6" />
        <line x1="6" y1={H / 2} x2={W - 6} y2={H / 2} stroke="var(--line)" strokeWidth="0.6" />
        <path
          d={route.d}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={route.start.x} cy={route.start.y} r="2.8" fill="var(--s-0)" stroke="var(--ink-1)" strokeWidth="1.5" />
        <circle cx={route.end.x} cy={route.end.y} r="3" fill="#FC4C02" />
      </svg>
    );
  }

  // Fallback: pace splits bar chart (faster km = taller bar)
  const sp = Array.isArray(splits) ? splits.filter(s => Number(s.paceSec) > 0).slice(0, 8) : [];
  if (sp.length >= 2) {
    const minP = Math.min(...sp.map(s => s.paceSec));
    const maxP = Math.max(...sp.map(s => s.paceSec));
    const span = Math.max(10, maxP - minP);
    const gap = 3;
    const bw = Math.min(14, Math.max(5, (W - 12 - gap * (sp.length - 1)) / sp.length));
    const startX = (W - (sp.length * bw + (sp.length - 1) * gap)) / 2;
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="act-mini-svg" aria-hidden="true">
        <line x1="4" y1={H - 4} x2={W - 4} y2={H - 4} stroke="var(--line-2)" strokeWidth="1" />
        {sp.map((s, i) => {
          const score = 1 - (s.paceSec - minP) / span;
          const h = Math.max(6, 10 + score * (H - 18));
          const isFast = s.paceSec === minP;
          return (
            <rect
              key={s.km ?? i}
              x={startX + i * (bw + gap)}
              y={H - 4 - h}
              width={bw}
              height={h}
              rx="1.5"
              fill="var(--acc)"
              fillOpacity={isFast ? 1 : 0.42 + score * 0.35}
            />
          );
        })}
      </svg>
    );
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="act-mini-svg" aria-hidden="true">
      <line x1="6" y1={H - 6} x2={W - 6} y2={H - 6} stroke="var(--line-2)" strokeWidth="1" />
      <path
        d="M8,32 L26,26 L44,29 L62,19 L80,22 L96,12"
        fill="none"
        stroke="var(--acc)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="96" cy="12" r="2.8" fill="var(--acc)" />
    </svg>
  );
}

/* Sharp steady-state rhythm bars for manual Zone 2 cardio */
function CardioMiniGraphic({ minutes = 30 }) {
  const W = 104, H = 44;
  const count = 8;
  const gap = 3.5;
  const bw = (W - 12 - gap * (count - 1)) / count;
  const scale = Math.min(1, Math.max(0.45, minutes / 45));
  const pattern = [0.45, 0.72, 0.85, 0.9, 0.88, 0.82, 0.76, 0.55];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="act-mini-svg" aria-hidden="true">
      <line x1="4" y1={H - 4} x2={W - 4} y2={H - 4} stroke="var(--line-2)" strokeWidth="1" />
      {pattern.map((p, i) => {
        const h = Math.max(5, p * scale * (H - 12));
        return (
          <rect
            key={i}
            x={6 + i * (bw + gap)}
            y={H - 4 - h}
            width={bw}
            height={h}
            rx="1.5"
            fill={i >= 2 && i <= 5 ? 'var(--acc)' : 'var(--ink-3)'}
            fillOpacity={i >= 2 && i <= 5 ? 0.85 : 0.45}
          />
        );
      })}
    </svg>
  );
}

/* Compact header momentum strip showing the last 7 activities */
function MomentumStrip({ items = [] }) {
  const latest = [...items].slice(0, 7).reverse();
  if (latest.length < 2) return null;
  const W = 68, H = 22;
  const gap = 3;
  const bw = (W - gap * (latest.length - 1)) / latest.length;
  const scores = latest.map(it => {
    if (it.kind === 'strength') return Math.max(15, Math.min(100, (it.sets || 1) * 5));
    if (it.kind === 'run') return Math.max(20, Math.min(100, (it.distanceKm || 1) * 10));
    return Math.max(18, Math.min(100, (it.minutes || 20) * 1.6));
  });
  const maxS = Math.max(1, ...scores);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="act-momentum-svg" aria-hidden="true">
      {scores.map((sc, i) => {
        const it = latest[i];
        const h = Math.max(4, (sc / maxS) * (H - 3));
        return (
          <rect
            key={it.id}
            x={i * (bw + gap)}
            y={H - h}
            width={bw}
            height={h}
            rx="1.5"
            fill={it.kind === 'cardio' ? 'var(--ink-3)' : 'var(--acc)'}
            fillOpacity={i === scores.length - 1 ? 1 : 0.45 + (i / scores.length) * 0.35}
          />
        );
      })}
    </svg>
  );
}

export default function RecentActivitiesFeed({
  items = [],
  onSelectRun,
  onSelectStrength,
  onOpenHistory,
  onStartToday,
}) {
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState('all'); // all | strength | run

  const hasStrength = items.some(i => i.kind === 'strength');
  const hasRuns = items.some(i => i.kind === 'run' || i.kind === 'cardio');
  const filtered = useMemo(() => {
    if (!showAll || filter === 'all') return items;
    if (filter === 'run') return items.filter(i => i.kind === 'run' || i.kind === 'cardio');
    return items.filter(i => i.kind === 'strength');
  }, [items, showAll, filter]);

  const visible = showAll ? filtered : items.slice(0, 3);
  const hiddenCount = Math.max(0, items.length - 3);

  return (
    <section className="act-feed-section" aria-label="Letzte Aktivitäten">
      <div className="act-feed-head">
        <div className="act-feed-title-wrap">
          <h2 className="section-lbl" style={{ color: 'var(--ink-1)', fontSize: 15 }}>Letzte Aktivitäten</h2>
          {items.length > 0 && <span className="pill muted num">{items.length}</span>}
        </div>
        <div className="act-momentum">
          <MomentumStrip items={items} />
          {onOpenHistory && (
            <button type="button" className="intel-more" onClick={onOpenHistory}>
              Verlauf
              <IconChevronRight width={13} height={13} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {showAll && hasStrength && hasRuns && (
        <div className="act-filter-row" role="group" aria-label="Aktivitäten filtern">
          {[
            { key: 'all', label: 'Alle' },
            { key: 'strength', label: 'Kraft' },
            { key: 'run', label: 'Laufen & Cardio' },
          ].map(f => (
            <button
              key={f.key}
              type="button"
              className={`helper-pill${filter === f.key ? ' on' : ''}`}
              style={{ minHeight: 30, fontSize: 11.5 }}
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card-meta" style={{ color: 'var(--ink-2)' }}>
            Sobald du dein erstes Training oder deinen ersten GPS-Lauf aufzeichnest, erscheinen hier deine letzten 3 Aktivitäten mit Grafik.
          </div>
          {onStartToday && (
            <button type="button" className="btn-primary" onClick={onStartToday}>
              <IconPlay width={14} height={14} aria-hidden="true" />
              Erstes Training starten
            </button>
          )}
        </div>
      ) : (
        <>
          <div className={`act-feed-list${!showAll ? ' grid-3' : ''}`}>
            {visible.map(item => {
              if (item.kind === 'strength') {
                const volText = item.volume >= 1000
                  ? { main: (item.volume / 1000).toFixed(1).replace('.', ','), unit: ' t' }
                  : { main: fmtNum(item.volume), unit: ' kg' };
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`act-feed-card${item.inProgress ? ' active-run' : ''}`}
                    onClick={() => onSelectStrength?.(item)}
                  >
                    <div className="act-card-top">
                      <div className="act-card-id">
                        <span className="act-ico" aria-hidden="true">
                          <IconDumbbell width={15} height={15} strokeWidth={2} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div className="act-card-title">{item.title}</div>
                          <div className="act-card-meta num">
                            {fmtShort(item.date)} · {item.exerciseCount} Übungen
                          </div>
                        </div>
                      </div>
                      {item.inProgress ? (
                        <span className="pill ok">Aktiv</span>
                      ) : item.abbr ? (
                        <span className="tag-mono">{item.abbr}</span>
                      ) : null}
                    </div>

                    <div className="act-card-body">
                      <div className="act-kpis">
                        <div>
                          <div className="act-kpi-lbl">Volumen</div>
                          <div className="act-kpi-val">{volText.main}<span>{volText.unit}</span></div>
                        </div>
                        <div>
                          <div className="act-kpi-lbl">Sätze</div>
                          <div className="act-kpi-val">{item.sets}</div>
                        </div>
                        <div>
                          <div className="act-kpi-lbl">{item.minutes > 0 ? 'Dauer' : 'Status'}</div>
                          <div className="act-kpi-val">
                            {item.minutes > 0 ? <>{item.minutes}<span> m</span></> : (item.inProgress ? 'Läuft' : 'Log')}
                          </div>
                        </div>
                      </div>
                      <div className="act-graphic-box">
                        <StrengthMiniGraphic bars={item.bars} sets={item.sets} />
                      </div>
                    </div>
                  </button>
                );
              }

              if (item.kind === 'run') {
                const sub = [
                  fmtShort(item.date),
                  WORKOUT_TYPE_LABELS[item.workoutType] || RUN_TYPE_LABELS[item.type] || 'Lauf',
                  item.shoeName,
                ].filter(Boolean).join(' · ');
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="act-feed-card"
                    onClick={() => onSelectRun?.(item)}
                  >
                    <div className="act-card-top">
                      <div className="act-card-id">
                        <span className="act-ico" aria-hidden="true">
                          <IconRun width={15} height={15} strokeWidth={2} />
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div className="act-card-title">{item.title}</div>
                          <div className="act-card-meta num">{sub}</div>
                        </div>
                      </div>
                      {item.elevGainM > 0 ? (
                        <span className="pill muted num">+{item.elevGainM} m</span>
                      ) : item.rpe ? (
                        <span className="pill muted num">RPE {item.rpe}</span>
                      ) : null}
                    </div>

                    <div className="act-card-body">
                      <div className="act-kpis">
                        <div>
                          <div className="act-kpi-lbl">Distanz</div>
                          <div className="act-kpi-val">{item.distanceKm.toFixed(2).replace('.', ',')}<span> km</span></div>
                        </div>
                        <div>
                          <div className="act-kpi-lbl">Pace</div>
                          <div className="act-kpi-val" style={{ fontSize: 13.5 }}>{formatPace(item.avgPaceS).replace(' /km', '')}<span> /km</span></div>
                        </div>
                        <div>
                          <div className="act-kpi-lbl">Zeit</div>
                          <div className="act-kpi-val" style={{ fontSize: 14 }}>{formatDuration(item.durationS)}</div>
                        </div>
                      </div>
                      <div className="act-graphic-box">
                        <RunMiniGraphic points={item.points} splits={item.splits} />
                      </div>
                    </div>
                  </button>
                );
              }

              // Manual cardio
              return (
                <div key={item.id} className="act-feed-card">
                  <div className="act-card-top">
                    <div className="act-card-id">
                      <span className="act-ico cardio" aria-hidden="true">
                        <IconBolt width={15} height={15} strokeWidth={2} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="act-card-title">{item.title}</div>
                        <div className="act-card-meta num">{fmtShort(item.date)} · Manuell erfasst</div>
                      </div>
                    </div>
                    <span className="tag-mono">Cardio</span>
                  </div>
                  <div className="act-card-body">
                    <div className="act-kpis">
                      <div>
                        <div className="act-kpi-lbl">Dauer</div>
                        <div className="act-kpi-val">{item.minutes}<span> Min</span></div>
                      </div>
                      <div>
                        <div className="act-kpi-lbl">Bereich</div>
                        <div className="act-kpi-val" style={{ fontSize: 14 }}>Zone 2</div>
                      </div>
                      <div>
                        <div className="act-kpi-lbl">Status</div>
                        <div className="act-kpi-val" style={{ fontSize: 14 }}>Erledigt</div>
                      </div>
                    </div>
                    <div className="act-graphic-box">
                      <CardioMiniGraphic minutes={item.minutes} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {hiddenCount > 0 && (
            <button
              type="button"
              className={`act-toggle-btn${showAll ? ' open' : ''}`}
              onClick={() => setShowAll(prev => !prev)}
              aria-expanded={showAll}
            >
              <span>
                {showAll
                  ? 'Nur letzte 3 anzeigen'
                  : `Alle Aktivitäten anzeigen (+${hiddenCount} weitere)`}
              </span>
              <IconChevronDown width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </>
      )}
    </section>
  );
}
