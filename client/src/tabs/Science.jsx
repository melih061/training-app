import { useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { GLOSSARY, SCIENCE_RULES } from '../data/nutrition.js';
import { MAJOR_MUSCLES, muscleOf, secondaryMusclesOf, targetForMuscle } from '../../../shared/muscles.js';
import { IconChevronDown } from '../components/Icons.jsx';

/* Computes planned weekly effective sets LIVE from the active user's plan + week schedule
   (replaces the old hardcoded Plan A static array). */
function plannedMuscleVolumes(plan, week) {
  const counts = new Map();
  for (const m of MAJOR_MUSCLES) counts.set(m, 0);

  const dayFreq = new Map();
  for (const w of week || []) {
    if (w.id === 'rest' || w.id === 'cardio') continue;
    dayFreq.set(w.id, (dayFreq.get(w.id) || 0) + 1);
  }

  for (const day of plan || []) {
    const freq = dayFreq.get(day.id) ?? 0;
    if (!freq) continue;
    for (const ex of day.exercises || []) {
      const sets = (parseInt(ex.sets, 10) || 0) * freq;
      const primary = muscleOf(ex);
      counts.set(primary, (counts.get(primary) || 0) + sets);
      for (const sec of secondaryMusclesOf(ex)) {
        counts.set(sec, (counts.get(sec) || 0) + sets * 0.5);
      }
    }
  }

  return [...counts.entries()]
    .map(([muscle, raw]) => {
      const sets = Math.round(raw * 10) / 10;
      const target = targetForMuscle(muscle);
      const status = sets === 0 ? 'fehlt'
        : sets < target.min ? 'wenig'
          : sets > target.max ? 'viel' : 'optimal';
      return { muscle, sets, target, status };
    })
    .sort((a, b) => b.sets - a.sets);
}

export default function Science() {
  const { state } = useApp();
  const [openTerm, setOpenTerm] = useState(null);

  const planned = plannedMuscleVolumes(state.plan, state.week);
  const weightKg = state.weights?.[0]?.kg ?? state.user.startWeight;
  const suggestedWater = weightKg ? `${(Math.round(weightKg * 0.035 * 10) / 10).toFixed(1)} L` : '2,0–3,5 L';

  return (
    <div className="desk-2">
      <div className="stack">
        {/* Dynamic Planned Weekly Volume from active plan */}
        <section className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Dein geplantes Wochenvolumen</h2>
              <div className="card-meta">Live aus deinem aktiven Plan (inkl. 0,5× Synergisten)</div>
            </div>
          </div>

          <div>
            {planned.map(m => {
              const pct = m.sets > 0 ? Math.max(4, Math.min(100, (m.sets / Math.max(m.target.max, m.sets)) * 100)) : 3;
              const badge = m.status === 'optimal' ? 'ok' : m.status === 'fehlt' ? 'warn' : m.status === 'viel' ? 'warn' : 'muted';
              const barColor = m.status === 'optimal' ? 'var(--acc)' : m.status === 'viel' ? 'var(--ink-1)' : 'var(--ink-3)';
              return (
                <div key={m.muscle} className="vrow">
                  <div className="vtop">
                    <span>
                      <span style={{ color: m.status === 'fehlt' ? 'var(--ink-3)' : 'var(--ink-1)', fontWeight: 500 }}>{m.muscle}</span>
                      <span className="card-meta"> ({m.target.min}–{m.target.max})</span>
                    </span>
                    <span className={`pill ${badge} num`}>
                      {m.status === 'fehlt' ? '0 · fehlt' : `${m.sets} Sätze`}
                    </span>
                  </div>
                  <div className="vtrack">
                    <div className="vfill" style={{ width: `${pct}%`, background: barColor, opacity: m.status === 'fehlt' ? 0.45 : 1 }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recovery Guidelines (individualized ranges) */}
        <section className="list">
          <div style={{ padding: '10px 14px 4px' }}>
            <h2 className="card-title">Regeneration &amp; Richtwerte</h2>
          </div>
          <div className="list-row">
            <div><div className="row-title">Schlaf</div><div className="row-sub">Unterstützt Proteinsynthese, Hormone &amp; Leistung</div></div>
            <span className="pill info num">7–9 h</span>
          </div>
          <div className="list-row">
            <div><div className="row-title">Flüssigkeit</div><div className="row-sub">ca. 35 ml pro kg Körpergewicht + Ausgleich bei Schweiß</div></div>
            <span className="pill info num">{suggestedWater}</span>
          </div>
          <div className="list-row">
            <div><div className="row-title">Muskel-Pause</div><div className="row-sub">Gleiche Muskelgruppe idealerweise 48 h erholen lassen</div></div>
            <span className="pill ok num">48 h</span>
          </div>
          <div className="list-row">
            <div><div className="row-title">Deload</div><div className="row-sub">Alle 4–8 Wochen Volumen für 1 Woche halbieren</div></div>
            <span className="pill warn num">~50 %</span>
          </div>
        </section>
      </div>

      <div className="stack">
        {/* Evidence-based Principles */}
        <section className="list">
          <div style={{ padding: '10px 14px 4px' }}>
            <h2 className="card-title">Trainingsprinzipien</h2>
          </div>
          {SCIENCE_RULES.map(r => (
            <div key={r.num} className="list-row" style={{ alignItems: 'flex-start' }}>
              <div>
                <div className="row-title">{r.title}</div>
                <div className="row-sub" style={{ lineHeight: 1.5, marginTop: 3 }}>{r.text}</div>
              </div>
            </div>
          ))}
        </section>

        {/* Plain-Language Glossary */}
        <section className="list">
          <div style={{ padding: '10px 14px 4px' }}>
            <h2 className="card-title">Begriffe einfach erklärt</h2>
          </div>
          {GLOSSARY.map(g => {
            const open = openTerm === g.term;
            return (
              <div key={g.term} style={{ borderTop: '1px solid var(--line)' }}>
                <button className="acc-btn" onClick={() => setOpenTerm(open ? null : g.term)} aria-expanded={open}>
                  <div>
                    <div className="row-title">{g.term} <span className="card-meta">· {g.short}</span></div>
                  </div>
                  <IconChevronDown
                    width={16} height={16} strokeWidth={1.8} aria-hidden="true"
                    style={{ color: 'var(--ink-3)', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }}
                  />
                </button>
                {open && <div className="acc-body">{g.detail}</div>}
              </div>
            );
          })}
        </section>

        <p className="disclaimer">
          Hinweis: Alle Trainings- und Ernährungsangaben sind allgemeine, evidenzbasierte Richtwerte und ersetzen keine ärztliche oder physiotherapeutische Beratung.
        </p>
      </div>
    </div>
  );
}
