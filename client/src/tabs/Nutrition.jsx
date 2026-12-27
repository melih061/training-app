import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { api } from '../api.js';
import { aggregateShoppingList, todayPlanEntry } from '../util.js';
import {
  computeAdaptiveTDEE, computeEffectiveMacros, computeNutritionSummary, computeSuggestedMacros,
} from '../../../shared/intelligence.js';
import {
  deleteSavedMeal, pushRecentMeal, readRecentMeals, readSavedMeals, saveMealTemplate, subscribeDailyTrackers,
} from '../local/dailyTrackers.js';
import {
  DIET_OPTIONS, filterRecipesByDiet, FOOD_SECTIONS, MEAL_SLOTS, RECIPES, scaleDayMeals,
} from '../data/nutrition.js';
import {
  IconArrowUpRight, IconBarcode, IconBolt, IconCamera, IconCheck, IconChevronDown,
  IconDrop, IconFlame, IconPlus, IconRefresh, IconSearch, IconTrend, IconX,
} from '../components/Icons.jsx';

const KEY = 'ta_meal_offset';

const LOG_SLOTS = [
  { key: 'breakfast', label: 'Frühstück' },
  { key: 'lunch', label: 'Mittag' },
  { key: 'dinner', label: 'Abend' },
  { key: 'snack', label: 'Snack' },
];

function defaultSlotForHour() {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 18) return 'snack';
  return 'dinner';
}

function normalizeSlot(mealKey) {
  if (mealKey === 'breakfast' || mealKey === 'lunch' || mealKey === 'dinner') return mealKey;
  return 'snack';
}

function readOffset() {
  try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
}

export default function Nutrition({ onOpenCamera, onOpenBarcode, onOpenAnalysis }) {
  const { state, userId, updateProfile, addNutritionLog, deleteNutritionLog, copyYesterdayNutrition, saveSavedMeal, removeSavedMeal, showToast } = useApp();
  const [offset, setOffset] = useState(readOffset);
  const [openSlot, setOpenSlot] = useState(null);
  const [targetSlot, setTargetSlot] = useState(defaultSlotForHour);
  const [recentMeals, setRecentMeals] = useState(() => readRecentMeals(userId));
  const [localSavedMeals, setLocalSavedMeals] = useState(() => readSavedMeals(userId));

  const savedMeals = Array.isArray(state.savedMeals) ? state.savedMeals : localSavedMeals;

  useEffect(() => {
    setRecentMeals(readRecentMeals(userId));
    setLocalSavedMeals(readSavedMeals(userId));
    return subscribeDailyTrackers(() => {
      setRecentMeals(readRecentMeals(userId));
      setLocalSavedMeals(readSavedMeals(userId));
    });
  }, [userId]);

  // Trigger block states
  const [quickOpen, setQuickOpen] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const [customKcal, setCustomKcal] = useState('');
  const [customProt, setCustomProt] = useState('');
  const [newFoodOpen, setNewFoodOpen] = useState(false);
  const [nfName, setNfName] = useState('');
  const [nfKcal, setNfKcal] = useState('');
  const [nfProt, setNfProt] = useState('');
  const [nfCarb, setNfCarb] = useState('');
  const [nfFat, setNfFat] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [pickedFood, setPickedFood] = useState(null);
  const [pickedGrams, setPickedGrams] = useState(100);

  // Collapsible secondary blocks (all default collapsed for calm scannability)
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [analysisDays, setAnalysisDays] = useState(7);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopDays, setShopDays] = useState(1);
  const [checkedShop, setCheckedShop] = useState({});
  const [refOpen, setRefOpen] = useState(false);

  const user = state.user;
  const baseMacros = user.macros || { kcal: 2200, prot: 165, carb: 240, fat: 65 };
  const todayEntry = todayPlanEntry(state.week || []);
  const isTrainingDay = Boolean(todayEntry && todayEntry.id !== 'rest');
  const macros = useMemo(
    () => computeEffectiveMacros({
      macros: baseMacros,
      isTrainingDay,
      trainingDayBonusKcal: user.prefs?.uiConfig?.trainingDayBonusKcal || 0,
    }),
    [baseMacros, isTrainingDay, user.prefs?.uiConfig?.trainingDayBonusKcal]
  );
  const diet = user.prefs?.diet || 'alle';
  const entries = state.nutritionToday || [];

  const groupedEntries = useMemo(() => {
    const groups = LOG_SLOTS.map(s => ({ ...s, items: [], kcal: 0, prot: 0, carb: 0, fat: 0 }));
    const byKey = Object.fromEntries(groups.map(g => [g.key, g]));
    for (const en of entries) {
      const sk = normalizeSlot(en.mealKey);
      const g = byKey[sk] || byKey.snack;
      g.items.push(en);
      g.kcal += Number(en.kcal) || 0;
      g.prot += Number(en.prot) || 0;
      g.carb += Number(en.carb) || 0;
      g.fat += Number(en.fat) || 0;
    }
    return groups.filter(g => g.items.length > 0);
  }, [entries]);

  const logged = useMemo(() => entries.reduce(
    (a, e) => ({
      kcal: a.kcal + (Number(e.kcal) || 0),
      prot: a.prot + (Number(e.prot) || 0),
      carb: a.carb + (Number(e.carb) || 0),
      fat: a.fat + (Number(e.fat) || 0),
    }),
    { kcal: 0, prot: 0, carb: 0, fat: 0 }
  ), [entries]);

  const loggedKeys = useMemo(() => new Set(entries.map(e => e.mealKey)), [entries]);

  function shuffle() {
    const next = offset + 1;
    setOffset(next);
    try { localStorage.setItem(KEY, String(next)); } catch { /* quota */ }
  }

  function changeDiet(nextDiet) {
    updateProfile({ prefs: { diet: nextDiet } });
  }

  const dayOfYear = Math.floor(Date.now() / 86400000);
  const rawMeals = MEAL_SLOTS.map((slot, idx) => {
    const pool = filterRecipesByDiet(RECIPES[slot.key], diet);
    const chosen = pool[(dayOfYear + offset + idx) % pool.length];
    return { ...chosen, slot };
  });

  const { factor, meals, totals } = scaleDayMeals(rawMeals, macros.kcal);
  const shopItems = useMemo(() => aggregateShoppingList(meals, shopDays), [meals, shopDays]);
  const tdee = useMemo(
    () => computeAdaptiveTDEE({ weights: state.weights || [], nutritionByDay: state.nutritionHistory || [], fallbackKcal: macros.kcal }),
    [state.weights, state.nutritionHistory, macros.kcal]
  );
  const summary = useMemo(
    () => computeNutritionSummary({
      history: state.nutritionHistory || [],
      todayEntries: entries,
      macros,
      today: state.today,
      days: analysisDays,
    }),
    [state.nutritionHistory, entries, macros, state.today, analysisDays]
  );

  async function runFoodSearch(e) {
    e?.preventDefault?.();
    setSearching(true);
    try {
      const res = await api.foodsSearch(searchQ);
      setSearchResults(res.items || []);
      if (!(res.items || []).length) showToast('Kein passendes Lebensmittel gefunden');
    } catch (err) {
      showToast(err.message || 'Suche fehlgeschlagen', 'err');
    } finally {
      setSearching(false);
    }
  }

  async function createCustomFood(e) {
    e.preventDefault();
    if (!nfName.trim() || nfKcal === '') { showToast('Name und Kalorien / 100 g angeben', 'err'); return; }
    try {
      const res = await api.createFood(userId, {
        name: nfName.trim(),
        kcal: Number(nfKcal),
        prot: Number(nfProt) || 0,
        carb: Number(nfCarb) || 0,
        fat: Number(nfFat) || 0,
      });
      setPickedFood(res.food);
      setPickedGrams(100);
      setNfName(''); setNfKcal(''); setNfProt(''); setNfCarb(''); setNfFat('');
      setNewFoodOpen(false);
      showToast('Lebensmittel gespeichert', 'ok');
    } catch (err) {
      showToast(err.message || 'Fehler beim Speichern', 'err');
    }
  }

  async function logAndRemember(payload) {
    const ok = await addNutritionLog(payload);
    if (ok) {
      pushRecentMeal(userId, payload);
    }
    return ok;
  }

  async function logPickedFood() {
    if (!pickedFood) return;
    const g = Math.max(5, Number(pickedGrams) || 100);
    const f = g / 100;
    const ok = await logAndRemember({
      mealKey: targetSlot,
      label: pickedFood.name.slice(0, 80),
      kcal: Math.round(pickedFood.kcal * f),
      prot: Math.round(pickedFood.prot * f),
      carb: Math.round(pickedFood.carb * f),
      fat: Math.round(pickedFood.fat * f),
      grams: Math.round(g),
      source: 'search',
      foodId: pickedFood.id,
    });
    if (ok) setPickedFood(null);
  }

  async function logMeal(m) {
    await logAndRemember({
      mealKey: m.slot.key,
      label: m.name,
      kcal: m.kcal,
      prot: m.prot,
      carb: m.carb,
      fat: m.fat,
    });
  }

  async function submitCustom(e) {
    e.preventDefault();
    const kcal = Math.round(Number(customKcal) || 0);
    const prot = Math.round(Number(customProt) || 0);
    if (!kcal && !prot) { showToast('Kalorien oder Protein angeben', 'err'); return; }
    const ok = await logAndRemember({
      mealKey: targetSlot,
      label: customLabel.trim() || 'Snack',
      kcal: kcal || prot * 4,
      prot,
      carb: 0,
      fat: 0,
    });
    if (ok) {
      setCustomLabel('');
      setCustomKcal('');
      setCustomProt('');
      setQuickOpen(false);
    }
  }

  async function saveSlotAsTemplate(group) {
    const label = group.items.length === 1
      ? group.items[0].label
      : `${group.label} (${group.items.length} Teile)`;
    const payload = {
      name: label,
      mealKey: group.key,
      kcal: Math.round(group.kcal),
      prot: Math.round(group.prot),
      carb: Math.round(group.carb),
      fat: Math.round(group.fat),
    };
    const saved = await saveSavedMeal(payload);
    saveMealTemplate(userId, saved || payload);
  }

  function handleDeleteSavedMeal(mealId) {
    deleteSavedMeal(userId, mealId);
    removeSavedMeal(mealId);
  }

  async function applyTdeeGoal() {
    if (!tdee.ready) return;
    const next = computeSuggestedMacros({ targetKcal: tdee.estimatedTdee, currentMacros: baseMacros });
    const ok = await updateProfile({ macros: next });
    if (ok) showToast(`Tagesziel angepasst: ${next.kcal.toLocaleString('de-DE')} kcal`, 'ok');
  }

  const kcalGoal = macros.kcal || 2200;
  const kcalRemaining = Math.round(kcalGoal - logged.kcal);
  const kcalPct = Math.min(100, Math.round((logged.kcal / Math.max(1, kcalGoal)) * 100));
  const protPct = Math.min(100, Math.round((logged.prot / Math.max(1, macros.prot || 1)) * 100));
  const carbPct = Math.min(100, Math.round((logged.carb / Math.max(1, macros.carb || 1)) * 100));
  const fatPct = Math.min(100, Math.round((logged.fat / Math.max(1, macros.fat || 1)) * 100));

  const DONUT_R = 64;
  const DONUT_C = 2 * Math.PI * DONUT_R;
  const pK = Math.max(0, logged.prot * 4);
  const cK = Math.max(0, logged.carb * 4);
  const fK = Math.max(0, logged.fat * 9);
  const denom = Math.max(1, kcalGoal, pK + cK + fK);
  const rawDonutSegs = [
    { key: 'prot', val: pK, stroke: 'var(--macro-prot)' },
    { key: 'carb', val: cK, stroke: 'var(--macro-carb)' },
    { key: 'fat', val: fK, stroke: 'var(--macro-fat)' },
  ];
  const activeCount = rawDonutSegs.filter(s => s.val > 0).length;
  const gapLen = activeCount > 1 ? 6 : 0;
  let donutCursor = 0;
  const donutSegs = rawDonutSegs.map(seg => {
    if (seg.val <= 0) return null;
    const rawLen = (seg.val / denom) * DONUT_C;
    const drawLen = Math.max(0, rawLen - gapLen);
    const startOffset = donutCursor;
    donutCursor += rawLen;
    if (drawLen <= 0.1) return null;
    return {
      key: seg.key,
      stroke: seg.stroke,
      dashArray: `${drawLen} ${DONUT_C}`,
      dashOffset: -(startOffset + gapLen / 2),
    };
  }).filter(Boolean);

  return (
    <div className="desk-2">
      <div className="stack">
        {/* Block 1: Hero Tagesbilanz */}
        <section className="card" aria-label="Tagesbilanz">
          <div className="card-head" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="section-lbl">Tagesbilanz</span>
              {macros.bonusKcal > 0 && (
                <span className="pill ok num" style={{ fontSize: 10 }}>Trainingstag +{macros.bonusKcal} kcal</span>
              )}
            </div>
            <span className={`pill ${kcalPct >= 85 && kcalPct <= 110 ? 'ok' : 'muted'} num`}>
              {kcalRemaining >= 0
                ? `noch ${kcalRemaining.toLocaleString('de-DE')} kcal`
                : `+${Math.abs(kcalRemaining).toLocaleString('de-DE')} über Ziel`}
            </span>
          </div>

          <div className="nut-ring-layout">
            <div className="nut-donut-wrap">
              <svg className="nut-donut-svg" width="148" height="148" viewBox="0 0 160 160" aria-hidden="true">
                <g transform="rotate(-90 80 80)">
                  <circle
                    cx="80"
                    cy="80"
                    r={DONUT_R}
                    fill="none"
                    className="nut-donut-track"
                    strokeWidth="12"
                  />
                  {donutSegs.map(seg => (
                    <circle
                      key={seg.key}
                      cx="80"
                      cy="80"
                      r={DONUT_R}
                      fill="none"
                      stroke={seg.stroke}
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      className={`nut-donut-seg ${seg.key}`}
                    />
                  ))}
                </g>
              </svg>
              <div className="nut-donut-center">
                <div className="nut-donut-val num">{Math.round(logged.kcal).toLocaleString('de-DE')}</div>
                <div className="nut-donut-goal num">/ {kcalGoal.toLocaleString('de-DE')} kcal</div>
                <div className="nut-donut-lbl">Gegessen</div>
              </div>
            </div>

            <div className="nut-macro-rows">
              <div className="nut-macro-row prot">
                <span className="nut-macro-ico" aria-hidden="true">
                  <IconBolt width={14} height={14} strokeWidth={2} />
                </span>
                <div className="nut-macro-body">
                  <div className="nut-macro-top">
                    <span className="nut-macro-name">Protein</span>
                    <span className="nut-macro-nums">
                      <strong className="nut-macro-val prot num">{Math.round(logged.prot)} g</strong>{' '}
                      <span className="nut-macro-of num">/ {macros.prot} g</span>
                    </span>
                  </div>
                  <div className="nut-macro-bar" role="progressbar" aria-label="Protein" aria-valuenow={protPct} aria-valuemin={0} aria-valuemax={100}>
                    <span style={{ width: `${protPct}%` }} />
                  </div>
                </div>
              </div>

              <div className="nut-macro-row carb">
                <span className="nut-macro-ico" aria-hidden="true">
                  <IconFlame width={14} height={14} strokeWidth={2} />
                </span>
                <div className="nut-macro-body">
                  <div className="nut-macro-top">
                    <span className="nut-macro-name">Kohlenhydrate</span>
                    <span className="nut-macro-nums">
                      <strong className="nut-macro-val carb num">{Math.round(logged.carb)} g</strong>{' '}
                      <span className="nut-macro-of num">/ {macros.carb} g</span>
                    </span>
                  </div>
                  <div className="nut-macro-bar" role="progressbar" aria-label="Kohlenhydrate" aria-valuenow={carbPct} aria-valuemin={0} aria-valuemax={100}>
                    <span style={{ width: `${carbPct}%` }} />
                  </div>
                </div>
              </div>

              <div className="nut-macro-row fat">
                <span className="nut-macro-ico" aria-hidden="true">
                  <IconDrop width={14} height={14} strokeWidth={2} />
                </span>
                <div className="nut-macro-body">
                  <div className="nut-macro-top">
                    <span className="nut-macro-name">Fett</span>
                    <span className="nut-macro-nums">
                      <strong className="nut-macro-val fat num">{Math.round(logged.fat)} g</strong>{' '}
                      <span className="nut-macro-of num">/ {macros.fat} g</span>
                    </span>
                  </div>
                  <div className="nut-macro-bar" role="progressbar" aria-label="Fett" aria-valuenow={fatPct} aria-valuemin={0} aria-valuemax={100}>
                    <span style={{ width: `${fatPct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {groupedEntries.length > 0 && (
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {groupedEntries.map(group => (
                <div key={group.key} className="slot-block">
                  <div className="slot-head">
                    <span className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 600 }}>
                      {group.label} · <span className="num" style={{ color: 'var(--ink-3)', fontWeight: 500 }}>{Math.round(group.kcal)} kcal · {Math.round(group.prot)} g P</span>
                    </span>
                    <button
                      type="button"
                      className="helper-pill"
                      style={{ minHeight: 26, padding: '0 8px', fontSize: 11 }}
                      onClick={() => saveSlotAsTemplate(group)}
                    >
                      Vorlage
                    </button>
                  </div>
                  <div className="meal-log-list">
                    {group.items.map(en => (
                      <div key={en.id} className="meal-log-row">
                        <div className="meal-log-info">
                          <div className="meal-log-name">{en.label}</div>
                          {en.grams ? <div className="card-meta num">{en.grams} g</div> : null}
                        </div>
                        <span className="meal-log-meta num">
                          {en.kcal} kcal · {en.prot}g P
                        </span>
                        <button
                          type="button"
                          className="meal-del-btn"
                          onClick={() => deleteNutritionLog(en.id)}
                          aria-label={`${en.label} (${en.kcal} kcal) entfernen`}
                        >
                          <IconX width={14} height={14} strokeWidth={2} aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Block 2: Refined Erfassen Block */}
        <section className="card" aria-label="Erfassen">
          <div className="card-head" style={{ marginBottom: 10 }}>
            <span className="section-lbl">Erfassen</span>
            <button type="button" className="helper-pill" style={{ minHeight: 28, fontSize: 11.5 }} onClick={() => setNewFoodOpen(o => !o)}>
              <IconPlus width={12} height={12} strokeWidth={2} aria-hidden="true" />
              Eigenes
            </button>
          </div>

          {/* Target Meal Slot Bar */}
          <div className="nut-slot-bar" role="group" aria-label="Ziel-Mahlzeit">
            {LOG_SLOTS.map(s => (
              <button
                key={s.key}
                type="button"
                className={`nut-slot-btn${targetSlot === s.key ? ' active' : ''}`}
                onClick={() => setTargetSlot(s.key)}
                aria-pressed={targetSlot === s.key}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Instant Food Search Bar */}
          <form onSubmit={runFoodSearch} className="nut-search-bar">
            <IconSearch width={15} height={15} strokeWidth={2} className="nut-search-ico" aria-hidden="true" />
            <input
              className="field-input nut-search-input"
              placeholder="BLS & Open Food Facts DE suchen…"
              value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
              aria-label="Lebensmittel suchen"
            />
            {(searchQ || searchResults.length > 0) && (
              <button
                type="button"
                className="nut-search-clear"
                onClick={() => { setSearchQ(''); setSearchResults([]); setPickedFood(null); }}
                aria-label="Suche leeren"
              >
                <IconX width={14} height={14} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            <button type="submit" className="nut-search-submit" disabled={searching} aria-label="Suchen">
              Suchen
            </button>
          </form>

          {pickedFood && (
            <div className="verify-item" style={{ marginTop: 10, borderColor: 'var(--acc-brd)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <div>
                  <div className="row-title">{pickedFood.name}</div>
                  <div className="card-meta num">
                    {pickedFood.kcal} kcal · {pickedFood.prot}g P · {pickedFood.carb}g KH · {pickedFood.fat}g F / 100g
                  </div>
                </div>
                <button type="button" className="helper-pill" onClick={() => setPickedFood(null)} aria-label="Auswahl schließen">
                  <IconX width={13} height={13} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {[50, 100, 150, 250].map(g => (
                  <button
                    key={g}
                    type="button"
                    className={`helper-pill${Number(pickedGrams) === g ? ' on' : ''}`}
                    style={{ minHeight: 30, fontSize: 11.5 }}
                    onClick={() => setPickedGrams(g)}
                  >
                    {g} g
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  className="field-input"
                  type="number" inputMode="numeric" min="5" max="2000"
                  value={pickedGrams}
                  onChange={e => setPickedGrams(e.target.value)}
                  style={{ width: 84, textAlign: 'center' }}
                  aria-label="Gramm"
                />
                <span className="card-meta num" style={{ flex: 1 }}>
                  {Math.round(pickedFood.kcal * (pickedGrams / 100))} kcal · {Math.round(pickedFood.prot * (pickedGrams / 100))}g P
                </span>
                <button type="button" className="btn-primary" style={{ width: 'auto', minHeight: 40, padding: '0 14px', fontSize: 13 }} onClick={logPickedFood}>
                  Log
                </button>
              </div>
            </div>
          )}

          {searchResults.length > 0 && !pickedFood && (
            <div className="lib-list" style={{ marginTop: 10 }}>
              {searchResults.map(f => (
                <button
                  key={f.id}
                  type="button"
                  className="food-result"
                  onClick={() => { setPickedFood(f); setPickedGrams(f.defaultG || 100); }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="lib-name" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</div>
                    <div className="card-meta num">{f.kcal} kcal · {f.prot}g P · {f.carb}g KH · {f.fat}g F / 100g</div>
                  </div>
                  <span className="food-src-tag">{f.source}</span>
                </button>
              ))}
            </div>
          )}

          {/* Saved Templates & Recent Meals (1-tap re-log) */}
          {(savedMeals.length > 0 || recentMeals.length > 0) && (
            <div className="fav-strip">
              <div className="card-meta" style={{ marginBottom: 5 }}>Favoriten &amp; Zuletzt</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {savedMeals.map(sm => (
                  <span key={sm.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    <button
                      type="button"
                      className="helper-pill on"
                      style={{ minHeight: 30, fontSize: 11.5 }}
                      onClick={() => logAndRemember({
                        mealKey: targetSlot,
                        label: sm.name,
                        kcal: sm.kcal,
                        prot: sm.prot,
                        carb: sm.carb,
                        fat: sm.fat,
                        grams: sm.grams,
                        source: 'quick',
                      })}
                    >
                      {sm.name} · {sm.kcal}
                    </button>
                    <button
                      type="button"
                      className="meal-del-btn"
                      style={{ minWidth: 26, minHeight: 28 }}
                      aria-label={`Vorlage ${sm.name} löschen`}
                      onClick={() => handleDeleteSavedMeal(sm.id)}
                    >
                      <IconX width={11} height={11} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </span>
                ))}
                {recentMeals.slice(0, 6).map(rm => (
                  <button
                    key={rm.label}
                    type="button"
                    className="helper-pill"
                    style={{ minHeight: 30, fontSize: 11.5 }}
                    onClick={() => logAndRemember({
                      mealKey: targetSlot,
                      label: rm.label,
                      kcal: rm.kcal,
                      prot: rm.prot,
                      carb: rm.carb,
                      fat: rm.fat,
                      grams: rm.grams,
                      source: 'quick',
                    })}
                  >
                    + {rm.label} ({rm.kcal})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Primary 2-col Capture Row */}
          <div className="nut-capture-primary">
            <button type="button" className="nut-cap-card featured" onClick={onOpenCamera}>
              <span className="nut-cap-arrow" aria-hidden="true">
                <IconArrowUpRight width={15} height={15} strokeWidth={2} />
              </span>
              <span className="nut-cap-ico" aria-hidden="true">
                <IconCamera width={18} height={18} strokeWidth={2} />
              </span>
              <span className="nut-cap-title">Foto-Scan</span>
              <span className="nut-cap-sub">Foto &amp; Gramm-Schätzung</span>
            </button>

            <button type="button" className="nut-cap-card" onClick={onOpenBarcode}>
              <span className="nut-cap-ico" aria-hidden="true">
                <IconBarcode width={18} height={18} strokeWidth={2} />
              </span>
              <span className="nut-cap-title">Barcode</span>
              <span className="nut-cap-sub">EAN scannen</span>
            </button>
          </div>

          {/* Compact Secondary Strip */}
          <div className="nut-capture-secondary">
            <button type="button" className="nut-cap-mini" onClick={copyYesterdayNutrition}>
              <span className="nut-cap-mini-ico" aria-hidden="true">
                <IconRefresh width={15} height={15} strokeWidth={2} />
              </span>
              <span className="nut-cap-mini-text">
                <span className="nut-cap-mini-title">Wie gestern</span>
                <span className="nut-cap-mini-sub">Übernehmen</span>
              </span>
            </button>

            <button
              type="button"
              className={`nut-cap-mini${quickOpen ? ' active' : ''}`}
              onClick={() => setQuickOpen(o => !o)}
              aria-expanded={quickOpen}
            >
              <span className="nut-cap-mini-ico" aria-hidden="true">
                <IconPlus width={16} height={16} strokeWidth={2.1} />
              </span>
              <span className="nut-cap-mini-text">
                <span className="nut-cap-mini-title">Schnell-Log</span>
                <span className="nut-cap-mini-sub">+25g P / Manuell</span>
              </span>
            </button>
          </div>

          {quickOpen && (
            <div className="helper-box" style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="quick-add-row" style={{ marginTop: 0 }}>
                <button type="button" className="helper-pill" onClick={() => logAndRemember({ mealKey: targetSlot, label: 'Protein-Boost', kcal: 140, prot: 25, carb: 4, fat: 2 })}>
                  +25 g Protein
                </button>
                <button type="button" className="helper-pill" onClick={() => logAndRemember({ mealKey: targetSlot, label: 'Snack', kcal: 300, prot: 15, carb: 35, fat: 10 })}>
                  +300 kcal
                </button>
                <button type="button" className="helper-pill" onClick={() => logAndRemember({ mealKey: targetSlot, label: 'Whey Shake (30 g)', kcal: 118, prot: 24, carb: 2, fat: 2, grams: 30 })}>
                  Whey 30 g
                </button>
                <button type="button" className="helper-pill" onClick={() => logAndRemember({ mealKey: targetSlot, label: 'Magerquark (250 g)', kcal: 170, prot: 30, carb: 10, fat: 1, grams: 250 })}>
                  Magerquark 250 g
                </button>
              </div>
              <form onSubmit={submitCustom} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input
                  className="field-input"
                  placeholder="Bezeichnung (z. B. Skyr + Beeren)"
                  maxLength={60}
                  value={customLabel}
                  onChange={e => setCustomLabel(e.target.value)}
                  aria-label="Bezeichnung"
                />
                <div className="ed-grid">
                  <input
                    className="field-input"
                    type="number" inputMode="numeric" min="0" max="5000"
                    placeholder="kcal"
                    value={customKcal}
                    onChange={e => setCustomKcal(e.target.value)}
                    aria-label="Kalorien"
                  />
                  <input
                    className="field-input"
                    type="number" inputMode="numeric" min="0" max="300"
                    placeholder="Protein (g)"
                    value={customProt}
                    onChange={e => setCustomProt(e.target.value)}
                    aria-label="Protein in Gramm"
                  />
                </div>
                <button className="btn-primary" type="submit" style={{ minHeight: 40 }}>Eintragen</button>
              </form>
            </div>
          )}

          {newFoodOpen && (
            <form onSubmit={createCustomFood} className="verify-item" style={{ marginTop: 10 }}>
              <div className="card-meta">Eigenes Lebensmittel (Werte pro 100 g)</div>
              <input className="field-input" placeholder="Name (z. B. Proteinpudding)" value={nfName} onChange={e => setNfName(e.target.value)} />
              <div className="field-row" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                <input className="field-input" type="number" inputMode="decimal" placeholder="kcal" value={nfKcal} onChange={e => setNfKcal(e.target.value)} />
                <input className="field-input" type="number" inputMode="decimal" placeholder="P g" value={nfProt} onChange={e => setNfProt(e.target.value)} />
                <input className="field-input" type="number" inputMode="decimal" placeholder="KH g" value={nfCarb} onChange={e => setNfCarb(e.target.value)} />
                <input className="field-input" type="number" inputMode="decimal" placeholder="F g" value={nfFat} onChange={e => setNfFat(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary" style={{ minHeight: 40 }}>Speichern</button>
            </form>
          )}
        </section>
      </div>

      {/* Right Column (Desktop) / Below Fold (Mobile): Calm Collapsible Sections */}
      <div className="stack">
        {/* Block 3: Collapsible Nutrition Analysis & Activity Launch */}
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <button
            type="button"
            className="acc-btn"
            onClick={() => setAnalysisOpen(o => !o)}
            aria-expanded={analysisOpen}
          >
            <div>
              <div className="card-title">Ernährungs-Analyse</div>
              <div className="card-meta num" style={{ marginTop: 2 }}>
                {summary.trackedDays > 0
                  ? `Ø ${summary.avgKcal.toLocaleString('de-DE')} kcal · TDEE ~${tdee.estimatedTdee.toLocaleString('de-DE')} kcal`
                  : `TDEE ~${tdee.estimatedTdee.toLocaleString('de-DE')} kcal · noch wenige Einträge`}
              </div>
            </div>
            <IconChevronDown
              width={16} height={16} strokeWidth={2} aria-hidden="true"
              style={{ color: 'var(--ink-3)', transform: analysisOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
            />
          </button>

          {analysisOpen && (
            <div style={{ padding: '12px 14px 14px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div className="mini-seg" role="group" aria-label="Analyse-Zeitraum">
                  <button type="button" className={analysisDays === 7 ? 'on' : ''} onClick={() => setAnalysisDays(7)}>7 Tage</button>
                  <button type="button" className={analysisDays === 30 ? 'on' : ''} onClick={() => setAnalysisDays(30)}>30 Tage</button>
                </div>
                <span className="card-meta num">{summary.trackedDays} Tage erfasst</span>
              </div>

              <div className="kpi-grid" style={{ marginTop: 0 }}>
                <div className="kpi-item">
                  <div className="kpi-lbl">Ø Kalorien</div>
                  <div className="kpi-val" style={{ fontSize: 18 }}>{summary.avgKcal || '—'}<span>{summary.avgKcal ? ' kcal' : ''}</span></div>
                  {summary.avgKcalDelta !== null && (
                    <div className="period-delta">{summary.avgKcalDelta > 0 ? '+' : ''}{summary.avgKcalDelta} zum Ziel</div>
                  )}
                </div>
                <div className="kpi-item">
                  <div className="kpi-lbl">Ø Protein</div>
                  <div className="kpi-val" style={{ fontSize: 18 }}>{summary.avgProt || '—'}<span>{summary.avgProt ? ' g' : ''}</span></div>
                  <div className="period-delta">{summary.proteinHitPct} % Treffer</div>
                </div>
                <div className="kpi-item">
                  <div className="kpi-lbl">Protein-Ziel</div>
                  <div className="kpi-val" style={{ fontSize: 18 }}>{summary.proteinHitDays}<span> / {summary.trackedDays || 0} T.</span></div>
                </div>
              </div>

              <div className="helper-box">
                <div className="card-meta" style={{ color: 'var(--ink-1)', fontWeight: 600 }}>Adaptiver TDEE: ~{tdee.estimatedTdee.toLocaleString('de-DE')} kcal/Tag</div>
                <div className="card-meta" style={{ marginTop: 2 }}>{tdee.reason}</div>
                {tdee.ready && Math.abs(tdee.estimatedTdee - baseMacros.kcal) >= 50 && (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ marginTop: 8, minHeight: 38, fontSize: 12.5 }}
                    onClick={applyTdeeGoal}
                  >
                    Neues Ziel übernehmen (~{tdee.estimatedTdee.toLocaleString('de-DE')} kcal)
                  </button>
                )}
              </div>

              {onOpenAnalysis && (
                <button type="button" className="btn-secondary" style={{ width: '100%', minHeight: 38, fontSize: 12.5 }} onClick={onOpenAnalysis}>
                  <IconTrend width={14} height={14} strokeWidth={1.9} aria-hidden="true" />
                  Vollständige Analyse öffnen →
                </button>
              )}
            </div>
          )}
        </section>

        {/* Block 4a: Collapsible Meal Suggestions */}
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <button
            type="button"
            className="acc-btn"
            onClick={() => setSuggestionsOpen(o => !o)}
            aria-expanded={suggestionsOpen}
          >
            <div>
              <div className="card-title">Mahlzeiten-Vorschläge</div>
              <div className="card-meta num" style={{ marginTop: 2 }}>
                {meals.length} Ideen · {totals.kcal.toLocaleString('de-DE')} kcal · {totals.prot} g Protein
              </div>
            </div>
            <IconChevronDown
              width={16} height={16} strokeWidth={2} aria-hidden="true"
              style={{ color: 'var(--ink-3)', transform: suggestionsOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
            />
          </button>

          {suggestionsOpen && (
            <div style={{ borderTop: '1px solid var(--line)' }}>
              <div style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="card-meta num">Skalierung {factor !== 1 ? `×${factor.toFixed(2)}` : '1,00×'}</span>
                  <button type="button" className="btn-secondary" style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }} onClick={shuffle}>
                    <IconRefresh width={14} height={14} strokeWidth={1.8} aria-hidden="true" />
                    Neu mischen
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }} role="group" aria-label="Ernährungsfilter">
                  {DIET_OPTIONS.map(opt => (
                    <button
                      key={opt.key}
                      type="button"
                      className={`pill ${diet === opt.key ? 'ok' : 'muted'}`}
                      style={{ minHeight: 32, padding: '0 10px' }}
                      onClick={() => changeDiet(opt.key)}
                      aria-pressed={diet === opt.key}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                {meals.map(m => {
                  const isOpen = openSlot === m.slot.key;
                  const eaten = loggedKeys.has(m.slot.key);
                  return (
                    <div key={m.slot.key} style={{ borderTop: '1px solid var(--line)' }}>
                      <div className="meal-row-wrap">
                        <button
                          type="button"
                          className="acc-btn"
                          style={{ flex: 1 }}
                          onClick={() => setOpenSlot(isOpen ? null : m.slot.key)}
                          aria-expanded={isOpen}
                        >
                          <div>
                            <div className="card-meta">{m.slot.label} · {m.slot.hint}</div>
                            <div className="row-title">{m.name}</div>
                            <div className="row-sub num">{m.kcal} kcal · {m.prot}g P · {m.carb}g KH · {m.fat}g F</div>
                          </div>
                          <IconChevronDown
                            width={16} height={16} strokeWidth={1.8} aria-hidden="true"
                            style={{ color: 'var(--ink-3)', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
                          />
                        </button>
                        <button
                          type="button"
                          className={`meal-log-btn${eaten ? ' done' : ''}`}
                          onClick={() => logMeal(m)}
                          aria-label={`${m.name} als gegessen loggen`}
                        >
                          <IconCheck width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
                          <span>{eaten ? '+1' : 'Log'}</span>
                        </button>
                      </div>
                      {isOpen && (
                        <div className="acc-body">
                          <div style={{ marginBottom: 6, color: 'var(--ink-1)', fontWeight: 500 }}>
                            Zutaten{factor !== 1 ? ` (Richtwert ×${factor.toFixed(2)})` : ''}:
                          </div>
                          <ul style={{ paddingLeft: 18, marginBottom: 8 }}>
                            {m.ing.map((item, idx) => <li key={idx}>{item}</li>)}
                          </ul>
                          <div>{m.prep}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Block 4b: Collapsible Shopping List */}
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <button
            type="button"
            className="acc-btn"
            onClick={() => setShopOpen(o => !o)}
            aria-expanded={shopOpen}
          >
            <div>
              <div className="card-title">Einkaufsliste</div>
              <div className="card-meta" style={{ marginTop: 2 }}>{shopItems.length} Zutaten für {shopDays === 1 ? 'heute' : '3 Tage'}</div>
            </div>
            <IconChevronDown
              width={16} height={16} strokeWidth={2} aria-hidden="true"
              style={{ color: 'var(--ink-3)', transform: shopOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
            />
          </button>
          {shopOpen && (
            <div style={{ padding: '10px 14px 12px', borderTop: '1px solid var(--line)' }}>
              <div className="card-head" style={{ marginBottom: 8 }}>
                <span className="card-meta">Zeitraum</span>
                <div className="mini-seg" role="group" aria-label="Tage für Einkaufsliste">
                  {[1, 3].map(d => (
                    <button key={d} type="button" className={shopDays === d ? 'on' : ''} onClick={() => setShopDays(d)}>
                      {d === 1 ? 'Heute' : '3 Tage'}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {shopItems.map(it => {
                  const done = !!checkedShop[it.key];
                  return (
                    <button
                      key={it.key}
                      type="button"
                      className={`shop-row${done ? ' done' : ''}`}
                      onClick={() => setCheckedShop(prev => ({ ...prev, [it.key]: !prev[it.key] }))}
                      aria-pressed={done}
                    >
                      <span className="chk" aria-hidden="true">{done ? '✓' : ''}</span>
                      <span>{it.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Block 4c: Collapsible Protein Reference */}
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <button
            type="button"
            className="acc-btn"
            onClick={() => setRefOpen(o => !o)}
            aria-expanded={refOpen}
          >
            <div>
              <div className="card-title">Proteinquellen-Übersicht</div>
              <div className="card-meta" style={{ marginTop: 2 }}>{FOOD_SECTIONS.length} Kategorien · Roh-/Trockengewicht</div>
            </div>
            <IconChevronDown
              width={16} height={16} strokeWidth={2} aria-hidden="true"
              style={{ color: 'var(--ink-3)', transform: refOpen ? 'rotate(180deg)' : 'none', transition: 'transform 150ms', flexShrink: 0 }}
            />
          </button>
          {refOpen && (
            <div style={{ padding: '10px 14px 12px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {FOOD_SECTIONS.map(sec => (
                <div key={sec.title}>
                  <h3 className="card-title" style={{ marginBottom: 4 }}>{sec.title}</h3>
                  {sec.items.map(([food, val]) => (
                    <div key={food} className="list-row" style={{ padding: '6px 0' }}>
                      <span className="row-title">{food}</span>
                      <span className="card-meta num">{val}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="disclaimer">
          Allgemeine Richtwerte zur Orientierung — keine medizinische oder ernährungstherapeutische Beratung.
        </p>
      </div>
    </div>
  );
}
