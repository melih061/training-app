/* GPS running / cardio activities, saved routes, and running shoes (gear) API. */

import { Router } from 'express';
import { db, getUser, todayISO, tx } from '../db.js';
import { BadRequest, validateGpsActivity, validateRoute, validateShoe } from '../../shared/validate.js';
import { computeRouteStats, samplePoints } from '../../shared/gps.js';

const r = Router();

const safeJson = (s, fb) => {
  try { return JSON.parse(s || 'null') ?? fb; } catch { return fb; }
};

export function listShoesWithMileage(userId) {
  const shoes = db.prepare('SELECT * FROM shoes WHERE user_id = ? ORDER BY retired ASC, is_default DESC, id DESC').all(userId);
  const mileageRows = db.prepare(
    'SELECT shoe_id, COALESCE(SUM(distance_m), 0) AS m FROM gps_activities WHERE user_id = ? AND shoe_id IS NOT NULL GROUP BY shoe_id'
  ).all(userId);
  const byShoe = new Map(mileageRows.map(x => [x.shoe_id, Number(x.m) / 1000]));
  return shoes.map(s => {
    const loggedKm = Math.round((byShoe.get(s.id) || 0) * 10) / 10;
    const initialKm = Math.round((Number(s.initial_km) || 0) * 10) / 10;
    const totalKm = Math.round((initialKm + loggedKm) * 10) / 10;
    const maxKm = Math.round(Number(s.max_km) || 600);
    return {
      id: s.id,
      name: s.name,
      brand: s.brand || '',
      maxKm,
      initialKm,
      loggedKm,
      totalKm,
      pctUsed: Math.min(100, Math.round((totalKm / Math.max(1, maxKm)) * 100)),
      isDefault: Boolean(s.is_default),
      retired: Boolean(s.retired),
      ts: s.ts,
    };
  });
}

const formatSummary = (row, includeSample = false) => {
  const out = {
    id: row.id,
    date: row.date,
    type: row.type,
    workoutType: row.workout_type || 'locker',
    title: row.title,
    distanceM: Math.round(Number(row.distance_m) || 0),
    distanceKm: Math.round(((Number(row.distance_m) || 0) / 1000) * 100) / 100,
    durationS: Number(row.duration_s) || 0,
    avgPaceS: row.avg_pace_s !== null ? Math.round(Number(row.avg_pace_s)) : null,
    elevGainM: Math.round(Number(row.elev_gain_m) || 0),
    kcal: Number(row.kcal) || 0,
    shoeId: row.shoe_id ?? null,
    rpe: row.rpe ?? null,
    notes: row.notes || '',
    splits: safeJson(row.splits_json, []),
    ts: row.ts,
  };
  if (includeSample) {
    out.points = samplePoints(safeJson(row.points_json, []), 80);
  }
  return out;
};

const formatDetail = row => ({
  ...formatSummary(row, false),
  points: safeJson(row.points_json, []),
});

const formatRoute = row => ({
  id: row.id,
  name: row.name,
  distanceM: Math.round(Number(row.distance_m) || 0),
  distanceKm: Math.round(((Number(row.distance_m) || 0) / 1000) * 100) / 100,
  points: safeJson(row.points_json, []),
  ts: row.ts,
});

/* ── Activities ────────────────────────────────────────────────────────── */

r.get('/:id/activities', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const includePoints = req.query.includePoints === '1';
  const rows = db.prepare(
    'SELECT * FROM gps_activities WHERE user_id = ? ORDER BY date DESC, ts DESC LIMIT 100'
  ).all(user.id);
  res.json(rows.map(row => (includePoints ? formatDetail(row) : formatSummary(row, true))));
});

r.get('/:id/activities/:activityId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const aid = Number(req.params.activityId);
  if (!Number.isInteger(aid) || aid <= 0) throw new BadRequest('Ungültige Aktivitäts-ID');
  const row = db.prepare('SELECT * FROM gps_activities WHERE id = ? AND user_id = ?').get(aid, user.id);
  if (!row) return res.status(404).json({ error: 'Aktivität nicht gefunden' });
  res.json(formatDetail(row));
});

r.post('/:id/activities', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const input = validateGpsActivity(req.body, todayISO());

  // Validate shoe ownership if provided
  let shoeId = input.shoeId;
  if (shoeId !== null) {
    const ownShoe = db.prepare('SELECT id FROM shoes WHERE id = ? AND user_id = ?').get(shoeId, user.id);
    if (!ownShoe) shoeId = null;
  }

  const latestWeight = db.prepare(
    'SELECT kg FROM weights WHERE user_id = ? ORDER BY date DESC LIMIT 1'
  ).get(user.id)?.kg ?? user.start_weight ?? 85;

  const stats = computeRouteStats(input.points, {
    weightKg: latestWeight,
    durationS: input.durationS,
  });

  const finalDistanceM = stats.distanceM > 0 ? stats.distanceM : input.distanceM;
  const finalDurationS = stats.durationS > 0 ? stats.durationS : input.durationS;
  const finalAvgPaceS = finalDistanceM >= 50 && finalDurationS > 0
    ? Math.round(finalDurationS / (finalDistanceM / 1000))
    : null;
  const finalKcal = stats.kcal > 0
    ? stats.kcal
    : Math.round((finalDistanceM / 1000) * Number(latestWeight) * 1.036);

  const { lastInsertRowid } = db.prepare(`
    INSERT INTO gps_activities (user_id, date, type, workout_type, title, distance_m, duration_s, avg_pace_s, elev_gain_m, kcal, shoe_id, rpe, notes, points_json, splits_json, ts)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    user.id, input.date, input.type, input.workoutType, input.title, finalDistanceM, finalDurationS,
    finalAvgPaceS, stats.elevGainM, finalKcal, shoeId, input.rpe, input.notes,
    JSON.stringify(stats.points), JSON.stringify(stats.splits), Date.now()
  );

  if (finalDurationS >= 600) {
    db.prepare(
      'INSERT INTO workout_sessions (user_id, date, day_id, sets, planned, completed, volume, minutes, ts) VALUES (?, ?, ?, 0, 0, 1, 0, ?, ?)'
    ).run(user.id, input.date, 'cardio', Math.max(1, Math.round(finalDurationS / 60)), Date.now());
  }
  if (finalDistanceM >= 3000) {
    db.prepare(`INSERT INTO habits (user_id, date, key, value) VALUES (?, ?, 'steps', 1)
                ON CONFLICT(user_id, date, key) DO UPDATE SET value = 1`).run(user.id, input.date);
  }

  const created = db.prepare('SELECT * FROM gps_activities WHERE id = ?').get(lastInsertRowid);
  res.status(201).json(formatDetail(created));
});

r.delete('/:id/activities/:activityId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const aid = Number(req.params.activityId);
  if (!Number.isInteger(aid) || aid <= 0) throw new BadRequest('Ungültige Aktivitäts-ID');
  const info = db.prepare('DELETE FROM gps_activities WHERE id = ? AND user_id = ?').run(aid, user.id);
  if (!info.changes) return res.status(404).json({ error: 'Aktivität nicht gefunden' });
  res.json({ ok: true, deleted: aid });
});

/* ── Saved Map Routes ──────────────────────────────────────────────────── */

r.get('/:id/routes', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const rows = db.prepare('SELECT * FROM saved_routes WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(user.id);
  res.json(rows.map(formatRoute));
});

r.post('/:id/routes', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const input = validateRoute(req.body);
  const stats = computeRouteStats(input.points);
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO saved_routes (user_id, name, distance_m, points_json, ts) VALUES (?, ?, ?, ?, ?)'
  ).run(user.id, input.name, stats.distanceM, JSON.stringify(stats.points), Date.now());
  const row = db.prepare('SELECT * FROM saved_routes WHERE id = ?').get(lastInsertRowid);
  res.status(201).json(formatRoute(row));
});

r.delete('/:id/routes/:routeId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const rid = Number(req.params.routeId);
  if (!Number.isInteger(rid) || rid <= 0) throw new BadRequest('Ungültige Routen-ID');
  const info = db.prepare('DELETE FROM saved_routes WHERE id = ? AND user_id = ?').run(rid, user.id);
  if (!info.changes) return res.status(404).json({ error: 'Route nicht gefunden' });
  res.json({ ok: true, deleted: rid });
});

/* ── Running Shoes (Gear Tracker) ──────────────────────────────────────── */

r.get('/:id/shoes', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  res.json(listShoesWithMileage(user.id));
});

r.post('/:id/shoes', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const input = validateShoe(req.body);
  const id = tx(() => {
    const existingCount = db.prepare('SELECT COUNT(*) AS c FROM shoes WHERE user_id = ?').get(user.id).c;
    const makeDefault = input.isDefault || existingCount === 0;
    if (makeDefault) db.prepare('UPDATE shoes SET is_default = 0 WHERE user_id = ?').run(user.id);
    const { lastInsertRowid } = db.prepare(
      'INSERT INTO shoes (user_id, name, brand, max_km, initial_km, is_default, retired, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(user.id, input.name, input.brand, input.maxKm, input.initialKm, makeDefault ? 1 : 0, input.retired ? 1 : 0, Date.now());
    return Number(lastInsertRowid);
  });
  const list = listShoesWithMileage(user.id);
  res.status(201).json(list.find(s => s.id === id));
});

r.patch('/:id/shoes/:shoeId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const sid = Number(req.params.shoeId);
  if (!Number.isInteger(sid) || sid <= 0) throw new BadRequest('Ungültige Schuh-ID');
  const existing = db.prepare('SELECT * FROM shoes WHERE id = ? AND user_id = ?').get(sid, user.id);
  if (!existing) return res.status(404).json({ error: 'Schuh nicht gefunden' });

  tx(() => {
    const merged = validateShoe({
      name: req.body?.name ?? existing.name,
      brand: req.body?.brand ?? existing.brand,
      maxKm: req.body?.maxKm ?? existing.max_km,
      initialKm: req.body?.initialKm ?? existing.initial_km,
      isDefault: req.body?.isDefault !== undefined ? req.body.isDefault : Boolean(existing.is_default),
      retired: req.body?.retired !== undefined ? req.body.retired : Boolean(existing.retired),
    });
    if (merged.isDefault) db.prepare('UPDATE shoes SET is_default = 0 WHERE user_id = ?').run(user.id);
    db.prepare(
      'UPDATE shoes SET name = ?, brand = ?, max_km = ?, initial_km = ?, is_default = ?, retired = ? WHERE id = ? AND user_id = ?'
    ).run(merged.name, merged.brand, merged.maxKm, merged.initialKm, merged.isDefault ? 1 : 0, merged.retired ? 1 : 0, sid, user.id);
  });
  res.json(listShoesWithMileage(user.id));
});

r.delete('/:id/shoes/:shoeId', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const sid = Number(req.params.shoeId);
  if (!Number.isInteger(sid) || sid <= 0) throw new BadRequest('Ungültige Schuh-ID');
  db.prepare('UPDATE gps_activities SET shoe_id = NULL WHERE user_id = ? AND shoe_id = ?').run(user.id, sid);
  const info = db.prepare('DELETE FROM shoes WHERE id = ? AND user_id = ?').run(sid, user.id);
  if (!info.changes) return res.status(404).json({ error: 'Schuh nicht gefunden' });
  res.json({ ok: true, deleted: sid });
});

export default r;
