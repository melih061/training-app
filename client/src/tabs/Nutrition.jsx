import { useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { RECIPES, MEAL_SLOTS, FOOD_SECTIONS } from '../data/nutrition.js';
import { IconChevronDown } from '../components/Icons.jsx';

const dayOfYear = () => {
  const d = new Date();
  return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
};

export default function Nutrition() {
  const { userId, state } = useApp();
  const macros = state.user.macros || { kcal: 2000, prot: 150, carb: 200, fat: 60 };
  const seedKey = `ta_recipeSeed_${userId}`;
  const [seed, setSeed] = useState(() => +(localStorage.getItem(seedKey) || 0));
  const [expanded, setExpanded] = useState(null);

  const total = macros.prot * 4 + macros.carb * 4 + macros.fat * 9;
  const protPct = total ? (macros.prot * 4) / total : 0;
  const carbPct = total ? (macros.carb * 4) / total : 0;
  const fatPct = total ? (macros.fat * 9) / total : 0;
  const circ = 2 * Math.PI * 33;

  function pickRecipe(slotKey, slotIdx) {
    const pool = RECIPES[slotKey];
    const idx = (dayOfYear() + slotIdx * 3 + seed) % pool.length;
    return pool[idx];
  }

  function shuffle() {
    const next = (seed + 1) % 97;
    setSeed(next);
    localStorage.setItem(seedKey, String(next));
  }

  const meals = MEAL_SLOTS.map((slot, i) => ({ ...pickRecipe(slot.key, i), ...slot }));
  const totalKcal = meals.reduce((a, m) => a + m.kcal, 0);
  const totalProt = meals.reduce((a, m) => a + m.prot, 0);

  return (
    <section className="pane">
      <div className="sg">
        <div className="macro-ring-card">
          <div style={{ fontFamily: 'var(--fc)', fontSize: 9, fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--t3)', marginBottom: 12 }}>
            Tages-Makros · {state.user.subtitle || 'Ziel'}
          </div>
          <div className="macro-top">
            <div className="macro-donut">
              <svg viewBox="0 0 90 90">
                <circle className="d-bg" cx="45" cy="45" r="33" fill="none" stroke="#222" strokeWidth="7" />
                <circle cx="45" cy="45" r="33" fill="none" stroke="var(--green)" strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={`${protPct * circ} ${circ}`} transform="rotate(-90 45 45)" />
                <circle cx="45" cy="45" r="33" fill="none" stroke="var(--blue)" strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={`${carbPct * circ} ${circ}`} strokeDashoffset={-protPct * circ} transform="rotate(-90 45 45)" />
                <circle cx="45" cy="45" r="33" fill="none" stroke="var(--pink)" strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={`${fatPct * circ} ${circ}`} strokeDashoffset={-(protPct + carbPct) * circ} transform="rotate(-90 45 45)" />
              </svg>
              <div className="macro-center"><div className="macro-kcal">{macros.kcal}</div><div className="macro-kcal-lbl">KCAL</div></div>
            </div>
            <div className="macro-vals">
              <div className="mv"><div className="mv-dot" style={{ background: 'var(--green)' }} /><div className="mv-name">Protein</div><div className="mv-val">{macros.prot}<span className="mv-unit">g</span></div></div>
              <div className="mv"><div className="mv-dot" style={{ background: 'var(--blue)' }} /><div className="mv-name">Kohlenhydrate</div><div className="mv-val">{macros.carb}<span className="mv-unit">g</span></div></div>
              <div className="mv"><div className="mv-dot" style={{ background: 'var(--pink)' }} /><div className="mv-name">Fette</div><div className="mv-val">{macros.fat}<span className="mv-unit">g</span></div></div>
            </div>
          </div>
        </div>

        <div className="meal-plan">
          <div className="meal-plan-hdr">
            <div><div className="meal-plan-title">Rezept-Vorschläge heute</div><div className="meal-plan-sub">~{totalKcal} kcal · {totalProt}g Protein</div></div>
            <button className="meal-shuffle-btn" onClick={shuffle}>🔄 Neu</button>
          </div>
          {meals.map(m => {
            const isOpen = expanded === m.key;
            return (
              <div key={m.key} className={`meal-card${isOpen ? ' expanded' : ''}`}>
                <button className="meal-row" onClick={() => setExpanded(isOpen ? null : m.key)}>
                  <div className="meal-time">{m.time}</div>
                  <div className="meal-info">
                    <div className="meal-name">{m.label} · {m.name}</div>
                    <div className="meal-desc">{m.ing.slice(0, 2).join(' + ')}{m.ing.length > 2 ? ' …' : ''}</div>
                    <div className="meal-macros-row">
                      <span className="mm-badge" style={{ background: 'var(--green-bg)', color: 'var(--green)' }}>{m.prot}g P</span>
                      <span className="mm-badge" style={{ background: 'var(--card2)', color: 'var(--t3)' }}>{m.kcal} kcal</span>
                    </div>
                  </div>
                  <div className="ex-chev meal-chev"><IconChevronDown /></div>
                </button>
                <div className="meal-body"><div className="meal-body-inner"><div className="meal-detail">
                  <div className="tip-label">Zutaten</div>
                  <ul className="ing-list">{m.ing.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  <div className="tip-label" style={{ marginTop: 8 }}>Zubereitung</div>
                  <div className="tip-text">{m.prep}</div>
                </div></div></div>
              </div>
            );
          })}
        </div>

        <div className="sec-hdr" style={{ marginTop: 4 }}><span className="sec-title">Protein-Quellen</span></div>
        {FOOD_SECTIONS.map(cat => (
          <div key={cat.name} className="food-section">
            <div className="food-section-hdr"><span className="food-icon">{cat.icon}</span><span className="food-section-name">{cat.name}</span></div>
            <div className="food-items">
              {cat.items.map((it, i) => <div key={i} className="fi"><span className="fi-name">{it.n}</span><span className="fi-info">{it.i}</span></div>)}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
