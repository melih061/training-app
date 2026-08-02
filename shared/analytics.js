/* Strength analytics — pure functions, no DB access, so the maths is testable.
 *
 * Everything derives from raw `set_logs` rows. That table holds every set the
 * user has ever logged, which makes it the only trustworthy source: a row in
 * `workout_sessions` only exists if the user remembered to tap "Workout
 * beenden", so sessions are reconstructed from the sets instead.
 */

export const round1 = n => Math.round(n * 10) / 10;
export const round0 = n => Math.round(n);

/* Reps beyond this make a 1RM estimate guesswork — the rep/load curve flattens
   and every formula diverges wildly. Sets above it still count for volume. */
export const E1RM_MAX_REPS = 15;

/* Epley. The raw formula returns w*(1+1/30) for a single, so the 1-rep identity
   is special-cased — a logged single IS the measured max. */
export function epley1RM(kg, reps) {
  if (!(kg > 0) || !(reps > 0)) return 0;
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
}

export const isE1RMReliable = (kg, reps) => kg > 0 && reps > 0 && reps <= E1RM_MAX_REPS;

export const dayNumber = iso => Math.round(new Date(iso + 'T12:00:00').getTime() / 86400000);
export const isoOf = d => d.toLocaleDateString('sv-SE');

export function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

/* Monday of the ISO week containing `iso`. */
export function weekStart(iso) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoOf(d);
}

/* Ordinary least squares. Returns null when a slope is not defined (fewer than
   two points, or every point on the same day). */
export function linreg(points) {
  const n = points.length;
  if (n < 2) return null;
  let sx = 0, sy = 0;
  for (const p of points) { sx += p.x; sy += p.y; }
  const mx = sx / n, my = sy / n;
  let sxx = 0, sxy = 0;
  for (const p of points) { const dx = p.x - mx; sxx += dx * dx; sxy += dx * (p.y - my); }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  let ssTot = 0, ssRes = 0;
  for (const p of points) {
    const dy = p.y - my;
    const res = p.y - (slope * p.x + intercept);
    ssTot += dy * dy; ssRes += res * res;
  }
  return { slope, intercept, n, r2: ssTot === 0 ? 1 : 1 - ssRes / ssTot };
}

/* ── per-exercise sessions ─────────────────────────────────────────────── */

/* Collapses raw set rows into one entry per training day, ascending. */
export function groupExerciseSessions(rows) {
  const byDate = new Map();
  for (const r of rows) {
    const kg = Number(r.kg) || 0;
    const reps = Number(r.reps) || 0;
    if (!byDate.has(r.date)) byDate.set(r.date, { date: r.date, sets: [] });
    byDate.get(r.date).sets.push({ kg, reps });
  }
  const out = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  for (const s of out) {
    s.setCount = s.sets.length;
    s.reps = s.sets.reduce((a, x) => a + x.reps, 0);
    s.volume = round0(s.sets.reduce((a, x) => a + x.kg * x.reps, 0));
    s.topWeight = s.sets.reduce((a, x) => Math.max(a, x.kg), 0);
    s.maxReps = s.sets.reduce((a, x) => Math.max(a, x.reps), 0);

    let best = null;
    for (const x of s.sets) {
      if (!isE1RMReliable(x.kg, x.reps)) continue;
      const e = epley1RM(x.kg, x.reps);
      if (!best || e > best.e) best = { e, kg: x.kg, reps: x.reps };
    }
    s.e1rm = best ? round1(best.e) : null;
    s.bestSet = best ? { kg: best.kg, reps: best.reps } : null;
  }
  return out;
}

/* Whether the lift is loaded at all is decided by the weight used — NOT by
   whether a 1RM could be estimated. A set of 60 kg × 30 gives no trustworthy
   estimate but is obviously still a loaded lift. */
export function exerciseKind(sessions) {
  if (sessions.some(s => s.topWeight > 0)) return 'loaded';
  if (sessions.some(s => s.reps > 0)) return 'bodyweight';
  return 'empty';
}

/* Which quantity tracks strength for this exercise:
   - e1rm      loaded, with at least one set inside the reliable rep range
   - topWeight loaded, but only ever trained in very high reps
   - reps      bodyweight work, where the best set's rep count is the progress */
export function metricKindOf(sessions, kind) {
  if (kind === 'bodyweight') return 'reps';
  if (kind !== 'loaded') return 'none';
  return sessions.some(s => s.e1rm != null) ? 'e1rm' : 'topWeight';
}

export const METRIC_LABEL = {
  e1rm: { unit: 'kg', short: 'e1RM', long: 'Geschätztes 1RM' },
  topWeight: { unit: 'kg', short: 'Top-Gewicht', long: 'Höchstes Gewicht' },
  reps: { unit: 'Wdh', short: 'beste Wdh', long: 'Beste Wiederholungen' },
  none: { unit: '', short: '–', long: 'Keine Messgröße' },
};

export function metricOf(session, metricKind) {
  if (metricKind === 'e1rm') return session.e1rm;
  if (metricKind === 'topWeight') return session.topWeight > 0 ? session.topWeight : null;
  if (metricKind === 'reps') return session.maxReps > 0 ? session.maxReps : null;
  return null;
}

const RECENT_SESSIONS = 6;
const REL_SLOPE_FLAT = 0.005; // ±0.5 % per week counts as holding steady

export function summariseExercise(sessions) {
  const kind = exerciseKind(sessions);
  const metricKind = metricKindOf(sessions, kind);
  const points = sessions
    .map(s => ({ session: s, value: metricOf(s, metricKind) }))
    .filter(p => p.value != null);

  const base = {
    kind,
    metricKind,
    metricLabel: METRIC_LABEL[metricKind].short,
    unit: METRIC_LABEL[metricKind].unit,
    sessionCount: sessions.length,
    measuredCount: points.length,
    totalSets: sessions.reduce((a, s) => a + s.setCount, 0),
    totalReps: sessions.reduce((a, s) => a + s.reps, 0),
    totalVolume: sessions.reduce((a, s) => a + s.volume, 0),
    first: null, last: null, best: null,
    delta: null, deltaPct: null,
    slopePerWeek: null, recentSlopePerWeek: null, r2: null,
    status: 'zu wenig daten',
    weeksSinceBest: null,
    plateau: false,
  };
  if (!points.length) return base;

  const first = points[0];
  const last = points[points.length - 1];
  const best = points.reduce((b, p) => (p.value > b.value ? p : b), points[0]);

  base.first = { date: first.session.date, value: first.value };
  base.last = { date: last.session.date, value: last.value };
  base.best = { date: best.session.date, value: best.value, set: best.session.bestSet };
  base.delta = round1(last.value - first.value);
  base.deltaPct = first.value > 0 ? round1(((last.value - first.value) / first.value) * 100) : null;
  base.weeksSinceBest = round1((dayNumber(last.session.date) - dayNumber(best.session.date)) / 7);

  const xy = points.map(p => ({ x: dayNumber(p.session.date), y: p.value }));
  const fit = linreg(xy);
  if (fit) {
    base.slopePerWeek = round1(fit.slope * 7);
    base.r2 = Math.round(fit.r2 * 100) / 100;
  }
  const recentFit = linreg(xy.slice(-RECENT_SESSIONS));
  if (recentFit) base.recentSlopePerWeek = round1(recentFit.slope * 7);

  if (points.length >= 3) {
    const mean = points.reduce((a, p) => a + p.value, 0) / points.length;
    const slope = base.recentSlopePerWeek ?? base.slopePerWeek ?? 0;
    const rel = mean > 0 ? slope / mean : 0;
    base.status = rel >= REL_SLOPE_FLAT ? 'steigend' : rel <= -REL_SLOPE_FLAT ? 'fallend' : 'stabil';
    base.plateau = base.status !== 'steigend' && base.weeksSinceBest >= 6;
  }
  return base;
}

/* ── aggregate strength index ──────────────────────────────────────────── */

/* Each exercise is indexed against its own first measurement (= 100), then
   averaged. 112 means "on average 12 % stronger than when you started" — a
   unit-free number that mixes loaded lifts and bodyweight work honestly. */
export function strengthIndex(summaries) {
  const usable = summaries.filter(s => s.measuredCount >= 2 && s.first?.value > 0);
  if (!usable.length) return { current: null, exercises: 0, improved: 0, declined: 0 };
  const ratios = usable.map(s => (s.last.value / s.first.value) * 100);
  return {
    current: round1(ratios.reduce((a, r) => a + r, 0) / ratios.length),
    exercises: usable.length,
    improved: usable.filter(s => s.delta > 0).length,
    declined: usable.filter(s => s.delta < 0).length,
  };
}

/* ── PR timeline ───────────────────────────────────────────────────────── */

/* Walks the sessions forward and records each time the running best is beaten,
   so the result is every PR in the order it happened — not just the current best. */
export function personalRecords(exercise, sessions) {
  const metricKind = metricKindOf(sessions, exerciseKind(sessions));
  const unit = METRIC_LABEL[metricKind].unit;
  const out = [];
  let best = null;
  for (const s of sessions) {
    const value = metricOf(s, metricKind);
    if (value == null) continue;
    if (best === null || value > best) {
      out.push({
        date: s.date,
        exerciseId: exercise.exerciseId,
        name: exercise.name,
        dayId: exercise.dayId,
        color: exercise.color,
        unit,
        value: round1(value),
        previous: best === null ? null : round1(best),
        delta: best === null ? null : round1(value - best),
        set: s.bestSet,
        isFirst: best === null,
      });
      best = value;
    }
  }
  return out;
}

/* ── training load ─────────────────────────────────────────────────────── */

/* Acute:chronic workload ratio — last 7 days against the 28-day weekly average.
   Widely used in sports science to spot load spikes; ~0.8–1.3 is the range
   usually described as sustainable. */
export function acuteChronicRatio(dailyVolume, todayISO) {
  const sum = days => {
    let total = 0;
    for (let i = 0; i < days; i++) total += dailyVolume[addDays(todayISO, -i)] || 0;
    return total;
  };
  const acute = sum(7);
  const chronic28 = sum(28);
  const chronicWeekly = chronic28 / 4;
  const ratio = chronicWeekly > 0 ? acute / chronicWeekly : null;
  let status = 'keine daten';
  if (ratio !== null) {
    status = ratio < 0.8 ? 'niedrig' : ratio <= 1.3 ? 'optimal' : ratio <= 1.5 ? 'erhöht' : 'hoch';
  }
  return {
    acute: round0(acute),
    chronicWeekly: round0(chronicWeekly),
    ratio: ratio === null ? null : Math.round(ratio * 100) / 100,
    status,
  };
}

/* ── rep ranges ────────────────────────────────────────────────────────── */

/* Rep ranges are ORDERED (intensity descending), not nominal categories, so
   they carry a single-hue ordinal ramp rather than three unrelated hues. The
   previous red/lime/blue set failed the lightness-band check outright. This
   ramp passes monotone lightness, step gaps, contrast and single-hue. */
export const REP_BANDS = [
  { key: 'strength', label: 'Kraft', hint: '1–5 Wdh', min: 1, max: 5, color: '#F0B429' },
  { key: 'hypertrophy', label: 'Hypertrophie', hint: '6–12 Wdh', min: 6, max: 12, color: '#C98500' },
  { key: 'endurance', label: 'Kraftausdauer', hint: '13+ Wdh', min: 13, max: Infinity, color: '#8A5A00' },
];

export function repRangeSplit(sets) {
  const counts = REP_BANDS.map(b => ({ ...b, sets: 0 }));
  let total = 0;
  for (const s of sets) {
    const reps = Number(s.reps) || 0;
    if (reps <= 0) continue;
    const band = counts.find(b => reps >= b.min && reps <= b.max);
    if (band) { band.sets++; total++; }
  }
  return counts.map(({ key, label, hint, color, sets: n }) => ({
    key, label, hint, color, sets: n,
    pct: total ? Math.round((n / total) * 100) : 0,
  }));
}
