import { Router } from 'express';
import {
  db, getDailyCheckin, getDbInfo, getHabitsMap, getLogsGrouped, getPlan, getPRs,
  getRecentWorkoutFeedback, getStreak, getUser, getWeek, listSavedMeals, todayISO,
} from '../db.js';
import { publicUser } from './users.js';
import { listShoesWithMileage } from './activities.js';
import { samplePoints } from '../../shared/gps.js';

const r = Router();

r.get('/:id/state', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const since = new Date(Date.now() - 60 * 86400000).toLocaleDateString('sv-SE');
  const since14 = new Date(Date.now() - 13 * 86400000).toLocaleDateString('sv-SE');
  const today = todayISO();
  const { c: userCount } = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  const proposals = db.prepare(
    "SELECT id, source, kind, title, rationale, payload_json AS payloadJson, status, created_at AS createdAt FROM coach_proposals WHERE user_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 10"
  ).all(user.id).map(p => {
    let payload = {};
    try { payload = JSON.parse(p.payloadJson || '{}'); } catch { payload = {}; }
    return { id: p.id, source: p.source, kind: p.kind, title: p.title, rationale: p.rationale, payload, status: p.status, createdAt: p.createdAt };
  });
  const activities = db.prepare(
    'SELECT id, date, type, workout_type AS workoutType, title, distance_m AS distanceM, duration_s AS durationS, avg_pace_s AS avgPaceS, elev_gain_m AS elevGainM, kcal, shoe_id AS shoeId, rpe, notes, splits_json AS splitsJson, points_json AS pointsJson, ts FROM gps_activities WHERE user_id = ? ORDER BY date DESC, ts DESC LIMIT 30'
  ).all(user.id).map(a => {
    let splits = [];
    let pts = [];
    try { splits = JSON.parse(a.splitsJson || '[]'); } catch { splits = []; }
    try { pts = samplePoints(JSON.parse(a.pointsJson || '[]'), 80); } catch { pts = []; }
    return {
      id: a.id, date: a.date, type: a.type, workoutType: a.workoutType || 'locker', title: a.title,
      distanceM: a.distanceM, distanceKm: Math.round(((Number(a.distanceM) || 0) / 1000) * 100) / 100,
      durationS: a.durationS, avgPaceS: a.avgPaceS, elevGainM: a.elevGainM, kcal: a.kcal,
      shoeId: a.shoeId ?? null, rpe: a.rpe ?? null, notes: a.notes || '', splits, points: pts, ts: a.ts,
    };
  });
  const routes = db.prepare(
    'SELECT id, name, distance_m AS distanceM, points_json AS pointsJson, ts FROM saved_routes WHERE user_id = ? ORDER BY id DESC LIMIT 50'
  ).all(user.id).map(rt => {
    let pts = [];
    try { pts = JSON.parse(rt.pointsJson || '[]'); } catch { pts = []; }
    return {
      id: rt.id, name: rt.name, distanceM: Math.round(Number(rt.distanceM) || 0),
      distanceKm: Math.round(((Number(rt.distanceM) || 0) / 1000) * 100) / 100, points: pts, ts: rt.ts,
    };
  });
  const shoes = listShoesWithMileage(user.id);
  res.json({
    user: publicUser(user),
    canDelete: userCount > 1,
    today,
    plan: getPlan(user.id),
    week: getWeek(user.id),
    logs: getLogsGrouped(user.id),
    weights: db.prepare('SELECT date, kg FROM weights WHERE user_id = ? ORDER BY date DESC LIMIT 90').all(user.id),
    measurements: db.prepare('SELECT date, waist_cm AS waistCm FROM measurements WHERE user_id = ? ORDER BY date DESC LIMIT 90').all(user.id),
    nutritionToday: db.prepare(
      'SELECT id, date, meal_key AS mealKey, label, kcal, prot, carb, fat, grams, source, food_id AS foodId, ts FROM nutrition_logs WHERE user_id = ? AND date = ? ORDER BY ts ASC, id ASC'
    ).all(user.id, today),
    nutritionHistory: db.prepare(
      'SELECT date, SUM(kcal) AS kcal, SUM(prot) AS prot, SUM(carb) AS carb, SUM(fat) AS fat FROM nutrition_logs WHERE user_id = ? AND date >= ? GROUP BY date ORDER BY date ASC'
    ).all(user.id, since14),
    habits: getHabitsMap(user.id, since),
    dailyToday: getDailyCheckin(user.id, today),
    workoutFeedback: getRecentWorkoutFeedback(user.id, 30),
    savedMeals: listSavedMeals(user.id),
    sessions: db.prepare('SELECT * FROM workout_sessions WHERE user_id = ? ORDER BY ts DESC LIMIT 80').all(user.id),
    activities,
    routes,
    shoes,
    proposals,
    hermesConfigured: Boolean(process.env.HERMES_URL && process.env.HERMES_API_KEY),
    streak: getStreak(user.id),
    prs: getPRs(user.id),
    dbInfo: getDbInfo(),
  });
});

export default r;
