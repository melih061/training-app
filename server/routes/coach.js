/* Hermes Agent Bridge: Scoped API Tokens, Compact Coach Context,
   Draft-then-Approve Proposals, and Conversational Coach Actions. */

import { Router } from 'express';
import { db, getHabitsMap, getPlan, getSetLogs, getUser, getWeek, todayISO } from '../db.js';
import { createApiToken, listApiTokens, revokeApiToken } from '../auth.js';
import { buildAnalytics } from '../../shared/report.js';
import { computeAdaptiveTDEE, computeAthleteInsight, computeReadiness } from '../../shared/intelligence.js';
import { BadRequest, macros as validateMacros, sanitizePrefs, weekSchedule } from '../../shared/validate.js';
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

  const readiness = computeReadiness({ analytics, habits, nutritionToday, macros, today });
  const insight = computeAthleteInsight({ analytics, plan, nutritionToday, macros, readiness, pendingProposals });
  const adaptiveTDEE = computeAdaptiveTDEE({ weights: weights.slice(-30), nutritionByDay, fallbackKcal: macros.kcal || 2200 });

  return {
    generatedAt: new Date().toISOString(),
    today,
    user: publicUser(user),
    readiness,
    insight,
    adaptiveTDEE,
    analytics,
    plan,
    week,
    nutritionToday,
    nutritionByDay,
    recentActivities: activities,
    pendingProposals,
    hermesConfigured: Boolean(process.env.HERMES_URL && process.env.HERMES_API_KEY),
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

const ALLOWED_KINDS = ['macros_update', 'prefs_update', 'deload_toggle', 'add_nutrition', 'week_update', 'note'];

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

/* ── Smart Local / Hermes Coach Chat ───────────────────────────────────── */

function buildLocalCoachReply(message, ctx) {
  const text = String(message || '').toLowerCase();
  const actions = [];
  const curM = ctx.user.macros || { kcal: 2200, prot: 165, carb: 240, fat: 65 };

  // 1) Protein goal adjustment
  const protMatch = text.match(/protein[^0-9]{0,16}(\d{2,3})\s*g?/i);
  if (protMatch && /(setz|erhöh|änder|stell|auf|ziel|red|senk)/.test(text)) {
    const newProt = Math.max(80, Math.min(350, Number(protMatch[1])));
    const carbDelta = Math.round(((curM.prot - newProt) * 4) / 4);
    const newCarb = Math.max(50, Math.min(800, curM.carb + carbDelta));
    actions.push({
      id: `act-prot-${newProt}`,
      kind: 'macros_update',
      title: `Proteinziel auf ${newProt} g setzen`,
      summary: `Protein ${curM.prot} g → ${newProt} g · Carbs ${curM.carb} g → ${newCarb} g`,
      payload: { kcal: curM.kcal, prot: newProt, carb: newCarb, fat: curM.fat },
    });
    return {
      reply: `Alles klar. Ich passe dein Proteinziel auf **${newProt} g** an und gleiche die Kohlenhydrate automatisch auf **${newCarb} g** aus, damit die Kalorien (${curM.kcal} kcal) stabil bleiben.`,
      actions,
    };
  }

  // 2) Calorie goal adjustment
  const kcalMatch = text.match(/(\d{3,4})\s*kcal/i);
  if (kcalMatch && /(setz|erhöh|änder|stell|auf|ziel|defizit|senk)/.test(text)) {
    const newKcal = Math.max(1200, Math.min(5500, Number(kcalMatch[1])));
    const newCarb = Math.max(50, Math.round((newKcal - curM.prot * 4 - curM.fat * 9) / 4));
    actions.push({
      id: `act-kcal-${newKcal}`,
      kind: 'macros_update',
      title: `Kalorienziel auf ${newKcal} kcal setzen`,
      summary: `Kcal ${curM.kcal} → ${newKcal} · Carbs ${curM.carb} g → ${newCarb} g`,
      payload: { kcal: newKcal, prot: curM.prot, carb: newCarb, fat: curM.fat },
    });
    return {
      reply: `Verstanden. Bei **${newKcal} kcal** halte ich Protein (${curM.prot} g) und Fett (${curM.fat} g) konstant und skaliere Carbs auf **${newCarb} g**.`,
      actions,
    };
  }

  // 3) Deload toggle
  if (/deload/.test(text)) {
    const enable = !/(aus|beend|deaktiv|normal)/.test(text);
    actions.push({
      id: `act-deload-${enable ? 1 : 0}`,
      kind: 'deload_toggle',
      title: enable ? 'Diese Woche als Deload markieren' : 'Deload-Markierung aufheben',
      summary: enable ? 'Reduziert Zielvolumen und schützt vor Fehlalarm in der Analyse.' : 'Normale Trainingswoche aktivieren.',
      payload: { enabled: enable },
    });
    return {
      reply: enable
        ? 'Gute Entscheidung bei hoher Ermüdung. Eine Deload-Woche (−30 % Volumen, RIR 3–4) baut systemische Erschöpfung ab, ohne Muskelmasse zu verlieren.'
        : 'Ich nehme die Deload-Markierung für diese Woche wieder heraus.',
      actions,
    };
  }

  // 4) Rest timer / UI config tweaks
  const restMatch = text.match(/pause[^0-9]{0,16}(\d{2,3})\s*(s|sek|sec)?/i);
  if (restMatch) {
    const sec = Math.max(30, Math.min(300, Number(restMatch[1])));
    actions.push({
      id: `act-rest-${sec}`,
      kind: 'prefs_update',
      title: `Standard-Pause auf ${sec} s setzen`,
      summary: `Übernimmt ${sec} Sekunden als Pausen-Timer nach Arbeitssätzen.`,
      payload: { uiConfig: { defaultRestSec: sec } },
    });
    return {
      reply: `Für Mehrgelenksübungen sind 120–180 s ideal für Kraft- & Hypertrophie-Reize. Soll ich die Standard-Pause auf **${sec} s** stellen?`,
      actions,
    };
  }

  if (/(kompakt|rir.*aus|versteck.*rir|gewicht.*aus|versteck.*gewicht)/.test(text)) {
    const uiPatch = {};
    if (/rir.*aus|versteck.*rir/.test(text)) uiPatch.hideRir = true;
    if (/kompakt/.test(text)) uiPatch.compactWorkout = true;
    const hideWeight = /gewicht.*aus|versteck.*gewicht/.test(text) ? true : undefined;
    actions.push({
      id: 'act-ui-cfg',
      kind: 'prefs_update',
      title: 'Oberfläche anpassen',
      summary: 'Aktiviert deine gewünschte UI-Einstellung sofort.',
      payload: { ...(hideWeight !== undefined ? { hideWeight } : {}), ...(Object.keys(uiPatch).length ? { uiConfig: uiPatch } : {}) },
    });
    return {
      reply: 'Ich habe die passende UI-Einstellung vorbereitet — ein Tipp auf „Anwenden“ schaltet sie live um.',
      actions,
    };
  }

  // 5) Quick meal logging shortcut
  if (/quark|skyr|shake|whey|protein/.test(text) && /(log|eintr|füg|gegessen|hatte)/.test(text)) {
    const isShake = /shake|whey/.test(text);
    const meal = isShake
      ? { label: 'Whey Protein Shake (30 g)', kcal: 120, prot: 25, carb: 2, fat: 1, grams: 30 }
      : { label: 'Magerquark / Skyr (250 g)', kcal: 165, prot: 29, carb: 10, fat: 1, grams: 250 };
    actions.push({
      id: `act-meal-${Date.now()}`,
      kind: 'add_nutrition',
      title: `${meal.label} loggen`,
      summary: `${meal.kcal} kcal · ${meal.prot} g Protein · ${meal.carb} g KH · ${meal.fat} g F`,
      payload: meal,
    });
    return {
      reply: `Schnell erfasst: **${meal.label}** (${meal.kcal} kcal, ${meal.prot} g Protein). Tippe auf „Anwenden“, um es direkt für heute zu buchen.`,
      actions,
    };
  }

  // 6) General evidence-based status reply
  const protLogged = ctx.nutritionToday.reduce((a, e) => a + (Number(e.prot) || 0), 0);
  const kcalLogged = ctx.nutritionToday.reduce((a, e) => a + (Number(e.kcal) || 0), 0);
  const tdeeNote = ctx.adaptiveTDEE.ready
    ? `Dein berechneter echter Tagesverbrauch liegt bei ca. **${ctx.adaptiveTDEE.estimatedTdee} kcal/Tag** (${ctx.adaptiveTDEE.confidence}e Sicherheit).`
    : 'Für eine echte TDEE-Schätzung fehlen noch ein paar getrackte Tage.';
  return {
    reply: [
      `Readiness aktuell: **${ctx.readiness.score} (${ctx.readiness.label})**.`,
      `Heute erfasst: **${kcalLogged} / ${curM.kcal} kcal** und **${protLogged} / ${curM.prot} g Protein**.`,
      tdeeNote,
      `Tipp: Sag mir konkret, was ich anpassen soll — z. B. *„Setze Protein auf 195 g“*, *„Deload an“*, *„Pause auf 150 s“* oder *„Logge 250 g Magerquark“*.`,
    ].join('\n\n'),
    actions,
  };
}

r.post('/:id/coach/chat', async (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const message = String(req.body?.message || '').trim().slice(0, 2000);
  if (!message) throw new BadRequest('Nachricht darf nicht leer sein');
  const ctx = buildCoachContextForUser(user);

  const hermesUrl = process.env.HERMES_URL;
  const hermesKey = process.env.HERMES_API_KEY;
  if (hermesUrl && hermesKey) {
    try {
      const compact = {
        readiness: ctx.readiness,
        macros: ctx.user.macros,
        nutritionTodayTotals: ctx.nutritionToday.reduce((a, e) => ({ kcal: a.kcal + e.kcal, prot: a.prot + e.prot }), { kcal: 0, prot: 0 }),
        tdee: ctx.adaptiveTDEE,
        load: ctx.analytics?.load,
        recentRuns: ctx.recentActivities.slice(0, 5),
      };
      const sessionId = String(req.body?.sessionId || `training-app-u${user.id}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 20000);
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
            { role: 'system', content: `Du bist ein evidenzbasierter deutscher Fitness-Coach. Antworte präzise, knapp und direkt. Kontext: ${JSON.stringify(compact)}` },
            { role: 'user', content: message },
          ],
        }),
      });
      clearTimeout(t);
      if (hr.ok) {
        const data = await hr.json();
        const reply = data?.choices?.[0]?.message?.content;
        if (reply) {
          const local = buildLocalCoachReply(message, ctx);
          return res.json({ reply, actions: local.actions, source: 'hermes' });
        }
      }
    } catch { /* fall through cleanly to local coach */ }
  }

  const local = buildLocalCoachReply(message, ctx);
  res.json({ ...local, source: 'local' });
});

export default r;
