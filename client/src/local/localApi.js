/* Browser-only API implementation backed by localStorage.
 * Shares validation, backup parsing, and analytics builders with the server
 * so both deployments produce identical behavior and numbers. */

import { activeUser, ensureBuckets, getData, resetAll, update } from './store.js';
import { idbDelete, idbPut, isIdbAvailable } from './idb.js';
import {
  HABIT_KEYS, hexColor, macros as validateMacros, maxAllowedDateISO, name as cleanName,
  num, planDays as validatePlan, requireISODate, sanitizePrefs, SET_TYPES, weekSchedule as validateWeek,
} from '../../../shared/validate.js';
import { PLAN_TEMPLATES } from '../../../shared/seed-data.js';
import {
  buildAnalytics, buildCalendar, buildStats, buildWorkouts, computePRs, computeStreak,
  groupLogs, habitsMap, todayISO,
} from '../../../shared/report.js';
import { parseBackup } from '../../../shared/backup.js';
import { SEED_FOODS } from '../../../shared/foods-seed.js';
import { computeRouteStats } from '../../../shared/gps.js';
import { computeAdaptiveTDEE, computeAthleteInsight, computeReadiness } from '../../../shared/intelligence.js';
import { DEFAULT_KELLY_KNOWLEDGE, buildLocalKellyReply } from '../../../shared/kelly.js';

const clone = v => structuredClone(v);
const ok = v => Promise.resolve(v);

const publicUser = u => ({
  id: u.id, name: u.name, color: u.color, subtitle: u.subtitle,
  startWeight: u.startWeight ?? null, goalWeight: u.goalWeight ?? null,
  macros: u.macros ?? {}, prefs: u.prefs ?? {},
});

function requireUser(d, id) {
  const u = d.users.find(x => x.id === id);
  if (!u) throw new Error('Profil nicht gefunden');
  return u;
}

function nextRowId(d) {
  d.nextLogId = (d.nextLogId || 1000) + 1;
  return d.nextLogId;
}

const VALID_PUMP = ['wenig', 'optimal', 'stark'];
const VALID_FATIGUE = ['frisch', 'mittel', 'hoch'];
const dbMeta = () => ({
  engine: isIdbAvailable() ? 'IndexedDB + Lokal' : 'Lokal (localStorage)',
  schemaVersion: 2,
  tables: 14,
});

function normalizeDailyRow(row, date) {
  const sleepNum = row?.sleepH !== null && row?.sleepH !== undefined && row?.sleepH !== ''
    ? Number(row.sleepH) : null;
  const energyNum = row?.energy !== null && row?.energy !== undefined && row?.energy !== ''
    ? Number(row.energy) : null;
  const sorenessNum = row?.soreness !== null && row?.soreness !== undefined && row?.soreness !== ''
    ? Number(row.soreness) : null;
  return {
    date: row?.date || date,
    waterMl: Math.max(0, Math.min(10000, Math.round(Number(row?.waterMl) || 0))),
    sleepH: sleepNum !== null && Number.isFinite(sleepNum) ? Math.round(sleepNum * 10) / 10 : null,
    energy: energyNum !== null && Number.isFinite(energyNum) ? Math.round(energyNum) : null,
    soreness: sorenessNum !== null && Number.isFinite(sorenessNum) ? Math.round(sorenessNum) : null,
  };
}

function sanitizeDailyPatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new Error('Check-in-Daten sind ungültig');
  }
  const out = {};
  if (patch.waterMl !== undefined) {
    out.waterMl = Math.round(num(patch.waterMl, { min: 0, max: 10000, field: 'Wasser (ml)' }));
  }
  if (patch.sleepH !== undefined) {
    out.sleepH = patch.sleepH === null || patch.sleepH === ''
      ? null
      : Math.round(num(patch.sleepH, { min: 2, max: 16, field: 'Schlaf (h)' }) * 10) / 10;
  }
  if (patch.energy !== undefined) {
    out.energy = patch.energy === null || patch.energy === ''
      ? null
      : Math.round(num(patch.energy, { min: 1, max: 5, field: 'Energie' }));
  }
  if (patch.soreness !== undefined) {
    out.soreness = patch.soreness === null || patch.soreness === ''
      ? null
      : Math.round(num(patch.soreness, { min: 1, max: 5, field: 'Muskelkater' }));
  }
  return out;
}

const KELLY_FILENAME_RE = /^[a-z0-9][a-z0-9_-]{0,58}\.md$/i;
const KELLY_MAX_DOC_BYTES = 32 * 1024;
const KELLY_MAX_MESSAGES = 100;
const KELLY_STOPWORDS = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'und', 'oder', 'aber', 'ich', 'mir',
  'mich', 'mein', 'meine', 'meinen', 'meinem', 'meiner', 'mit', 'für', 'von',
  'vom', 'auf', 'aus', 'bei', 'nach', 'über', 'unter', 'ist', 'sind', 'war',
  'wird', 'wie', 'was', 'wer', 'wann', 'warum', 'wozu', 'ein', 'eine', 'einer',
  'einem', 'einen', 'nicht', 'noch', 'auch', 'nur', 'zum', 'zur', 'kann',
  'soll', 'will', 'muss', 'darf', 'habe', 'hab', 'hat', 'haben', 'bist', 'bin',
  'mal', 'bitte', 'heute', 'jetzt', 'schon', 'sehr', 'mehr', 'weniger', 'gibt',
]);

function byteLength(text) {
  return new TextEncoder().encode(String(text ?? '')).length;
}

function docTitleFromContent(content, fallback) {
  const match = String(content ?? '').match(/^#\s+(.+)$/m);
  return (match ? match[1].trim() : fallback).slice(0, 120);
}

function docPreviewFromContent(content) {
  const lines = String(content ?? '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#'));
  return lines.join(' ').replace(/\s+/g, ' ').slice(0, 160);
}

function listLocalKellyDocs(d, id) {
  const map = new Map();
  for (const base of DEFAULT_KELLY_KNOWLEDGE) {
    const content = String(base.content ?? '');
    map.set(base.filename, {
      filename: base.filename,
      title: base.title || docTitleFromContent(content, base.filename),
      content,
      preview: base.preview || docPreviewFromContent(content),
      sizeBytes: byteLength(content),
      injectable: base.injectable !== false,
      isCustom: false,
      updatedAt: null,
    });
  }
  for (const custom of d.kellyDocs?.[id] ?? []) {
    if (!custom?.filename) continue;
    const content = String(custom.content ?? '');
    map.set(custom.filename, {
      filename: custom.filename,
      title: custom.title || docTitleFromContent(content, custom.filename),
      content,
      preview: custom.preview || docPreviewFromContent(content),
      sizeBytes: byteLength(content),
      injectable: custom.injectable !== false,
      isCustom: true,
      updatedAt: custom.updatedAt ?? null,
    });
  }
  return [...map.values()].sort((a, b) => a.filename.localeCompare(b.filename));
}

function retrieveLocalContext(docs, query) {
  const tokens = [...new Set(
    String(query ?? '')
      .toLowerCase()
      .split(/[^a-zäöüß0-9]+/i)
      .filter(t => t.length >= 3 && !KELLY_STOPWORDS.has(t))
  )];

  const scoreDoc = doc => {
    if (!tokens.length) return 0;
    const meta = `${doc.filename} ${doc.title}`.toLowerCase();
    const body = String(doc.content ?? '').toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (meta.includes(token)) score += 3;
      if (body.includes(token)) score += 1;
    }
    return score;
  };

  const persona = docs.find(doc => doc.filename === '00-persona.md') || null;
  const others = docs
    .filter(doc => doc.filename !== '00-persona.md' && doc.injectable !== false)
    .map(doc => ({ doc, score: scoreDoc(doc) }))
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.doc.filename.localeCompare(b.doc.filename))
    .slice(0, 4);

  const selected = [];
  if (persona) selected.push({ doc: persona, score: scoreDoc(persona) });
  selected.push(...others);

  const systemText = selected
    .map(({ doc }) => `## ${doc.title} (${doc.filename})\n${doc.content}`)
    .join('\n\n');

  return {
    systemText,
    matchedDocs: selected.map(({ doc, score }) => ({
      filename: doc.filename,
      title: doc.title,
      score,
    })),
    totalDocs: docs.length,
  };
}

function buildLocalCoachContext(d, id) {
  const u = requireUser(d, id);
  const today = todayISO();
  const nutritionToday = (d.nutritionLogs?.[id] ?? []).filter(n => n.date === today);
  const habits = habitsMap(d.habits?.[id] ?? [], '0000-00-00');
  const readiness = computeReadiness({ analytics: null, habits, nutritionToday, macros: u.macros, today });
  const insight = computeAthleteInsight({ analytics: null, plan: d.plans[id] ?? [], nutritionToday, macros: u.macros, readiness });
  const adaptiveTDEE = computeAdaptiveTDEE({ weights: d.weights?.[id] ?? [], nutritionByDay: [], fallbackKcal: u.macros?.kcal || 2200 });
  return { today, user: publicUser(u), readiness, insight, adaptiveTDEE, hermesConfigured: false };
}

function sortedSavedMeals(list) {
  return [...(list ?? [])]
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
    .slice(0, 50);
}

export const localApi = {
  me: () => {
    const u = activeUser();
    return ok({ user: u ? publicUser(u) : null, setupRequired: false, profiles: [], local: true, authDisabled: true });
  },
  login: () => ok({ user: publicUser(activeUser()) }),
  logout: () => ok({ ok: true }),
  setup: () => ok({ ok: true }),
  changePassword: () => Promise.reject(new Error('In der Browser-Version gibt es kein Passwort')),

  users: () => ok(getData().users.map(publicUser)),
  switchUser: id => ok(update(d => { d.activeUserId = id; })),

  createUser: (rawName, rawColor, _password, templateKey) => ok((() => {
    const trimmed = cleanName(rawName);
    const color = hexColor(rawColor, '#FC4C02');
    const data = getData();
    if (data.users.some(u => u.name.toLowerCase() === trimmed.toLowerCase())) {
      throw new Error('Dieser Name ist schon vergeben');
    }
    const tpl = PLAN_TEMPLATES.find(t => t.key === templateKey) ?? PLAN_TEMPLATES[0];
    let created;
    update(d => {
      const id = d.nextId++;
      created = {
        id, name: trimmed, color, subtitle: tpl.subtitle,
        startWeight: null, goalWeight: null,
        macros: { kcal: 2200, prot: 165, carb: 240, fat: 65 },
        prefs: {},
      };
      d.users.push(created);
      d.plans[id] = clone(tpl.days);
      d.planDefaults[id] = clone(tpl.days);
      d.weeks[id] = clone(tpl.week);
      ensureBuckets(d, id);
      d.activeUserId = id;
    });
    return publicUser(created);
  })()),

  updateProfile: (id, patch) => ok((() => {
    let out;
    update(d => {
      const u = requireUser(d, id);
      if (patch.name !== undefined) {
        const nextName = cleanName(patch.name);
        if (d.users.some(x => x.id !== id && x.name.toLowerCase() === nextName.toLowerCase())) {
          throw new Error('Dieser Name ist schon vergeben');
        }
        u.name = nextName;
      }
      if (patch.color !== undefined) u.color = hexColor(patch.color, u.color);
      if (patch.subtitle !== undefined) u.subtitle = String(patch.subtitle).trim().slice(0, 60);
      if (patch.startWeight !== undefined) {
        u.startWeight = patch.startWeight === null ? null
          : num(patch.startWeight, { min: 30, max: 300, field: 'Startgewicht' });
      }
      if (patch.goalWeight !== undefined) {
        u.goalWeight = patch.goalWeight === null ? null
          : num(patch.goalWeight, { min: 30, max: 300, field: 'Zielgewicht' });
      }
      if (patch.macros !== undefined) {
        if (patch.macros === null) throw new Error('Makros dürfen nicht leer sein');
        u.macros = validateMacros(patch.macros);
      }
      if (patch.prefs !== undefined) u.prefs = sanitizePrefs(patch.prefs, u.prefs || {});
      out = publicUser(u);
    });
    return out;
  })()),

  deleteUser: id => ok((() => {
    update(d => {
      if (d.users.length <= 1) throw new Error('Das letzte Profil kann nicht gelöscht werden');
      d.users = d.users.filter(u => u.id !== id);
      for (const k of ['plans', 'planDefaults', 'weeks', 'setLogs', 'notes', 'weights', 'measurements', 'nutritionLogs', 'habits', 'sessions', 'dailyCheckins', 'workoutFeedback', 'savedMeals', 'kellyMessages', 'kellyDocs']) {
        if (d[k]) delete d[k][id];
      }
      if (d.activeUserId === id) d.activeUserId = d.users[0].id;
    });
    return { ok: true, deleted: id };
  })()),

  state: id => ok((() => {
    const d = getData();
    const user = requireUser(d, id);
    const uid = user.id;
    const since = new Date(Date.now() - 60 * 86400000).toLocaleDateString('sv-SE');
    const today = todayISO();
    const week = clone(d.weeks[uid] ?? []).sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7));
    return {
      user: publicUser(user),
      canDelete: d.users.length > 1,
      today,
      plan: clone(d.plans[uid] ?? []),
      week,
      logs: groupLogs(d.setLogs[uid] ?? [], d.notes[uid] ?? []),
      weights: [...(d.weights[uid] ?? [])].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 90),
      measurements: [...(d.measurements?.[uid] ?? [])]
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .slice(0, 90)
        .map(m => ({ date: m.date, waistCm: m.waist_cm })),
      nutritionToday: (d.nutritionLogs?.[uid] ?? [])
        .filter(n => n.date === today)
        .map(n => ({ id: n.id, date: n.date, mealKey: n.meal_key, label: n.label, kcal: n.kcal, prot: n.prot, carb: n.carb, fat: n.fat, grams: n.grams ?? null, source: n.source || 'quick', ts: n.ts })),
      nutritionHistory: (() => {
        const since14 = new Date(Date.now() - 13 * 86400000).toLocaleDateString('sv-SE');
        const map = new Map();
        for (const n of d.nutritionLogs?.[uid] ?? []) {
          if (n.date < since14) continue;
          const cur = map.get(n.date) || { date: n.date, kcal: 0, prot: 0, carb: 0, fat: 0 };
          cur.kcal += Number(n.kcal) || 0; cur.prot += Number(n.prot) || 0;
          cur.carb += Number(n.carb) || 0; cur.fat += Number(n.fat) || 0;
          map.set(n.date, cur);
        }
        return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
      })(),
      habits: habitsMap(d.habits[uid] ?? [], since),
      dailyToday: normalizeDailyRow((d.dailyCheckins?.[uid] ?? []).find(r => r.date === today), today),
      workoutFeedback: [...(d.workoutFeedback?.[uid] ?? [])]
        .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : (Number(b.ts) || 0) - (Number(a.ts) || 0)))
        .slice(0, 30),
      savedMeals: sortedSavedMeals(d.savedMeals?.[uid]),
      dbInfo: dbMeta(),
      sessions: [...(d.sessions[uid] ?? [])].sort((a, b) => b.ts - a.ts).slice(0, 80),
      activities: [...(d.activities?.[uid] ?? [])].sort((a, b) => (a.date < b.date ? 1 : b.ts - a.ts)).slice(0, 30),
      routes: [...(d.routes?.[uid] ?? [])],
      shoes: [...(d.shoes?.[uid] ?? [])].map(s => {
        const loggedKm = Math.round((d.activities?.[uid] ?? [])
          .filter(a => a.shoeId === s.id)
          .reduce((sum, a) => sum + (Number(a.distanceKm) || 0), 0) * 10) / 10;
        const totalKm = Math.round(((Number(s.initialKm) || 0) + loggedKm) * 10) / 10;
        return { ...s, loggedKm, totalKm, pctUsed: Math.min(100, Math.round((totalKm / Math.max(1, Number(s.maxKm) || 600)) * 100)) };
      }),
      proposals: (d.proposals?.[uid] ?? []).filter(p => p.status === 'pending'),
      hermesConfigured: false,
      streak: computeStreak(d.setLogs[uid] ?? [], today, week),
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

  applyTemplate: (id, templateKey) => ok((() => {
    const tpl = PLAN_TEMPLATES.find(t => t.key === templateKey);
    if (!tpl) throw new Error('Unbekannte Trainingsplan-Vorlage');
    update(d => {
      const u = requireUser(d, id);
      u.subtitle = tpl.subtitle;
      d.plans[id] = clone(tpl.days);
      d.planDefaults[id] = clone(tpl.days);
      d.weeks[id] = clone(tpl.week);
    });
    return { plan: clone(tpl.days), week: clone(tpl.week), subtitle: tpl.subtitle };
  })()),

  planDefaults: id => ok({ defaults: clone(getData().planDefaults[id] ?? []) }),

  saveWeek: (id, week) => ok((() => {
    const planIds = (getData().plans[id] ?? []).map(d => d.id);
    const clean = validateWeek(week, planIds);
    update(d => { d.weeks[id] = clean; });
    return { week: clone(clean) };
  })()),

  logSet: (id, dayId, exerciseId, rawKg, rawReps, date, rawType = 'working', rawRir = null) => ok((() => {
    const kg = num(rawKg, { min: 0, max: 1000, field: 'Gewicht', fallback: 0 });
    const reps = Math.round(num(rawReps, { min: 0, max: 1000, field: 'Wiederholungen', fallback: 0 }));
    if (!kg && !reps) throw new Error('Gewicht oder Wiederholungen angeben');
    const when = date === undefined ? todayISO() : requireISODate(date);
    if (when > maxAllowedDateISO(todayISO())) throw new Error('Datum darf nicht in der Zukunft liegen');
    const setType = SET_TYPES.includes(rawType) ? rawType : 'working';
    const rir = rawRir !== null && rawRir !== undefined && rawRir !== ''
      ? Math.round(num(rawRir, { min: 0, max: 4, field: 'RIR' })) : null;
    let rowId;
    update(d => {
      ensureBuckets(d, id);
      rowId = nextRowId(d);
      d.setLogs[id].push({
        id: rowId, day_id: dayId, exercise_id: exerciseId, date: when,
        kg, reps, set_type: setType, rir, ts: Date.now(),
      });
    });
    const d = getData();
    const rows = d.setLogs[id];
    return {
      id: rowId, date: when,
      sets: rows.filter(r => r.day_id === dayId && r.exercise_id === exerciseId && r.date === when)
        .map(r => ({ id: r.id, kg: r.kg, reps: r.reps, setType: r.set_type ?? 'working', rir: r.rir ?? null })),
      streak: computeStreak(rows, todayISO(), d.weeks[id] ?? []),
    };
  })()),

  updateLogSet: (id, logId, patch) => ok((() => {
    let target;
    update(d => {
      const rows = d.setLogs[id] ?? [];
      target = rows.find(r => r.id === logId);
      if (!target) throw new Error('Satz nicht gefunden');
      if (patch.kg !== undefined) target.kg = num(patch.kg, { min: 0, max: 1000, field: 'Gewicht' });
      if (patch.reps !== undefined) target.reps = Math.round(num(patch.reps, { min: 0, max: 1000, field: 'Wiederholungen' }));
      if (!target.kg && !target.reps) throw new Error('Gewicht oder Wiederholungen angeben');
      if (patch.setType !== undefined && SET_TYPES.includes(patch.setType)) target.set_type = patch.setType;
      if (patch.rir !== undefined) {
        target.rir = patch.rir === null || patch.rir === '' ? null : Math.round(num(patch.rir, { min: 0, max: 4, field: 'RIR' }));
      }
    });
    const d = getData();
    const rows = d.setLogs[id] ?? [];
    return {
      id: logId, date: target.date,
      sets: rows.filter(r => r.day_id === target.day_id && r.exercise_id === target.exercise_id && r.date === target.date)
        .map(r => ({ id: r.id, kg: r.kg, reps: r.reps, setType: r.set_type ?? 'working', rir: r.rir ?? null })),
      streak: computeStreak(rows, todayISO(), d.weeks[id] ?? []),
    };
  })()),

  deleteLogSet: (id, logId) => ok((() => {
    let target;
    update(d => {
      const rows = d.setLogs[id] ?? [];
      const idx = rows.findIndex(r => r.id === logId);
      if (idx < 0) throw new Error('Satz nicht gefunden');
      target = rows[idx];
      rows.splice(idx, 1);
    });
    const d = getData();
    const rows = d.setLogs[id] ?? [];
    return {
      deleted: logId, date: target.date,
      sets: rows.filter(r => r.day_id === target.day_id && r.exercise_id === target.exercise_id && r.date === target.date)
        .map(r => ({ id: r.id, kg: r.kg, reps: r.reps, setType: r.set_type ?? 'working', rir: r.rir ?? null })),
      streak: computeStreak(rows, todayISO(), d.weeks[id] ?? []),
    };
  })()),

  undoSet: (id, dayId, exerciseId, date) => ok((() => {
    const when = date === undefined ? todayISO() : requireISODate(date);
    update(d => {
      const rows = d.setLogs[id] ?? [];
      let lastIdx = -1;
      rows.forEach((r, i) => {
        if (r.day_id === dayId && r.exercise_id === exerciseId && r.date === when) lastIdx = i;
      });
      if (lastIdx >= 0) rows.splice(lastIdx, 1);
    });
    const d = getData();
    const rows = d.setLogs[id] ?? [];
    return {
      date: when,
      sets: rows.filter(r => r.day_id === dayId && r.exercise_id === exerciseId && r.date === when)
        .map(r => ({ id: r.id, kg: r.kg, reps: r.reps, setType: r.set_type ?? 'working', rir: r.rir ?? null })),
      streak: computeStreak(rows, todayISO(), d.weeks[id] ?? []),
    };
  })()),

  saveNote: (id, dayId, exerciseId, note) => ok((() => {
    const clean = String(note ?? '').slice(0, 2000);
    update(d => {
      ensureBuckets(d, id);
      const hit = d.notes[id].find(n => n.day_id === dayId && n.exercise_id === exerciseId);
      if (hit) hit.note = clean;
      else d.notes[id].push({ day_id: dayId, exercise_id: exerciseId, note: clean });
    });
    return { ok: true };
  })()),

  addWeight: (id, rawKg, date) => ok((() => {
    const when = date === undefined ? todayISO() : requireISODate(date);
    if (when > maxAllowedDateISO(todayISO())) throw new Error('Datum darf nicht in der Zukunft liegen');
    const val = Math.round(num(rawKg, { min: 30, max: 300, field: 'Gewicht' }) * 10) / 10;
    update(d => {
      ensureBuckets(d, id);
      const hit = d.weights[id].find(w => w.date === when);
      if (hit) hit.kg = val;
      else d.weights[id].push({ date: when, kg: val });
    });
    return [...getData().weights[id]].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 90);
  })()),

  addMeasurement: (id, rawCm, date) => ok((() => {
    const when = date === undefined ? todayISO() : requireISODate(date);
    if (when > maxAllowedDateISO(todayISO())) throw new Error('Datum darf nicht in der Zukunft liegen');
    const val = Math.round(num(rawCm, { min: 40, max: 200, field: 'Taillenumfang' }) * 10) / 10;
    update(d => {
      ensureBuckets(d, id);
      const hit = d.measurements[id].find(m => m.date === when);
      if (hit) hit.waist_cm = val;
      else d.measurements[id].push({ date: when, waist_cm: val });
    });
    return [...(getData().measurements[id] ?? [])]
      .sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 90)
      .map(m => ({ date: m.date, waistCm: m.waist_cm }));
  })()),

  deleteMeasurement: (id, date) => ok((() => {
    const when = requireISODate(date);
    update(d => {
      ensureBuckets(d, id);
      d.measurements[id] = d.measurements[id].filter(m => m.date !== when);
    });
    return [...(getData().measurements[id] ?? [])]
      .sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 90)
      .map(m => ({ date: m.date, waistCm: m.waist_cm }));
  })()),

  addNutritionLog: (id, entry) => ok((() => {
    const when = entry?.date === undefined ? todayISO() : requireISODate(entry.date);
    if (when > maxAllowedDateISO(todayISO())) throw new Error('Datum darf nicht in der Zukunft liegen');
    const mealKey = String(entry?.mealKey ?? entry?.meal_key ?? 'quick').trim().slice(0, 32) || 'quick';
    const label = String(entry?.label ?? '').trim().slice(0, 80) || 'Eintrag';
    const kcal = Math.round(num(entry?.kcal, { min: 0, max: 5000, field: 'Kalorien', fallback: 0 }));
    const prot = Math.round(num(entry?.prot, { min: 0, max: 300, field: 'Protein', fallback: 0 }));
    const carb = Math.round(num(entry?.carb, { min: 0, max: 600, field: 'Kohlenhydrate', fallback: 0 }));
    const fat = Math.round(num(entry?.fat, { min: 0, max: 250, field: 'Fett', fallback: 0 }));
    if (!kcal && !prot && !carb && !fat) throw new Error('Mindestens Kalorien oder Makros angeben');
    let proteinAutoChecked = false;
    update(d => {
      ensureBuckets(d, id);
      d.nutritionLogs[id].push({ id: nextRowId(d), date: when, meal_key: mealKey, label, kcal, prot, carb, fat, ts: Date.now() });
      const u = requireUser(d, id);
      const dayProt = d.nutritionLogs[id].filter(n => n.date === when).reduce((a, x) => a + x.prot, 0);
      const goal = Number(u.macros?.prot) || 150;
      if (dayProt >= Math.round(goal * 0.9)) {
        const hit = d.habits[id].find(h => h.date === when && h.key === 'protein');
        if (hit) hit.value = 1;
        else d.habits[id].push({ date: when, key: 'protein', value: 1 });
        proteinAutoChecked = true;
      }
    });
    const d = getData();
    const entries = (d.nutritionLogs[id] ?? []).filter(n => n.date === when)
      .map(n => ({ id: n.id, date: n.date, mealKey: n.meal_key, label: n.label, kcal: n.kcal, prot: n.prot, carb: n.carb, fat: n.fat, ts: n.ts }));
    const totals = entries.reduce((a, e) => ({ kcal: a.kcal + e.kcal, prot: a.prot + e.prot, carb: a.carb + e.carb, fat: a.fat + e.fat }), { kcal: 0, prot: 0, carb: 0, fat: 0 });
    return { date: when, entries, totals, proteinAutoChecked, habits: habitsMap(d.habits[id] ?? [], when, when)[when] ?? {} };
  })()),

  deleteNutritionLog: (id, entryId) => ok((() => {
    let targetDate = todayISO();
    update(d => {
      ensureBuckets(d, id);
      const idx = d.nutritionLogs[id].findIndex(n => n.id === entryId);
      if (idx < 0) throw new Error('Eintrag nicht gefunden');
      targetDate = d.nutritionLogs[id][idx].date;
      d.nutritionLogs[id].splice(idx, 1);
    });
    const entries = (getData().nutritionLogs[id] ?? []).filter(n => n.date === targetDate)
      .map(n => ({ id: n.id, date: n.date, mealKey: n.meal_key, label: n.label, kcal: n.kcal, prot: n.prot, carb: n.carb, fat: n.fat, ts: n.ts }));
    const totals = entries.reduce((a, e) => ({ kcal: a.kcal + e.kcal, prot: a.prot + e.prot, carb: a.carb + e.carb, fat: a.fat + e.fat }), { kcal: 0, prot: 0, carb: 0, fat: 0 });
    return { date: targetDate, entries, totals };
  })()),

  setHabit: (id, date, key, value) => ok((() => {
    const when = requireISODate(date);
    if (when > maxAllowedDateISO(todayISO())) throw new Error('Datum darf nicht in der Zukunft liegen');
    if (!HABIT_KEYS.includes(key)) throw new Error(`unbekannter Habit "${key}"`);
    update(d => {
      ensureBuckets(d, id);
      const hit = d.habits[id].find(h => h.date === when && h.key === key);
      if (hit) hit.value = value ? 1 : 0;
      else d.habits[id].push({ date: when, key, value: value ? 1 : 0 });
    });
    return { ok: true, date: when, key, value: !!value };
  })()),

  addSession: (id, s) => ok((() => {
    const when = s?.date === undefined ? todayISO() : requireISODate(s.date);
    update(d => {
      ensureBuckets(d, id);
      d.sessions[id].push({
        id: nextRowId(d), date: when, day_id: String(s.dayId || ''),
        sets: Math.round(num(s.sets, { min: 0, max: 500, field: 'Sätze', fallback: 0 })),
        planned: Math.round(num(s.planned, { min: 0, max: 500, field: 'Geplant', fallback: 0 })),
        completed: Math.round(num(s.completed, { min: 0, max: 500, field: 'Abgeschlossen', fallback: 0 })),
        volume: Math.round(num(s.volume, { min: 0, max: 1e7, field: 'Volumen', fallback: 0 })),
        minutes: Math.round(num(s.minutes, { min: 0, max: 1440, field: 'Minuten', fallback: 0 })),
        ts: Date.now(),
      });
    });
    return [...getData().sessions[id]].sort((a, b) => b.ts - a.ts).slice(0, 80);
  })()),

  stats: (id, weeks = 12) => ok(buildStats({
    setLogs: getData().setLogs[id] ?? [],
    sessions: getData().sessions[id] ?? [],
    weeks,
    today: todayISO(),
  })),

  analytics: (id, weeks = 12) => ok((() => {
    const d = getData();
    const user = requireUser(d, id);
    return buildAnalytics({
      setLogs: d.setLogs[id] ?? [],
      plan: d.plans[id] ?? [],
      weights: d.weights[id] ?? [],
      measurements: d.measurements?.[id] ?? [],
      startWeight: user?.startWeight ?? null,
      goalWeight: user?.goalWeight ?? null,
      macros: user?.macros ?? {},
      week: d.weeks[id] ?? [],
      weeks,
      today: todayISO(),
      deloadWeeks: Array.isArray(user?.prefs?.deloadWeeks) ? user.prefs.deloadWeeks : [],
    });
  })()),

  workouts: (id, limit = 60) => ok(buildWorkouts({
    setLogs: getData().setLogs[id] ?? [],
    plan: getData().plans[id] ?? [],
    sessions: getData().sessions[id] ?? [],
    limit,
  })),

  calendar: (id, month) => ok((() => {
    const m = /^\d{4}-\d{2}$/.test(String(month || '')) ? month : todayISO().slice(0, 7);
    return buildCalendar({
      setLogs: getData().setLogs[id] ?? [],
      sessions: getData().sessions[id] ?? [],
      habits: getData().habits[id] ?? [],
      weights: getData().weights[id] ?? [],
      month: m,
    });
  })()),

  importBackup: (id, data) => ok((() => {
    const currentPlanIds = (getData().plans[id] ?? []).map(x => x.id);
    const parsed = parseBackup(data, currentPlanIds);
    if (!parsed) throw new Error('unbekanntes Backup-Format');
    update(d => {
      ensureBuckets(d, id);
      if (parsed.plan) d.plans[id] = parsed.plan;
      if (parsed.week) d.weeks[id] = parsed.week;
      d.setLogs[id] = parsed.setLogs.map(l => ({ ...l, id: nextRowId(d) }));
      d.notes[id] = parsed.notes;
      d.weights[id] = parsed.weights;
      d.measurements[id] = parsed.measurements ?? [];
      d.nutritionLogs[id] = (parsed.nutritionLogs ?? []).map(n => ({ ...n, id: nextRowId(d) }));
      d.habits[id] = parsed.habits;
      d.sessions[id] = parsed.sessions.map(s => ({ ...s, id: nextRowId(d) }));
      if (Array.isArray(data?.dailyCheckins)) {
        d.dailyCheckins[id] = data.dailyCheckins
          .filter(r => r && typeof r === 'object' && r.date)
          .map(r => ({ ...normalizeDailyRow(r, r.date), updatedAt: Number(r.updatedAt) || Date.now() }));
      }
      if (Array.isArray(data?.workoutFeedback)) {
        d.workoutFeedback[id] = data.workoutFeedback
          .filter(r => r && typeof r === 'object' && r.date && r.dayId)
          .map(r => ({
            date: String(r.date),
            dayId: String(r.dayId).slice(0, 40),
            pump: VALID_PUMP.includes(r.pump) ? r.pump : null,
            fatigue: VALID_FATIGUE.includes(r.fatigue) ? r.fatigue : null,
            ts: Number(r.ts) || Date.now(),
          }));
      }
      if (Array.isArray(data?.savedMeals)) {
        d.savedMeals[id] = data.savedMeals
          .filter(r => r && typeof r === 'object' && r.name)
          .map(r => ({
            id: String(r.id || `tpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`),
            name: String(r.name).trim().slice(0, 60),
            mealKey: String(r.mealKey || 'snack').trim().slice(0, 32) || 'snack',
            kcal: Math.round(Math.max(0, Math.min(5000, Number(r.kcal) || 0))),
            prot: Math.round(Math.max(0, Math.min(300, Number(r.prot) || 0))),
            carb: Math.round(Math.max(0, Math.min(600, Number(r.carb) || 0))),
            fat: Math.round(Math.max(0, Math.min(250, Number(r.fat) || 0))),
            grams: r.grams !== null && r.grams !== undefined ? Math.round(Math.max(1, Math.min(5000, Number(r.grams) || 0))) : null,
            createdAt: Number(r.createdAt) || Date.now(),
          }));
      }
    });
    return { ok: true };
  })()),

  exportBlob: id => ok((() => {
    const d = getData();
    const user = requireUser(d, id);
    const body = {
      version: 'training-app-v1',
      exportedAt: new Date().toISOString(),
      user: publicUser(user),
      plan: d.plans[id] ?? [],
      week: d.weeks[id] ?? [],
      logs: d.setLogs[id] ?? [],
      notes: d.notes[id] ?? [],
      weights: d.weights[id] ?? [],
      measurements: d.measurements?.[id] ?? [],
      nutritionLogs: d.nutritionLogs?.[id] ?? [],
      habits: habitsMap(d.habits[id] ?? [], '0000-00-00'),
      sessions: d.sessions[id] ?? [],
      dailyCheckins: d.dailyCheckins?.[id] ?? [],
      workoutFeedback: d.workoutFeedback?.[id] ?? [],
      savedMeals: d.savedMeals?.[id] ?? [],
    };
    return new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' });
  })()),

  exportCsvBlob: id => ok((() => {
    const d = getData();
    requireUser(d, id);
    const plan = d.plans[id] ?? [];
    const dayNames = new Map(plan.map(x => [x.id, x.name]));
    const exNames = new Map();
    for (const day of plan) for (const ex of day.exercises) exNames.set(`${day.id}\0${ex.id}`, ex.name);
    const csvCell = v => {
      const s = String(v ?? '');
      return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = ['Datum,Tag,Übung,Typ,Gewicht_kg,Wdh,RIR,Volumen'];
    for (const row of d.setLogs[id] ?? []) {
      const vol = Math.round((Number(row.kg) || 0) * (Number(row.reps) || 0) * 10) / 10;
      lines.push([
        row.date,
        dayNames.get(row.day_id) ?? row.day_id,
        exNames.get(`${row.day_id}\0${row.exercise_id}`) ?? row.exercise_id,
        row.set_type || 'working',
        row.kg, row.reps, row.rir ?? '', vol,
      ].map(csvCell).join(','));
    }
    return new Blob(['\uFEFF' + lines.join('\n') + '\n'], { type: 'text/csv;charset=utf-8' });
  })()),

  nutritionHistory: (id, days = 14) => ok((() => {
    const since = new Date(Date.now() - (days - 1) * 86400000).toLocaleDateString('sv-SE');
    const byDay = new Map();
    for (const n of getData().nutritionLogs?.[id] ?? []) {
      if (n.date < since) continue;
      const cur = byDay.get(n.date) || { date: n.date, kcal: 0, prot: 0, carb: 0, fat: 0, count: 0 };
      cur.kcal += Number(n.kcal) || 0;
      cur.prot += Number(n.prot) || 0;
      cur.carb += Number(n.carb) || 0;
      cur.fat += Number(n.fat) || 0;
      cur.count += 1;
      byDay.set(n.date, cur);
    }
    return { days, since, history: [...byDay.values()].sort((a, b) => (a.date < b.date ? -1 : 1)) };
  })()),

  copyYesterdayNutrition: (id, date) => ok((() => {
    const today = date || todayISO();
    const [y, m, dNum] = today.split('-').map(Number);
    const prev = new Date(Date.UTC(y, m - 1, dNum - 1)).toISOString().slice(0, 10);
    let copied = 0;
    let outEntries = [];
    update(d => {
      const prevRows = (d.nutritionLogs?.[id] ?? []).filter(n => n.date === prev);
      if (!prevRows.length) throw new Error('Gestern wurden keine Mahlzeiten erfasst');
      d.nutritionLogs[id] ??= [];
      for (const e of prevRows) {
        d.nutritionLogs[id].push({ ...e, id: nextRowId(d), date: today, ts: Date.now() });
        copied++;
      }
      outEntries = d.nutritionLogs[id].filter(n => n.date === today)
        .map(n => ({ id: n.id, date: n.date, mealKey: n.meal_key, label: n.label, kcal: n.kcal, prot: n.prot, carb: n.carb, fat: n.fat, grams: n.grams ?? null, source: n.source || 'quick', ts: n.ts }));
    });
    return { date: today, copied, entries: outEntries, proteinAutoChecked: false };
  })()),

  foodsSearch: q => ok((() => {
    const ql = String(q || '').trim().toLowerCase();
    const all = [...(getData().foods || []), ...SEED_FOODS];
    const items = ql
      ? all.filter(f => `${f.name} ${f.aliases || ''} ${f.brand || ''}`.toLowerCase().includes(ql)).slice(0, 25)
      : all.slice(0, 30);
    return { query: q, items, remoteUsed: false };
  })()),
  foodByBarcode: code => {
    const hit = (getData().foods || []).find(f => f.barcode === code);
    return hit ? ok({ food: hit, source: 'cache' }) : Promise.reject(new Error('Offline: Barcode nicht im lokalen Cache'));
  },
  createFood: (id, food) => ok((() => {
    let created;
    update(d => {
      created = { id: `custom-${nextRowId(d)}`, ...food, source: 'custom', userId: id };
      d.foods = [created, ...(d.foods || [])];
    });
    return { food: created };
  })()),
  analyzeFoodPhoto: (_id, { hint = '', plateCm = 26 } = {}) => ok((() => {
    const scale = plateCm === 30 ? 1.18 : plateCm === 22 ? 0.85 : 1.0;
    const ql = String(hint || '').toLowerCase();
    const hits = ql ? SEED_FOODS.filter(f => f.name.toLowerCase().includes(ql) || (f.aliases || '').toLowerCase().includes(ql)).slice(0, 4) : [];
    const base = hits.length ? hits : ['bls-haehnchen-gebr', 'bls-basmati-gek', 'bls-brokkoli'].map(id => SEED_FOODS.find(f => f.id === id)).filter(Boolean);
    return {
      engine: 'local-bls-preview',
      plateCm,
      notice: 'Lokale BLS-Vorschau im Browser-Modus — Mengen direkt anpassen.',
      hiddenFatPrompt: 'Wurde Öl, Butter oder Dressing zum Zubereiten verwendet?',
      items: base.map(f => {
        const g = Math.round((f.defaultG || 150) * scale);
        return { foodId: f.id, name: f.name, state: f.state || 'fertig', grams: g, minG: Math.round(g * 0.8), maxG: Math.round(g * 1.2), kcal100: f.kcal, prot100: f.prot, carb100: f.carb, fat100: f.fat, confidence: 0.78 };
      }),
    };
  })()),

  activities: id => ok([...(getData().activities?.[id] ?? [])].sort((a, b) => (a.date < b.date ? 1 : b.ts - a.ts))),
  activityDetail: (id, aid) => {
    const hit = (getData().activities?.[id] ?? []).find(a => a.id === aid);
    return hit ? ok(hit) : Promise.reject(new Error('Aktivität nicht gefunden'));
  },
  saveActivity: (id, activity) => ok((() => {
    let created;
    update(d => {
      d.activities ??= {};
      d.activities[id] ??= [];
      const stats = computeRouteStats(activity.points || [], { durationS: activity.durationS });
      created = {
        id: nextRowId(d),
        date: activity.date || todayISO(),
        type: activity.type || 'run',
        workoutType: activity.workoutType || 'locker',
        title: activity.title || 'Lauf',
        distanceM: stats.distanceM || activity.distanceM || 0,
        distanceKm: stats.distanceKm || Math.round(((activity.distanceM || 0) / 1000) * 100) / 100,
        durationS: stats.durationS || activity.durationS || 0,
        avgPaceS: stats.avgPaceS,
        elevGainM: stats.elevGainM,
        kcal: stats.kcal,
        shoeId: activity.shoeId ?? null,
        rpe: activity.rpe ?? null,
        notes: activity.notes || '',
        splits: stats.splits,
        points: stats.points,
        ts: Date.now(),
      };
      d.activities[id].unshift(created);
    });
    return created;
  })()),
  deleteActivity: (id, aid) => ok((() => {
    update(d => {
      if (d.activities?.[id]) d.activities[id] = d.activities[id].filter(a => a.id !== aid);
    });
    return { ok: true };
  })()),

  routes: id => ok([...(getData().routes?.[id] ?? [])]),
  saveRoute: (id, route) => ok((() => {
    let created;
    update(d => {
      d.routes ??= {};
      d.routes[id] ??= [];
      const stats = computeRouteStats(route.points || []);
      created = { id: nextRowId(d), name: route.name || 'Route', distanceM: stats.distanceM, distanceKm: stats.distanceKm, points: stats.points, ts: Date.now() };
      d.routes[id].unshift(created);
    });
    return created;
  })()),
  deleteRoute: (id, rid) => ok((() => {
    update(d => { if (d.routes?.[id]) d.routes[id] = d.routes[id].filter(r => r.id !== rid); });
    return { ok: true };
  })()),

  shoes: id => ok([...(getData().shoes?.[id] ?? [])]),
  createShoe: (id, shoe) => ok((() => {
    let created;
    update(d => {
      d.shoes ??= {};
      d.shoes[id] ??= [];
      const makeDefault = Boolean(shoe.isDefault) || d.shoes[id].length === 0;
      if (makeDefault) d.shoes[id] = d.shoes[id].map(s => ({ ...s, isDefault: false }));
      created = { id: nextRowId(d), name: shoe.name, brand: shoe.brand || '', maxKm: Number(shoe.maxKm) || 600, initialKm: Number(shoe.initialKm) || 0, loggedKm: 0, totalKm: Number(shoe.initialKm) || 0, pctUsed: 0, isDefault: makeDefault, retired: false, ts: Date.now() };
      d.shoes[id].unshift(created);
    });
    return created;
  })()),
  updateShoe: (id, sid, patch) => ok((() => {
    let out = [];
    update(d => {
      d.shoes ??= {};
      d.shoes[id] ??= [];
      if (patch.isDefault) d.shoes[id] = d.shoes[id].map(s => ({ ...s, isDefault: false }));
      d.shoes[id] = d.shoes[id].map(s => (s.id === sid ? { ...s, ...patch } : s));
      out = d.shoes[id];
    });
    return out;
  })()),
  deleteShoe: (id, sid) => ok((() => {
    update(d => { if (d.shoes?.[id]) d.shoes[id] = d.shoes[id].filter(s => s.id !== sid); });
    return { ok: true };
  })()),

  coachContext: id => ok(buildLocalCoachContext(getData(), id)),
  proposals: id => ok(getData().proposals?.[id] ?? []),
  applyProposal: () => ok({ ok: true }),
  dismissProposal: () => ok({ ok: true }),
  applyCoachAction: (id, kind, payload) => ok((() => {
    let outUser;
    update(d => {
      const u = requireUser(d, id);
      if (kind === 'macros_update') u.macros = validateMacros({ ...(u.macros || {}), ...payload });
      if (kind === 'prefs_update') u.prefs = sanitizePrefs(payload, u.prefs || {});
      if (kind === 'add_nutrition') {
        d.nutritionLogs[id] ??= [];
        d.nutritionLogs[id].push({ id: nextRowId(d), date: todayISO(), meal_key: 'quick', label: payload.label || 'Coach-Eintrag', kcal: payload.kcal || 0, prot: payload.prot || 0, carb: payload.carb || 0, fat: payload.fat || 0, ts: Date.now() });
      }
      outUser = publicUser(u);
    });
    return { ok: true, user: outUser };
  })()),
  kellyMessages: id => ok((() => {
    const d = getData();
    requireUser(d, id);
    return {
      messages: clone(d.kellyMessages?.[id] ?? []),
      hermesConfigured: false,
      model: 'lokal',
      appDomain: null,
    };
  })()),
  clearKellyMessages: id => ok((() => {
    update(d => {
      requireUser(d, id);
      ensureBuckets(d, id);
      d.kellyMessages[id] = [];
    });
    return { ok: true };
  })()),
  kellyContext: id => ok((() => {
    const d = getData();
    requireUser(d, id);
    return {
      dir: 'Lokal (Browser-Speicher)',
      customDirConfigured: false,
      docs: listLocalKellyDocs(d, id),
      hermesConfigured: false,
      hermesModel: 'lokal',
      appDomain: null,
    };
  })()),
  kellyReadDoc: (id, filename) => {
    try {
      const d = getData();
      requireUser(d, id);
      const name = String(filename ?? '').trim();
      if (!KELLY_FILENAME_RE.test(name)) {
        return Promise.reject(new Error('Ungültiger Dateiname'));
      }
      const doc = listLocalKellyDocs(d, id).find(x => x.filename === name);
      if (!doc) return Promise.reject(new Error('Kontext-Dokument nicht gefunden'));
      return ok({ doc });
    } catch (err) {
      return Promise.reject(err);
    }
  },
  kellySaveDoc: (id, filename, content) => {
    try {
      const name = String(filename ?? '').trim();
      if (!KELLY_FILENAME_RE.test(name)) {
        throw new Error('Ungültiger Dateiname — nur a-z, 0-9, _ und - mit Endung .md erlaubt');
      }
      const text = String(content ?? '');
      const sizeBytes = byteLength(text);
      if (sizeBytes > KELLY_MAX_DOC_BYTES) {
        throw new Error('Dokument ist zu groß (maximal 32 KB)');
      }
      let saved;
      let docs;
      update(d => {
        requireUser(d, id);
        ensureBuckets(d, id);
        saved = {
          filename: name,
          title: docTitleFromContent(text, name),
          content: text,
          preview: docPreviewFromContent(text),
          sizeBytes,
          injectable: true,
          isCustom: true,
          updatedAt: Date.now(),
        };
        const list = d.kellyDocs[id];
        const idx = list.findIndex(x => x.filename.toLowerCase() === name.toLowerCase());
        if (idx >= 0) list[idx] = saved;
        else list.push(saved);
        docs = listLocalKellyDocs(d, id);
      });
      return ok({ doc: saved, docs });
    } catch (err) {
      return Promise.reject(err);
    }
  },
  coachChat: (id, message) => {
    try {
      const text = String(message ?? '').trim();
      if (!text) return Promise.reject(new Error('Nachricht darf nicht leer sein'));
      let response;
      update(d => {
        ensureBuckets(d, id);
        const baseCtx = buildLocalCoachContext(d, id);
        const nutritionToday = (d.nutritionLogs?.[id] ?? [])
          .filter(n => n.date === baseCtx.today)
          .map(n => ({
            id: n.id, date: n.date, mealKey: n.meal_key, label: n.label,
            kcal: n.kcal, prot: n.prot, carb: n.carb, fat: n.fat,
            grams: n.grams ?? null, source: n.source || 'quick', ts: n.ts,
          }));
        const dailyToday = normalizeDailyRow(
          (d.dailyCheckins?.[id] ?? []).find(r => r.date === baseCtx.today),
          baseCtx.today
        );
        const recentActivities = [...(d.activities?.[id] ?? [])]
          .sort((a, b) => (a.date < b.date ? 1 : b.ts - a.ts))
          .slice(0, 10);
        const ctx = { ...baseCtx, dailyToday, nutritionToday, recentActivities };
        const docs = listLocalKellyDocs(d, id);
        const retrieved = retrieveLocalContext(docs, text);
        const built = buildLocalKellyReply(text, ctx, retrieved);
        const now = Date.now();
        const userMsg = {
          id: nextRowId(d),
          role: 'user',
          content: text,
          source: 'user',
          actions: [],
          matchedDocs: [],
          ts: now,
        };
        const kellyMsg = {
          id: nextRowId(d),
          role: 'assistant',
          content: String(built?.reply ?? ''),
          source: 'local',
          actions: Array.isArray(built?.actions) ? built.actions : [],
          matchedDocs: Array.isArray(built?.matchedDocs) ? built.matchedDocs : retrieved.matchedDocs,
          ts: now + 1,
        };
        d.kellyMessages[id].push(userMsg, kellyMsg);
        if (d.kellyMessages[id].length > KELLY_MAX_MESSAGES) {
          d.kellyMessages[id] = d.kellyMessages[id].slice(-KELLY_MAX_MESSAGES);
        }
        response = {
          reply: kellyMsg.content,
          actions: kellyMsg.actions,
          source: 'local',
          matchedDocs: kellyMsg.matchedDocs,
          message: kellyMsg,
        };
      });
      return ok(response);
    } catch (err) {
      return Promise.reject(err);
    }
  },
  tokens: () => ok([]),
  createToken: () => Promise.reject(new Error('API-Tokens sind nur im Server-Modus verfügbar')),
  revokeToken: () => Promise.reject(new Error('API-Tokens sind nur im Server-Modus verfügbar')),

  saveDailyCheckin: (id, date, patch) => ok((() => {
    const when = requireISODate(date);
    if (when > maxAllowedDateISO(todayISO())) throw new Error('Datum darf nicht in der Zukunft liegen');
    const cleanPatch = sanitizeDailyPatch(patch);
    let out;
    update(d => {
      ensureBuckets(d, id);
      const list = d.dailyCheckins[id];
      const idx = list.findIndex(r => r.date === when);
      const base = idx >= 0 ? normalizeDailyRow(list[idx], when) : normalizeDailyRow(null, when);
      out = { ...base, ...cleanPatch, date: when };
      const record = { ...out, updatedAt: Date.now() };
      if (idx >= 0) list[idx] = record;
      else list.push(record);
    });
    if (isIdbAvailable()) {
      idbPut('daily_checkins', { pk: `${id}_${when}`, userId: id, ...out, updatedAt: Date.now() });
    }
    return out;
  })()),

  saveWorkoutFeedback: (id, payload) => ok((() => {
    if (!payload || typeof payload !== 'object') throw new Error('Feedback-Daten fehlen');
    const when = payload.date === undefined ? todayISO() : requireISODate(payload.date);
    if (when > maxAllowedDateISO(todayISO())) throw new Error('Datum darf nicht in der Zukunft liegen');
    const dayId = String(payload.dayId ?? '').trim().slice(0, 40);
    if (!dayId) throw new Error('Trainingstag fehlt');
    const pump = payload.pump !== undefined
      ? (payload.pump === null || payload.pump === '' ? null : (VALID_PUMP.includes(payload.pump) ? payload.pump : null))
      : undefined;
    const fatigue = payload.fatigue !== undefined
      ? (payload.fatigue === null || payload.fatigue === '' ? null : (VALID_FATIGUE.includes(payload.fatigue) ? payload.fatigue : null))
      : undefined;
    let out;
    update(d => {
      ensureBuckets(d, id);
      const list = d.workoutFeedback[id];
      const idx = list.findIndex(r => r.date === when && r.dayId === dayId);
      const prev = idx >= 0 ? list[idx] : { date: when, dayId, pump: null, fatigue: null };
      out = {
        date: when,
        dayId,
        pump: pump !== undefined ? pump : prev.pump,
        fatigue: fatigue !== undefined ? fatigue : prev.fatigue,
        ts: Date.now(),
      };
      if (idx >= 0) list[idx] = out;
      else list.push(out);
    });
    if (isIdbAvailable()) {
      idbPut('workout_feedback', { pk: `${id}_${when}_${dayId}`, userId: id, ...out });
    }
    return out;
  })()),

  listSavedMeals: id => ok(sortedSavedMeals(getData().savedMeals?.[id])),

  saveMealTemplate: (id, meal) => ok((() => {
    if (!meal || typeof meal !== 'object') throw new Error('Mahlzeit-Daten fehlen');
    const mealName = String(meal.name ?? '').trim().slice(0, 60);
    if (!mealName) throw new Error('Name der Vorlage darf nicht leer sein');
    const mealKey = String(meal.mealKey ?? 'snack').trim().slice(0, 32) || 'snack';
    const kcal = Math.round(num(meal.kcal, { min: 0, max: 5000, field: 'Kalorien', fallback: 0 }));
    const prot = Math.round(num(meal.prot, { min: 0, max: 300, field: 'Protein', fallback: 0 }));
    const carb = Math.round(num(meal.carb, { min: 0, max: 600, field: 'Kohlenhydrate', fallback: 0 }));
    const fat = Math.round(num(meal.fat, { min: 0, max: 250, field: 'Fett', fallback: 0 }));
    const grams = meal.grams !== null && meal.grams !== undefined && meal.grams !== ''
      ? Math.round(num(meal.grams, { min: 1, max: 5000, field: 'Gramm' }))
      : null;

    let saved;
    let all;
    update(d => {
      ensureBuckets(d, id);
      const list = d.savedMeals[id];
      const matchIdx = list.findIndex(x =>
        (meal.id && x.id === meal.id) || x.name.toLowerCase() === mealName.toLowerCase()
      );
      const mealId = meal.id
        ? String(meal.id).slice(0, 64)
        : (matchIdx >= 0 ? list[matchIdx].id : `tpl_${Date.now().toString(36)}_${nextRowId(d)}`);
      saved = { id: mealId, name: mealName, mealKey, kcal, prot, carb, fat, grams, createdAt: Date.now() };
      if (matchIdx >= 0) list[matchIdx] = saved;
      else list.unshift(saved);
      if (list.length > 50) list.splice(50);
      all = sortedSavedMeals(list);
    });
    if (isIdbAvailable()) {
      idbPut('saved_meals', { pk: `${id}_${saved.id}`, userId: id, ...saved });
    }
    return { meal: saved, savedMeals: all };
  })()),

  deleteSavedMeal: (id, mealId) => ok((() => {
    let all;
    update(d => {
      ensureBuckets(d, id);
      d.savedMeals[id] = d.savedMeals[id].filter(x => x.id !== mealId);
      all = sortedSavedMeals(d.savedMeals[id]);
    });
    if (isIdbAvailable()) {
      idbDelete('saved_meals', `${id}_${mealId}`);
    }
    return { ok: true, savedMeals: all };
  })()),

  dbHealth: () => ok({ ok: true, db: dbMeta() }),

  resetLocalData: () => ok(resetAll()),
};
