import { useMemo } from 'react';
import { useApp } from '../../state/AppState.jsx';
import { computeMuscleRecovery, computeSuggestedMacros } from '../../../../shared/intelligence.js';
import { fmtShort } from '../../util.js';
import BarChart from '../BarChart.jsx';
import MuscleHeatmap from '../MuscleHeatmap.jsx';

const LOAD_COPY = {
  'keine daten': { cls: 'muted', label: 'Keine Daten', text: 'Sobald Trainingsdaten vorliegen, wird deine Belastung hier eingeordnet.' },
  aufbauphase: { cls: 'info', label: 'Aufbauphase', text: 'Ab 4 Trainingswochen vergleicht die App deine aktuelle Woche mit dem 3-Wochen-Schnitt — keine Fehlalarme beim Start.' },
  deload: { cls: 'warn', label: 'Deload-Woche', text: 'Bewusst reduziertes Volumen — Gelenke, Sehnen und Nervensystem erholen sich.' },
  niedrig: { cls: 'muted', label: 'Ruhigere Woche', text: 'Deutlich unter deinem 3-Wochen-Schnitt — passend nach Pause, Krankheit oder Erholung.' },
  optimal: { cls: 'ok', label: 'Gleichmäßig', text: 'Im Zielbereich (0,8–1,3): produktiver Reiz bei gut steuerbarer Ermüdung.' },
  erhöht: { cls: 'warn', label: 'Erhöht', text: 'Spürbar mehr Volumen als im 3-Wochen-Schnitt (1,3–1,5) — Schlaf und Erholung im Blick behalten.' },
  hoch: { cls: 'bad', label: 'Starker Sprung', text: 'Über 1,5× deines Schnitts. Nächste Woche ggf. etwas flacher halten.' },
};

const MUSCLE_COLORS = {
  Rücken: 'var(--acc)',
  Brust: 'var(--acc)',
  Quadrizeps: 'var(--ink-1)',
  Beinbeuger: 'var(--ink-2)',
  Gesäß: 'var(--ink-2)',
  Schultern: 'var(--ink-1)',
  Bizeps: 'var(--ink-3)',
  Trizeps: 'var(--ink-3)',
  Waden: 'var(--ink-3)',
  Bauch: 'var(--ink-3)',
  Sonstige: 'var(--ink-3)',
};

export default function AnalysisTab({ data, muscleRecovery: recoveryProp }) {
  const { state, updateProfile, showToast } = useApp();
  const recovery = useMemo(() => {
    if (Array.isArray(recoveryProp)) return recoveryProp;
    return computeMuscleRecovery({ logs: state?.logs, plan: state?.plan, today: state?.today });
  }, [recoveryProp, state?.logs, state?.plan, state?.today]);

  if (!data) return null;

  const load = data.load || { status: 'keine daten' };
  const loadInfo = LOAD_COPY[load.status] || LOAD_COPY['keine daten'];
  const muscles = data.muscles || [];
  const repRanges = data.repRanges || [];
  const consistency = data.consistency || [];
  const relative = data.bodyweight?.relative || [];
  const review = data.weeklyReview || null;
  const calCheck = data.calorieCheck || null;

  const bars = consistency.map(w => ({
    label: fmtShort(w.weekStart),
    value: w.sets,
    isDeload: w.isDeload,
  }));

  const topRep = repRanges.reduce((b, x) => (x.sets > (b?.sets ?? -1) ? x : b), null);

  return (
    <div className="desk-2">
      <div className="stack">
        {/* Visual SVG Muscle Heatmap (Volume / Recovery toggle) */}
        <MuscleHeatmap muscles={muscles} recovery={recovery} />

        {/* Muscle Recovery Status */}
        {recovery.length > 0 && (
          <section className="card">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <div>
                <h2 className="card-title">Muskel-Erholung</h2>
                <div className="card-meta">Basierend auf dem letzten Arbeitssatz je Muskelgruppe</div>
              </div>
              <span className="pill muted num">
                {recovery.filter(r => r.status === 'bereit').length}/{recovery.length} bereit
              </span>
            </div>
            <div className="recovery-grid">
              {recovery.map(r => (
                <div key={r.muscle} className="recovery-item">
                  <div className="recovery-top">
                    <span className="recovery-name">{r.muscle}</span>
                    <span className={`recovery-lbl ${r.status}`}>
                      {r.daysAgo === null ? r.label : r.daysAgo === 0 ? 'Heute' : r.daysAgo === 1 ? 'Gestern' : `vor ${r.daysAgo}T`}
                    </span>
                  </div>
                  <div className="recovery-bar">
                    <div className={`recovery-bar-fill ${r.status}`} style={{ width: `${r.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Muscle Volume (with Quads/Hamstrings split, 0.5x synergists, and 0-set warnings) */}
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Wochenvolumen je Muskelgruppe</h2>
              <div className="card-meta">Effektive Sätze/Woche (inkl. 0,5× Synergisten)</div>
            </div>
          </div>

          {!muscles.length ? (
            <div className="chart-empty">Noch keine Arbeitssätze im gewählten Zeitraum.</div>
          ) : (
            <div>
              {muscles.map(m => {
                const maxBar = Math.max(m.target?.max ?? 20, m.weeklySets);
                const pct = m.weeklySets > 0 ? Math.max(4, Math.min(100, (m.weeklySets / maxBar) * 100)) : 3;
                const col = m.status === 'fehlt' ? 'var(--ink-3)' : (MUSCLE_COLORS[m.muscle] || 'var(--acc)');
                const stBadge = m.status === 'optimal' ? 'ok'
                  : m.status === 'fehlt' ? 'warn'
                    : m.status === 'viel' ? 'warn' : 'muted';
                return (
                  <div key={m.muscle} className="vrow">
                    <div className="vtop">
                      <span>
                        <span style={{ color: m.status === 'fehlt' ? 'var(--ink-3)' : 'var(--ink-1)', fontWeight: 500 }}>
                          {m.muscle}
                        </span>
                        {m.target && <span className="card-meta"> ({m.target.min}–{m.target.max})</span>}
                      </span>
                      <span className={`pill ${stBadge} num`}>
                        {m.status === 'fehlt' ? '0 · fehlt' : `${m.weeklySets}`}
                      </span>
                    </div>
                    <div className="vtrack">
                      <div className="vfill" style={{ width: `${pct}%`, background: col, opacity: m.status === 'fehlt' ? 0.5 : 1 }} />
                    </div>
                  </div>
                );
              })}
              <p className="disclaimer" style={{ marginTop: 10 }}>
                Für Einsteiger oder Erhaltungsphasen reichen oft bereits 4–10 effektive Sätze pro Muskelgruppe und Woche.
              </p>
            </div>
          )}
        </section>

        {/* Rep Range Distribution */}
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Wiederholungsbereiche</h2>
            {topRep && topRep.sets > 0 && <span className="card-meta">Schwerpunkt: {topRep.label} ({topRep.pct}%)</span>}
          </div>
          {repRanges.every(r => r.sets === 0) ? (
            <div className="chart-empty">Noch keine Sätze im Zeitraum.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {repRanges.map(b => {
                const repCol = b.key === 'strength' ? 'var(--acc)' : b.key === 'hypertrophy' ? 'var(--ink-2)' : 'var(--ink-3)';
                return (
                  <div key={b.key} className="vrow" style={{ marginTop: 0 }}>
                    <div className="vtop">
                      <span>{b.label} <span className="card-meta">({b.hint})</span></span>
                      <span className="num" style={{ color: 'var(--ink-2)' }}>{b.sets} Sätze · {b.pct}%</span>
                    </div>
                    <div className="vtrack">
                      <div className="vfill" style={{ width: `${Math.max(b.sets ? 4 : 0, b.pct)}%`, background: repCol }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <div className="stack">
        {/* Weekly Coach Review */}
        {review && (
          <section className="card">
            <div className="card-head">
              <div>
                <h2 className="card-title">Wochen-Rückblick (7 Tage)</h2>
                <div className="card-meta num">
                  {review.days}/{review.planned} Tage · {review.sets} Sätze · {review.volume.toLocaleString('de-DE')} kg
                  {review.volumeDeltaPct !== null && ` (${review.volumeDeltaPct > 0 ? '+' : ''}${review.volumeDeltaPct} %)`}
                </div>
              </div>
              {review.prs > 0 && <span className="pill ok">+{review.prs} PR</span>}
            </div>
            <p className="card-meta" style={{ color: 'var(--ink-2)', lineHeight: 1.5 }}>{review.note}</p>
          </section>
        )}

        {/* Smart Calorie Trend Check (MacroFactor-light, appears after >= 18 days weight data) */}
        {calCheck && (
          <section className="card">
            <div className="card-head">
              <h2 className="card-title">Kalorien-Trend-Check</h2>
              <span className={`pill ${calCheck.status === 'on_track' ? 'ok' : 'warn'} num`}>
                {calCheck.deltaKcal === 0 ? 'Im Plan' : `${calCheck.deltaKcal > 0 ? '+' : ''}${calCheck.deltaKcal} kcal`}
              </span>
            </div>
            <p className="card-meta" style={{ color: 'var(--ink-2)', lineHeight: 1.5 }}>{calCheck.text}</p>
            {calCheck.suggestedKcal && calCheck.deltaKcal !== 0 && (
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="card-meta num">
                  Richtwert: <strong style={{ color: 'var(--ink-1)' }}>{calCheck.suggestedKcal.toLocaleString('de-DE')} kcal/Tag</strong>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ minHeight: 38, fontSize: 12.5 }}
                  onClick={async () => {
                    const next = computeSuggestedMacros({
                      targetKcal: calCheck.suggestedKcal,
                      currentMacros: state?.user?.macros || {},
                    });
                    const ok = await updateProfile({ macros: next });
                    if (ok) showToast(`Richtwert übernommen: ${next.kcal.toLocaleString('de-DE')} kcal`, 'ok');
                  }}
                >
                  Richtwert übernehmen ({calCheck.suggestedKcal.toLocaleString('de-DE')} kcal)
                </button>
              </div>
            )}
          </section>
        )}

        {/* Training Load (Uncoupled ACWR with 28-day guard) */}
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Trainingslast (ACWR)</h2>
              <div className="card-meta">Letzte 7 Tage vs. 3-Wochen-Schnitt davor</div>
            </div>
            <span className={`pill ${loadInfo.cls}`}>{loadInfo.label}</span>
          </div>
          {load.ratio !== null && (
            <div className="tile-val" style={{ marginBottom: 6, color: 'var(--ink-1)' }}>
              {load.ratio.toFixed(2)}<span className="tile-unit">Verhältnis</span>
            </div>
          )}
          <p className="card-meta" style={{ color: 'var(--ink-2)', lineHeight: 1.5 }}>{loadInfo.text}</p>
        </section>

        {/* Weekly Consistency Bar Chart */}
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Arbeitssätze pro Woche</h2>
            <span className="card-meta">Grau = Deload</span>
          </div>
          <BarChart bars={bars} color="var(--acc)" unit=" Sätze" height={116} />
        </section>

        {/* Relative Strength (strictly e1RM lifts with fair self-comparison context) */}
        {relative.length > 0 && (
          <section className="list">
            <div style={{ padding: '10px 14px 4px' }}>
              <h2 className="card-title">Relativkraft (× Körpergewicht)</h2>
              <div className="card-meta">Am sinnvollsten im Vergleich mit deinem eigenen Verlauf über die Zeit.</div>
            </div>
            {relative.map(r => (
              <div key={`${r.dayId}|${r.exerciseId}`} className="list-row">
                <div>
                  <div className="row-title">{r.name}</div>
                  <div className="row-sub num">{r.e1rm} kg e1RM bei {data.bodyweight.current} kg</div>
                </div>
                <span className="pill info num">{r.ratio.toFixed(2)}×</span>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
