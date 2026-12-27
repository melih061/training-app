export const DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const DE_FULL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export const HABIT_LABELS = {
  protein: 'Protein',
  steps: 'Bewegung',
  water: 'Wasser',
  sleep: 'Schlaf',
  recovery: 'Erholung',
};

export const COLOR_PALETTE = [
  { hex: '#FC4C02', name: 'Strava Orange' },
  { hex: '#E2E2E6', name: 'Hellgrau' },
  { hex: '#8A8A91', name: 'Grau' },
  { hex: '#525258', name: 'Graphit' },
];

export const todayISO = () => new Date().toLocaleDateString('sv-SE');
export const isoOf = d => d.toLocaleDateString('sv-SE');

export const fmtShort = iso => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.` : '');
export const fmtLong = iso => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

export const fmtTime = ms => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sc = s % 60;
  return h > 0
    ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(sc).padStart(2, '0')}`;
};

export const fmtNum = n => Number(n || 0).toLocaleString('de-DE');

export function greeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Guten Morgen';
  if (h >= 12 && h < 18) return 'Guten Tag';
  if (h >= 18 && h < 23) return 'Guten Abend';
  return 'Hallo';
}

export function hexToRgba(hex, a) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '#FC4C02');
  if (!m) return `rgba(252,76,2,${a})`;
  return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})`;
}

export const EXTRA_DAY_COLORS = {
  cardio: { color: 'var(--ink-2)', label: 'Ausdauer' },
  rest: { color: 'var(--ink-4)', label: 'Ruhetag' },
};

export function dayColorMap(plan) {
  const map = {};
  for (const d of plan) map[d.id] = { color: 'var(--acc)', label: d.name };
  return { ...map, ...EXTRA_DAY_COLORS };
}

/* ── log helpers ── */
export const isWorkingSet = s => (s?.setType ?? s?.set_type) !== 'warmup';
export const workingSetsOf = sets => (sets || []).filter(isWorkingSet);

export const exData = (logs, dayId, exId) => logs?.[dayId]?.[exId] || { note: '', history: [] };

export const sessionOn = (logs, dayId, exId, date) =>
  exData(logs, dayId, exId).history.find(h => h.date === date) || null;

export const topSet = sess => {
  const w = workingSetsOf(sess?.sets);
  if (!w.length) return null;
  return w.reduce((b, s) => (s.kg > b.kg || (s.kg === b.kg && s.reps > b.reps) ? s : b), w[0]);
};

export const lastLoggedSet = (logs, dayId, exId, date = null) => {
  const h = exData(logs, dayId, exId).history;
  const sess = date ? h.find(x => x.date === date) : h[0];
  const w = workingSetsOf(sess?.sets);
  if (w.length) return w[w.length - 1];
  return sess?.sets?.length ? sess.sets[sess.sets.length - 1] : null;
};

export function allTimeMax(logs, dayId, exId) {
  let best = null;
  for (const sess of exData(logs, dayId, exId).history) {
    for (const s of workingSetsOf(sess.sets)) {
      const score = s.kg > 0 ? s.kg * (1 + (Math.min(12, s.reps || 0)) / 30) : s.reps;
      const bestScore = best ? (best.kg > 0 ? best.kg * (1 + Math.min(12, best.reps || 0) / 30) : best.reps) : -1;
      if (score > bestScore && (s.kg > 0 || s.reps > 0)) {
        best = { kg: s.kg, reps: s.reps, e1rm: score, date: sess.date };
      }
    }
  }
  return best;
}

export function repRange(ex) {
  const m = /(\d+)\D+(\d+)/.exec(String(ex.reps));
  if (m) return [+m[1], +m[2]];
  const s = parseInt(ex.reps, 10);
  return s ? [s, s] : [8, 12];
}

export function stepForExercise(ex, currentKg = 0) {
  if (ex?.stepKg > 0) return ex.stepKg;
  if (currentKg > 0 && currentKg < 15) return 1;
  return 2.5;
}

/* Double progression + RIR-aware auto-regulation */
export function progressionTarget(logs, dayId, ex, today) {
  const prev = exData(logs, dayId, ex.id).history.find(
    s => s.date < today && workingSetsOf(s.sets).length > 0
  ) || exData(logs, dayId, ex.id).history.find(
    s => s.date !== today && workingSetsOf(s.sets).length > 0
  );
  if (!prev) return null;
  const w = workingSetsOf(prev.sets);
  const top = topSet(prev);
  if (!top) return null;
  const [lo, hi] = repRange(ex);

  if (ex.mode === 'time_sec') {
    const nextSec = Math.min(hi + 15, (top.reps || lo) + 5);
    return { kg: top.kg || 0, reps: nextSec, note: '+5 Sek.' };
  }
  if (!top.kg) {
    return { kg: 0, reps: Math.min(hi + 2, (top.reps || lo) + 1), note: '+1 Wdh' };
  }

  const rirs = w.map(s => s.rir).filter(r => r !== null && r !== undefined);
  const avgRir = rirs.length ? rirs.reduce((a, x) => a + x, 0) / rirs.length : null;
  const allHitTop = w.every(x => (x.reps || 0) >= hi);
  const step = stepForExercise(ex, top.kg);

  if (allHitTop || (w.length === 1 && (top.reps || 0) >= hi)) {
    if (avgRir !== null && avgRir >= 3) {
      const jump = +(step * 2).toFixed(2);
      return { kg: +(top.kg + jump).toFixed(2), reps: lo, note: `+${jump} kg (locker · RIR ${Math.round(avgRir)})` };
    }
    return { kg: +(top.kg + step).toFixed(2), reps: lo, note: `+${step} kg` };
  }
  if (avgRir !== null && avgRir === 0) {
    return { kg: top.kg, reps: top.reps || lo, note: 'Konsolidieren (RIR 0)' };
  }
  return { kg: top.kg, reps: Math.min(hi, (top.reps || lo) + 1), note: '+1 Wdh' };
}

/* Previous working sets before targetDate (powers the Hevy-style "Vorher" column) */
export function previousSetsOf(logs, dayId, exId, targetDate) {
  const prev = exData(logs, dayId, exId).history.find(
    s => s.date < targetDate && workingSetsOf(s.sets).length > 0
  );
  return prev ? workingSetsOf(prev.sets) : [];
}

/* Smart warm-up ramp calculator (50%×8, 70%×4, 85%×2 rounded to step) */
export function warmupSetsFor(workingKg, stepKg = 2.5) {
  const target = Number(workingKg) || 0;
  if (target < 20) return [];
  const step = stepKg >= 2 ? 2.5 : Math.max(0.5, stepKg);
  const roundTo = v => Math.max(step, Math.round(v / step) * step);
  const specs = [
    { pct: 0.5, reps: 8, label: '50 %' },
    { pct: 0.7, reps: 4, label: '70 %' },
    { pct: 0.85, reps: 2, label: '85 %' },
  ];
  const out = [];
  for (const sp of specs) {
    const kg = +roundTo(target * sp.pct).toFixed(2);
    if (kg >= target) continue;
    if (out.length && out[out.length - 1].kg === kg) continue;
    out.push({ kg, reps: sp.reps, label: sp.label });
  }
  return out;
}

/* Barbell plate breakdown per side (standard 20 kg Olympic bar) */
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
export function platesPerSide(totalKg, barKg = 20) {
  const total = Number(totalKg) || 0;
  if (total < barKg) return null;
  let rem = Math.round(((total - barKg) / 2) * 100) / 100;
  const perSide = [];
  for (const p of PLATES) {
    while (rem + 0.001 >= p) {
      perSide.push(p);
      rem = Math.round((rem - p) * 100) / 100;
    }
  }
  return { barKg, perSide, remainder: rem > 0.05 ? rem : 0 };
}

/* Aggregate ingredients from selected meals into a clean shopping list */
export function aggregateShoppingList(meals, days = 1) {
  const counts = new Map();
  for (const m of meals || []) {
    for (const raw of (m.ing || m.items || [])) {
      const clean = String(raw).trim();
      if (!clean) continue;
      // Match leading amount like "250 g Skyr" or "3 Eier"
      const match = /^(\d+(?:[.,]\d+)?)\s*(g|ml|kg|EL|TL|Scheiben?|Stück)?\s+(.+)$/i.exec(clean);
      if (match) {
        const qty = parseFloat(match[1].replace(',', '.')) * days;
        const unit = match[2] || '';
        const item = match[3].trim();
        const key = `${item.toLowerCase()}\0${unit.toLowerCase()}`;
        const prev = counts.get(key);
        if (prev) prev.qty += qty;
        else counts.set(key, { item, unit, qty });
      } else {
        const key = `${clean.toLowerCase()}\0`;
        const prev = counts.get(key);
        if (prev) prev.qty += days;
        else counts.set(key, { item: clean, unit: '×', qty: days });
      }
    }
  }
  return [...counts.values()]
    .map(x => {
      const q = Math.round(x.qty * 10) / 10;
      if (x.unit === 'g' && q >= 1000) return { key: `${x.item}-${x.unit}`, text: `${(q / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} kg ${x.item}` };
      if (x.unit === 'ml' && q >= 1000) return { key: `${x.item}-${x.unit}`, text: `${(q / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })} L ${x.item}` };
      if (x.unit === '×') return { key: `${x.item}-x`, text: q > 1 ? `${q}× ${x.item}` : x.item };
      return { key: `${x.item}-${x.unit}`, text: `${q.toLocaleString('de-DE')}${x.unit ? ' ' + x.unit : ''} ${x.item}` };
    })
    .sort((a, b) => a.text.localeCompare(b.text, 'de'));
}

/* Compound-aware rest time defaults (respects explicit ex.restSec first) */
const COMPOUND_RE = /bankdrück|schrägbank|kniebeug|squat|beinpresse|deadlift|rdl|kreuzheben|hip thrust|klimmz|latzug|ruder|row|schulterdrück|arnold|dip/i;

export function restSecsFor(ex) {
  if (ex?.restSec >= 30 && ex?.restSec <= 360) return ex.restSec;
  if (ex?.mode === 'time_sec') return 60;
  if (COMPOUND_RE.test(String(ex?.name || ''))) return 150;
  const lo = repRange(ex)[0];
  return lo <= 6 ? 150 : lo <= 10 ? 90 : 75;
}

export function loggedSetsOn(logs, plan, dayId, date) {
  const day = plan.find(d => d.id === dayId);
  if (!day) return 0;
  return day.exercises.reduce((sum, ex) => {
    const sess = sessionOn(logs, dayId, ex.id, date);
    return sum + workingSetsOf(sess?.sets).length;
  }, 0);
}

export function planDoneOn(logs, plan, habits, entry, date, sessions = []) {
  if (!entry) return false;
  if (entry.id === 'rest') return !!habits?.[date]?.recovery;
  if (entry.id === 'cardio') {
    return sessions.some(s => s.date === date && s.day_id === 'cardio') || !!habits?.[date]?.steps;
  }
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
    for (const s of workingSetsOf(sess.sets)) {
      sets += 1;
      vol += (s.kg || 0) * (s.reps || 0);
    }
  }
  return { sets, vol: Math.round(vol) };
}

/* Gentle Web Audio rest-done chime + vibration */
export function playRestChime() {
  try {
    if (navigator.vibrate) navigator.vibrate([120, 70, 120]);
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.26);
    });
    setTimeout(() => ctx.close().catch(() => {}), 600);
  } catch { /* audio blocked or unsupported */ }
}
