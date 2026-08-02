import { useEffect, useRef, useState } from 'react';
import { AppStateProvider, useApp } from './state/AppState.jsx';
import { hexToRgba } from './util.js';
import Header from './components/Header.jsx';
import BottomNav from './components/BottomNav.jsx';
import TimerStrip from './components/TimerStrip.jsx';
import Toast from './components/Toast.jsx';
import ProfileSheet from './components/ProfileSheet.jsx';
import Login from './components/Login.jsx';
import Home from './tabs/Home.jsx';
import Training from './tabs/Training.jsx';
import Progress from './tabs/Progress.jsx';
import Nutrition from './tabs/Nutrition.jsx';
import Science from './tabs/Science.jsx';

function Shell() {
  const { userId, state, loading, toast, auth, bootstrap } = useApp();
  const [tab, setTab] = useState('Home');
  const [selectedDayId, setSelectedDayId] = useState(null);
  const [expandedExId, setExpandedExId] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [timer, setTimer] = useState({ running: false, start: null, elapsed: 0 });
  const [workout, setWorkout] = useState({ active: false, dayId: null, summary: null });
  const mainRef = useRef(null);

  // each tab is its own page — without this you land mid-scroll in the new one
  useEffect(() => { mainRef.current?.scrollTo({ top: 0 }); }, [tab]);

  useEffect(() => {
    if (!state?.plan?.length) return;
    if (!selectedDayId || !state.plan.some(d => d.id === selectedDayId)) {
      setSelectedDayId(state.plan[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.plan, userId]);

  useEffect(() => {
    // switching profiles: drop transient UI state tied to the previous user
    setTab('Home'); setExpandedExId(null); setEditMode(false);
    setWorkout({ active: false, dayId: null, summary: null });
    setTimerOpen(false); setTimer({ running: false, start: null, elapsed: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // not signed in: the login screen replaces the whole app, so no data view
  // can render before the server has confirmed who this is
  if (auth.checked && !auth.user) {
    return <Login profiles={auth.profiles} setupRequired={auth.setupRequired} onSignedIn={bootstrap} />;
  }

  if (loading || !state) {
    return (
      <div className="boot">
        <div className="boot-name">TRAINING</div>
        <div className="boot-sub">Lädt…</div>
      </div>
    );
  }

  const accent = state.user.color || '#C8FF00';

  function openTimer() {
    setTimerOpen(true);
    setTimer(t => (t.running ? t : { ...t, running: true, start: Date.now() - t.elapsed }));
  }

  function startTodayWorkout(dayId) {
    const day = state.plan.find(d => d.id === dayId);
    setWorkout({ active: true, dayId, summary: null });
    setSelectedDayId(dayId);
    setExpandedExId(day?.exercises[0]?.id || null);
    setTab('Training');
    openTimer();
  }

  function startWorkout(dayId) {
    const day = state.plan.find(d => d.id === dayId);
    setWorkout({ active: true, dayId, summary: null });
    if (!expandedExId && day?.exercises.length) setExpandedExId(day.exercises[0].id);
    openTimer();
  }

  function finishWorkout(summary) {
    setWorkout({ active: false, dayId: null, summary });
    setTimer(t => ({ running: false, start: null, elapsed: t.running ? Date.now() - t.start : t.elapsed }));
  }

  function viewPlan(dayId) {
    setSelectedDayId(dayId);
    setTab('Training');
  }

  return (
    <div id="app" style={{ '--acc': accent, '--acc-bg': hexToRgba(accent, 0.10), '--acc-brd': hexToRgba(accent, 0.26) }}>
      <Header user={state.user} streak={state.streak} onToggleTimer={() => setTimerOpen(o => !o)}
        onEditProfile={() => setProfileOpen(true)} />
      <TimerStrip open={timerOpen} streak={state.streak.count}
        exerciseCount={state.plan.find(d => d.id === selectedDayId)?.exercises.length || 0}
        timer={timer} setTimer={setTimer} />
      <main ref={mainRef}>
        {tab === 'Home' && <Home onStartToday={startTodayWorkout} onViewPlan={viewPlan} />}
        {tab === 'Training' && (
          <Training
            selectedDayId={selectedDayId} setSelectedDayId={setSelectedDayId}
            expandedExId={expandedExId} setExpandedExId={setExpandedExId}
            editMode={editMode} setEditMode={setEditMode}
            workout={workout} timer={timer}
            startWorkout={startWorkout} finishWorkout={finishWorkout}
          />
        )}
        {tab === 'Progress' && <Progress />}
        {tab === 'Nutrition' && <Nutrition />}
        {tab === 'Science' && <Science />}
      </main>
      <BottomNav active={tab} onChange={setTab} />
      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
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
