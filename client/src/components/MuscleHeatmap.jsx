import { useMemo, useState } from 'react';

/* Monochrome Strava-Orange SVG muscle silhouette heatmap (front & back).
   Strictly follows DESIGN.md: only var(--acc) opacity tiers + neutral grays. */

export default function MuscleHeatmap({ muscles = [], recovery = [] }) {
  const [mode, setMode] = useState('volume'); // volume | recovery
  const [selected, setSelected] = useState('Brust');

  const volMap = useMemo(() => {
    const m = new Map();
    for (const row of muscles || []) m.set(row.muscle, row);
    return m;
  }, [muscles]);

  const recMap = useMemo(() => {
    const m = new Map();
    for (const row of recovery || []) m.set(row.muscle, row);
    return m;
  }, [recovery]);

  function fillFor(muscle) {
    if (mode === 'recovery') {
      const r = recMap.get(muscle);
      if (!r || r.status === 'bereit') return { fill: 'var(--s-2)', opacity: 1 };
      if (r.status === 'regeneriert') return { fill: 'var(--acc)', opacity: 0.42 };
      return { fill: 'var(--acc)', opacity: 0.92 };
    }
    const v = volMap.get(muscle);
    if (!v || v.weeklySets <= 0) return { fill: 'var(--s-2)', opacity: 1 };
    const ratio = v.target?.max ? v.weeklySets / v.target.max : v.weeklySets / 12;
    if (ratio < 0.4) return { fill: 'var(--acc)', opacity: 0.30 };
    if (ratio < 0.75) return { fill: 'var(--acc)', opacity: 0.62 };
    return { fill: 'var(--acc)', opacity: 0.95 };
  }

  function regionProps(muscle) {
    const style = fillFor(muscle);
    const isSel = selected === muscle;
    return {
      role: 'button',
      tabIndex: 0,
      'aria-label': `${muscle} auswählen`,
      'aria-pressed': isSel,
      fill: style.fill,
      fillOpacity: style.opacity,
      stroke: isSel ? 'var(--ink-1)' : 'var(--line-2)',
      strokeWidth: isSel ? 1.8 : 0.9,
      style: { cursor: 'pointer', transition: 'fill-opacity 150ms, stroke 150ms' },
      onClick: () => setSelected(muscle),
      onKeyDown: e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setSelected(muscle);
        }
      },
    };
  }

  const selVol = volMap.get(selected);
  const selRec = recMap.get(selected);

  return (
    <section className="card muscle-map-wrap" aria-label="Muskel-Heatmap">
      <div className="card-head" style={{ marginBottom: 10 }}>
        <div>
          <h2 className="card-title">Muskel-Heatmap</h2>
          <div className="card-meta">Muskelgruppe antippen für Details</div>
        </div>
        <div className="mini-seg" role="tablist" aria-label="Heatmap-Modus">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'volume'}
            className={mode === 'volume' ? 'on' : ''}
            onClick={() => setMode('volume')}
          >
            Volumen
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'recovery'}
            className={mode === 'recovery' ? 'on' : ''}
            onClick={() => setMode('recovery')}
          >
            Erholung
          </button>
        </div>
      </div>

      <div className="muscle-map-grid">
        {/* Front view */}
        <figure className="muscle-fig">
          <svg viewBox="0 0 120 225" className="muscle-map-svg" aria-label="Körper Vorderseite">
            {/* Head & neck silhouette */}
            <circle cx="60" cy="18" r="11" fill="var(--s-2)" stroke="var(--line-2)" strokeWidth="0.9" />
            <rect x="55" y="29" width="10" height="7" rx="3" fill="var(--s-2)" />

            {/* Shoulders (Delts) */}
            <rect x="27" y="39" width="15" height="17" rx="6" {...regionProps('Schultern')} />
            <rect x="78" y="39" width="15" height="17" rx="6" {...regionProps('Schultern')} />

            {/* Chest */}
            <rect x="42" y="38" width="17" height="22" rx="5" {...regionProps('Brust')} />
            <rect x="61" y="38" width="17" height="22" rx="5" {...regionProps('Brust')} />

            {/* Biceps */}
            <rect x="23" y="57" width="12" height="29" rx="5" {...regionProps('Bizeps')} />
            <rect x="85" y="57" width="12" height="29" rx="5" {...regionProps('Bizeps')} />

            {/* Forearms (neutral) */}
            <rect x="19" y="88" width="10" height="30" rx="4.5" fill="var(--s-2)" stroke="var(--line)" strokeWidth="0.8" />
            <rect x="91" y="88" width="10" height="30" rx="4.5" fill="var(--s-2)" stroke="var(--line)" strokeWidth="0.8" />

            {/* Abs / Core */}
            <rect x="44" y="63" width="32" height="44" rx="6" {...regionProps('Bauch')} />
            <line x1="60" y1="65" x2="60" y2="105" stroke="var(--s-0)" strokeWidth="1" pointerEvents="none" opacity="0.45" />
            <line x1="46" y1="77" x2="74" y2="77" stroke="var(--s-0)" strokeWidth="0.9" pointerEvents="none" opacity="0.4" />
            <line x1="46" y1="91" x2="74" y2="91" stroke="var(--s-0)" strokeWidth="0.9" pointerEvents="none" opacity="0.4" />

            {/* Quads */}
            <rect x="40" y="111" width="18" height="50" rx="7" {...regionProps('Quadrizeps')} />
            <rect x="62" y="111" width="18" height="50" rx="7" {...regionProps('Quadrizeps')} />

            {/* Lower legs (front neutral shins / subtle calves hint) */}
            <rect x="42" y="165" width="14" height="42" rx="6" fill="var(--s-2)" stroke="var(--line)" strokeWidth="0.8" />
            <rect x="64" y="165" width="14" height="42" rx="6" fill="var(--s-2)" stroke="var(--line)" strokeWidth="0.8" />
          </svg>
          <figcaption className="card-meta">Vorne</figcaption>
        </figure>

        {/* Back view */}
        <figure className="muscle-fig">
          <svg viewBox="0 0 120 225" className="muscle-map-svg" aria-label="Körper Rückseite">
            {/* Head & neck silhouette */}
            <circle cx="60" cy="18" r="11" fill="var(--s-2)" stroke="var(--line-2)" strokeWidth="0.9" />
            <rect x="55" y="29" width="10" height="7" rx="3" fill="var(--s-2)" />

            {/* Rear Delts / Shoulders */}
            <rect x="27" y="39" width="15" height="17" rx="6" {...regionProps('Schultern')} />
            <rect x="78" y="39" width="15" height="17" rx="6" {...regionProps('Schultern')} />

            {/* Back (Traps + Lats + Lower Back) */}
            <rect x="41" y="38" width="38" height="50" rx="7" {...regionProps('Rücken')} />
            <line x1="60" y1="42" x2="60" y2="85" stroke="var(--s-0)" strokeWidth="1" pointerEvents="none" opacity="0.45" />

            {/* Triceps */}
            <rect x="23" y="57" width="12" height="29" rx="5" {...regionProps('Trizeps')} />
            <rect x="85" y="57" width="12" height="29" rx="5" {...regionProps('Trizeps')} />

            {/* Forearms (neutral) */}
            <rect x="19" y="88" width="10" height="30" rx="4.5" fill="var(--s-2)" stroke="var(--line)" strokeWidth="0.8" />
            <rect x="91" y="88" width="10" height="30" rx="4.5" fill="var(--s-2)" stroke="var(--line)" strokeWidth="0.8" />

            {/* Glutes */}
            <rect x="40" y="91" width="19" height="26" rx="7" {...regionProps('Gesäß')} />
            <rect x="61" y="91" width="19" height="26" rx="7" {...regionProps('Gesäß')} />

            {/* Hamstrings */}
            <rect x="41" y="120" width="17" height="41" rx="6.5" {...regionProps('Beinbeuger')} />
            <rect x="62" y="120" width="17" height="41" rx="6.5" {...regionProps('Beinbeuger')} />

            {/* Calves */}
            <rect x="42" y="165" width="14" height="42" rx="6" {...regionProps('Waden')} />
            <rect x="64" y="165" width="14" height="42" rx="6" {...regionProps('Waden')} />
          </svg>
          <figcaption className="card-meta">Hinten</figcaption>
        </figure>
      </div>

      {/* Single-line readout for the tapped muscle */}
      <div className="muscle-readout">
        <span style={{ fontWeight: 600, color: 'var(--ink-1)' }}>{selected}</span>
        {mode === 'volume' ? (
          <span className="card-meta num">
            {selVol && selVol.weeklySets > 0
              ? `${selVol.weeklySets} eff. Sätze (Ziel ${selVol.target?.min ?? 6}–${selVol.target?.max ?? 16})`
              : '0 Sätze im Zeitraum'}
          </span>
        ) : (
          <span className="card-meta num">
            {selRec
              ? `${selRec.daysAgo === null ? 'Frisch' : selRec.daysAgo === 0 ? 'Heute' : selRec.daysAgo === 1 ? 'Gestern' : `vor ${selRec.daysAgo}T`} · ${selRec.status === 'ermuedet' ? 'Ermüdet' : selRec.status === 'regeneriert' ? 'Regeneriert' : 'Bereit'}`
              : 'Bereit'}
          </span>
        )}
      </div>

      <div className="muscle-legend">
        {mode === 'volume' ? (
          <>
            <span><i style={{ background: 'var(--s-2)' }} /> 0 Sätze</span>
            <span><i style={{ background: 'var(--acc)', opacity: 0.45 }} /> Mittel</span>
            <span><i style={{ background: 'var(--acc)', opacity: 0.95 }} /> Hoch / Optimal</span>
          </>
        ) : (
          <>
            <span><i style={{ background: 'var(--s-2)' }} /> Bereit</span>
            <span><i style={{ background: 'var(--acc)', opacity: 0.42 }} /> Regeneriert</span>
            <span><i style={{ background: 'var(--acc)', opacity: 0.92 }} /> Ermüdet</span>
          </>
        )}
      </div>
    </section>
  );
}
