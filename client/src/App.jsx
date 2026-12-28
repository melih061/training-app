import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AppStateProvider, useApp } from './state/AppState.jsx';
import { todayPlanEntry } from './util.js';
import { computeAthleteInsight, computeReadiness } from '../../shared/intelligence.js';
import { computeTrophies } from '../../shared/trophies.js';
import { readDailyCheckin, subscribeDailyTrackers } from './local/dailyTrackers.js';
import Header from './components/Header.jsx';
import BottomNav from './components/BottomNav.jsx';
import TimerStrip from './components/TimerStrip.jsx';
import Toast from './components/Toast.jsx';
import CompletionModal from './components/CompletionModal.jsx';
import ProfileSheet from './components/ProfileSheet.jsx';
import RecordLauncherSheet from './components/RecordLauncherSheet.jsx';
import Login from './components/Login.jsx';
import Home from './tabs/Home.jsx';
import Training from './tabs/Training.jsx';
import Progress from './tabs/Progress.jsx';
import Nutrition from './tabs/Nutrition.jsx';
import Science from './tabs/Science.jsx';

const GpsRunModal = lazy(() => import('./components/GpsRunModal.jsx'));
const FoodCameraModal = lazy(() => import('./components/FoodCameraModal.jsx'));
const BarcodeScannerModal = lazy(() => import('./components/BarcodeScannerModal.jsx'));
const CoachDrawer = lazy(() => import('./components/CoachDrawer.jsx'));
const Kelly = lazy(() => import('./tabs/Kelly.jsx'));

const TIMER_KEY = 'ta_workout_timer';
const REST_KEY = 'ta_rest_timer';

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
}

function Shell() {
  const {
    userId, state, loading, toast, auth, bootstrap, showToast,
    addNutritionLog, addActivity, applyProposal, dismissProposal, applyCoachAction,
  } = useApp();
  const [tab, setTab] = useState('Home');
  const [progressSub, setProgressSub] = useState('Kraft');
  const [splitSignal, setSplitSignal] = useState(0);
  const [planSection, setPlanSection] = useState('kraft'); // kraft | laufen
  const [selectedDayId, setSelectedDayId] = useState(null);
  const [expandedExId, setExpandedExId] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [gpsOpen, setGpsOpen] = useState(false);
  const [gpsViewActivity, setGpsViewActivity] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [barcodeOpen, setBarcodeOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [timer, setTimer] = useState(() => readJson(TIMER_KEY, { running: false, start: null, elapsed: 0 }));
  const [rest, setRest] = useState(() => {
    const saved = readJson(REST_KEY, null);
    return saved && saved.endsAt > Date.now() ? saved : null;
  });
  const [restLeft, setRestLeft] = useState(0);
  const [workout, setWorkout] = useState({ active: false, dayId: null, summary: null });
  const [completionModal, setCompletionModal] = useState(null);
  const [resolvedTheme, setResolvedTheme] = useState('dark');
  const [trackerTick, setTrackerTick] = useState(0);

  useEffect(() => subscribeDailyTrackers(() => setTrackerTick(t => t + 1)), []);

  const themePref = state?.user?.prefs?.theme || 'dark';
  const accentTheme = state?.user?.prefs?.uiConfig?.accentTheme === 'neon' ? 'neon' : 'orange';
  useEffect(() => {
    document.documentElement.setAttribute('data-accent', accentTheme);
  }, [accentTheme]);

  useEffect(() => {
    const root = document.documentElement;
    const setMetaTheme = next => {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'light' ? '#F2F2F4' : '#0B0B0D');
    };
    if (themePref === 'auto') {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      const apply = () => {
        const next = mq.matches ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        setMetaTheme(next);
        setResolvedTheme(next);
      };
      apply();
      mq.addEventListener?.('change', apply);
      return () => mq.removeEventListener?.('change', apply);
    }
    const next = themePref === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    setMetaTheme(next);
    setResolvedTheme(next);
  }, [themePref]);

  useEffect(() => {
    if (!workout.active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let sentinel = null;
    let cancelled = false;
    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try { sentinel = await navigator.wakeLock.request('screen'); } catch { /* ignore */ }
    };
    acquire();
    const onVis = () => { if (document.visibilityState === 'visible') acquire(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      sentinel?.release?.().catch(() => {});
    };
  }, [workout.active]);

  useEffect(() => {
    const TABS = ['Home', 'Training', 'Nutrition', 'Progress', 'Kelly'];
    const onKey = e => {
      if (e.key === 'Escape') {
        if (recordOpen) { setRecordOpen(false); return; }
        if (coachOpen) { setCoachOpen(false); return; }
        if (cameraOpen) { setCameraOpen(false); return; }
        if (barcodeOpen) { setBarcodeOpen(false); return; }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || profileOpen || recordOpen || gpsOpen || cameraOpen || barcodeOpen || coachOpen) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < TABS.length) {
        e.preventDefault();
        setTab(TABS[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [profileOpen, recordOpen, gpsOpen, cameraOpen, barcodeOpen, coachOpen]);

  useEffect(() => {
    try { localStorage.setItem(TIMER_KEY, JSON.stringify(timer)); } catch { /* quota */ }
  }, [timer]);

  useEffect(() => {
    try {
      if (rest) localStorage.setItem(REST_KEY, JSON.stringify(rest));
      else localStorage.removeItem(REST_KEY);
    } catch { /* quota */ }
  }, [rest]);

  useEffect(() => {
    if (!rest) { setRestLeft(0); return; }
    const update = () => {
      const left = Math.max(0, Math.ceil((rest.endsAt - Date.now()) / 1000));
      setRestLeft(left);
      if (left <= 0) {
        playRestChime();
        showToast(`Pause beendet — ${rest.label}`, 'ok');
        setRest(null);
      }
    };
    update();
    const iv = setInterval(update, 500);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', update);
    };
  }, [rest, showToast]);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [tab]);

  useEffect(() => {
    if (!state?.plan?.length) return;
    if (!selectedDayId || !state.plan.some(d => d.id === selectedDayId)) {
      setSelectedDayId(state.plan[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.plan, userId]);

  useEffect(() => {
    setTab('Home'); setExpandedExId(null); setEditMode(false);
    setWorkout({ active: false, dayId: null, summary: null });
    setTimerOpen(false);
  }, [userId]);

  const readiness = useMemo(() => {
    if (!state) return null;
    const localCheckin = readDailyCheckin(userId, state.today);
    const dt = state.dailyToday;
    const checkin = dt && (dt.sleepH != null || dt.energy != null || dt.soreness != null)
      ? {
          sleepH: dt.sleepH ?? localCheckin.sleepH,
          energy: dt.energy ?? localCheckin.energy,
          soreness: dt.soreness ?? localCheckin.soreness,
        }
      : localCheckin;
    return computeReadiness({
      analytics: null,
      habits: state.habits,
      nutritionToday: state.nutritionToday,
      macros: state.user?.macros,
      today: state.today,
      checkin,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, userId, trackerTick]);

  const insight = useMemo(() => {
    if (!state) return null;
    return computeAthleteInsight({
      analytics: null,
      plan: state.plan,
      nutritionToday: state.nutritionToday,
      macros: state.user?.macros,
      readiness,
      pendingProposals: state.proposals || [],
    });
  }, [state, readiness]);

  const trophies = useMemo(() => {
    if (!state) return { items: [], unlockedCount: 0, totalCount: 12, nextUp: null };
    return computeTrophies({
      logs: state.logs, sessions: state.sessions, activities: state.activities,
      habits: state.habits, streak: state.streak, prs: state.prs,
      plan: state.plan, week: state.week, dailyToday: state.dailyToday, user: state.user,
    });
  }, [state]);

  if (auth.checked && !auth.user) {
    return <Login profiles={auth.profiles} setupRequired={auth.setupRequired} onSignedIn={bootstrap} />;
  }

  if (loading || !state) {
    return (
      <div className="boot">
        <div className="boot-name">Training</div>
        <div className="boot-sub">Lädt…</div>
      </div>
    );
  }

  // Dual-accent theme tokens (Strava Orange | Neon-Grün)
  const accentVars = accentTheme === 'neon'
    ? resolvedTheme === 'light'
      ? {
          '--acc': '#5F8A00',
          '--acc-btn': '#C8F53B',
          '--acc-ink': '#0A0A0C',
          '--acc-bg': 'rgba(154,210,16,0.16)',
          '--acc-brd': 'rgba(95,138,0,0.34)',
        }
      : {
          '--acc': '#C8F53B',
          '--acc-btn': '#C8F53B',
          '--acc-ink': '#0A0A0C',
          '--acc-bg': 'rgba(200,245,59,0.13)',
          '--acc-brd': 'rgba(200,245,59,0.38)',
        }
    : resolvedTheme === 'light'
      ? {
          '--acc': '#D93D00',
          '--acc-btn': '#D93D00',
          '--acc-ink': '#FFFFFF',
          '--acc-bg': 'rgba(217,61,0,0.10)',
          '--acc-brd': 'rgba(217,61,0,0.30)',
        }
      : {
          '--acc': '#FC4C02',
          '--acc-btn': '#FC4C02',
          '--acc-ink': '#FFFFFF',
          '--acc-bg': 'rgba(252,76,2,0.14)',
          '--acc-brd': 'rgba(252,76,2,0.36)',
        };

  const todayEntry = todayPlanEntry(state.week);
  const todayPlan = todayEntry ? state.plan.find(d => d.id === todayEntry.id) : null;

  function startFreshTimer() {
    setTimer({ running: true, start: Date.now(), elapsed: 0 });
  }

  function startTodayWorkout(dayId) {
    const targetId = dayId || todayPlan?.id || state.plan[0]?.id;
    const day = state.plan.find(d => d.id === targetId);
    if (!day) { setTab('Training'); return; }
    setWorkout({ active: true, dayId: day.id, summary: null });
    setSelectedDayId(day.id);
    setExpandedExId(day.exercises[0]?.id || null);
    setTab('Training');
    if (!timer.running && timer.elapsed === 0) startFreshTimer();
    else if (!timer.running) setTimer(t => ({ ...t, running: true, start: Date.now() - t.elapsed }));
  }

  function startWorkout(dayId) {
    const day = state.plan.find(d => d.id === dayId);
    setWorkout({ active: true, dayId, summary: null });
    if (!expandedExId && day?.exercises.length) setExpandedExId(day.exercises[0].id);
    startFreshTimer();
  }

  function finishWorkout(summary) {
    setWorkout({ active: false, dayId: null, summary });
    setTimer({ running: false, start: null, elapsed: 0 });
    setRest(null);
    setCompletionModal({
      title: 'Stark gemacht',
      subtitle: `${summary.dayName} abgeschlossen`,
      metrics: [
        { label: 'Sätze', value: String(summary.sets) },
        { label: 'Volumen', value: `${Math.round(summary.volume || 0).toLocaleString('de-DE')} kg` },
        { label: 'Dauer', value: `${summary.minutes} Min` },
      ],
      badgeText: summary.rpe ? `RPE ${summary.rpe}/10` : null,
    });
  }

  function viewPlan(dayId) {
    setSelectedDayId(dayId);
    setTab('Training');
  }

  function openProgress(sub = 'Kraft') {
    setProgressSub(sub);
    setTab('Progress');
  }

  function startRest(seconds, label) {
    const defaultRest = state.user?.prefs?.uiConfig?.defaultRestSec;
    const total = Math.max(15, Math.round(seconds || defaultRest || 90));
    setRest({ endsAt: Date.now() + total * 1000, total, label: label || 'Pause' });
  }

  function adjustRest(deltaSec) {
    setRest(prev => {
      if (!prev) return null;
      const nextEnds = prev.endsAt + deltaSec * 1000;
      if (nextEnds <= Date.now()) return null;
      const nextTotal = Math.max(prev.total, Math.ceil((nextEnds - Date.now()) / 1000));
      return { ...prev, endsAt: nextEnds, total: nextTotal };
    });
  }

  const restPct = rest && rest.total > 0 ? Math.min(100, (restLeft / rest.total) * 100) : 0;

  return (
    <div
      id="app"
      className={rest ? 'has-rest' : ''}
      style={accentVars}
    >
      <Header
        tab={tab}
        user={state.user}
        timer={timer}
        timerOpen={timerOpen}
        onToggleTimer={() => setTimerOpen(o => !o)}
        onEditProfile={() => setProfileOpen(true)}
        onOpenKelly={() => setTab('Kelly')}
      />
      <TimerStrip open={timerOpen} timer={timer} setTimer={setTimer} />
      <main>
        {tab === 'Home' && (
          <Home
            onStartToday={startTodayWorkout}
            onViewPlan={viewPlan}
            onOpenProgress={() => setTab('Progress')}
            onOpenHistory={() => openProgress('Verlauf')}
            onOpenNutrition={() => setTab('Nutrition')}
            onEditProfile={() => setProfileOpen(true)}
            onOpenCoach={() => setTab('Kelly')}
            onOpenCamera={() => setCameraOpen(true)}
            onOpenGps={() => { setPlanSection('laufen'); setTab('Training'); }}
            onViewActivity={act => { setGpsViewActivity(act); setGpsOpen(true); }}
            onOpenSplit={() => { setPlanSection('kraft'); setTab('Training'); setSplitSignal(s => s + 1); }}
            onOpenTrophies={() => openProgress('Trophäen')}
            trophiesUnlocked={trophies.unlockedCount}
            trophiesTotal={trophies.totalCount}
            insight={insight}
            readiness={readiness}
          />
        )}
        {tab === 'Training' && (
          <Training
            planSection={planSection} setPlanSection={setPlanSection}
            selectedDayId={selectedDayId} setSelectedDayId={setSelectedDayId}
            expandedExId={expandedExId} setExpandedExId={setExpandedExId}
            editMode={editMode} setEditMode={setEditMode}
            workout={workout} timer={timer}
            startWorkout={startWorkout} finishWorkout={finishWorkout}
            onDismissSummary={() => setWorkout(w => ({ ...w, summary: null }))}
            onStartRest={startRest}
            onStartGps={() => { setGpsViewActivity(null); setGpsOpen(true); }}
            onViewActivity={act => { setGpsViewActivity(act); setGpsOpen(true); }}
            onOpenAnalysis={() => openProgress('Kraft')}
            openSplitSignal={splitSignal}
            theme={resolvedTheme}
          />
        )}
        {tab === 'Progress' && (
          <Progress
            sub={progressSub}
            setSub={setProgressSub}
            trophies={trophies}
            onOpenGpsNew={() => { setGpsViewActivity(null); setGpsOpen(true); }}
            onOpenMapTab={() => { setPlanSection('laufen'); setTab('Training'); }}
            onViewActivity={act => { setGpsViewActivity(act); setGpsOpen(true); }}
          />
        )}
        {tab === 'Nutrition' && (
          <Nutrition
            onOpenCamera={() => setCameraOpen(true)}
            onOpenBarcode={() => setBarcodeOpen(true)}
            onOpenAnalysis={() => openProgress('Analyse')}
          />
        )}
        {tab === 'Science' && <Science />}
        {tab === 'Kelly' && (
          <Suspense fallback={<div className="card card-meta">Kelly wird geladen…</div>}>
            <Kelly
              userId={userId}
              readiness={readiness}
              insight={insight}
              proposals={state.proposals || []}
              hermesConfigured={Boolean(state.hermesConfigured)}
              onApplyProposal={applyProposal}
              onDismissProposal={dismissProposal}
              onApplyAction={applyCoachAction}
            />
          </Suspense>
        )}
      </main>

      {rest && restLeft > 0 && (
        <div className="rest-float-wrap" role="status" aria-live="off">
          <div className="rest-float">
            <div className="rest-info">
              <span className="dot" style={{ background: 'var(--acc)' }} />
              <span className="rest-clock">
                {String(Math.floor(restLeft / 60)).padStart(2, '0')}:{String(restLeft % 60).padStart(2, '0')}
              </span>
              <span className="rest-name">{rest.label}</span>
            </div>
            <div className="rest-acts">
              <button className="rest-btn" onClick={() => adjustRest(-30)} aria-label="30 Sekunden weniger">−30s</button>
              <button className="rest-btn" onClick={() => adjustRest(30)} aria-label="30 Sekunden mehr">+30s</button>
              <button className="rest-btn" onClick={() => setRest(null)} aria-label="Pausen-Timer beenden">✕</button>
            </div>
            <div className="rest-prog" style={{ width: `${restPct}%` }} />
          </div>
        </div>
      )}

      <BottomNav
        active={tab}
        onChange={setTab}
        onOpenRecord={() => setRecordOpen(true)}
      />
      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <RecordLauncherSheet
        open={recordOpen}
        onClose={() => setRecordOpen(false)}
        todayPlan={todayPlan}
        onStartWorkout={() => { setPlanSection('kraft'); startTodayWorkout(todayPlan?.id); }}
        onStartGps={() => { setGpsViewActivity(null); setGpsOpen(true); }}
        onOpenMap={() => { setPlanSection('laufen'); setTab('Training'); }}
        onOpenCamera={() => setCameraOpen(true)}
        onOpenBarcode={() => setBarcodeOpen(true)}
        onOpenCoach={() => setTab('Kelly')}
      />
      {gpsOpen && (
        <Suspense fallback={null}>
          <GpsRunModal
            open={gpsOpen}
            onClose={() => { setGpsOpen(false); setGpsViewActivity(null); }}
            onSave={async act => {
              const saved = await addActivity(act);
              if (saved) {
                setCompletionModal({
                  title: 'Lauf abgeschlossen',
                  subtitle: saved.title || 'Aktivität gespeichert',
                  metrics: [
                    { label: 'Distanz', value: `${saved.distanceKm ?? 0} km` },
                    { label: 'Dauer', value: `${Math.max(1, Math.round((saved.durationS || 0) / 60))} Min` },
                    { label: 'Kalorien', value: `${saved.kcal || 0} kcal` },
                  ],
                });
              }
              return saved;
            }}
            initialActivity={gpsViewActivity}
            shoes={state.shoes || []}
            theme={resolvedTheme}
          />
        </Suspense>
      )}
      {cameraOpen && (
        <Suspense fallback={null}>
          <FoodCameraModal
            open={cameraOpen}
            onClose={() => setCameraOpen(false)}
            userId={userId}
            onLogMeal={addNutritionLog}
            showToast={showToast}
          />
        </Suspense>
      )}
      {barcodeOpen && (
        <Suspense fallback={null}>
          <BarcodeScannerModal
            open={barcodeOpen}
            onClose={() => setBarcodeOpen(false)}
            userId={userId}
            onLogMeal={addNutritionLog}
            showToast={showToast}
          />
        </Suspense>
      )}
      {coachOpen && (
        <Suspense fallback={null}>
          <CoachDrawer
            open={coachOpen}
            onClose={() => setCoachOpen(false)}
            userId={userId}
            readiness={readiness}
            insight={insight}
            proposals={state.proposals || []}
            hermesConfigured={Boolean(state.hermesConfigured)}
            onApplyProposal={applyProposal}
            onDismissProposal={dismissProposal}
            onApplyAction={applyCoachAction}
          />
        </Suspense>
      )}
      <CompletionModal data={completionModal} onClose={() => setCompletionModal(null)} />
      <Toast toast={toast} />
    </div>
  );
}

export default function App() {
  return (
    <AppStateProvider>
      <Shell />
    </AppStateProvider>
  );
}
