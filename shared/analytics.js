/* Strength analytics — pure functions, no DB access, fully unit-testable.
 *
 * Derives metrics from working sets in `set_logs` (warm-up sets are tracked
 * separately so they never inflate volume, tonnage, or e1RM trends).
 */

export const round1 = n => Math.round(n * 10) / 10;
export const round0 = n => Math.round(n);

/* Beyond 12 reps, Epley diverges sharply; higher-rep loaded sets still track
   via topWeight and still count toward volume. */
export const E1RM_MAX_REPS = 12;

export function epley1RM(kg, reps) {
  if (!(kg > 0) || !(reps > 0)) return 0;
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
}

export const isE1RMReliable = (kg, reps) => kg > 0 && reps > 0 && reps <= E1RM_MAX_REPS;

/* Pure UTC calendar day index — immune to DST shifts and timezone offsets */
export function dayNumber(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export const isoOf = d => d.toLocaleDateString('sv-SE');

export function addDays(iso, n) {
  const [y, m, d] = String(iso).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/* Monday of the ISO week containing `iso`. */
export function weekStart(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const shift = (dt.getUTCDay() + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - shift);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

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

/* Collapses raw set rows into one entry per training day, ascending.
   Warm-up sets (set_type === 'warmup' / setType === 'warmup') are counted in
   `warmupCount` but excluded from working set metrics, e1RM, and volume.
   For `mode === 'bodyweight_plus'`, `bodyweight` is added to external load so
   weighted pull-ups/dips reflect total system load honestly. */
export function groupExerciseSessions(rows, { mode = 'external', bodyweight = 0 } = {}) {
  const byDate = new Map();
  for (const r of rows) {
    const isWarmup = (r.set_type ?? r.setType) === 'warmup';
    const kg = Number(r.kg) || 0;
    const reps = Number(r.reps) || 0;
    if (!byDate.has(r.date)) byDate.set(r.date, { date: r.date, sets: [], warmupCount: 0 });
    const entry = byDate.get(r.date);
    if (isWarmup) {
      entry.warmupCount += 1;
    } else {
      entry.sets.push({ kg, reps, rir: r.rir ?? null });
    }
  }
  const out = [...byDate.values()]
    .filter(s => s.sets.length > 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  for (const s of out) {
    s.setCount = s.sets.length;
    s.reps = s.sets.reduce((a, x) => a + x.reps, 0);
    s.volume = round0(s.sets.reduce((a, x) => {
      const effKg = mode === 'bodyweight_plus' && bodyweight > 0 ? bodyweight + x.kg : x.kg;
      return a + effKg * x.reps;
    }, 0));
    s.topWeight = s.sets.reduce((a, x) => Math.max(a, x.kg), 0);
    s.maxReps = s.sets.reduce((a, x) => Math.max(a, x.reps), 0);

    let best = null;
    if (mode !== 'time_sec') {
      for (const x of s.sets) {
        const effKg = mode === 'bodyweight_plus' && bodyweight > 0 ? bodyweight + x.kg : x.kg;
        if (!isE1RMReliable(effKg, x.reps)) continue;
        const e = epley1RM(effKg, x.reps);
        if (!best || e > best.e) best = { e, kg: x.kg, reps: x.reps };
      }
    }
    s.e1rm = best ? round1(best.e) : null;
    s.bestSet = best ? { kg: best.kg, reps: best.reps } : null;
  }
  return out;
}

export function exerciseKind(sessions, mode = 'external') {
  if (mode === 'time_sec') return sessions.some(s => s.reps > 0) ? 'timed' : 'empty';
  if (mode === 'bodyweight_plus' && sessions.some(s => s.e1rm != null)) return 'loaded';
  if (sessions.some(s => s.topWeight > 0)) return 'loaded';
  if (sessions.some(s => s.reps > 0)) return 'bodyweight';
  return 'empty';
}

export function metricKindOf(sessions, kind) {
  if (kind === 'timed') return 'seconds';
  if (kind === 'bodyweight') return 'reps';
  if (kind !== 'loaded') return 'none';
  return sessions.some(s => s.e1rm != null) ? 'e1rm' : 'topWeight';
}

export const METRIC_LABEL = {
  e1rm: { unit: 'kg', short: 'e1RM', long: 'Geschätztes 1-Wdh-Maximum' },
  topWeight: { unit: 'kg', short: 'Top-Gewicht', long: 'Höchstes Gewicht' },
  reps: { unit: 'Wdh', short: 'beste Wdh', long: 'Beste Wiederholungen' },
  seconds: { unit: 'Sek.', short: 'Haltezeit', long: 'Längste Haltezeit' },
  none: { unit: '', short: '–', long: 'Keine Messgröße' },
};

export function metricOf(session, metricKind) {
  if (metricKind === 'e1rm') return session.e1rm;
  if (metricKind === 'topWeight') return session.topWeight > 0 ? session.topWeight : null;
  if (metricKind === 'reps' || metricKind === 'seconds') return session.maxReps > 0 ? session.maxReps : null;
  return null;
}

const RECENT_SESSIONS = 6;
const REL_SLOPE_FLAT = 0.002; // ±0.2 % / week (~10 % / year) distinguishes real steady gains from flat

export function summariseExercise(sessions, { mode = 'external', deloadWeeks = [] } = {}) {
  const kind = exerciseKind(sessions, mode);
  const metricKind = metricKindOf(sessions, kind);
  const deloadSet = new Set(deloadWeeks);

  const allPoints = sessions
    .map(s => ({ session: s, value: metricOf(s, metricKind), isDeload: deloadSet.has(weekStart(s.date)) }))
    .filter(p => p.value != null);

  // Exclude planned deload sessions from trend/plateau judgements when enough regular data exists
  const nonDeload = allPoints.filter(p => !p.isDeload);
  const points = nonDeload.length >= 2 ? nonDeload : allPoints;

  const base = {
    kind,
    metricKind,
    metricLabel: METRIC_LABEL[metricKind].short,
    unit: METRIC_LABEL[metricKind].unit,
    sessionCount: sessions.length,
    measuredCount: allPoints.length,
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
    // Compute relative slope BEFORE rounding so light dumbbell lifts stay accurate
    const rawWeeklySlope = (recentFit?.slope ?? fit?.slope ?? 0) * 7;
    const rel = mean > 0 ? rawWeeklySlope / mean : 0;
    base.status = rel >= REL_SLOPE_FLAT ? 'steigend' : rel <= -REL_SLOPE_FLAT ? 'fallend' : 'stabil';
    base.plateau = base.status !== 'steigend' && base.weeksSinceBest >= 6;
  }
  return base;
}

/* ── aggregate strength index ──────────────────────────────────────────── */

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

export function personalRecords(exercise, sessions, mode = 'external') {
  const metricKind = metricKindOf(sessions, exerciseKind(sessions, mode));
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

/* ── training load (Uncoupled ACWR with 28-day baseline guard) ─────────── */

/* Compares last 7 days (acute) against the preceding 21 days weekly average
   (uncoupled chronic) to avoid mathematical coupling. Requires ≥ 21 days of
   history span before flagging spikes, preventing false overload alarms in
   weeks 1–3. Planned deload weeks are annotated rather than alarmed. */
export function acuteChronicRatio(dailyVolume, todayISO, { firstTrainingDate = null, deloadWeeks = [] } = {}) {
  const dates = Object.keys(dailyVolume).filter(d => dailyVolume[d] > 0 && d <= todayISO).sort();
  if (!dates.length) {
    return { acute: 0, chronicWeekly: 0, ratio: null, status: 'keine daten', weeksUntilReady: 4 };
  }

  let acute = 0;
  for (let i = 0; i < 7; i++) acute += dailyVolume[addDays(todayISO, -i)] || 0;

  let prior21 = 0;
  for (let i = 7; i < 28; i++) prior21 += dailyVolume[addDays(todayISO, -i)] || 0;

  const earliest = firstTrainingDate && firstTrainingDate < dates[0] ? firstTrainingDate : dates[0];
  const spanDays = dayNumber(todayISO) - dayNumber(earliest) + 1;

  // Baseline guard: fewer than 21 days of history -> "aufbauphase"
  if (spanDays < 21 || prior21 <= 0) {
    const weeksUntilReady = Math.max(1, Math.ceil((28 - spanDays) / 7));
    return {
      acute: round0(acute),
      chronicWeekly: round0(prior21 / 3),
      ratio: null,
      status: 'aufbauphase',
      weeksUntilReady,
    };
  }

  const chronicWeekly = prior21 / 3;
  const ratio = acute / chronicWeekly;
  const isDeloadNow = deloadWeeks.includes(weekStart(todayISO));

  let status;
  if (isDeloadNow && ratio < 0.85) status = 'deload';
  else status = ratio < 0.8 ? 'niedrig' : ratio <= 1.3 ? 'optimal' : ratio <= 1.5 ? 'erhöht' : 'hoch';

  return {
    acute: round0(acute),
    chronicWeekly: round0(chronicWeekly),
    ratio: Math.round(ratio * 100) / 100,
    status,
    weeksUntilReady: 0,
  };
}

/* ── rep ranges ────────────────────────────────────────────────────────── */

export const REP_BANDS = [
  { key: 'strength', label: 'Kraft', hint: '1–5 Wdh', min: 1, max: 5, color: '#FC4C02' },
  { key: 'hypertrophy', label: 'Hypertrophie', hint: '6–12 Wdh', min: 6, max: 12, color: '#C4C4C8' },
  { key: 'endurance', label: 'Ausdauer', hint: '13+ Wdh', min: 13, max: Infinity, color: '#787880' },
];

export function repRangeSplit(sets) {
  const counts = REP_BANDS.map(b => ({ ...b, sets: 0 }));
  let total = 0;
  for (const s of sets) {
    if ((s.set_type ?? s.setType) === 'warmup') continue;
    if (s.mode === 'time_sec') continue;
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
