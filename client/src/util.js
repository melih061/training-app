export const DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const DE_FULL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export const todayISO = () => new Date().toLocaleDateString('sv-SE');
export const isoOf = d => d.toLocaleDateString('sv-SE');

/* "2026-07-19" → "19.07." / "19.07.2026" */
export const fmtShort = iso => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : '');
export const fmtLong = iso => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

export const fmtTime = ms => {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sc = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')}`;
};

export const fmtNum = n => Number(n || 0).toLocaleString('de-DE');

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Nacht-Owl';
  if (h < 12) return 'Guten Morgen,';
  if (h < 18) return 'Guten Tag,';
  if (h < 22) return 'Guten Abend,';
  return 'Spät dran,';
}

export function hexToRgba(hex, a) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '#C8FF00');
  if (!m) return `rgba(200,255,0,${a})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
}

/* fixed colors for non-plan week entries */
export const EXTRA_DAY_COLORS = {
  cardio: { color: '#32ADE6', label: 'Cardio' },
  rest: { color: '#444444', label: 'Rest' },
};

export function dayColorMap(plan) {
  const map = {};
  for (const d of plan) map[d.id] = { color: d.color, label: d.name };
  return { ...map, ...EXTRA_DAY_COLORS };
}

/* ── log helpers (same shapes as v18) ── */
export const exData = (logs, dayId, exId) => logs?.[dayId]?.[exId] || { note: '', history: [] };

export const sessionOn = (logs, dayId, exId, date) =>
  exData(logs, dayId, exId).history.find(h => h.date === date) || null;

export const topSet = sess =>
  sess && sess.sets.length ? sess.sets.reduce((b, s) => (s.kg > b.kg ? s : b), sess.sets[0]) : null;

export const lastLoggedSet = (logs, dayId, exId) => {
  const h = exData(logs, dayId, exId).history;
  if (!h.length || !h[0].sets.length) return null;
  return h[0].sets[h[0].sets.length - 1];
};

export function allTimeMax(logs, dayId, exId) {
  let best = null;
  for (const sess of exData(logs, dayId, exId).history) {
    for (const s of sess.sets) {
      if (s.kg > 0 && (!best || s.kg > best.kg)) best = { kg: s.kg, reps: s.reps, date: sess.date };
    }
  }
  return best;
}

/* double progression: fill the rep range first, then add weight */
export function repRange(ex) {
  const m = /(\d+)\D+(\d+)/.exec(String(ex.reps));
  if (m) return [+m[1], +m[2]];
  const s = parseInt(ex.reps);
  return s ? [s, s] : [8, 12];
}

export function progressionTarget(logs, dayId, ex, today) {
  const prev = exData(logs, dayId, ex.id).history.find(s => s.date !== today && s.sets.some(x => x.kg > 0));
  if (!prev) return null;
  const top = topSet(prev);
  if (!top || !top.kg) return null;
  const [lo, hi] = repRange(ex);
  if ((top.reps || 0) >= hi) return { kg: +(top.kg + 2.5).toFixed(1), reps: lo, note: 'Gewicht hoch' };
  return { kg: top.kg, reps: Math.min(hi, (top.reps || lo) + 1), note: '+1 Wdh' };
}

/* heavier rep ranges need longer rest */
export function restSecsFor(ex) {
  const lo = repRange(ex)[0];
  return lo <= 8 ? 150 : lo <= 12 ? 90 : 60;
}

export function loggedSetsOn(logs, plan, dayId, date) {
  const day = plan.find(d => d.id === dayId);
  if (!day) return 0;
  return day.exercises.reduce((sum, ex) => {
    const sess = sessionOn(logs, dayId, ex.id, date);
    return sum + (sess ? sess.sets.length : 0);
  }, 0);
}

export function planDoneOn(logs, plan, habits, entry, date) {
  if (!entry) return false;
  if (entry.id === 'rest') return !!habits?.[date]?.recovery;
  if (entry.id === 'cardio') return !!habits?.[date]?.steps;
  return loggedSetsOn(logs, plan, entry.id, date) > 0;
}

export function todayPlanEntry(week) {
  const dow = new Date().getDay();
  return week.find(w => w.dow === dow) || null;
}

export function sessionVolume(logs, plan, dayId, date) {
  const day = plan.find(d => d.id === dayId);
  if (!day) return { sets: 0, vol: 0 };
  let sets = 0, vol = 0;
  for (const ex of day.exercises) {
    const sess = sessionOn(logs, dayId, ex.id, date);
    if (!sess) continue;
    sets += sess.sets.length;
    for (const s of sess.sets) vol += (s.kg || 0) * (s.reps || 0);
  }
  return { sets, vol: Math.round(vol) };
}
