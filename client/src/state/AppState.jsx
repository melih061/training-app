import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, clearSwApiCache, clearUserOutbox, IS_LOCAL, onFlushComplete, onOutboxChange, popQueuedLog } from '../api.js';
import { hydrateStoreFromIdb } from '../local/store.js';
import { hydrateDailyTrackersFromState } from '../local/dailyTrackers.js';
import { todayISO } from '../util.js';

const Ctx = createContext(null);

export function AppStateProvider({ children }) {
  const [users, setUsers] = useState(null);
  const [userId, setUserId] = useState(null);
  const [auth, setAuth] = useState({ checked: false, user: null, setupRequired: false, profiles: [], disabled: false });
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToastMsg] = useState(null);
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(() => navigator.onLine);
  const toastTimer = useRef(null);
  const reqSeqRef = useRef(0);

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
    toastTimer.current = setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const onError = useCallback(e => showToast(e.message || 'Fehler', 'err'), [showToast]);

  /* Monotonic sequence guard prevents slow earlier responses overwriting newer user state */
  const loadState = useCallback(async id => {
    const seq = ++reqSeqRef.current;
    const s = await api.state(id);
    if (seq !== reqSeqRef.current) return null;
    // Standardize `today` to the browser's local calendar date
    const normalized = { ...s, today: todayISO() };
    hydrateDailyTrackersFromState(id, normalized);
    setState(normalized);
    if (s.user) setAuth(a => ({ ...a, user: s.user }));
    return normalized;
  }, []);

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      if (IS_LOCAL) await hydrateStoreFromIdb();
      const me = await api.me();
      const noAuth = IS_LOCAL || Boolean(me.authDisabled);
      if (noAuth) {
        const allUsers = await api.users();
        const savedId = Number(localStorage.getItem('ta_user_id'));
        const active = allUsers.find(u => u.id === savedId) ?? me.user ?? allUsers[0] ?? null;
        setAuth({ checked: true, user: active, setupRequired: false, profiles: [], disabled: true });
        if (active) {
          setUserId(active.id);
          setUsers(allUsers);
          await loadState(active.id);
        } else {
          setUserId(null); setUsers(null); setState(null);
        }
      } else {
        setAuth({ checked: true, user: me.user, setupRequired: me.setupRequired, profiles: me.profiles ?? [], disabled: false });
        if (me.user) {
          setUserId(me.user.id);
          setUsers([me.user]);
          await loadState(me.user.id);
        } else {
          setUserId(null); setUsers(null); setState(null);
        }
      }
    } catch (e) {
      if (!e.unauthorized) onError(e);
      setAuth(a => ({ ...a, checked: true, user: null }));
    } finally {
      setLoading(false);
    }
  }, [loadState, onError]);

  useEffect(() => { bootstrap(); }, [bootstrap]);

  const refresh = useCallback(async () => {
    if (userId) await loadState(userId);
  }, [userId, loadState]);

  /* Reconcile state automatically once queued offline writes finish syncing */
  useEffect(() => onFlushComplete(() => {
    if (userId) loadState(userId).catch(() => {});
  }), [userId, loadState]);

  const switchUser = useCallback(async id => {
    setLoading(true);
    try {
      await api.switchUser(id);
      setUserId(id);
      await loadState(id);
    } catch (e) { onError(e); } finally { setLoading(false); }
  }, [loadState, onError]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* signing out locally regardless */ }
    clearSwApiCache();
    localStorage.removeItem('ta_outbox');
    setState(null); setUserId(null); setUsers(null);
    setAuth({ checked: true, user: null, setupRequired: false, profiles: [], disabled: false });
  }, []);

  const createUser = useCallback(async (name, color, password, template) => {
    try {
      const u = await api.createUser(name, color, password, template);
      const noAuth = IS_LOCAL || auth.disabled;
      if (noAuth) {
        const list = await api.users();
        setUsers(list);
        await switchUser(u.id);
      }
      showToast(noAuth ? `Profil „${u.name}" angelegt` : `Profil „${u.name}" angelegt — mit diesem Namen anmelden`, 'ok');
      return u;
    } catch (e) { onError(e); return null; }
  }, [auth.disabled, switchUser, onError, showToast]);

  /* Overnight date rollover */
  useEffect(() => {
    if (!state?.today) return;
    const check = () => {
      if (document.visibilityState === 'hidden') return;
      if (todayISO() !== state.today) refresh();
    };
    const iv = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', check); };
  }, [state?.today, refresh]);

  /* ── mutations ── */

  const logSet = useCallback(async (dayId, exerciseId, kg, reps, setType = 'working', rir = null, dateOverride = null) => {
    const date = dateOverride || todayISO();
    const tempId = -Date.now();
    setState(prev => {
      if (!prev) return prev;
      const logs = structuredClone(prev.logs);
      const day = (logs[dayId] ??= {});
      const ex = (day[exerciseId] ??= { note: '', history: [] });
      let sess = ex.history.find(h => h.date === date);
      if (!sess) {
        sess = { date, ts: Date.now(), sets: [] };
        ex.history.push(sess);
        ex.history.sort((a, b) => (a.date < b.date ? 1 : -1));
      }
      sess.sets.push({ id: tempId, kg: +kg || 0, reps: +reps || 0, setType, rir });
      return { ...prev, logs };
    });
    try {
      const res = await api.logSet(userId, dayId, exerciseId, kg, reps, date, setType, rir);
      setState(prev => {
        if (!prev) return prev;
        const logs = structuredClone(prev.logs);
        const sess = logs[dayId]?.[exerciseId]?.history.find(h => h.date === date);
        if (sess && Array.isArray(res.sets)) sess.sets = res.sets;
        return { ...prev, logs, streak: res.streak ?? prev.streak };
      });
      return 'ok';
    } catch (e) {
      if (e.queued) { showToast('Offline — Satz wird später übertragen'); return 'queued'; }
      onError(e); refresh();
      return 'error';
    }
  }, [userId, onError, refresh, showToast]);

  const updateLogSet = useCallback(async (logId, patch) => {
    try {
      await api.updateLogSet(userId, logId, patch);
      await refresh();
      showToast('Satz aktualisiert', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const deleteLogSet = useCallback(async logId => {
    try {
      await api.deleteLogSet(userId, logId);
      await refresh();
      showToast('Satz entfernt', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const undoSet = useCallback(async (dayId, exerciseId, dateOverride = null) => {
    const date = dateOverride || todayISO();
    setState(prev => {
      if (!prev) return prev;
      const logs = structuredClone(prev.logs);
      const sess = logs[dayId]?.[exerciseId]?.history.find(h => h.date === date);
      if (sess?.sets.length) {
        sess.sets.pop();
        if (!sess.sets.length) logs[dayId][exerciseId].history = logs[dayId][exerciseId].history.filter(h => h !== sess);
      }
      return { ...prev, logs };
    });
    // If the undone set is still sitting in the offline outbox, cancel it locally
    if (!IS_LOCAL && popQueuedLog(userId, dayId, exerciseId, date)) {
      showToast('Offline-Satz entfernt');
      return;
    }
    try {
      const res = await api.undoSet(userId, dayId, exerciseId, date);
      setState(prev => prev && ({ ...prev, streak: res.streak ?? prev.streak }));
    } catch (e) { onError(e); refresh(); }
  }, [userId, onError, refresh, showToast]);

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
    try {
      const res = await api.savePlan(userId, days);
      setState(prev => prev && ({ ...prev, plan: res.plan ?? days, week: res.week ?? prev.week }));
      showToast('Plan gespeichert', 'ok');
      return true;
    } catch (e) { onError(e); refresh(); return false; }
  }, [userId, onError, showToast, refresh]);

  const applyTemplate = useCallback(async templateKey => {
    try {
      const res = await api.applyTemplate(userId, templateKey);
      setState(prev => prev && ({
        ...prev,
        plan: res.plan,
        week: res.week,
        user: res.subtitle ? { ...prev.user, subtitle: res.subtitle } : prev.user,
      }));
      showToast('Vorlage übernommen', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, onError, showToast]);

  const applyCustomSplit = useCallback(async ({ days, week, subtitle }) => {
    try {
      const planRes = await api.savePlan(userId, days);
      const weekRes = week ? await api.saveWeek(userId, week) : null;
      let updatedUser = null;
      if (subtitle !== undefined) {
        updatedUser = await api.updateUser(userId, { subtitle: String(subtitle).slice(0, 60) });
      }
      setState(prev => prev && ({
        ...prev,
        plan: planRes.plan ?? days,
        week: weekRes?.week ?? planRes.week ?? prev.week,
        user: updatedUser ? { ...prev.user, ...updatedUser } : prev.user,
      }));
      showToast('Split & Wochenplan gespeichert', 'ok');
      return true;
    } catch (e) {
      onError(e);
      refresh();
      return false;
    }
  }, [userId, onError, showToast, refresh]);

  const saveWeek = useCallback(async week => {
    try {
      const res = await api.saveWeek(userId, week);
      setState(prev => prev && ({ ...prev, week: res.week ?? week }));
      showToast('Wochenplan gespeichert', 'ok');
      return true;
    } catch (e) { onError(e); refresh(); return false; }
  }, [userId, onError, showToast, refresh]);

  const addWeight = useCallback(async kg => {
    const date = todayISO();
    try {
      const weights = await api.addWeight(userId, kg, date);
      setState(prev => prev && ({ ...prev, weights }));
      showToast('Gewicht gespeichert', 'ok');
      return true;
    } catch (e) {
      if (e.queued) {
        setState(prev => prev && ({
          ...prev,
          weights: [{ date, kg: +kg }, ...prev.weights.filter(w => w.date !== date)],
        }));
        showToast('Offline — Gewicht wird später übertragen');
        return true;
      }
      onError(e);
      return false;
    }
  }, [userId, onError, showToast]);

  const addMeasurement = useCallback(async waistCm => {
    const date = todayISO();
    try {
      const measurements = await api.addMeasurement(userId, waistCm, date);
      setState(prev => prev && ({ ...prev, measurements }));
      showToast('Taillenumfang gespeichert', 'ok');
      return true;
    } catch (e) {
      if (e.queued) {
        setState(prev => prev && ({
          ...prev,
          measurements: [{ date, waistCm: +waistCm }, ...(prev.measurements || []).filter(m => m.date !== date)],
        }));
        showToast('Offline — Maß wird später übertragen');
        return true;
      }
      onError(e);
      return false;
    }
  }, [userId, onError, showToast]);

  const addNutritionLog = useCallback(async entry => {
    const date = entry?.date || todayISO();
    try {
      const res = await api.addNutritionLog(userId, { ...entry, date });
      setState(prev => {
        if (!prev) return prev;
        const next = { ...prev, nutritionToday: res.entries ?? prev.nutritionToday };
        if (res.habits && date === prev.today) {
          next.habits = { ...prev.habits, [date]: { ...(prev.habits?.[date] || {}), ...res.habits } };
        }
        return next;
      });
      showToast(res.proteinAutoChecked ? 'Geloggt · Protein-Ziel erreicht!' : 'Mahlzeit geloggt', 'ok');
      return true;
    } catch (e) {
      if (e.queued) {
        setState(prev => prev && ({
          ...prev,
          nutritionToday: [...(prev.nutritionToday || []), { id: -Date.now(), date, ...entry, ts: Date.now() }],
        }));
        showToast('Offline — Eintrag wird später übertragen');
        return true;
      }
      onError(e);
      return false;
    }
  }, [userId, onError, showToast]);

  const deleteNutritionLog = useCallback(async entryId => {
    try {
      const res = await api.deleteNutritionLog(userId, entryId);
      setState(prev => prev && ({ ...prev, nutritionToday: res.entries ?? [] }));
      showToast('Eintrag entfernt');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, onError, showToast]);

  const setHabit = useCallback(async (date, key, value) => {
    setState(prev => {
      if (!prev) return prev;
      const habits = { ...prev.habits, [date]: { ...(prev.habits[date] || {}), [key]: value } };
      return { ...prev, habits };
    });
    try { await api.setHabit(userId, date, key, value); }
    catch (e) {
      if (e.queued) { showToast('Offline — wird später übertragen'); return; }
      onError(e); refresh();
    }
  }, [userId, onError, showToast, refresh]);

  const addSession = useCallback(async session => {
    const payload = { ...session, date: session.date || todayISO() };
    try {
      const sessions = await api.addSession(userId, payload);
      setState(prev => prev && ({ ...prev, sessions }));
      showToast(payload.dayId === 'cardio' ? 'Ausdauer gespeichert' : 'Workout abgeschlossen', 'ok');
      return true;
    } catch (e) {
      if (e.queued) { showToast('Offline — Workout wird später übertragen'); return true; }
      onError(e);
      return false;
    }
  }, [userId, onError, showToast]);

  const updateProfile = useCallback(async patch => {
    try {
      const updated = await api.updateProfile(userId, patch);
      setUsers(prev => prev?.map(u => (u.id === updated.id ? updated : u)) ?? prev);
      setState(prev => prev && ({ ...prev, user: updated }));
      setAuth(a => (a.user?.id === updated.id ? { ...a, user: updated } : a));
      showToast('Profil gespeichert', 'ok');
      return updated;
    } catch (e) { onError(e); return null; }
  }, [userId, onError, showToast]);

  const deleteUser = useCallback(async id => {
    try {
      await api.deleteUser(id);
      clearUserOutbox(id);
      clearSwApiCache();
      showToast('Profil gelöscht', 'ok');
      if (IS_LOCAL || auth.disabled) {
        if (Number(localStorage.getItem('ta_user_id')) === id) localStorage.removeItem('ta_user_id');
        await bootstrap();
      } else {
        await logout();
      }
      return true;
    } catch (e) { onError(e); return false; }
  }, [auth.disabled, bootstrap, logout, onError, showToast]);

  const importBackup = useCallback(async data => {
    try {
      await api.importBackup(userId, data);
      await refresh();
      showToast('Backup importiert', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const addActivity = useCallback(async activity => {
    try {
      const saved = await api.saveActivity(userId, activity);
      await refresh();
      showToast('Lauf gespeichert', 'ok');
      return saved;
    } catch (e) { onError(e); return null; }
  }, [userId, refresh, onError, showToast]);

  const deleteActivity = useCallback(async activityId => {
    try {
      await api.deleteActivity(userId, activityId);
      await refresh();
      showToast('Aktivität entfernt');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const saveRoute = useCallback(async route => {
    try {
      const saved = await api.saveRoute(userId, route);
      setState(prev => prev && ({ ...prev, routes: [saved, ...(prev.routes || [])] }));
      showToast('Route gespeichert', 'ok');
      return saved;
    } catch (e) { onError(e); return null; }
  }, [userId, onError, showToast]);

  const deleteRoute = useCallback(async routeId => {
    try {
      await api.deleteRoute(userId, routeId);
      setState(prev => prev && ({ ...prev, routes: (prev.routes || []).filter(r => r.id !== routeId) }));
      showToast('Route gelöscht');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, onError, showToast]);

  const createShoe = useCallback(async shoe => {
    try {
      await api.createShoe(userId, shoe);
      await refresh();
      showToast('Laufschuh hinzugefügt', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const updateShoe = useCallback(async (shoeId, patch) => {
    try {
      const list = await api.updateShoe(userId, shoeId, patch);
      setState(prev => prev && ({ ...prev, shoes: list }));
      showToast('Schuh aktualisiert', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, onError, showToast]);

  const deleteShoe = useCallback(async shoeId => {
    try {
      await api.deleteShoe(userId, shoeId);
      await refresh();
      showToast('Schuh entfernt');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const copyYesterdayNutrition = useCallback(async () => {
    try {
      const res = await api.copyYesterdayNutrition(userId, todayISO());
      setState(prev => {
        if (!prev) return prev;
        const next = { ...prev, nutritionToday: res.entries ?? prev.nutritionToday };
        if (res.habits && res.date === prev.today) {
          next.habits = { ...prev.habits, [res.date]: { ...(prev.habits?.[res.date] || {}), ...res.habits } };
        }
        return next;
      });
      showToast(`${res.copied} ${res.copied === 1 ? 'Eintrag' : 'Einträge'} von gestern übernommen`, 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, onError, showToast]);

  const applyProposal = useCallback(async proposalId => {
    try {
      await api.applyProposal(userId, proposalId);
      await refresh();
      showToast('Vorschlag übernommen', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const dismissProposal = useCallback(async proposalId => {
    try {
      await api.dismissProposal(userId, proposalId);
      setState(prev => prev && ({
        ...prev,
        proposals: (prev.proposals || []).filter(p => p.id !== proposalId),
      }));
      showToast('Vorschlag verworfen');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, onError, showToast]);

  const applyCoachAction = useCallback(async (kind, payload) => {
    try {
      await api.applyCoachAction(userId, kind, payload);
      await refresh();
      showToast('Anpassung übernommen', 'ok');
      return true;
    } catch (e) { onError(e); return false; }
  }, [userId, refresh, onError, showToast]);

  const saveDaily = useCallback(async (date, patch) => {
    const targetDate = date || todayISO();
    setState(prev => {
      if (!prev || targetDate !== prev.today) return prev;
      const base = prev.dailyToday || { date: targetDate, waterMl: 0, sleepH: null, energy: null, soreness: null };
      return { ...prev, dailyToday: { ...base, ...patch, date: targetDate } };
    });
    try {
      const res = await api.saveDailyCheckin(userId, targetDate, patch);
      if (res && typeof res === 'object') {
        setState(prev => {
          if (!prev || targetDate !== prev.today) return prev;
          return { ...prev, dailyToday: res };
        });
      }
      return res;
    } catch (e) {
      if (e.queued) { showToast('Offline — Check-in wird später übertragen'); return null; }
      onError(e);
      return null;
    }
  }, [userId, onError, showToast]);

  const saveFeedback = useCallback(async payload => {
    const targetDate = payload?.date || todayISO();
    const dayId = payload?.dayId;
    setState(prev => {
      if (!prev || !dayId) return prev;
      const list = Array.isArray(prev.workoutFeedback) ? [...prev.workoutFeedback] : [];
      const idx = list.findIndex(r => r.date === targetDate && r.dayId === dayId);
      const merged = idx >= 0
        ? { ...list[idx], ...payload, date: targetDate, dayId, ts: Date.now() }
        : { date: targetDate, dayId, pump: null, fatigue: null, ...payload, ts: Date.now() };
      if (idx >= 0) list[idx] = merged;
      else list.unshift(merged);
      return { ...prev, workoutFeedback: list.slice(0, 30) };
    });
    try {
      const res = await api.saveWorkoutFeedback(userId, { ...payload, date: targetDate });
      if (res && typeof res === 'object' && res.dayId) {
        setState(prev => {
          if (!prev) return prev;
          const list = Array.isArray(prev.workoutFeedback) ? [...prev.workoutFeedback] : [];
          const idx = list.findIndex(r => r.date === res.date && r.dayId === res.dayId);
          if (idx >= 0) list[idx] = res;
          else list.unshift(res);
          return { ...prev, workoutFeedback: list.slice(0, 30) };
        });
      }
      return res;
    } catch (e) {
      if (e.queued) { showToast('Offline — Feedback wird später übertragen'); return null; }
      onError(e);
      return null;
    }
  }, [userId, onError, showToast]);

  const saveSavedMeal = useCallback(async meal => {
    try {
      const res = await api.saveMealTemplate(userId, meal);
      setState(prev => prev && ({
        ...prev,
        savedMeals: Array.isArray(res?.savedMeals) ? res.savedMeals : prev.savedMeals,
      }));
      showToast('Vorlage gespeichert', 'ok');
      return res?.meal ?? null;
    } catch (e) {
      onError(e);
      return null;
    }
  }, [userId, onError, showToast]);

  const removeSavedMeal = useCallback(async mealId => {
    try {
      const res = await api.deleteSavedMeal(userId, mealId);
      setState(prev => prev && ({
        ...prev,
        savedMeals: Array.isArray(res?.savedMeals)
          ? res.savedMeals
          : (prev.savedMeals || []).filter(m => m.id !== mealId),
      }));
      showToast('Vorlage entfernt');
      return true;
    } catch (e) {
      onError(e);
      return false;
    }
  }, [userId, onError, showToast]);

  const value = useMemo(() => ({
    users, userId, state, loading, toast, pending, online, auth,
    bootstrap, logout, switchUser, createUser, updateProfile, deleteUser, refresh,
    logSet, updateLogSet, deleteLogSet, undoSet, saveNote, savePlan, applyTemplate, applyCustomSplit, saveWeek,
    addWeight, addMeasurement, addNutritionLog, deleteNutritionLog, copyYesterdayNutrition,
    addActivity, deleteActivity, saveRoute, deleteRoute, createShoe, updateShoe, deleteShoe,
    applyProposal, dismissProposal, applyCoachAction,
    saveDaily, saveFeedback, saveSavedMeal, removeSavedMeal,
    setHabit, addSession, importBackup, showToast,
  }), [users, userId, state, loading, toast, pending, online, auth,
    bootstrap, logout, switchUser, createUser, updateProfile, deleteUser, refresh,
    logSet, updateLogSet, deleteLogSet, undoSet, saveNote, savePlan, applyTemplate, applyCustomSplit, saveWeek,
    addWeight, addMeasurement, addNutritionLog, deleteNutritionLog, copyYesterdayNutrition,
    addActivity, deleteActivity, saveRoute, deleteRoute, createShoe, updateShoe, deleteShoe,
    applyProposal, dismissProposal, applyCoachAction,
    saveDaily, saveFeedback, saveSavedMeal, removeSavedMeal,
    setHabit, addSession, importBackup, showToast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useApp = () => useContext(Ctx);
