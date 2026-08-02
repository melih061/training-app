import BarChart from '../BarChart.jsx';
import { fmtNum, fmtShort } from '../../util.js';

const LOAD_COPY = {
  optimal: 'Deine Belastung der letzten Woche passt zum Schnitt der letzten 4 Wochen. Weiter so.',
  niedrig: 'Deutlich weniger als sonst — Deload, Pause oder ausgefallene Sessions.',
  'erhöht': 'Du hast zuletzt spürbar aufgedreht. Achte auf Schlaf und Regeneration.',
  hoch: 'Starker Sprung gegenüber deinem Schnitt. Häufige Ursache für Überlastung — nächste Woche flacher halten.',
  'keine daten': 'Noch zu wenig Verlauf für eine Einschätzung.',
};

export default function AnalysisTab({ data }) {
  const { muscles, repRanges, load, consistency, bodyweight, range } = data;
  const maxWeekly = Math.max(20, ...muscles.map(m => m.weeklySets));

  return (
    <>
      <div className="sec-hdr">
        <span className="sec-title">Volumen je Muskelgruppe</span>
        <span className="sec-note">Ø Sätze/Woche</span>
      </div>
      <div className="weight-card">
        {!muscles.length ? (
          <div className="recent-empty">Noch keine Sätze im Zeitraum.</div>
        ) : (
          <div className="muscle-list">
            {muscles.map(m => (
              <div key={m.muscle} className="muscle-row">
                <div className="muscle-top">
                  <span className="muscle-name">{m.muscle}</span>
                  <span className={`m-badge ${m.status}`}>{m.weeklySets} Sätze/Wo</span>
                </div>
                <div className="muscle-track">
                  {/* the 10–20 sets/week band most often cited for hypertrophy */}
                  <div className="muscle-target"
                    style={{ left: `${(10 / maxWeekly) * 100}%`, width: `${(10 / maxWeekly) * 100}%` }} />
                  <div className={`muscle-fill ${m.status}`}
                    style={{ width: `${Math.min(100, (m.weeklySets / maxWeekly) * 100)}%` }} />
                </div>
                <div className="muscle-meta">{m.sets} Sätze · {fmtNum(m.volume)} kg · {m.exercises} Übungen</div>
              </div>
            ))}
          </div>
        )}
        <div className="insight">
          Grau hinterlegt ist der Bereich 10–20 Sätze pro Woche, der in der Trainingsforschung
          meist als sinnvolle Spanne für Muskelaufbau genannt wird. Basis: {range.activeWeeks} Trainingswochen.
        </div>
      </div>

      <div className="sec-hdr"><span className="sec-title">Wiederholungsbereiche</span></div>
      <div className="weight-card">
        <div className="band-bar">
          {repRanges.filter(b => b.pct > 0).map(b => (
            <div key={b.key} className="band-seg" style={{ width: `${b.pct}%`, background: b.color }} title={`${b.label} ${b.pct}%`} />
          ))}
          {repRanges.every(b => b.pct === 0) && <div className="band-seg empty" style={{ width: '100%' }} />}
        </div>
        <div className="band-legend">
          {repRanges.map(b => (
            <div key={b.key} className="band-item">
              <span className="band-dot" style={{ background: b.color }} />
              <span className="band-name">{b.label}</span>
              <span className="band-hint">{b.hint}</span>
              <span className="band-val">{b.pct}%</span>
            </div>
          ))}
        </div>
      </div>

      <div className="sec-hdr"><span className="sec-title">Trainingslast</span></div>
      <div className="weight-card">
        <div className="load-row">
          <div className="load-main">
            <div className="load-val">{load.ratio ?? '–'}</div>
            <div className="load-lbl">Akut : Chronisch</div>
          </div>
          <span className={`vol-badge ${load.status === 'optimal' ? 'ok' : load.status === 'hoch' || load.status === 'erhöht' ? 'hi' : 'lo'}`}>
            {load.status}
          </span>
        </div>
        <div className="load-bars">
          <div className="load-bar-item">
            <div className="load-bar-lbl">Letzte 7 Tage</div>
            <div className="load-bar-val">{fmtNum(load.acute)} kg</div>
          </div>
          <div className="load-bar-item">
            <div className="load-bar-lbl">Ø Woche (28 Tage)</div>
            <div className="load-bar-val">{fmtNum(load.chronicWeekly)} kg</div>
          </div>
        </div>
        <div className="insight">{LOAD_COPY[load.status]}</div>
      </div>

      <div className="sec-hdr">
        <span className="sec-title">Volumen je Woche</span>
        <span className="sec-note">kg</span>
      </div>
      <div className="weight-card">
        <BarChart bars={consistency.map(w => ({ label: fmtShort(w.weekStart), value: w.volume }))}
          color="var(--acc)" unit=" kg" />
        <div className="insight">
          {(() => {
            const active = consistency.filter(w => w.volume > 0);
            if (active.length < 2) return 'Ab zwei Trainingswochen zeigt sich hier dein Volumen-Trend.';
            const half = Math.ceil(active.length / 2);
            const early = active.slice(0, half).reduce((a, w) => a + w.volume, 0) / half;
            const late = active.slice(half).reduce((a, w) => a + w.volume, 0) / (active.length - half);
            const pct = early > 0 ? Math.round(((late - early) / early) * 100) : 0;
            return pct === 0
              ? 'Dein Wochenvolumen ist über den Zeitraum konstant geblieben.'
              : `Zweite Hälfte des Zeitraums ${pct > 0 ? 'liegt' : 'liegt'} ${Math.abs(pct)} % ${pct > 0 ? 'über' : 'unter'} der ersten.`;
          })()}
        </div>
      </div>

      <div className="sec-hdr">
        <span className="sec-title">Konsistenz</span>
        <span className="sec-note">Trainingstage</span>
      </div>
      <div className="weight-card">
        <BarChart
          bars={consistency.map(w => ({ label: fmtShort(w.weekStart), value: w.trainingDays }))}
          color="var(--ok)" unit=" Tage" />
        <div className="insight">
          {(() => {
            const active = consistency.filter(w => w.trainingDays > 0);
            if (!active.length) return 'Noch keine Trainingswochen im Zeitraum.';
            const avg = Math.round((active.reduce((a, w) => a + w.trainingDays, 0) / active.length) * 10) / 10;
            return `Ø ${avg} Trainingstage in ${active.length} aktiven von ${consistency.length} Wochen.`;
          })()}
        </div>
      </div>

      {bodyweight.relative.length > 0 && (
        <>
          <div className="sec-hdr">
            <span className="sec-title">Relativkraft</span>
            <span className="sec-note">× Körpergewicht</span>
          </div>
          <div className="rank-card">
            {bodyweight.relative.map(r => (
              <div key={r.name} className="rank-row">
                <div className="rank-main">
                  <div className="rank-name">{r.name}</div>
                  <div className="rank-sub">{r.e1rm} kg e1RM bei {bodyweight.current} kg</div>
                </div>
                <div className="rank-pct pos">{r.ratio}×</div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
