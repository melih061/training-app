import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { api } from '../api.js';
import { DE_FULL, dayColorMap, isoOf, planDoneOn, sessionVolume, todayISO, todayPlanEntry } from '../util.js';
import { computeWeightTrend } from '../../../shared/report.js';
import { buildRecentActivitiesFeed, computeAdaptiveTDEE, computeEffectiveMacros } from '../../../shared/intelligence.js';
import {
  readDailyCheckin, readWaterMl, saveDailyCheckin, saveWaterMl, subscribeDailyTrackers,
} from '../local/dailyTrackers.js';
import { QUOTES } from '../data/nutrition.js';
import TopStageHero from '../components/TopStageHero.jsx';
import ActivityCalendarCard from '../components/ActivityCalendarCard.jsx';
import DailyActivityRingsCard from '../components/DailyActivityRingsCard.jsx';
import Sparkline from '../components/Sparkline.jsx';
import RecentActivitiesFeed from '../components/RecentActivitiesFeed.jsx';
import { IconArrowUpRight, IconCamera, IconChevronRight, IconPlay } from '../components/Icons.jsx';

export default function Home({
  onStartToday,
  onViewPlan,
  onOpenProgress,
  onOpenHistory,
  onOpenNutrition,
  onEditProfile,
  onOpenCoach,
  onOpenCamera,
  onOpenGps,
  onViewActivity,
  onOpenSplit,
  onOpenTrophies,
  trophiesUnlocked = 0,
  trophiesTotal = 12,
  insight,
  readiness,
}) {
  const { state, userId, setHabit, saveWeek, addSession, saveDaily, showToast } = useApp();
  const [selectedDow, setSelectedDow] = useState(null);
  const [editWeek, setEditWeek] = useState(false);
  const [draftWeek, setDraftWeek] = useState(null);
  const [cardioMins, setCardioMins] = useState(35);
  const [manualCardioOpen, setManualCardioOpen] = useState(false);
  const [checkinOpen, setCheckinOpen] = useState(false);

  const today = state.today || todayISO();

  const [waterMl, setWaterMl] = useState(() => {
    if (state.dailyToday && (!state.dailyToday.date || state.dailyToday.date === today)) {
      return Math.max(0, Math.min(10000, Math.round(Number(state.dailyToday.waterMl) || 0)));
    }
    return readWaterMl(userId, today);
  });

  const [checkin, setCheckin] = useState(() => {
    if (state.dailyToday && (!state.dailyToday.date || state.dailyToday.date === today)) {
      return {
        sleepH: state.dailyToday.sleepH !== null && state.dailyToday.sleepH !== undefined ? Number(state.dailyToday.sleepH) : null,
        energy: state.dailyToday.energy !== null && state.dailyToday.energy !== undefined ? Number(state.dailyToday.energy) : null,
        soreness: state.dailyToday.soreness !== null && state.dailyToday.soreness !== undefined ? Number(state.dailyToday.soreness) : null,
      };
    }
    return readDailyCheckin(userId, today);
  });

  useEffect(() => {
    if (state.dailyToday && (!state.dailyToday.date || state.dailyToday.date === today)) {
      setWaterMl(Math.max(0, Math.min(10000, Math.round(Number(state.dailyToday.waterMl) || 0))));
      setCheckin({
        sleepH: state.dailyToday.sleepH !== null && state.dailyToday.sleepH !== undefined ? Number(state.dailyToday.sleepH) : null,
        energy: state.dailyToday.energy !== null && state.dailyToday.energy !== undefined ? Number(state.dailyToday.energy) : null,
        soreness: state.dailyToday.soreness !== null && state.dailyToday.soreness !== undefined ? Number(state.dailyToday.soreness) : null,
      });
    } else {
      setWaterMl(readWaterMl(userId, today));
      setCheckin(readDailyCheckin(userId, today));
    }
  }, [state.dailyToday, userId, today]);

  useEffect(() => subscribeDailyTrackers(() => {
    setWaterMl(readWaterMl(userId, today));
    setCheckin(readDailyCheckin(userId, today));
  }), [userId, today]);

  const user = state.user;
  const prefs = user.prefs || {};
  const habitPrefs = prefs.habits || {};
  const hideWeight = Boolean(prefs.hideWeight);
  const macros = user.macros || { kcal: 2200, prot: 165, carb: 240, fat: 65 };

  const HABITS = [
    { id: 'protein', name: 'Protein', sub: `${macros.prot ?? 165} g Ziel` },
    { id: 'water', name: 'Wasser', sub: `${habitPrefs.waterL ?? 3.0} L` },
    { id: 'sleep', name: 'Schlaf', sub: `${habitPrefs.sleepH ?? 7.5} h` },
    { id: 'steps', name: habitPrefs.stepsLabel || 'Bewegung', sub: `${(habitPrefs.steps ?? 8000).toLocaleString('de-DE')} Schritte` },
  ];

  // Current ISO week (Mon .. Sun)
  const now = new Date();
  const monOffset = (now.getDay() + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - monOffset);
  const weekDays = [...state.week]
    .sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7))
    .map(w => {
      const idx = (w.dow + 6) % 7;
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const date = isoOf(d);
      const done = planDoneOn(state.logs, state.plan, state.habits, w, date, state.sessions);
      const planDay = state.plan.find(p => p.id === w.id) || null;
      const shortLabel = planDay ? planDay.abbr : (w.id === 'cardio' ? 'Lauf' : 'Ruhe');
      let dayVol = 0;
      for (const dayMap of Object.values(state.logs || {})) {
        for (const exObj of Object.values(dayMap || {})) {
          const hist = exObj?.history?.find(h => h.date === date);
          if (!hist) continue;
          for (const s of hist.sets || []) {
            if (s.setType === 'warmup') continue;
            dayVol += (Number(s.kg) || 0) * (Number(s.reps) || 0);
          }
        }
      }
      return { ...w, date, dayNum: d.getDate(), planDay, shortLabel, isToday: date === today, done, dayVol };
    });

  const plannedWorkouts = weekDays.filter(w => w.id !== 'rest' && w.id !== 'cardio');
  const completedWorkouts = plannedWorkouts.filter(w => w.done).length;
  const weekPct = plannedWorkouts.length > 0 ? Math.min(100, Math.round((completedWorkouts / plannedWorkouts.length) * 100)) : 0;
  const todayDow = now.getDay();
  const selDay = selectedDow !== null ? weekDays.find(w => w.dow === selectedDow) || null : null;
  const weekVolTons = useMemo(() => weekDays.reduce((a, w) => a + w.dayVol, 0), [weekDays]);

  async function swapDayWithToday(targetDow) {
    if (targetDow === todayDow) return;
    const targetEntry = state.week.find(w => w.dow === targetDow);
    const todayW = state.week.find(w => w.dow === todayDow);
    if (!targetEntry || !todayW) return;
    const nextWeek = state.week.map(w => {
      if (w.dow === todayDow) return { ...w, id: targetEntry.id };
      if (w.dow === targetDow) return { ...w, id: todayW.id };
      return { ...w };
    });
    const ok = await saveWeek(nextWeek);
    if (ok) {
      setSelectedDow(null);
      showToast('Mit heute getauscht', 'ok');
    }
  }

  const todayEntry = todayPlanEntry(state.week);
  const todayPlan = todayEntry ? state.plan.find(d => d.id === todayEntry.id) : null;
  const todayStats = todayPlan ? sessionVolume(state.logs, state.plan, todayPlan.id, today) : { sets: 0, vol: 0 };
  const todayHabits = state.habits[today] || {};
  const habitsDone = HABITS.filter(h => todayHabits[h.id]).length;
  const waterGoalL = Number(habitPrefs.waterL) || 3.0;
  const waterGoalMl = Math.round(waterGoalL * 1000);
  const waterPct = Math.min(100, Math.round((waterMl / Math.max(250, waterGoalMl)) * 100));
  const sleepGoalH = Number(habitPrefs.sleepH) || 7.5;
  const isTrainingDay = Boolean(todayEntry && todayEntry.id !== 'rest');

  // Nutrition today (with optional training-day carb bonus)
  const nutEntries = state.nutritionToday || [];
  const loggedKcal = nutEntries.reduce((a, x) => a + (Number(x.kcal) || 0), 0);
  const loggedProt = nutEntries.reduce((a, x) => a + (Number(x.prot) || 0), 0);
  const effMacros = computeEffectiveMacros({
    macros,
    isTrainingDay,
    trainingDayBonusKcal: prefs.uiConfig?.trainingDayBonusKcal || 0,
  });
  const kcalGoal = effMacros.kcal || 2200;
  const kcalRatio = Math.min(1, loggedKcal / Math.max(1, kcalGoal));
  const kcalPct = Math.round(kcalRatio * 100);

  function bumpWater(deltaMl) {
    const next = saveWaterMl(userId, today, waterMl + deltaMl);
    setWaterMl(next);
    saveDaily(today, { waterMl: next });
    const shouldCheck = next >= Math.round(waterGoalMl * 0.9);
    if (Boolean(todayHabits.water) !== shouldCheck) {
      setHabit(today, 'water', shouldCheck);
    }
  }

  function updateCheckin(patch) {
    const next = saveDailyCheckin(userId, today, patch);
    setCheckin(next);
    saveDaily(today, patch);
    if (patch.sleepH !== undefined && patch.sleepH !== null) {
      const okSleep = Number(patch.sleepH) >= sleepGoalH - 0.5;
      if (Boolean(todayHabits.sleep) !== okSleep) setHabit(today, 'sleep', okSleep);
    }
  }

  // 7-day nutrition & Adaptive TDEE
  const nutHist = state.nutritionHistory || [];
  const avgKcal7 = nutHist.length
    ? Math.round(nutHist.slice(-7).reduce((a, d) => a + (Number(d.kcal) || 0), 0) / Math.min(7, nutHist.length))
    : 0;
  const avgProt7 = nutHist.length
    ? Math.round(nutHist.slice(-7).reduce((a, d) => a + (Number(d.prot) || 0), 0) / Math.min(7, nutHist.length))
    : 0;
  const tdee = useMemo(
    () => computeAdaptiveTDEE({ weights: state.weights || [], nutritionByDay: nutHist, fallbackKcal: kcalGoal }),
    [state.weights, nutHist, kcalGoal]
  );

  // Weight trend
  const weightTrend = computeWeightTrend(state.weights || []);
  const currentKg = weightTrend.current;
  const goalKg = user.goalWeight;
  const remainingKg = (currentKg !== null && goalKg !== null) ? Math.abs(currentKg - goalKg).toFixed(1) : null;
  const sparkData = [...(state.weights || [])].slice(0, 14).reverse().map(w => ({ v: Number(w.kg) }));

  // GPS summary this week
  const weekRunKm = (state.activities || [])
    .filter(a => a.date >= isoOf(monday))
    .reduce((sum, a) => sum + (Number(a.distanceKm) || 0), 0);

  // Unified recent activities feed (strength + GPS runs + manual cardio)
  const recentActivities = useMemo(
    () => buildRecentActivitiesFeed({
      logs: state.logs,
      sessions: state.sessions,
      plan: state.plan,
      activities: state.activities,
      shoes: state.shoes,
      today,
    }),
    [state.logs, state.sessions, state.plan, state.activities, state.shoes, today]
  );

  async function handleSelectRun(item) {
    const raw = item.rawActivity;
    if (!raw || !onViewActivity) return;
    if (raw.id) {
      try {
        const detail = await api.activityDetail(userId, raw.id);
        onViewActivity(detail || raw);
        return;
      } catch { /* fallback to summary */ }
    }
    onViewActivity(raw);
  }

  function handleSelectStrength(item) {
    if (item.inProgress && item.dayId) onViewPlan?.(item.dayId);
    else if (onOpenHistory) onOpenHistory();
    else onOpenProgress?.();
  }

  const colorMap = dayColorMap(state.plan);
  const dayOfYear = Math.floor((Date.now() - new Date(now.getFullYear(), 0, 0)) / 86400000);
  const quote = QUOTES[dayOfYear % QUOTES.length];

  function openWeekEditor() {
    setDraftWeek(state.week.map(w => ({ ...w })));
    setEditWeek(true);
  }

  async function saveWeekDraft() {
    if (draftWeek) await saveWeek(draftWeek);
    setEditWeek(false);
  }

  async function logCardio() {
    const ok = await addSession({ dayId: 'cardio', minutes: Math.max(5, Math.min(300, Number(cardioMins) || 30)) });
    if (ok) {
      await setHabit(today, 'steps', true);
      setManualCardioOpen(false);
    }
  }

  const volLabel = weekVolTons >= 1000
    ? { main: (weekVolTons / 1000).toFixed(1).replace('.', ','), unit: ' t' }
    : weekRunKm > 0
      ? { main: weekRunKm.toFixed(1).replace('.', ','), unit: ' km' }
      : { main: Math.round(weekVolTons).toString(), unit: ' kg' };

  const trendKgVal = weightTrend.avg7d ?? currentKg;

  return (
    <div className="stack">
      {/* 1. Open Atmospheric Top Stage Hero (Readiness + 7-Day Transparent Strip) */}
      <TopStageHero
        readiness={readiness}
        completedWorkouts={completedWorkouts}
        plannedWorkoutsCount={plannedWorkouts.length}
        weekPct={weekPct}
        weekDays={weekDays}
        selectedDow={selectedDow}
        onSelectDow={dow => setSelectedDow(prev => (prev === dow ? null : dow))}
        onOpenTrophies={onOpenTrophies}
        trophiesUnlocked={trophiesUnlocked}
        trophiesTotal={trophiesTotal}
      />

      {/* Selected Day Preview Bar or Inline Week Schedule Editor */}
      {selDay && !editWeek && (
        <section className="card week-preview-bar" style={{ marginTop: 0 }} aria-label="Ausgewählter Tag">
          <div>
            <div className="card-meta" style={{ color: selDay.isToday ? 'var(--acc)' : 'var(--ink-3)', fontWeight: 600 }}>
              {DE_FULL[selDay.dow]} · {selDay.dayNum}.{selDay.date.slice(5, 7)}.{selDay.isToday ? ' · Heute' : ''}
              {selDay.done ? ' · Erledigt' : ''}
            </div>
            <div className="row-title" style={{ marginTop: 2 }}>
              {selDay.planDay ? selDay.planDay.name : selDay.id === 'cardio' ? 'Ausdauer / Lauf' : 'Ruhetag'}
            </div>
            <div className="card-meta" style={{ marginTop: 1 }}>
              {selDay.planDay
                ? `${selDay.planDay.exercises.length} Übungen · ${selDay.planDay.sets} Sätze · ~${selDay.planDay.mins} Min`
                : selDay.id === 'cardio'
                  ? 'Zone 2 oder GPS-Lauf auf der Karte'
                  : 'Erholung schützt Fortschritt & Muskelaufbau'}
            </div>
          </div>
          <div className="week-preview-acts">
            {selDay.planDay ? (
              <>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: 'auto', minHeight: 36, padding: '0 12px', fontSize: 12 }}
                  onClick={() => onStartToday(selDay.planDay.id)}
                >
                  <IconPlay width={12} height={12} aria-hidden="true" />
                  Starten
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ minHeight: 36, padding: '0 12px', fontSize: 12 }}
                  onClick={() => onViewPlan(selDay.planDay.id)}
                >
                  Plan
                </button>
                {!selDay.isToday && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 36, padding: '0 12px', fontSize: 12 }}
                    onClick={() => swapDayWithToday(selDay.dow)}
                  >
                    Auf heute
                  </button>
                )}
              </>
            ) : selDay.id === 'cardio' ? (
              <>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: 'auto', minHeight: 36, padding: '0 12px', fontSize: 12 }}
                  onClick={onOpenGps}
                >
                  <IconPlay width={12} height={12} aria-hidden="true" />
                  Lauf starten
                </button>
                {!selDay.isToday && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ minHeight: 36, padding: '0 12px', fontSize: 12 }}
                    onClick={() => swapDayWithToday(selDay.dow)}
                  >
                    Auf heute
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                className="btn-secondary"
                style={{ minHeight: 36, padding: '0 12px', fontSize: 12 }}
                onClick={openWeekEditor}
              >
                Woche ändern
              </button>
            )}
          </div>
        </section>
      )}

      {editWeek && draftWeek && (
        <section className="card" aria-label="Wochenplan bearbeiten">
          <div className="card-head" style={{ marginBottom: 8 }}>
            <span className="card-title">Wochenplan bearbeiten</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="sec-action" style={{ minHeight: 32, color: 'var(--ink-3)' }} onClick={() => setEditWeek(false)}>Abbrechen</button>
              <button type="button" className="sec-action" style={{ minHeight: 32 }} onClick={saveWeekDraft}>Speichern</button>
            </div>
          </div>
          <div className="list">
            {draftWeek
              .sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7))
              .map(w => (
                <div key={w.dow} className="sched-edit-row">
                  <label className="sched-day-lbl" htmlFor={`dow-${w.dow}`}>{DE_FULL[w.dow]}</label>
                  <select
                    id={`dow-${w.dow}`}
                    className="sched-select"
                    value={w.id}
                    onChange={e => setDraftWeek(prev => prev.map(x => (x.dow === w.dow ? { ...x, id: e.target.value } : x)))}
                  >
                    {state.plan.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    <option value="cardio">{colorMap.cardio.label}</option>
                    <option value="rest">{colorMap.rest.label}</option>
                  </select>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* 2. High-Contrast Dual Anchor Grid: Deep Black Workout vs Inverted White/Ivory Nutrition */}
      <div className="desk-2">
        {/* Block 1: Deep Black Bold Hero Workout Card */}
        <section className="hero-session card-dark-bold" aria-label="Heutiges Training">
          <div className="card-head" style={{ marginBottom: 0 }}>
            <span className="section-lbl">
              {todayPlan ? 'Heute' : todayEntry?.id === 'cardio' ? 'Heute · Ausdauer' : 'Heute · Ruhetag'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {todayPlan && (
                <span className={`pill ${todayStats.sets > 0 ? 'ok' : 'muted'} num`}>
                  {todayStats.sets > 0 ? `${todayStats.sets}/${todayPlan.sets} Sätze` : todayPlan.abbr}
                </span>
              )}
              {todayPlan ? (
                <button
                  type="button"
                  className="circle-arrow-btn"
                  onClick={() => onViewPlan(todayPlan.id)}
                  aria-label="Trainingsplan öffnen"
                >
                  <IconArrowUpRight width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
              ) : todayEntry?.id === 'cardio' ? (
                <button
                  type="button"
                  className="circle-arrow-btn"
                  onClick={() => setManualCardioOpen(o => !o)}
                  aria-expanded={manualCardioOpen}
                  aria-label="Ausdauer manuell eintragen"
                >
                  <IconArrowUpRight width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
              ) : state.plan?.[0] ? (
                <button
                  type="button"
                  className="circle-arrow-btn"
                  onClick={() => onViewPlan(state.plan[0].id)}
                  aria-label="Plan ansehen"
                >
                  <IconArrowUpRight width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {todayPlan ? (
            <>
              <div className="hero-session-title">{todayPlan.name}</div>
              <div className="hero-session-meta">
                <span>{todayPlan.exercises.length} Übungen</span>
                <span className="sep" aria-hidden="true" />
                <span>{todayPlan.sets} Sätze</span>
                <span className="sep" aria-hidden="true" />
                <span>~{todayPlan.mins} Min</span>
              </div>
              <button type="button" className="cta-blaze" onClick={() => onStartToday(todayPlan.id)}>
                <IconPlay width={14} height={14} aria-hidden="true" />
                {todayStats.sets > 0 ? 'Fortsetzen' : 'Training starten'}
              </button>
            </>
          ) : todayEntry?.id === 'cardio' ? (
            <>
              <div className="hero-session-title">Lockere Ausdauer</div>
              <div className="hero-session-meta">
                <span>Zone 2</span>
                <span className="sep" aria-hidden="true" />
                <span>GPS verfügbar</span>
              </div>
              <button type="button" className="cta-blaze" onClick={onOpenGps}>
                <IconPlay width={14} height={14} aria-hidden="true" />
                Lauf starten
              </button>
              {manualCardioOpen && (
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  <input
                    className="field-input"
                    type="number" inputMode="numeric" min="5" max="300"
                    value={cardioMins} onChange={e => setCardioMins(e.target.value)}
                    aria-label="Ausdauer-Minuten"
                    style={{ width: 78, minHeight: 40, textAlign: 'center', padding: '0 8px' }}
                  />
                  <button type="button" className="btn-secondary" style={{ flex: 1, minHeight: 40, fontSize: 12.5 }} onClick={logCardio}>
                    Minuten eintragen
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="hero-session-title">Ruhetag</div>
              <div className="hero-session-meta">
                <span>Erholung schützt Fortschritt</span>
                <span className="sep" aria-hidden="true" />
                <span>{(habitPrefs.steps ?? 8000).toLocaleString('de-DE')} Schritte Ziel</span>
              </div>
              <button
                type="button"
                className="cta-blaze"
                onClick={() => setHabit(today, 'recovery', !todayHabits.recovery)}
                style={todayHabits.recovery ? { background: 'var(--s-2)', color: 'var(--ink-1)', border: '1px solid var(--line-2)', boxShadow: 'none' } : undefined}
              >
                {todayHabits.recovery ? 'Erholung erledigt' : 'Erholung abhaken'}
              </button>
            </>
          )}
        </section>

        {/* Block 2: Inverted Crisp White/Ivory Nutrition Card */}
        <section className="card card-invert fuel-card" aria-label="Ernährung heute" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div className="fuel-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span className="section-lbl">Ernährung heute</span>
                {effMacros.bonusKcal > 0 && (
                  <span className="pill ok num" style={{ fontSize: 10 }}>+{effMacros.bonusKcal} kcal Training</span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                <button type="button" className="scan-btn" onClick={onOpenCamera}>
                  <IconCamera width={14} height={14} strokeWidth={1.9} aria-hidden="true" />
                  Foto
                </button>
                {onOpenNutrition && (
                  <button
                    type="button"
                    className="circle-arrow-btn"
                    onClick={onOpenNutrition}
                    aria-label="Ernährung öffnen"
                  >
                    <IconArrowUpRight width={16} height={16} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="kpi-val" style={{ fontSize: 30, marginTop: 14 }}>
              {loggedKcal.toLocaleString('de-DE')}
              <span> / {kcalGoal.toLocaleString('de-DE')} kcal</span>
            </div>
            <div className="fuel-stats" style={{ marginTop: 6 }}>
              {loggedProt} g <span className="muted">Protein</span>
              <span className="div">·</span>
              <span className="muted num">{kcalPct} %</span>
            </div>
          </div>

          <div className="flat-bar" style={{ marginTop: 0 }} role="progressbar" aria-valuenow={kcalPct} aria-valuemin={0} aria-valuemax={100} aria-label="Kalorienfortschritt">
            <div className="flat-bar-fill" style={{ width: `${kcalPct}%` }} />
          </div>
        </section>
      </div>

      {/* 3. Transparent / Open Section: Coach Insight + Tages-Basics + Mini Weight/TDEE Strip */}
      <section className="block-transparent" aria-label="Coach und Tages-Basics">
        {/* Compact Coach Insight Row (clickable, no heavy card chrome) */}
        <button
          type="button"
          className="intel-card"
          style={{
            background: 'transparent',
            border: 'none',
            borderBottom: '1px solid var(--line)',
            borderRadius: 0,
            padding: '6px 2px 14px',
            boxShadow: 'none',
          }}
          onClick={onOpenCoach}
          aria-label="Coach öffnen"
        >
          <div className="card-head" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="section-lbl">
                {insight?.priority === 'proposal' ? 'Vorschlag' : 'Coach'}
              </span>
              <span className="pill muted num">
                {readiness?.score ?? 80} · {readiness?.label || 'Bereit'}
              </span>
            </div>
            <span className="intel-more">
              Details
              <IconChevronRight width={13} height={13} strokeWidth={2.2} aria-hidden="true" />
            </span>
          </div>
          <p className="intel-text">
            {insight?.headline || `Readiness ${readiness?.score ?? 80} · Bereit für die nächste Einheit.`}
          </p>
        </button>

        {/* Tages-Basics (4 Habit Tiles + Live Water Counter + Check-in) */}
        <div style={{ paddingTop: 14 }}>
          <div className="card-head" style={{ marginBottom: 10 }}>
            <span className="section-lbl">Tages-Basics ({habitsDone}/{HABITS.length})</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                className="sec-action"
                style={{ minHeight: 28, fontSize: 12 }}
                onClick={() => setCheckinOpen(o => !o)}
                aria-expanded={checkinOpen}
              >
                {checkinOpen ? 'Fertig' : 'Check-in'}
              </button>
              <button type="button" className="sec-action" style={{ minHeight: 28, fontSize: 12 }} onClick={onEditProfile}>
                Ziele
              </button>
            </div>
          </div>

          <div className="home-habits-grid">
            {HABITS.map(h => {
              const on = !!todayHabits[h.id];
              return (
                <button
                  key={h.id}
                  type="button"
                  className={`home-habit-tile${on ? ' on' : ''}`}
                  onClick={() => setHabit(today, h.id, !on)}
                  aria-pressed={on}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="row-title">{h.name}</div>
                    <div className="row-sub num">{h.sub}</div>
                  </div>
                  <span className="chk" aria-hidden="true">{on ? '✓' : ''}</span>
                </button>
              );
            })}
          </div>

          {/* Live Water Counter (-250 / +250 / +500 ml) */}
          <div className="water-bar-box">
            <div className="card-head" style={{ marginBottom: 4 }}>
              <span className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 600 }}>
                Wasser · <span className="num">{(waterMl / 1000).toFixed(2).replace('.', ',')} / {waterGoalL.toFixed(1).replace('.', ',')} L</span>
              </span>
              <span className="card-meta num">{waterPct} %</span>
            </div>
            <div className="flat-bar" style={{ marginTop: 0, marginBottom: 8 }}>
              <div className="flat-bar-fill" style={{ width: `${waterPct}%` }} />
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="helper-pill" style={{ minHeight: 30, fontSize: 11.5 }} onClick={() => bumpWater(-250)} disabled={waterMl <= 0} aria-label="250 ml abziehen">−250 ml</button>
              <button type="button" className="helper-pill" style={{ minHeight: 30, fontSize: 11.5, flex: 1, justifyContent: 'center' }} onClick={() => bumpWater(250)}>+250 ml</button>
              <button type="button" className="helper-pill on" style={{ minHeight: 30, fontSize: 11.5, flex: 1, justifyContent: 'center' }} onClick={() => bumpWater(500)}>+500 ml</button>
            </div>
          </div>

          {/* Compact Daily Check-in summary or editor */}
          {checkinOpen ? (
            <div className="checkin-grid">
              <div className="checkin-row">
                <span className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 500 }}>Schlaf (Std.)</span>
                <div className="split-stepper-ctrl">
                  <button
                    type="button"
                    className="rest-btn"
                    style={{ minWidth: 32, minHeight: 30 }}
                    onClick={() => updateCheckin({ sleepH: Math.max(3, Math.round(((checkin.sleepH ?? sleepGoalH) - 0.5) * 10) / 10) })}
                    aria-label="Schlaf verringern"
                  >
                    −
                  </button>
                  <span className="num" style={{ minWidth: 42, textAlign: 'center', fontWeight: 600 }}>
                    {(checkin.sleepH ?? sleepGoalH).toFixed(1).replace('.', ',')} h
                  </span>
                  <button
                    type="button"
                    className="rest-btn"
                    style={{ minWidth: 32, minHeight: 30 }}
                    onClick={() => updateCheckin({ sleepH: Math.min(12, Math.round(((checkin.sleepH ?? sleepGoalH) + 0.5) * 10) / 10) })}
                    aria-label="Schlaf erhöhen"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="checkin-row">
                <span className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 500 }}>Energie</span>
                <div className="mini-seg" role="group" aria-label="Energie 1 bis 5">
                  {[1, 2, 3, 4, 5].map(v => (
                    <button key={v} type="button" className={checkin.energy === v ? 'acc on' : ''} style={{ minHeight: 28, padding: '0 8px', fontSize: 11.5 }} onClick={() => updateCheckin({ energy: v })}>{v}</button>
                  ))}
                </div>
              </div>
              <div className="checkin-row">
                <span className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 500 }}>Muskelkater</span>
                <div className="mini-seg" role="group" aria-label="Muskelkater 1 bis 5">
                  {[1, 2, 3, 4, 5].map(v => (
                    <button key={v} type="button" className={checkin.soreness === v ? 'acc on' : ''} style={{ minHeight: 28, padding: '0 8px', fontSize: 11.5 }} onClick={() => updateCheckin({ soreness: v })}>{v}</button>
                  ))}
                </div>
              </div>
            </div>
          ) : (checkin.sleepH !== null || checkin.energy !== null || checkin.soreness !== null) && (
            <button type="button" className="checkin-summary" onClick={() => setCheckinOpen(true)}>
              <span className="card-meta num">
                Check-in:
                {checkin.sleepH !== null ? ` ${checkin.sleepH} h Schlaf` : ''}
                {checkin.energy !== null ? ` · Energie ${checkin.energy}/5` : ''}
                {checkin.soreness !== null ? ` · Kater ${checkin.soreness}/5` : ''}
              </span>
            </button>
          )}
        </div>

        {/* Compact Transparent Weight / TDEE / Week-Plan Summary Strip */}
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
              <div>
                <div className="kpi-lbl">{weekVolTons > 0 || weekRunKm === 0 ? 'Wochenvolumen' : 'Wochendistanz'}</div>
                <div className="kpi-val" style={{ fontSize: 18 }}>
                  {volLabel.main}<span>{volLabel.unit}</span>
                </div>
              </div>
              <div>
                <div className="kpi-lbl">TDEE Est.</div>
                <div className="kpi-val" style={{ fontSize: 18 }}>
                  {tdee.estimatedTdee}<span> kcal</span>
                </div>
              </div>
              {avgKcal7 > 0 && (
                <div>
                  <div className="kpi-lbl">Ø 7T</div>
                  <div className="kpi-val" style={{ fontSize: 18 }}>
                    {avgKcal7}<span> kcal{avgProt7 ? ` · ${avgProt7}g P` : ''}</span>
                  </div>
                </div>
              )}
              {!hideWeight && (
                <div>
                  <div className="kpi-lbl">Trendgewicht</div>
                  <div className="kpi-val" style={{ fontSize: 18 }}>
                    {trendKgVal !== null ? trendKgVal : '—'}
                    {trendKgVal !== null && <span> kg</span>}
                  </div>
                  {remainingKg !== null && (
                    <div className="card-meta" style={{ marginTop: 2 }}>
                      {Number(remainingKg) < 0.2 ? 'Zielgewicht erreicht' : `noch ${remainingKg} kg bis ${goalKg} kg`}
                    </div>
                  )}
                </div>
              )}
            </div>

            {!hideWeight && sparkData.length >= 2 && (
              <div style={{ width: 108, flexShrink: 0 }}>
                <Sparkline data={sparkData} color="var(--acc)" />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="card-meta">
              Serie: <span className="num" style={{ color: 'var(--ink-2)', fontWeight: 600 }}>
                {state.streak?.weeks > 0 ? `${state.streak.weeks} Wo.` : `${state.streak?.count ?? 0} T.`}
              </span>
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {onOpenSplit && (
                <button type="button" className="sec-action" style={{ minHeight: 28, fontSize: 12 }} onClick={onOpenSplit}>
                  Split
                </button>
              )}
              <button type="button" className="sec-action" style={{ minHeight: 28, fontSize: 12 }} onClick={openWeekEditor}>
                Wochenplan bearbeiten
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="editorial-kicker"><span>Übersicht &amp; Aktivität</span></div>

      {/* 4. Mein Kalender + 3-Month Dot-Matrix Activity Calendar Toggle */}
      <ActivityCalendarCard
        userId={userId}
        plan={state.plan}
        week={state.week}
        logs={state.logs}
        sessions={state.sessions}
        activities={state.activities}
        habits={state.habits}
        today={today}
        onStartWorkout={onStartToday}
        onViewPlan={onViewPlan}
      />

      {/* 5. Daily Activity Rings (Sätze/Basics, Kalorien, Wasser) */}
      <DailyActivityRingsCard
        activityCurrent={todayPlan ? todayStats.sets : habitsDone}
        activityGoal={todayPlan ? Math.max(1, todayPlan.sets) : HABITS.length}
        activityLabel={todayPlan ? 'Sätze' : 'Basics'}
        kcalCurrent={loggedKcal}
        kcalGoal={kcalGoal}
        waterL={waterMl / 1000}
        waterGoalL={waterGoalL}
        onSeeAll={onOpenProgress}
      />

      {/* 6. Unified Progress Feed: 3 latest activities with sharp mini graphics + expand toggle */}
      <RecentActivitiesFeed
        items={recentActivities}
        onSelectRun={handleSelectRun}
        onSelectStrength={handleSelectStrength}
        onOpenHistory={onOpenHistory || onOpenProgress}
        onStartToday={() => onStartToday(todayPlan?.id)}
      />

      {/* 6. Full Stats Button + Daily Quote Footer */}
      <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={onOpenProgress}>
        Alle Statistiken &amp; Analysen ansehen
      </button>

      <p className="disclaimer">„{quote.text}“</p>
    </div>
  );
}
