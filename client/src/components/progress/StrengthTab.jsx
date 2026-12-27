import { useEffect, useId, useMemo, useState } from 'react';
import { useApp } from '../../state/AppState.jsx';
import { computeStrengthPeriodComparison } from '../../../../shared/intelligence.js';
import { fmtLong, fmtNum } from '../../util.js';
import LineChart from '../LineChart.jsx';

const STATUS_BADGE = {
  steigend: { cls: 'ok', label: 'Steigend' },
  stabil: { cls: 'muted', label: 'Stabil' },
  fallend: { cls: 'warn', label: 'Leicht rückläufig' },
  'zu wenig daten': { cls: 'muted', label: 'Im Aufbau' },
};

export default function StrengthTab({ data }) {
  const { state } = useApp();
  const selectId = useId();
  const exercises = data?.exercises || [];
  const [selectedKey, setSelectedKey] = useState(null);
  const [periodDays, setPeriodDays] = useState(7);

  const periodComp = useMemo(
    () => computeStrengthPeriodComparison({
      logs: state?.logs,
      plan: state?.plan,
      today: state?.today,
      periodDays,
    }),
    [state?.logs, state?.plan, state?.today, periodDays]
  );

  const fmtVol = v => (v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} t` : `${fmtNum(v)} kg`);

  useEffect(() => {
    if (!exercises.length) { setSelectedKey(null); return; }
    const exists = exercises.some(e => `${e.dayId}|${e.exerciseId}` === selectedKey);
    if (!exists) setSelectedKey(`${exercises[0].dayId}|${exercises[0].exerciseId}`);
  }, [exercises, selectedKey]);

  if (!data || !exercises.length) {
    return (
      <div className="card">
        <h2 className="sec-h2">Kraftentwicklung</h2>
        <p className="card-meta" style={{ marginTop: 4 }}>
          Sobald du deine ersten Arbeitssätze loggst, erscheinen hier Kraft-Index, e1RM-Verlauf und Trends.
        </p>
      </div>
    );
  }

  const ex = exercises.find(e => `${e.dayId}|${e.exerciseId}` === selectedKey) || exercises[0];
  const badge = STATUS_BADGE[ex.status] || STATUS_BADGE['zu wenig daten'];
  const chartPts = ex.sessions
    .map(s => ({
      x: s.date,
      y: ex.metricKind === 'e1rm' ? s.e1rm : ex.metricKind === 'topWeight' ? s.topWeight : s.maxReps,
    }))
    .filter(p => p.y != null);

  // Align displayed slope with the status badge (both use recentSlopePerWeek when available)
  const shownSlope = ex.recentSlopePerWeek ?? ex.slopePerWeek;
  const attention = [
    ...(data.highlights?.stalled || []).map(e => ({ ...e, reason: `Kein neuer Bestwert seit ${e.weeksSinceBest} Wochen` })),
    ...(data.highlights?.falling || []).map(e => ({ ...e, reason: `Trend ${e.recentSlopePerWeek ?? e.slopePerWeek} ${e.unit}/Woche` })),
  ];

  return (
    <div className="desk-2">
      <div className="stack">
        {/* Weekly / Monthly Comparison Card */}
        <section className="card">
          <div className="card-head" style={{ marginBottom: 10 }}>
            <div>
              <h2 className="card-title">Fortschritt ({periodDays === 7 ? '1 Woche' : '1 Monat'})</h2>
              <div className="card-meta">Vergleich mit {periodDays === 7 ? 'Vorwoche' : 'Vormonat'}</div>
            </div>
            <div className="mini-seg" role="group" aria-label="Vergleichszeitraum">
              <button type="button" className={periodDays === 7 ? 'on' : ''} onClick={() => setPeriodDays(7)}>1 Woche</button>
              <button type="button" className={periodDays === 30 ? 'on' : ''} onClick={() => setPeriodDays(30)}>1 Monat</button>
            </div>
          </div>

          <div className="kpi-grid" style={{ marginTop: 0 }}>
            <div className="kpi-item">
              <div className="kpi-lbl">Volumen</div>
              <div className="kpi-val" style={{ fontSize: 18 }}>
                {periodComp.current.volume >= 1000
                  ? <>{(periodComp.current.volume / 1000).toFixed(1).replace('.', ',')}<span> t</span></>
                  : <>{fmtNum(periodComp.current.volume)}<span> kg</span></>}
              </div>
              {periodComp.deltas.volumeDeltaPct !== null && (
                <div className={`period-delta${periodComp.deltas.volumeDeltaPct > 0 ? ' pos' : ''}`}>
                  {periodComp.deltas.volumeDeltaPct > 0 ? '+' : ''}{periodComp.deltas.volumeDeltaPct}%
                </div>
              )}
            </div>
            <div className="kpi-item">
              <div className="kpi-lbl">Arbeitssätze</div>
              <div className="kpi-val" style={{ fontSize: 18 }}>{periodComp.current.sets}</div>
              {periodComp.previous.sets > 0 && (
                <div className={`period-delta${periodComp.deltas.setsDelta > 0 ? ' pos' : ''}`}>
                  {periodComp.deltas.setsDelta > 0 ? '+' : ''}{periodComp.deltas.setsDelta}
                </div>
              )}
            </div>
            <div className="kpi-item">
              <div className="kpi-lbl">Trainingstage</div>
              <div className="kpi-val" style={{ fontSize: 18 }}>{periodComp.current.trainingDays}</div>
              {periodComp.previous.trainingDays > 0 && (
                <div className={`period-delta${periodComp.deltas.daysDelta > 0 ? ' pos' : ''}`}>
                  {periodComp.deltas.daysDelta > 0 ? '+' : ''}{periodComp.deltas.daysDelta}
                </div>
              )}
            </div>
          </div>

          {periodComp.exerciseProgress.length > 0 ? (
            <div className="period-list" style={{ marginTop: 10 }}>
              {periodComp.exerciseProgress.slice(0, 4).map(ep => (
                <button
                  key={`${ep.dayId}|${ep.exId}`}
                  type="button"
                  className="period-row"
                  onClick={() => setSelectedKey(`${ep.dayId}|${ep.exId}`)}
                >
                  <span style={{ fontWeight: 500, color: 'var(--ink-1)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {ep.name}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span className="card-meta num">
                      {ep.currentBestE1rm !== null ? `${ep.currentBestE1rm.toLocaleString('de-DE')} kg e1RM` : `${ep.sets} Sätze`}
                    </span>
                    {ep.deltaKg !== null && (
                      <span className={`pill ${ep.deltaKg > 0 ? 'ok' : 'muted'} num`}>
                        {ep.deltaKg > 0 ? '+' : ''}{ep.deltaKg.toLocaleString('de-DE')} kg
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="card-meta" style={{ marginTop: 10 }}>
              Noch keine Arbeitssätze in {periodDays === 7 ? 'den letzten 7 Tagen' : 'den letzten 30 Tagen'} — Vorzeitraum: {fmtVol(periodComp.previous.volume)}.
            </div>
          )}
        </section>

        {/* Compact KPI Bento */}
        <div className="bento-2">
          <div className="tile" style={{ minHeight: 92 }}>
            <div className="card-head" style={{ marginBottom: 2 }}>
              <h2 className="card-title">Kraft-Index</h2>
              {data.index.current !== null && (
                <span className={`pill ${data.index.current >= 100 ? 'ok' : 'muted'} num`}>
                  {data.index.current >= 100 ? '+' : ''}{(data.index.current - 100).toFixed(1)}%
                </span>
              )}
            </div>
            <div className="tile-val" style={{ color: 'var(--ink-1)' }}>
              {data.index.current !== null ? data.index.current : '—'}
              <span className="tile-unit">Pkt</span>
            </div>
            <div className="card-meta">Start = 100 · {data.index.exercises} Übungen</div>
          </div>

          <div className="tile" style={{ minHeight: 92 }}>
            <div className="card-head" style={{ marginBottom: 2 }}>
              <h2 className="card-title">Gesamt</h2>
              <span className="pill info num">{data.prCount} PRs</span>
            </div>
            <div className="tile-val" style={{ color: 'var(--ink-1)' }}>
              {fmtNum(data.totals.sets)}
              <span className="tile-unit">Sätze</span>
            </div>
            <div className="card-meta">{data.totals.trainingDays} Trainingstage</div>
          </div>
        </div>

        {/* Exercise Selector & Detail Chart */}
        <section className="card">
          <div className="card-head">
            <label htmlFor={selectId} className="card-title">Übung im Detail</label>
            <span className={`pill ${badge.cls}`}>{badge.label}</span>
          </div>

          <select
            id={selectId}
            className="field-select"
            style={{ marginBottom: 10 }}
            value={`${ex.dayId}|${ex.exerciseId}`}
            onChange={e => setSelectedKey(e.target.value)}
          >
            {exercises.map(e => (
              <option key={`${e.dayId}|${e.exerciseId}`} value={`${e.dayId}|${e.exerciseId}`}>
                {e.name} ({e.sessionCount}×)
              </option>
            ))}
          </select>

          <div className="card-meta" style={{ marginBottom: 8 }}>
            Messgröße: <strong style={{ color: 'var(--ink-2)' }}>{ex.metricLabel}</strong>
            {ex.metricKind === 'e1rm' && ' (geschätztes 1-Wdh-Maximum bis 12 Wdh)'}
            {shownSlope !== null && ` · Trend: ${shownSlope > 0 ? '+' : ''}${shownSlope} ${ex.unit}/Wo`}
          </div>

          <LineChart points={chartPts} color="var(--acc)" unit={ex.unit ? ` ${ex.unit}` : ''} height={124} />

          <div className="tri" style={{ marginTop: 10 }}>
            <div>
              <div className="card-meta">Aktuell</div>
              <div className="tri-val">{ex.last ? `${ex.last.value} ${ex.unit}` : '—'}</div>
            </div>
            <div>
              <div className="card-meta">Bestwert</div>
              <div className="tri-val" style={{ color: 'var(--ink-1)' }}>{ex.best ? `${ex.best.value} ${ex.unit}` : '—'}</div>
            </div>
            <div>
              <div className="card-meta">Veränderung</div>
              <div className="tri-val" style={{ color: ex.delta > 0 ? 'var(--acc)' : 'var(--ink-2)' }}>
                {ex.delta !== null ? `${ex.delta > 0 ? '+' : ''}${ex.delta} ${ex.unit}` : '—'}
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="stack">
        {/* Top Rising */}
        {data.highlights?.rising?.length > 0 && (
          <section className="list">
            <div style={{ padding: '10px 14px 4px' }}>
              <h2 className="card-title">Stärkste Entwicklung</h2>
            </div>
            {data.highlights.rising.map(e => (
              <button
                key={`${e.dayId}|${e.exerciseId}`}
                className="list-row list-row-btn"
                onClick={() => setSelectedKey(`${e.dayId}|${e.exerciseId}`)}
              >
                <div>
                  <div className="row-title">{e.name}</div>
                  <div className="row-sub">{e.dayName} · {e.best ? `Bestwert ${fmtLong(e.best.date)}` : ''}</div>
                </div>
                <span className="pill ok num">
                  {e.deltaPct !== null ? `+${e.deltaPct}%` : `+${e.delta} ${e.unit}`}
                </span>
              </button>
            ))}
          </section>
        )}

        {/* Gentle, non-judgmental Hints & Trends */}
        {attention.length > 0 && (
          <section className="list">
            <div style={{ padding: '10px 14px 4px' }}>
              <h2 className="card-title">Hinweise &amp; Trends</h2>
              <div className="card-meta">Schwankungen nach Pausen, Stress oder Deloads sind normal.</div>
            </div>
            {attention.map(e => (
              <button
                key={`${e.dayId}|${e.exerciseId}-${e.reason}`}
                className="list-row list-row-btn"
                onClick={() => setSelectedKey(`${e.dayId}|${e.exerciseId}`)}
              >
                <div>
                  <div className="row-title">{e.name}</div>
                  <div className="row-sub">{e.reason}</div>
                </div>
                <span className="pill warn">Prüfen</span>
              </button>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
