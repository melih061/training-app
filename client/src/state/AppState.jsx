import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, IS_LOCAL, onOutboxChange } from '../api.js';

const todayISO = () => new Date().toLocaleDateString('sv-SE');

const Ctx = createContext(null);

function bumpLocalStreak(streak, dateISO) {
  const dayMs = 86400000;
  const toDay = iso => Math.floor(new Date(iso + 'T12:00:00').getTime() / dayMs);
  if (streak.last === dateISO) return streak;
  const yestOfDate = toDay(dateISO) - 1;
  const wasYesterday = streak.last && toDay(streak.last) === yestOfDate;
  return { count: wasYesterday ? streak.count + 1 : 1, last: dateISO, total: (streak.total || 0) + (streak.last === dateISO ? 0 : 1) };
}

export function AppStateProvider({ children }) {
  const [users, setUsers] = useState(null);
  /* The signed-in profile comes from the session cookie, not from
     localStorage — the client no longer gets to choose which profile it is. */
  const [userId, setUserId] = useState(null);
  const [auth, setAuth] = useState({ checked: false, user: null, setupRequired: false, profiles: [] });
  const [state, setState] = useState(null); // bootstrap payload for current user
  const [loading, setLoading] = useState(true);
  const [toast, setToastMsg] = useState(null);
  const [pending, setPending] = useState(0);   // writes waiting in the outbox
  const [online, setOnline] = useState(() => navigator.onLine);
  const toastTimer = useRef(null);

  useEffect(() => onOutboxChange(setPending), []);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const showToast = useCallback((msg, type = '') => {
    clearTimeout(toastTimer.current);
    setToastMsg({ msg, type });
    toastTimer.current = setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const onError = useCallback(e => showToast(e.message || 'Fehler', 'err'), [showToast]);

  const loadState = useCallback(async id => {
    const s = await api.state(id);
    setState(s);
    return s;
  }, []);

  /* Boot: ask the server who we are, then load that profile. Runs again after
     a sign-in or sign-out. */
  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const me = await api.me();
      setAuth({ checked: true, user: me.user, setupRequired: me.setupRequired, profiles: me.profiles ?? [] });
      if (me.user) {
        setUserId(me.user.id);
        // no accounts in the static build, so all local profiles are listed
        setUsers(IS_LOCAL ? await api.users() : [me.user]);
        await loadState(me.user.id);
      } else {
        setUserId(null); setUsers(null); setState(null);
      }
    } catch (e) {
      if (!e.unauthorized) onError(e);
      setAuth(a => ({ ...a, checked: true, user: null }));
    } finally {
      setLoading(false);
    }
  }, [loadState, onError]);

  useEffect(() => { bootstrap(); }, [bootstrap]);

  /* Static build only: profiles are not accounts, so switching is just a
     pointer change on this device. */
  const switchUser = useCallback(async id => {
    setLoading(true);
    try {
      await api.switchUser(id);
      setUserId(id);
      await loadState(id);
      setAuth(a => ({ ...a, user: (users ?? []).find(u => u.id === id) ?? a.user }));
    } catch (e) { onError(e); } finally { setLoading(false); }
  }, [users, loadState, onError]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* signing out locally regardless */ }
    localStorage.removeItem('ta_outbox');
    setState(null); setUserId(null); setUsers(null);
    setAuth({ checked: true, user: null, setupRequired: false, profiles: [] });
  }, []);

  /* A new profile is a new account, so it needs its own password. The current
     session is not moved to it — you sign in as that profile to use it. */
  const createUser = useCallback(async (name, color, password) => {
    try {
      const u = await api.createUser(name, color, password);
      if (IS_LOCAL) { setUsers(await api.users()); await switchUser(u.id); }
      showToast(IS_LOCAL ? `Profil „${u.name}" angelegt` : `Profil „${u.name}" angelegt — mit diesem Namen anmelden`, 'ok');
      return u;
    } catch (e) { onError(e); return null; }
  }, [onError, showToast]);

  const refresh = useCallback(async () => { if (userId) await loadState(userId); }, [userId, loadState]);

  /* `state.today` is baked in at bootstrap. Left open overnight the client would
     keep writing to yesterday while the server logged to today. */
  useEffect(() => {
    if (!state?.today) return;
    const check = () => {
      if (document.visibilityState === 'hidden') return;
      if (new Date().toLocaleDateString('sv-SE') !== state.today) refresh();
    };
    const iv = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', check); };
  }, [state?.today, refresh]);

  /* ── mutations: optimistic where cheap, then reconcile ── */

  const logSet = useCallback(async (dayId, exerciseId, kg, reps) => {
    setState(prev => {
      if (!prev) return prev;
      const logs = structuredClone(prev.logs);
      const day = (logs[dayId] ??= {});
      const ex = (day[exerciseId] ??= { note: '', history: [] });
      let sess = ex.history.find(h => h.date === prev.today);
      if (!sess) { sess = { date: prev.today, ts: Date.now(), sets: [] }; ex.history.unshift(sess); }
      sess.sets.push({ kg: +kg || 0, reps: +reps || 0 });
      return { ...prev, logs, streak: bumpLocalStreak(prev.streak, prev.today) };
    });
    try {
      const res = await api.logSet(userId, dayId, exerciseId, kg, reps, todayISO());
      setState(prev => prev && ({ ...prev, streak: res.streak }));
    } catch (e) {
      // parked in the outbox: the optimistic entry is correct, keep it
      if (e.queued) { showToast('Offline — Satz wird später übertragen'); return; }
      onError(e); refresh();
    }
  }, [userId, onError, refresh, showToast]);

  const undoSet = useCallback(async (dayId, exerciseId) => {
    setState(prev => {
      if (!prev) return prev;
      const logs = structuredClone(prev.logs);
      const sess = logs[dayId]?.[exerciseId]?.history.find(h => h.date === prev.today);
      if (sess?.sets.length) {
        sess.sets.pop();
        if (!sess.sets.length) logs[dayId][exerciseId].history = logs[dayId][exerciseId].history.filter(h => h !== sess);
      }
      return { ...prev, logs };
    });
    try {
      const res = await api.undoSet(userId, dayId, exerciseId);
      setState(prev => prev && ({ ...prev, streak: res.streak }));
    } catch (e) { onError(e); refresh(); }
  }, [userId, onError, refresh]);

  const saveNote = useCallback(async (dayId, exerciseId, note) => {
    setState(prev => {
      if (!prev) return prev;
      const logs = structuredClone(prev.logs);
      const day = (logs[dayId] ??= {});
      (day[exerciseId] ??= { note: '', history: [] }).note = note;
      return { ...prev, logs };
    });
    try { await api.saveNote(userId, dayId, exerciseId, note); }
    catch (e) { if (!e.queued) onError(e); }
  }, [userId, onError]);

  const savePlan = useCallback(async days => {
    setState(prev => prev && ({ ...prev, plan: days }));
    try { await api.savePlan(userId, days); showToast('Plan gespeichert', 'ok'); }
    catch (e) { onError(e); refresh(); }
  }, [userId, onError, showToast, refresh]);

  const saveWeek = useCallback(async week => {
    setState(prev => prev && ({ ...prev, week }));
    try { await api.saveWeek(userId, week); showToast('Wochenplan gespeichert', 'ok'); }
    catch (e) { onError(e); refresh(); }
  }, [userId, onError, showToast, refresh]);

  const addWeight = useCallback(async kg => {
    const date = todayISO();
    try {
      const weights = await api.addWeight(userId, kg, date);
      setState(prev => prev && ({ ...prev, weights }));
      showToast('Gewicht gespeichert', 'ok');
    } catch (e) {
      if (e.queued) {
        setState(prev => prev && ({
          ...prev,
          weights: [{ date, kg: +kg }, ...prev.weights.filter(w => w.date !== date)],
        }));
        showToast('Offline — Gewicht wird später übertragen');
        return;
      }
      onError(e);
    }
  }, [userId, onError, showToast]);

  const setHabit = useCallback(async (date, key, value) => {
    setState(prev => {
      if (!prev) return prev;
      const habits = { ...prev.habits, [date]: { ...(prev.habits[date] || {}), [key]: value } };
      return { ...prev, habits };
    });
    try { await api.setHabit(userId, date, key, value); showToast(value ? 'Abgehakt' : 'Entfernt', 'ok'); }
    catch (e) {
      if (e.queued) { showToast('Offline — wird später übertragen'); return; }
      onError(e); refresh();
    }
  }, [userId, onError, showToast, refresh]);

  const addSession = useCallback(async session => {
    try {
      const sessions = await api.addSession(userId, session);
      setState(prev => prev && ({ ...prev, sessions }));
      showToast('Workout abgeschlossen', 'ok');
    } catch (e) {
      if (e.queued) { showToast('Offline — Workout wird später übertragen'); return; }
      onError(e);
    }
  }, [userId, onError, showToast]);

  const updateProfile = useCallback(async patch => {
    try {
      const updated = await api.updateProfile(userId, patch);
      setUsers(prev => prev?.map(u => (u.id === updated.id ? updated : u)) ?? prev);
      setState(prev => prev && ({ ...prev, user: updated }));
      showToast('Profil gespeichert', 'ok');
      return updated;
    } catch (e) { onError(e); return null; }
  }, [userId, onError, showToast]);

  /* Server build: deleting your own profile ends the session — there is nothing
     left to show, so the app returns to the login screen.
     Static build: there is no session and no login screen to return to, and the
     local store has already picked the next profile, so just re-read it. */
  const deleteUser = useCallback(async id => {
    try {
      await api.deleteUser(id);
      showToast('Profil gelöscht', 'ok');
      if (IS_LOCAL) await bootstrap();
      else await logout();
      return true;
    } catch (e) { onError(e); return false; }
  }, [bootstrap, logout, onError, showToast]);

  const importBackup = useCallback(async data => {
    try {
      await api.importBackup(userId, data);
      await refresh();
      showToast('Backup importiert', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const value = useMemo(() => ({
    users, userId, state, loading, toast, pending, online, auth,
    bootstrap, logout, switchUser, createUser, updateProfile, deleteUser, refresh,
    logSet, undoSet, saveNote, savePlan, saveWeek, addWeight, setHabit, addSession, importBackup,
    showToast,
  }), [users, userId, state, loading, toast, pending, online, auth,
    bootstrap, logout, switchUser, createUser, updateProfile, deleteUser, refresh,
    logSet, undoSet, saveNote, savePlan, saveWeek, addWeight, setHabit, addSession, importBackup, showToast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useApp = () => useContext(Ctx);
