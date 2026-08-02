/* The API surface, implemented against localStorage instead of the server.
 *
 * Exposes exactly the same method names and return shapes as api.js, so no
 * component knows which build it is running in. Reports come from shared/, the
 * same modules the server uses. */

import { activeUser, ensureBuckets, getData, resetAll, update } from './store.js';
import { planDays as validatePlan, weekSchedule as validateWeek } from '../../../shared/validate.js';
import {
  buildAnalytics, buildCalendar, buildWorkouts, computePRs, computeStreak,
  groupLogs, habitsMap, todayISO,
} from '../../../shared/report.js';

const clone = v => structuredClone(v);
const ok = v => Promise.resolve(v);

const publicUser = u => ({
  id: u.id, name: u.name, color: u.color, subtitle: u.subtitle,
  startWeight: u.startWeight ?? null, goalWeight: u.goalWeight ?? null,
  macros: u.macros ?? {},
});

function currentOrThrow() {
  const u = activeUser();
  if (!u) throw new Error('Kein Profil vorhanden');
  return u;
}

/* the static build has no accounts — the "session" is just which profile is
   selected on this device, so switching is free and nothing is protected */
export const localApi = {
  me: () => {
    const u = activeUser();
    return ok({ user: u ? publicUser(u) : null, setupRequired: false, profiles: [], local: true });
  },
  login: () => ok({ user: publicUser(currentOrThrow()) }),
  logout: () => ok({ ok: true }),
  setup: () => ok({ ok: true }),
  changePassword: () => { throw new Error('In der Browser-Version gibt es kein Passwort'); },

  users: () => ok(getData().users.map(publicUser)),

  switchUser: id => ok(update(d => { d.activeUserId = id; })),

  createUser: (name, color) => ok((() => {
    const data = getData();
    const trimmed = String(name || '').trim();
    if (!trimmed) throw new Error('Name darf nicht leer sein');
    if (data.users.some(u => u.name.toLowerCase() === trimmed.toLowerCase())) {
      throw new Error('Dieser Name ist schon vergeben');
    }
    let created;
    update(d => {
      const id = d.nextId++;
      const template = d.plans[d.users[0]?.id] ?? [];
      created = {
        id, name: trimmed, color: color || '#C8FF00', subtitle: 'Eigener Plan',
        startWeight: null, goalWeight: null,
        macros: { kcal: 2000, prot: 150, carb: 200, fat: 60 },
      };
      d.users.push(created);
      d.plans[id] = clone(template);
      d.planDefaults[id] = clone(template);
      d.weeks[id] = clone(d.weeks[d.users[0]?.id] ?? []);
      ensureBuckets(d, id);
      d.activeUserId = id;
    });
    return publicUser(created);
  })()),

  updateProfile: (id, patch) => ok((() => {
    let out;
    update(d => {
      const u = d.users.find(x => x.id === id);
      if (!u) throw new Error('Profil nicht gefunden');
      if (patch.name !== undefined) {
        const n = String(patch.name).trim();
        if (!n) throw new Error('Name darf nicht leer sein');
        u.name = n;
      }
      for (const k of ['color', 'subtitle']) if (patch[k] !== undefined) u[k] = patch[k];
      for (const k of ['startWeight', 'goalWeight']) if (patch[k] !== undefined) u[k] = patch[k];
      if (patch.macros !== undefined) u.macros = patch.macros;
      out = publicUser(u);
    });
    return out;
  })()),

  deleteUser: id => ok((() => {
    update(d => {
      if (d.users.length <= 1) throw new Error('Das letzte Profil kann nicht gelöscht werden');
      d.users = d.users.filter(u => u.id !== id);
      for (const k of ['plans', 'planDefaults', 'weeks', 'setLogs', 'notes', 'weights', 'habits', 'sessions']) {
        delete d[k][id];
      }
      if (d.activeUserId === id) d.activeUserId = d.users[0].id;
    });
    return { ok: true, deleted: id };
  })()),

  state: id => ok((() => {
    const d = getData();
    const user = d.users.find(u => u.id === id) ?? currentOrThrow();
    const uid = user.id;
    const since = new Date(Date.now() - 60 * 86400000).toLocaleDateString('sv-SE');
    return {
      user: publicUser(user),
      today: todayISO(),
      plan: clone(d.plans[uid] ?? []),
      week: clone(d.weeks[uid] ?? []),
      logs: groupLogs(d.setLogs[uid] ?? [], d.notes[uid] ?? []),
      weights: [...(d.weights[uid] ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 90),
      habits: habitsMap(d.habits[uid] ?? [], since),
      sessions: [...(d.sessions[uid] ?? [])].sort((a, b) => b.ts - a.ts).slice(0, 80),
      streak: computeStreak(d.setLogs[uid] ?? []),
      prs: computePRs(d.plans[uid] ?? [], d.setLogs[uid] ?? []),
    };
  })()),

  savePlan: (id, days) => ok((() => {
    const clean = validatePlan(days);
    update(d => {
      d.plans[id] = clean;
      const ids = new Set(clean.map(x => x.id));
      d.weeks[id] = (d.weeks[id] ?? []).map(w =>
        (ids.has(w.id) || w.id === 'cardio' || w.id === 'rest') ? w : { ...w, id: 'rest' });
    });
    return { plan: clone(getData().plans[id]), week: clone(getData().weeks[id]) };
  })()),

  planDefaults: id => ok({ defaults: clone(getData().planDefaults[id] ?? []) }),

  saveWeek: (id, week) => ok((() => {
    const planIds = (getData().plans[id] ?? []).map(d => d.id);
    const clean = validateWeek(week, planIds);
    update(d => { d.weeks[id] = clean; });
    return { week: clone(clean) };
  })()),

  logSet: (id, dayId, exerciseId, kg, reps, date) => ok((() => {
    const when = date || todayISO();
    update(d => {
      ensureBuckets(d, id);
      d.setLogs[id].push({
        day_id: dayId, exercise_id: exerciseId, date: when,
        kg: +kg || 0, reps: Math.round(+reps) || 0, ts: Date.now(),
      });
    });
    const rows = getData().setLogs[id];
    return {
      date: when,
      sets: rows.filter(r => r.day_id === dayId && r.exercise_id === exerciseId && r.date === when)
        .map(r => ({ kg: r.kg, reps: r.reps })),
      streak: computeStreak(rows),
    };
  })()),

  undoSet: (id, dayId, exerciseId) => ok((() => {
    const when = todayISO();
    update(d => {
      const rows = d.setLogs[id] ?? [];
      let lastIdx = -1;
      rows.forEach((r, i) => {
        if (r.day_id === dayId && r.exercise_id === exerciseId && r.date === when) lastIdx = i;
      });
      if (lastIdx >= 0) rows.splice(lastIdx, 1);
    });
    const rows = getData().setLogs[id] ?? [];
    return {
      date: when,
      sets: rows.filter(r => r.day_id === dayId && r.exercise_id === exerciseId && r.date === when)
        .map(r => ({ kg: r.kg, reps: r.reps })),
      streak: computeStreak(rows),
    };
  })()),

  saveNote: (id, dayId, exerciseId, note) => ok((() => {
    update(d => {
      ensureBuckets(d, id);
      const hit = d.notes[id].find(n => n.day_id === dayId && n.exercise_id === exerciseId);
      if (hit) hit.note = note ?? '';
      else d.notes[id].push({ day_id: dayId, exercise_id: exerciseId, note: note ?? '' });
    });
    return { ok: true };
  })()),

  addWeight: (id, kg, date) => ok((() => {
    const when = date || todayISO();
    const val = Math.round(+kg * 10) / 10;
    if (!(val >= 30 && val <= 300)) throw new Error('Gewicht muss zwischen 30 und 300 kg liegen');
    update(d => {
      ensureBuckets(d, id);
      const hit = d.weights[id].find(w => w.date === when);
      if (hit) hit.kg = val;
      else d.weights[id].push({ date: when, kg: val });
    });
    return [...getData().weights[id]].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 90);
  })()),

  setHabit: (id, date, key, value) => ok((() => {
    update(d => {
      ensureBuckets(d, id);
      const hit = d.habits[id].find(h => h.date === date && h.key === key);
      if (hit) hit.value = value ? 1 : 0;
      else d.habits[id].push({ date, key, value: value ? 1 : 0 });
    });
    return { ok: true, date, key, value: !!value };
  })()),

  addSession: (id, s) => ok((() => {
    update(d => {
      ensureBuckets(d, id);
      d.sessions[id].push({
        id: Date.now(), date: todayISO(), day_id: s.dayId,
        sets: +s.sets || 0, planned: +s.planned || 0, completed: +s.completed || 0,
        volume: Math.round(+s.volume || 0), minutes: +s.minutes || 0, ts: Date.now(),
      });
    });
    return [...getData().sessions[id]].sort((a, b) => b.ts - a.ts).slice(0, 80);
  })()),

  analytics: (id, weeks = 12) => ok((() => {
    const d = getData();
    const user = d.users.find(u => u.id === id);
    return buildAnalytics({
      setLogs: d.setLogs[id] ?? [],
      plan: d.plans[id] ?? [],
      weights: d.weights[id] ?? [],
      startWeight: user?.startWeight ?? null,
      weeks,
      today: todayISO(),
    });
  })()),

  workouts: (id, limit = 60) => ok(buildWorkouts({
    setLogs: getData().setLogs[id] ?? [],
    plan: getData().plans[id] ?? [],
    sessions: getData().sessions[id] ?? [],
    limit,
  })),

  calendar: (id, month) => ok(buildCalendar({
    setLogs: getData().setLogs[id] ?? [],
    sessions: getData().sessions[id] ?? [],
    habits: getData().habits[id] ?? [],
    weights: getData().weights[id] ?? [],
    month,
  })),

  stats: () => ok([]),

  importBackup: (id, data) => ok((() => {
    const payload = data?.items ? fromV18(data.items) : fromV1(data);
    if (!payload) throw new Error('unbekanntes Backup-Format');
    update(d => {
      ensureBuckets(d, id);
      if (payload.plan?.length) {
        try { d.plans[id] = validatePlan(payload.plan); } catch { /* keep current plan */ }
      }
      if (payload.week?.length === 7) {
        try { d.weeks[id] = validateWeek(payload.week, d.plans[id].map(x => x.id)); } catch { /* keep */ }
      }
      d.setLogs[id] = payload.setLogs;
      d.notes[id] = payload.notes;
      d.weights[id] = payload.weights;
      d.habits[id] = payload.habits;
      d.sessions[id] = payload.sessions;
    });
    return { ok: true };
  })()),

  exportBlob: id => ok((() => {
    const d = getData();
    const user = d.users.find(u => u.id === id);
    const body = {
      version: 'training-app-v1',
      exportedAt: new Date().toISOString(),
      user: publicUser(user),
      plan: d.plans[id] ?? [],
      week: d.weeks[id] ?? [],
      logs: d.setLogs[id] ?? [],
      notes: d.notes[id] ?? [],
      weights: d.weights[id] ?? [],
      habits: habitsMap(d.habits[id] ?? [], '0000-00-00'),
      sessions: d.sessions[id] ?? [],
    };
    return new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' });
  })()),

  resetLocalData: () => ok(resetAll()),
};

/* ── backup parsing ────────────────────────────────────────────────────── */

const isISO = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const deToISO = s => {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(s || '').trim());
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
};

function fromV1(data) {
  if (data?.version !== 'training-app-v1') return null;
  const habits = [];
  for (const [date, h] of Object.entries(data.habits || {})) {
    if (!isISO(date)) continue;
    for (const [key, val] of Object.entries(h)) habits.push({ date, key, value: val ? 1 : 0 });
  }
  return {
    plan: data.plan, week: data.week,
    setLogs: (data.logs || []).filter(l => isISO(l.date)).map(l => ({
      day_id: String(l.day_id), exercise_id: String(l.exercise_id), date: l.date,
      kg: +l.kg || 0, reps: +l.reps || 0, ts: l.ts || Date.now(),
    })),
    notes: (data.notes || []).map(n => ({
      day_id: String(n.day_id), exercise_id: String(n.exercise_id), note: String(n.note || ''),
    })),
    weights: (data.weights || []).filter(w => isISO(w.date) && +w.kg > 0)
      .map(w => ({ date: w.date, kg: +w.kg })),
    habits,
    sessions: (data.sessions || []).filter(s => isISO(s.date)).map(s => ({
      id: s.ts || Date.now(), date: s.date, day_id: String(s.day_id),
      sets: +s.sets || 0, planned: +s.planned || 0, completed: +s.completed || 0,
      volume: +s.volume || 0, minutes: +s.minutes || 0, ts: s.ts || Date.now(),
    })),
  };
}

/* the original single-file prototype stored German dates in localStorage */
function fromV18(items) {
  if (!Object.keys(items).some(k => /^mv1[78]_/.test(k))) return null;
  const setLogs = [], notes = [];
  for (const [dayId, exMap] of Object.entries(items.mv17_days || {})) {
    for (const [exId, exData] of Object.entries(exMap)) {
      if (exData.note) notes.push({ day_id: dayId, exercise_id: exId, note: exData.note });
      for (const sess of exData.history || []) {
        const date = deToISO(sess.date);
        if (!date) continue;
        (sess.sets || []).forEach((s, i) => setLogs.push({
          day_id: dayId, exercise_id: exId, date,
          kg: +s.kg || 0, reps: +s.reps || 0, ts: (sess.ts || Date.now()) + i,
        }));
      }
    }
  }
  const habits = [];
  for (const [d, h] of Object.entries(items.mv18_habits || {})) {
    const date = deToISO(d);
    if (!date) continue;
    for (const [key, val] of Object.entries(h)) habits.push({ date, key, value: val ? 1 : 0 });
  }
  return {
    plan: items.mv17_plan, week: items.mv17_week,
    setLogs, notes,
    weights: (items.mv17_weights || []).map(w => ({ date: deToISO(w.date), kg: +w.kg }))
      .filter(w => w.date && w.kg > 0),
    habits,
    sessions: (items.mv18_workout_sessions || []).map(s => ({
      id: s.ts || Date.now(), date: deToISO(s.date), day_id: s.day,
      sets: +s.sets || 0, planned: +s.planned || 0, completed: +s.completed || 0,
      volume: +s.vol || 0, minutes: +s.minutes || 0, ts: s.ts || Date.now(),
    })).filter(s => s.date),
  };
}
