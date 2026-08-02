import { useState } from 'react';
import LineChart from '../LineChart.jsx';
import { fmtNum, fmtShort } from '../../util.js';

const STATUS_CLASS = { steigend: 'up', fallend: 'dn', stabil: 'flat', 'zu wenig daten': 'none' };
const STATUS_LABEL = { steigend: 'Steigend', fallend: 'Fallend', stabil: 'Stabil', 'zu wenig daten': 'Zu wenig Daten' };

const signed = (n, unit = '') => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}${unit}`;

export default function StrengthTab({ data }) {
  const measured = data.exercises.filter(e => e.measuredCount >= 1);
  const [selectedKey, setSelectedKey] = useState(null);

  const key = e => `${e.dayId}|${e.exerciseId}`;
  const current = measured.find(e => key(e) === selectedKey) || measured[0];

  if (!measured.length) {
    return (
      <div className="card card-pad empty-state">
        <div className="empty-title">Noch keine Kraftdaten</div>
        <div className="empty-copy">
          Logge Sätze im Workout-Tab. Ab dem zweiten Training einer Übung berechnet die App
          deinen geschätzten Maximalwert und den Trend.
        </div>
      </div>
    );
  }

  const idx = data.index;
  const valueOf = s => {
    if (current.metricKind === 'e1rm') return s.e1rm;
    if (current.metricKind === 'topWeight') return s.topWeight > 0 ? s.topWeight : null;
    if (current.metricKind === 'reps') return s.maxReps > 0 ? s.maxReps : null;
    return null;
  };
  const chartPoints = current.sessions
    .map(s => ({ x: s.date, y: valueOf(s) }))
    .filter(p => p.y != null);

  return (
    <>
      {/* ── headline ── */}
      <div className="kpi-hero">
        <div className="kpi-hero-main">
          <div className="kpi-hero-lbl">Kraft-Index</div>
          <div className="kpi-hero-val">{idx.current ?? '–'}</div>
          <div className="kpi-hero-sub">
            {idx.current === null
              ? 'Ab 2 Sessions pro Übung berechenbar'
              : `${signed(Math.round((idx.current - 100) * 10) / 10, '%')} gegenüber deinem Start · ${idx.exercises} Übungen`}
          </div>
        </div>
        <div className="kpi-hero-side">
          <div className="kpi-mini"><div className="kpi-mini-val">{idx.improved}</div><div className="kpi-mini-lbl">stärker</div></div>
          <div className="kpi-mini"><div className="kpi-mini-val">{idx.declined}</div><div className="kpi-mini-lbl">schwächer</div></div>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card"><div className="stat-accent" style={{ background: 'var(--acc)' }} />
          <div className="stat-val">{fmtNum(Math.round(data.totals.tonnage / 1000))}<span className="stat-unit">t</span></div>
          <div className="stat-lbl">Bewegt gesamt</div></div>
        <div className="stat-card"><div className="stat-accent" style={{ background: 'var(--blue)' }} />
          <div className="stat-val">{data.totals.sets}</div><div className="stat-lbl">Sätze geloggt</div></div>
        <div className="stat-card"><div className="stat-accent" style={{ background: 'var(--pink)' }} />
          <div className="stat-val">{data.prCount}</div><div className="stat-lbl">Rekorde</div></div>
        <div className="stat-card"><div className="stat-accent" style={{ background: 'var(--green)' }} />
          <div className="stat-val">{data.totals.trainingDays}</div><div className="stat-lbl">Trainingstage</div></div>
      </div>

      {/* ── per exercise ── */}
      <div className="sec-hdr"><span className="sec-title">Übung im Detail</span></div>
      <div className="weight-card">
        <div className="ex-detail-head">
          <div>
            <div className="ex-detail-name" style={{ color: current.color }}>{current.name}</div>
            <div className="ex-detail-meta">
              {current.dayName} · {current.muscle} · {current.sessionCount} Sessions
              {current.kind === 'bodyweight' && ' · Eigengewicht'}
              {current.metricKind === 'topWeight' && ' · nur Hochwiederholungen'}
            </div>
          </div>
          <span className={`trend-badge ${STATUS_CLASS[current.status]}`}>{STATUS_LABEL[current.status]}</span>
        </div>

        <div className="ex-detail-grid">
          <div className="edg">
            <div className="edg-val">{current.last ? current.last.value : '–'}<span className="edg-unit">{current.unit}</span></div>
            <div className="edg-lbl">Aktuell ({current.metricLabel})</div>
          </div>
          <div className="edg">
            <div className="edg-val">{current.best ? current.best.value : '–'}<span className="edg-unit">{current.unit}</span></div>
            <div className="edg-lbl">Bestwert</div>
          </div>
          <div className="edg">
            <div className={`edg-val ${current.delta > 0 ? 'pos' : current.delta < 0 ? 'neg' : ''}`}>
              {current.delta === null ? '–' : signed(current.delta)}<span className="edg-unit">{current.unit}</span>
            </div>
            <div className="edg-lbl">Seit Start</div>
          </div>
          <div className="edg">
            <div className={`edg-val ${current.slopePerWeek > 0 ? 'pos' : current.slopePerWeek < 0 ? 'neg' : ''}`}>
              {current.slopePerWeek === null ? '–' : signed(current.slopePerWeek)}<span className="edg-unit">{current.unit}/Wo</span>
            </div>
            <div className="edg-lbl">Trend</div>
          </div>
        </div>

        <LineChart points={chartPoints} color={current.color} unit={current.unit} />
        {/* the chart now carries its own axis labels — the caption states only
            what the axes cannot: how well the trend line actually fits */}
        {chartPoints.length > 1 && current.r2 !== null && (
          <div className="chart-cap">
            <span>{current.deltaPct !== null && `${signed(current.deltaPct, '%')} über den Zeitraum`}</span>
            <span>Trendtreue {Math.round(current.r2 * 100)}%</span>
          </div>
        )}

        {current.plateau && (
          <div className="insight warn">
            Seit {current.weeksSinceBest} Wochen kein neuer Bestwert. Erwäge Deload, Übungswechsel
            oder eine Wiederholung im unteren Rep-Bereich mit mehr Gewicht.
          </div>
        )}
        {current.best?.set && (
          <div className="insight">
            Bester Satz: <b>{current.best.set.kg} kg × {current.best.set.reps}</b> am {fmtShort(current.best.date)}
            {current.metricKind === 'e1rm' && <> → geschätztes 1RM <b>{current.best.value} kg</b></>}
          </div>
        )}
        {current.metricKind === 'topWeight' && (
          <div className="insight">
            Alle Sätze liegen über {15} Wiederholungen — daraus lässt sich kein verlässliches 1RM
            schätzen. Der Verlauf zeigt deshalb das höchste bewegte Gewicht.
          </div>
        )}

        <div style={{ padding: '8px 16px 14px' }}>
          <select className="str-select" value={key(current)} onChange={e => setSelectedKey(e.target.value)}>
            {measured.map(e => (
              <option key={key(e)} value={key(e)}>
                {e.name} ({e.measuredCount})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── ranked progress ── */}
      <div className="sec-hdr"><span className="sec-title">Steigerung je Übung</span></div>
      <div className="rank-card">
        {data.exercises.filter(e => e.measuredCount >= 2).length === 0 ? (
          <div className="recent-empty">Ab der zweiten Session je Übung erscheint hier dein Ranking.</div>
        ) : (
          [...data.exercises]
            .filter(e => e.measuredCount >= 2)
            .sort((a, b) => (b.deltaPct ?? -999) - (a.deltaPct ?? -999))
            .map(e => {
              const pct = e.deltaPct ?? 0;
              const width = Math.min(100, Math.abs(pct));
              return (
                <div key={key(e)} className="rank-row">
                  <div className="rank-main">
                    <div className="rank-name">{e.name}</div>
                    <div className="rank-sub">
                      {e.first.value} → {e.last.value} {e.unit} · {e.measuredCount} Sessions
                    </div>
                  </div>
                  <div className="rank-bar-wrap">
                    <div className={`rank-bar ${pct >= 0 ? 'pos' : 'neg'}`} style={{ width: `${width}%` }} />
                  </div>
                  <div className={`rank-pct ${pct > 0 ? 'pos' : pct < 0 ? 'neg' : ''}`}>{signed(pct, '%')}</div>
                </div>
              );
            })
        )}
      </div>

      {(data.highlights.stalled.length > 0 || data.highlights.falling.length > 0) && (
        <>
          <div className="sec-hdr"><span className="sec-title">Braucht Aufmerksamkeit</span></div>
          <div className="rank-card">
            {data.highlights.falling.map(e => (
              <div key={`f${key(e)}`} className="attn-row">
                <span className="attn-dot neg" />
                <div className="rank-main">
                  <div className="rank-name">{e.name}</div>
                  <div className="rank-sub">Fällt um {Math.abs(e.recentSlopePerWeek ?? 0)} {e.unit}/Woche</div>
                </div>
              </div>
            ))}
            {data.highlights.stalled.map(e => (
              <div key={`s${key(e)}`} className="attn-row">
                <span className="attn-dot flat" />
                <div className="rank-main">
                  <div className="rank-name">{e.name}</div>
                  <div className="rank-sub">Kein Bestwert seit {e.weeksSinceBest} Wochen</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
