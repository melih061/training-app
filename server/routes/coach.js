/* Hermes Agent Bridge: Scoped API Tokens, Compact Coach Context,
   Draft-then-Approve Proposals, and Conversational Coach Actions. */

import { Router } from 'express';
import {
  appendKellyMessage, clearKellyMessages, db, getDailyCheckin, getHabitsMap, getPlan,
  getRecentWorkoutFeedback, getSetLogs, getUser, getWeek, listKellyMessages,
  setPlan, setPlanDefaults, setWeek, todayISO, tx,
} from '../db.js';
import { createApiToken, listApiTokens, revokeApiToken } from '../auth.js';
import { listContextDocs, readContextDoc, retrieveRelevantContext, saveContextDoc } from '../kelly-context.js';
import { buildAnalytics } from '../../shared/report.js';
import { computeAdaptiveTDEE, computeAthleteInsight, computeReadiness } from '../../shared/intelligence.js';
import { buildLocalKellyReply } from '../../shared/kelly.js';
import { PLAN_TEMPLATES } from '../../shared/seed-data.js';
import { BadRequest, macros as validateMacros, planDays, sanitizePrefs, weekSchedule } from '../../shared/validate.js';
import { weekStart } from '../../shared/analytics.js';
import { publicUser } from './users.js';

const r = Router();

const safeParse = (s, fb = {}) => {
  try { return JSON.parse(s || 'null') ?? fb; } catch { return fb; }
};

const mapProposal = row => ({
  id: row.id,
  source: row.source,
  kind: row.kind,
  title: row.title,
  rationale: row.rationale,
  payload: safeParse(row.payload_json, {}),
  status: row.status,
  createdAt: row.created_at,
  resolvedAt: row.resolved_at,
});

function buildCoachContextForUser(user) {
  const today = todayISO();
  const since = new Date(Date.now() - 28 * 86400000).toLocaleDateString('sv-SE');
  const since14 = new Date(Date.now() - 14 * 86400000).toLocaleDateString('sv-SE');
  const macros = safeParse(user.macros, {});
  const prefs = safeParse(user.prefs, {});
  const plan = getPlan(user.id);
  const week = getWeek(user.id);
  const weights = db.prepare('SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date ASC').all(user.id);
  const measurements = db.prepare('SELECT date, waist_cm FROM measurements WHERE user_id = ? ORDER BY date ASC').all(user.id);
  const habits = getHabitsMap(user.id, since);
  const nutritionToday = db.prepare(
    'SELECT id, date, meal_key AS mealKey, label, kcal, prot, carb, fat, grams, source FROM nutrition_logs WHERE user_id = ? AND date = ? ORDER BY ts ASC'
  ).all(user.id, today);
  const nutritionByDay = db.prepare(
    'SELECT date, SUM(kcal) AS kcal, SUM(prot) AS prot, SUM(carb) AS carb, SUM(fat) AS fat FROM nutrition_logs WHERE user_id = ? AND date >= ? GROUP BY date ORDER BY date ASC'
  ).all(user.id, since14);
  const activities = db.prepare(
    'SELECT id, date, type, title, distance_m AS distanceM, duration_s AS durationS, avg_pace_s AS avgPaceS, elev_gain_m AS elevGainM, kcal FROM gps_activities WHERE user_id = ? ORDER BY date DESC LIMIT 15'
  ).all(user.id);
  const pendingProposals = db.prepare(
    "SELECT * FROM coach_proposals WHERE user_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 10"
  ).all(user.id).map(mapProposal);
  const dailyToday = getDailyCheckin(user.id, today);
  const workoutFeedback = getRecentWorkoutFeedback(user.id, 5);

  const analytics = buildAnalytics({
    setLogs: getSetLogs(user.id),
    plan,
    weights,
    measurements,
    startWeight: user.start_weight ?? null,
    goalWeight: user.goal_weight ?? null,
    macros,
    week,
    weeks: 12,
    today,
    deloadWeeks: Array.isArray(prefs.deloadWeeks) ? prefs.deloadWeeks : [],
  });

  const readiness = computeReadiness({ analytics, habits, nutritionToday, macros, today, checkin: dailyToday });
  const insight = computeAthleteInsight({ analytics, plan, nutritionToday, macros, readiness, pendingProposals });
  const adaptiveTDEE = computeAdaptiveTDEE({ weights: weights.slice(-30), nutritionByDay, fallbackKcal: macros.kcal || 2200 });

  return {
    generatedAt: new Date().toISOString(),
    today,
    user: publicUser(user),
    readiness,
    insight,
    adaptiveTDEE,
    dailyToday,
    workoutFeedback,
    analytics,
    plan,
    week,
    nutritionToday,
    nutritionByDay,
    recentActivities: activities,
    pendingProposals,
    hermesConfigured: Boolean(process.env.HERMES_URL && process.env.HERMES_API_KEY),
    hermesModel: process.env.HERMES_MODEL || 'kelly-mac',
    appDomain: process.env.APP_DOMAIN || null,
  };
}

/* GET /api/users/:id/coach-context */
r.get('/:id/coach-context', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json(buildCoachContextForUser(user));
});

/* ── Scoped Hermes API Tokens ──────────────────────────────────────────── */

r.get('/:id/tokens', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json(listApiTokens(user.id));
});

r.post('/:id/tokens', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  // Refuse creating new tokens using a Bearer token (cookie/local session only)
  if (req.apiToken) return res.status(403).json({ error: 'Neue Tokens können nur direkt in der App erstellt werden' });
  const created = createApiToken(user.id, req.body?.name, req.body?.scopes);
  res.status(201).json(created);
});

r.delete('/:id/tokens/:tokenId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const tid = Number(req.params.tokenId);
  if (!Number.isInteger(tid) || tid <= 0) throw new BadRequest('Ungültige Token-ID');
  const ok = revokeApiToken(user.id, tid);
  if (!ok) return res.status(404).json({ error: 'Token nicht gefunden' });
  res.json({ ok: true, revoked: tid });
});

/* ── Draft-then-Approve Proposals ──────────────────────────────────────── */

const ALLOWED_KINDS = [
  'macros_update', 'prefs_update', 'deload_toggle', 'add_nutrition', 'week_update', 'plan_template', 'plan_update', 'note',
];

const WEEKDAY_NAMES_DE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WEEKDAY_ABBR_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

export function extractHermesActions(rawReply) {
  const actions = [];
  let idx = 0;
  const cleanReply = String(rawReply || '')
    .replace(/\[\[ACTION:\s*(\{[\s\S]*?\})\s*\]\]/g, (_, jsonStr) => {
      try {
        const parsed = JSON.parse(jsonStr);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return '';
        const kind = String(parsed.kind || '').trim();
        if (!ALLOWED_KINDS.includes(kind)) return '';
        const title = String(parsed.title || '').trim().slice(0, 80);
        if (!title) return '';
        const payload = parsed.payload;
        if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return '';
        if (kind === 'plan_template') {
          if (!PLAN_TEMPLATES.some(t => t.key === payload.template)) return '';
        } else if (kind === 'plan_update') {
          try {
            planDays(payload.days);
          } catch {
            return '';
          }
        }
        const summary = parsed.summary ? String(parsed.summary).trim().slice(0, 160) : '';
        actions.push({
          id: `hermes-${kind}-${idx++}`,
          kind,
          title,
          summary,
          payload,
        });
      } catch {
        // Ignore malformed action blocks while still stripping them from reply text
      }
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { cleanReply, actions };
}

r.get('/:id/proposals', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const status = req.query.status ? String(req.query.status) : null;
  const rows = status && ['pending', 'applied', 'dismissed'].includes(status)
    ? db.prepare('SELECT * FROM coach_proposals WHERE user_id = ? AND status = ? ORDER BY id DESC LIMIT 30').all(user.id, status)
    : db.prepare('SELECT * FROM coach_proposals WHERE user_id = ? ORDER BY id DESC LIMIT 30').all(user.id);
  res.json(rows.map(mapProposal));
});

r.post('/:id/proposals', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const kind = ALLOWED_KINDS.includes(req.body?.kind) ? req.body.kind : 'note';
  const title = String(req.body?.title || '').trim().slice(0, 120);
  if (!title) throw new BadRequest('Titel darf nicht leer sein');
  const rationale = String(req.body?.rationale || '').trim().slice(0, 500);
  const source = String(req.body?.source || (req.apiToken ? 'hermes' : 'coach')).slice(0, 32);
  const payload = req.body?.payload && typeof req.body.payload === 'object' ? req.body.payload : {};

  const { lastInsertRowid } = db.prepare(
    'INSERT INTO coach_proposals (user_id, source, kind, title, rationale, payload_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(user.id, source, kind, title, rationale, JSON.stringify(payload), 'pending', Date.now());
  const row = db.prepare('SELECT * FROM coach_proposals WHERE id = ?').get(lastInsertRowid);
  res.status(201).json(mapProposal(row));
});

function applyActionPayload(user, kind, payload = {}) {
  const today = todayISO();
  if (kind === 'macros_update') {
    const cur = safeParse(user.macros, { kcal: 2200, prot: 165, carb: 240, fat: 65 });
    const next = validateMacros({
      kcal: payload.kcal ?? cur.kcal,
      prot: payload.prot ?? cur.prot,
      carb: payload.carb ?? cur.carb,
      fat: payload.fat ?? cur.fat,
    });
    db.prepare('UPDATE users SET macros = ? WHERE id = ?').run(JSON.stringify(next), user.id);
    return { applied: 'macros', macros: next };
  }
  if (kind === 'prefs_update') {
    const cur = safeParse(user.prefs, {});
    const next = sanitizePrefs(payload, cur);
    db.prepare('UPDATE users SET prefs = ? WHERE id = ?').run(JSON.stringify(next), user.id);
    return { applied: 'prefs', prefs: next };
  }
  if (kind === 'deload_toggle') {
    const cur = safeParse(user.prefs, {});
    const wk = payload.week || weekStart(today);
    const list = Array.isArray(cur.deloadWeeks) ? [...cur.deloadWeeks] : [];
    const enable = payload.enabled !== undefined ? Boolean(payload.enabled) : !list.includes(wk);
    const nextList = enable ? [...new Set([...list, wk])] : list.filter(x => x !== wk);
    const next = sanitizePrefs({ deloadWeeks: nextList }, cur);
    db.prepare('UPDATE users SET prefs = ? WHERE id = ?').run(JSON.stringify(next), user.id);
    return { applied: 'deload', week: wk, enabled: enable };
  }
  if (kind === 'add_nutrition') {
    const kcal = Math.max(0, Math.min(5000, Math.round(Number(payload.kcal) || 0)));
    const prot = Math.max(0, Math.min(300, Math.round(Number(payload.prot) || 0)));
    const carb = Math.max(0, Math.min(600, Math.round(Number(payload.carb) || 0)));
    const fat = Math.max(0, Math.min(250, Math.round(Number(payload.fat) || 0)));
    const label = String(payload.label || 'Coach-Eintrag').slice(0, 80);
    db.prepare(
      'INSERT INTO nutrition_logs (user_id, date, meal_key, label, kcal, prot, carb, fat, grams, source, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(user.id, today, 'quick', label, kcal, prot, carb, fat, payload.grams ? Math.round(Number(payload.grams)) : null, 'agent', Date.now());
    return { applied: 'nutrition', label, kcal, prot };
  }
  if (kind === 'week_update' && Array.isArray(payload.week)) {
    const planIds = getPlan(user.id).map(d => d.id);
    const valid = weekSchedule(payload.week, planIds);
    const stmt = db.prepare(`INSERT INTO week_schedule (user_id, dow, day_id) VALUES (?, ?, ?)
                             ON CONFLICT(user_id, dow) DO UPDATE SET day_id = excluded.day_id`);
    for (const w of valid) stmt.run(user.id, w.dow, w.id);
    return { applied: 'week', week: valid };
  }
  if (kind === 'plan_template') {
    const tpl = PLAN_TEMPLATES.find(t => t.key === payload.template);
    if (!tpl) throw new BadRequest('Unbekannte Trainingsplan-Vorlage');
    tx(() => {
      setPlan(user.id, tpl.days);
      setPlanDefaults(user.id, tpl.days);
      setWeek(user.id, tpl.week);
      db.prepare('UPDATE users SET subtitle = ? WHERE id = ?').run(tpl.subtitle, user.id);
    });
    return { applied: 'plan_template', template: tpl.key, name: tpl.name, subtitle: tpl.subtitle };
  }
  if (kind === 'plan_update') {
    const days = planDays(payload.days);
    tx(() => {
      setPlan(user.id, days);
      const ids = days.map(d => d.id);
      if (Array.isArray(payload.week) && payload.week.length === 7) {
        const validWeek = weekSchedule(payload.week, ids);
        setWeek(user.id, validWeek);
      } else {
        const idSet = new Set(ids);
        const week = getWeek(user.id);
        const repaired = week.filter(w => !idSet.has(w.id) && w.id !== 'cardio' && w.id !== 'rest');
        if (repaired.length) setWeek(user.id, repaired.map(w => ({ dow: w.dow, id: 'rest' })));
      }
      if (typeof payload.subtitle === 'string' && payload.subtitle.trim()) {
        db.prepare('UPDATE users SET subtitle = ? WHERE id = ?').run(payload.subtitle.trim().slice(0, 60), user.id);
      }
    });
    return { applied: 'plan_update', days: days.length };
  }
  return { applied: 'note' };
}

r.post('/:id/proposals/:proposalId/apply', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const pid = Number(req.params.proposalId);
  if (!Number.isInteger(pid) || pid <= 0) throw new BadRequest('Ungültige Vorschlags-ID');
  const row = db.prepare('SELECT * FROM coach_proposals WHERE id = ? AND user_id = ?').get(pid, user.id);
  if (!row) return res.status(404).json({ error: 'Vorschlag nicht gefunden' });
  if (row.status !== 'pending') return res.status(409).json({ error: 'Vorschlag wurde bereits bearbeitet' });

  const result = applyActionPayload(user, row.kind, safeParse(row.payload_json, {}));
  db.prepare("UPDATE coach_proposals SET status = 'applied', resolved_at = ? WHERE id = ?").run(Date.now(), row.id);
  res.json({ ok: true, result, proposal: mapProposal(db.prepare('SELECT * FROM coach_proposals WHERE id = ?').get(row.id)) });
});

r.post('/:id/proposals/:proposalId/dismiss', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const pid = Number(req.params.proposalId);
  const info = db.prepare("UPDATE coach_proposals SET status = 'dismissed', resolved_at = ? WHERE id = ? AND user_id = ? AND status = 'pending'")
    .run(Date.now(), pid, user.id);
  if (!info.changes) return res.status(404).json({ error: 'Offener Vorschlag nicht gefunden' });
  res.json({ ok: true, dismissed: pid });
});

/* Direct execution helper for 1-Tap Action Cards inside the Coach chat */
r.post('/:id/coach/apply-action', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const kind = ALLOWED_KINDS.includes(req.body?.kind) ? req.body.kind : null;
  if (!kind) throw new BadRequest('Unbekannte Aktion');
  const result = applyActionPayload(user, kind, req.body?.payload || {});
  res.json({ ok: true, result, user: publicUser(getUser(user.id)) });
});

/* ── Kelly Persistent Chat & Knowledge Context ─────────────────────────── */

const getKellyMeta = () => ({
  hermesConfigured: Boolean(process.env.HERMES_URL && process.env.HERMES_API_KEY),
  hermesModel: process.env.HERMES_MODEL || 'kelly-mac',
  appDomain: process.env.APP_DOMAIN || null,
});

r.get('/:id/kelly/messages', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const limit = Math.max(1, Math.min(200, Math.round(Number(req.query.limit) || 80)));
  const meta = getKellyMeta();
  res.json({
    messages: listKellyMessages(user.id, limit),
    hermesConfigured: meta.hermesConfigured,
    model: meta.hermesModel,
    appDomain: meta.appDomain,
  });
});

r.delete('/:id/kelly/messages', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  clearKellyMessages(user.id);
  res.json({ ok: true });
});

r.get('/:id/kelly/context', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const meta = getKellyMeta();
  res.json({
    dir: 'server/kelly-context',
    customDirConfigured: Boolean(process.env.KELLY_CONTEXT_DIR),
    docs: listContextDocs(),
    hermesConfigured: meta.hermesConfigured,
    hermesModel: meta.hermesModel,
    appDomain: meta.appDomain,
  });
});

r.get('/:id/kelly/context/:filename', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const doc = readContextDoc(req.params.filename);
  res.json({ doc });
});

r.post('/:id/kelly/context', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  if (req.apiToken) return res.status(403).json({ error: 'Wissensdateien können nur direkt in der App bearbeitet werden' });
  const doc = saveContextDoc(req.body?.filename, req.body?.content);
  res.json({ doc, docs: listContextDocs() });
});

/* ── Smart Local / Hermes Kelly Chat ───────────────────────────────────── */

r.post('/:id/coach/chat', async (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const message = String(req.body?.message || '').trim().slice(0, 2000);
  if (!message) throw new BadRequest('Nachricht darf nicht leer sein');

  const priorHistory = listKellyMessages(user.id, 12);
  appendKellyMessage(user.id, { role: 'user', content: message, source: 'user', actions: [], matchedDocs: [] });

  const ctx = buildCoachContextForUser(user);
  const retrieved = retrieveRelevantContext(message);
  const matchedDocs = retrieved.matchedDocs.map(({ filename, title }) => ({ filename, title }));

  const hermesUrl = process.env.HERMES_URL;
  const hermesKey = process.env.HERMES_API_KEY;
  if (hermesUrl && hermesKey) {
    try {
      const todayDow = new Date(`${ctx.today}T12:00:00Z`).getUTCDay();
      const planById = new Map((ctx.plan || []).map(d => [d.id, d]));
      const dayNameForId = id => {
        if (id === 'rest') return 'Ruhetag';
        if (id === 'cardio') return 'Cardio / Ausdauer';
        return planById.get(id)?.name || id;
      };
      const todayEntry = (ctx.week || []).find(w => w.dow === todayDow);
      const todayScheduled = todayEntry
        ? { dow: todayEntry.dow, weekday: WEEKDAY_NAMES_DE[todayDow], id: todayEntry.id, name: dayNameForId(todayEntry.id) }
        : null;
      const compact = {
        today: ctx.today,
        todayWeekday: WEEKDAY_NAMES_DE[todayDow],
        todayScheduled,
        user: {
          name: ctx.user.name,
          subtitle: ctx.user.subtitle,
          startWeight: ctx.user.startWeight,
          goalWeight: ctx.user.goalWeight,
        },
        plan: (ctx.plan || []).map(d => ({
          id: d.id,
          name: d.name,
          abbr: d.abbr,
          focus: d.focus,
          exercises: (d.exercises || []).map(e => ({
            id: e.id,
            name: e.name,
            sets: e.sets,
            reps: e.reps,
            muscle: e.muscle,
          })),
        })),
        week: (ctx.week || []).map(w => ({
          dow: w.dow,
          day: WEEKDAY_ABBR_DE[w.dow] || String(w.dow),
          id: w.id,
          name: dayNameForId(w.id),
        })),
        availableTemplates: PLAN_TEMPLATES.map(t => ({
          key: t.key,
          name: t.name,
          subtitle: t.subtitle,
          description: t.description,
        })),
        pendingProposals: (ctx.pendingProposals || []).map(p => ({
          id: p.id,
          kind: p.kind,
          title: p.title,
        })),
        readiness: ctx.readiness,
        macros: ctx.user.macros,
        nutritionTodayTotals: ctx.nutritionToday.reduce(
          (a, e) => ({ kcal: a.kcal + e.kcal, prot: a.prot + e.prot, carb: a.carb + e.carb, fat: a.fat + e.fat }),
          { kcal: 0, prot: 0, carb: 0, fat: 0 }
        ),
        tdee: ctx.adaptiveTDEE,
        dailyToday: ctx.dailyToday,
        workoutFeedback: ctx.workoutFeedback,
        load: ctx.analytics?.load,
        recentRuns: ctx.recentActivities.slice(0, 5),
      };
      const systemPrompt = [
        retrieved.systemText || 'Du bist Kelly, ein evidenzbasierter deutscher Fitness-Coach. Antworte präzise, knapp, direkt und komplett ohne Emojis.',
        [
          'KONTEXT (fit.synotix.de): Du antwortest hier direkt innerhalb der Fitness-App des Athleten.',
          'Alle aktuellen Live-Trainingsdaten (heutiges Training, vollständiger Trainingsplan inkl. Übungen, Wochenplan, verfügbare Vorlagen, offene Vorschläge, Makros, Readiness, Check-in, TDEE, Workout-Feedback, Load und letzte Läufe) liegen dir unten im JSON vollständig vor. Behaupte niemals, dass du keinen Zugriff auf die Trainingsdaten, den Plan oder Termine hättest.',
          'Wenn der Nutzer eine konkrete Änderung an Plan, Wochenplan, Makros, Einstellungen, Deload oder eine schnelle Mahlzeit wünscht, kannst du ganz am Ende deiner Antwort einen oder mehrere 1-Tap-Aktions-Buttons im exakt folgenden Format anhängen:',
          '[[ACTION:{"title":"Kurzer Titel","summary":"Kurze Beschreibung","kind":"<kind>","payload":{...}}]]',
          'Erlaubte kinds: plan_template (bevorzugt für Standard-Splits mit {"template":"<key>"} aus availableTemplates, z. B. arnold, arnold6, ppl, ppl6, upperLower, fullBody, lowerUpper, home), plan_update ({"days":[...],"week":[...],"subtitle":"..."}), week_update ({"week":[{"dow":1,"id":"..."}, ...]} mit allen 7 Tagen 0..6), macros_update ({"kcal":...,"prot":...,"carb":...,"fat":...}), prefs_update, deload_toggle ({"enabled":true|false}), add_nutrition ({"label":"...","kcal":...,"prot":...,"carb":...,"fat":...,"grams":...}), note.',
          'Für Standard-Splits wie Arnold-Split bevorzuge plan_template statt plan_update. Schreibe die JSON-Blöcke valide in einer Zeile ohne Markdown-Codefences und erwähne die [[ACTION:...]]-Syntax nicht im Fließtext.',
        ].join('\n'),
        `Aktuelle Live-Athletendaten (JSON): ${JSON.stringify(compact)}`,
      ].join('\n\n');

      const turns = priorHistory
        .filter(m => m.role === 'user' || m.role === 'assistant')
        .map(m => ({ role: m.role, content: m.content }));

      const sessionId = String(req.body?.sessionId || `training-app-v2-u${user.id}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 45000);
      const hr = await fetch(`${hermesUrl.replace(/\/$/, '')}/v1/chat/completions`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${hermesKey}`,
          'X-Hermes-Session-Id': sessionId,
        },
        body: JSON.stringify({
          model: process.env.HERMES_MODEL || 'kelly-mac',
          messages: [
            { role: 'system', content: systemPrompt },
            ...turns,
            { role: 'user', content: message },
          ],
        }),
      });
      clearTimeout(t);
      if (hr.ok) {
        const data = await hr.json();
        const rawReply = data?.choices?.[0]?.message?.content;
        if (rawReply) {
          const { cleanReply, actions: hermesActions } = extractHermesActions(rawReply);
          const reply = cleanReply || rawReply;
          const local = buildLocalKellyReply(message, ctx, retrieved);
          const seenKeys = new Set();
          const actions = [];
          for (const a of [...hermesActions, ...(local.actions || [])]) {
            const key = `${a.kind}:${a.payload?.template || ''}`;
            if (seenKeys.has(key)) continue;
            seenKeys.add(key);
            actions.push(a);
          }
          const savedRow = appendKellyMessage(user.id, {
            role: 'assistant',
            content: reply,
            source: 'hermes',
            actions,
            matchedDocs,
          });
          return res.json({ reply, actions, source: 'hermes', matchedDocs, message: savedRow });
        }
      }
    } catch { /* fall through cleanly to local Kelly */ }
  }

  const local = buildLocalKellyReply(message, ctx, retrieved);
  const savedRow = appendKellyMessage(user.id, {
    role: 'assistant',
    content: local.reply,
    source: 'local',
    actions: local.actions,
    matchedDocs: local.matchedDocs,
  });
  res.json({
    reply: local.reply,
    actions: local.actions,
    source: 'local',
    matchedDocs: local.matchedDocs,
    message: savedRow,
  });
});

export default r;
