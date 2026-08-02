import { SCIENCE_VOLUMES, SCIENCE_RULES } from '../data/nutrition.js';

const RECOMMENDATIONS = [
  { emoji: '😴', val: 8, unit: 'h', desc: 'Schlaf täglich. GH-Ausschüttung in Tiefschlafphasen.' },
  { emoji: '💧', val: 3.5, unit: 'L', desc: 'Wasser täglich. +0.5L an Trainingstagen.' },
  { emoji: '🔄', val: 48, unit: 'h', desc: 'Mindest-Regeneration pro Muskelgruppe.' },
  { emoji: '📅', val: 4, unit: 'Wo', desc: 'Deload alle 4–6 Wochen: Volumen auf 50%.' },
];

export default function Science() {
  return (
    <section className="pane">
      <div className="sg">
        <div className="sec-hdr"><span className="sec-title">Recovery</span></div>
        <div className="rec-grid">
          {RECOMMENDATIONS.map((r, i) => (
            <div key={i} className="rec-card">
              <span className="rec-emoji">{r.emoji}</span>
              <div><span className="rec-val">{r.val}</span><span className="rec-unit">{r.unit}</span></div>
              <div className="rec-desc">{r.desc}</div>
            </div>
          ))}
        </div>

        <div className="sec-hdr"><span className="sec-title">Volumen</span></div>
        <div className="vol-card">
          <div className="vol-hdr">
            <div className="vol-title">Wöchentliches Volumen</div>
            <div style={{ fontFamily: 'var(--fm)', fontSize: 9, color: 'var(--t3)' }}>Sätze / Woche</div>
          </div>
          {SCIENCE_VOLUMES.map(v => {
            const pct = Math.min(100, (v.weekly / v.max) * 100);
            const status = v.weekly < v.min ? 'lo' : v.weekly > v.max ? 'hi' : 'ok';
            const label = status === 'lo' ? 'Zu wenig' : status === 'hi' ? 'Zu viel' : 'Optimal';
            return (
              <div key={v.name} className="vol-item">
                <div className="vol-item-hdr"><span className="vol-muscle">{v.name}</span><span className={`vol-badge ${status}`}>{label} · {v.weekly}</span></div>
                <div className="vol-bar-row">
                  <div className="vol-track"><div className="vol-fill" style={{ width: `${pct}%`, background: v.color }} /></div>
                  <div className="vol-num">{v.min}–{v.max}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="sec-hdr"><span className="sec-title">Prinzipien</span></div>
        <div className="rule-card">
          {SCIENCE_RULES.map(([title, text], i) => (
            <div key={i} className="rule-item">
              <div className="rule-num">{String(i + 1).padStart(2, '0')}</div>
              <div><div className="rule-title">{title}</div><div className="rule-text">{text}</div></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
