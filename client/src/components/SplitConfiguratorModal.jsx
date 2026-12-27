import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppState.jsx';
import { buildCustomSplit, SPLIT_DAY_PRESETS } from '../../../shared/seed-data.js';
import { DE_FULL } from '../util.js';
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash, IconX } from './Icons.jsx';

const SPLIT_FAMILIES = [
  { key: 'upperLower', title: 'Ober- / Unterkörper', sub: 'OK / UK · Anzahl frei' },
  { key: 'ppl', title: 'Push / Pull / Legs', sub: 'PPL · 3× bis 6×' },
  { key: 'arnold', title: 'Arnold-Split', sub: 'B&R / S&A / Beine · 3×–6×' },
  { key: 'fullBody', title: 'Ganzkörper', sub: 'GK · 2× bis 5×' },
  { key: 'home', title: 'Home / Körpergewicht', sub: 'Ohne Studio · 2×–5×' },
];

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function CountStepper({ label, value, min = 0, max = 4, onChange }) {
  return (
    <div className="split-stepper-row">
      <span className="row-title">{label}</span>
      <div className="split-stepper-ctrl">
        <button
          type="button"
          className="rest-btn"
          style={{ minWidth: 34, minHeight: 34, fontSize: 16 }}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`${label} verringern`}
        >
          −
        </button>
        <span className="num split-stepper-val">{value}</span>
        <button
          type="button"
          className="rest-btn"
          style={{ minWidth: 34, minHeight: 34, fontSize: 16 }}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`${label} erhöhen`}
        >
          +
        </button>
      </div>
    </div>
  );
}

function makeUniqueId(base, existingIds) {
  const clean = String(base || 'tag').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'tag';
  let candidate = clean;
  let i = 2;
  while (existingIds.has(candidate)) {
    candidate = `${clean}_${i}`;
    i++;
  }
  return candidate;
}

export default function SplitConfiguratorModal({ open, onClose, onApplied }) {
  const { state, applyCustomSplit, showToast } = useApp();
  const [mode, setMode] = useState('template'); // template | custom
  const [saving, setSaving] = useState(false);

  // Template builder options
  const [splitType, setSplitType] = useState('upperLower');
  const [upperCount, setUpperCount] = useState(2);
  const [lowerCount, setLowerCount] = useState(2);
  const [pushCount, setPushCount] = useState(1);
  const [pullCount, setPullCount] = useState(1);
  const [legsCount, setLegsCount] = useState(1);
  const [chestBackCount, setChestBackCount] = useState(1);
  const [shouldersArmsCount, setShouldersArmsCount] = useState(1);
  const [arnoldLegsCount, setArnoldLegsCount] = useState(1);
  const [daysCount, setDaysCount] = useState(3);
  const [tplWeek, setTplWeek] = useState(null);

  // Custom day editor states
  const [draftDays, setDraftDays] = useState([]);
  const [draftWeek, setDraftWeek] = useState([]);
  const [customSubtitle, setCustomSubtitle] = useState('');
  const [addPickerOpen, setAddPickerOpen] = useState(false);

  const built = useMemo(
    () => buildCustomSplit({
      splitType,
      upperCount,
      lowerCount,
      pushCount,
      pullCount,
      legsCount,
      chestBackCount,
      shouldersArmsCount,
      arnoldLegsCount,
      daysCount,
    }),
    [
      splitType, upperCount, lowerCount,
      pushCount, pullCount, legsCount,
      chestBackCount, shouldersArmsCount, arnoldLegsCount,
      daysCount,
    ]
  );

  // Refresh editable week whenever generated split changes
  useEffect(() => {
    setTplWeek(built.week.map(w => ({ ...w })));
  }, [built.week]);

  // Initialize custom editor from live state when modal opens
  useEffect(() => {
    if (!open || !state) return;
    setMode('template');
    setSaving(false);
    setAddPickerOpen(false);
    setDraftDays(structuredClone(state.plan || []));
    setDraftWeek((state.week || []).map(w => ({ ...w })));
    setCustomSubtitle(state.user?.subtitle || '');
  }, [open, state]);

  if (!open) return null;

  const activeTplWeek = tplWeek || built.week;
  const totalTplSets = built.days.reduce((a, d) => a + (d.sets || 0), 0);

  async function saveTemplateSplit() {
    if (saving) return;
    setSaving(true);
    try {
      const ok = await applyCustomSplit({
        days: built.days,
        week: activeTplWeek,
        subtitle: built.subtitle,
      });
      if (ok) {
        onApplied?.(built.days[0]?.id || null);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  }

  function updateDraftDay(idx, patch) {
    setDraftDays(prev => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  }

  function moveDraftDay(idx, delta) {
    const to = idx + delta;
    if (to < 0 || to >= draftDays.length) return;
    setDraftDays(prev => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function duplicateDraftDay(idx) {
    if (draftDays.length >= 14) { showToast('Maximal 14 Trainingstage erlaubt', 'err'); return; }
    const src = draftDays[idx];
    const existing = new Set(draftDays.map(d => d.id));
    const newId = makeUniqueId(src.id, existing);
    const copy = {
      ...structuredClone(src),
      id: newId,
      name: `${src.name} (Kopie)`.slice(0, 40),
      abbr: `${src.abbr.slice(0, 6)} 2`.slice(0, 8),
      exercises: (src.exercises || []).map((ex, i) => ({ ...ex, id: `${newId}_${i + 1}` })),
    };
    setDraftDays(prev => [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]);
  }

  function deleteDraftDay(idx) {
    if (draftDays.length <= 1) { showToast('Mindestens ein Trainingstag muss bleiben', 'err'); return; }
    const target = draftDays[idx];
    setDraftDays(prev => prev.filter((_, i) => i !== idx));
    setDraftWeek(prev => prev.map(w => (w.id === target.id ? { ...w, id: 'rest' } : w)));
  }

  function addPresetDay(preset) {
    if (draftDays.length >= 14) { showToast('Maximal 14 Trainingstage erlaubt', 'err'); return; }
    const existing = new Set(draftDays.map(d => d.id));
    const newId = makeUniqueId(preset.key, existing);
    const src = preset.source;
    const exercises = src
      ? src.exercises.map((ex, i) => ({ ...ex, id: `${newId}_${i + 1}` }))
      : [];
    const sets = exercises.reduce((a, e) => a + (parseInt(e.sets, 10) || 0), 0);
    setDraftDays(prev => [
      ...prev,
      {
        id: newId,
        name: preset.label,
        abbr: preset.abbr,
        focus: src?.focus || 'Eigener Trainingstag',
        color: '#FC4C02',
        colorBg: '',
        grad: '',
        sets,
        mins: Math.max(20, Math.round(sets * 3 + 6)),
        exercises,
      },
    ]);
    setAddPickerOpen(false);
  }

  async function saveCustomDays() {
    if (saving) return;
    if (!draftDays.length) { showToast('Mindestens ein Trainingstag nötig', 'err'); return; }
    const invalid = draftDays.find(d => !String(d.name || '').trim());
    if (invalid) { showToast('Jeder Tag braucht einen Namen', 'err'); return; }
    setSaving(true);
    try {
      const cleaned = draftDays.map(d => ({
        ...d,
        name: String(d.name).trim().slice(0, 40),
        abbr: String(d.abbr || d.name).trim().slice(0, 8) || d.id.slice(0, 4).toUpperCase(),
        focus: String(d.focus || '').trim().slice(0, 120),
      }));
      const validIds = new Set(cleaned.map(d => d.id));
      const weekMap = new Map(draftWeek.map(w => [w.dow, w.id]));
      const cleanWeek = WEEK_ORDER.map(dow => {
        const val = weekMap.get(dow);
        return { dow, id: (validIds.has(val) || val === 'cardio' || val === 'rest') ? val : 'rest' };
      });
      const ok = await applyCustomSplit({
        days: cleaned,
        week: cleanWeek,
        subtitle: customSubtitle.trim() || `${cleaned.length}er Split`,
      });
      if (ok) {
        onApplied?.(cleaned[0]?.id || null);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Trainings-Split konfigurieren">
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">Split &amp; Tage anpassen</h2>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Schließen">
            <IconX width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <div className="seg" role="tablist" aria-label="Split-Modus">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'template'}
              className={`seg-btn${mode === 'template' ? ' active' : ''}`}
              onClick={() => setMode('template')}
            >
              Split-Vorlage
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'custom'}
              className={`seg-btn${mode === 'custom' ? ' active' : ''}`}
              onClick={() => setMode('custom')}
            >
              Eigene Tage ({draftDays.length})
            </button>
          </div>

          {mode === 'template' ? (
            <>
              <div>
                <div className="card-meta" style={{ marginBottom: 6 }}>Programm wählen</div>
                <div className="split-grid">
                  {SPLIT_FAMILIES.map(f => (
                    <button
                      key={f.key}
                      type="button"
                      className={`split-card${splitType === f.key ? ' active' : ''}`}
                      onClick={() => setSplitType(f.key)}
                    >
                      <span className="split-card-title">{f.title}</span>
                      <span className="split-card-sub">{f.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Day-Count Controls */}
              <div className="helper-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {splitType === 'upperLower' && (
                  <>
                    <div className="card-meta">Ober- &amp; Unterkörper-Tage pro Woche</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {[
                        [2, 2, '2 OK / 2 UK'],
                        [3, 1, '3 OK / 1 UK'],
                        [3, 2, '3 OK / 2 UK'],
                        [2, 1, '2 OK / 1 UK'],
                        [1, 1, '1 OK / 1 UK'],
                      ].map(([ok, uk, lbl]) => (
                        <button
                          key={lbl}
                          type="button"
                          className={`helper-pill${upperCount === ok && lowerCount === uk ? ' on' : ''}`}
                          style={{ minHeight: 30, fontSize: 11.5 }}
                          onClick={() => { setUpperCount(ok); setLowerCount(uk); }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <CountStepper label="Oberkörper-Tage" value={upperCount} min={0} max={4} onChange={v => { setUpperCount(v); if (v === 0 && lowerCount === 0) setLowerCount(1); }} />
                    <CountStepper label="Unterkörper-Tage" value={lowerCount} min={0} max={4} onChange={v => { setLowerCount(v); if (v === 0 && upperCount === 0) setUpperCount(1); }} />
                  </>
                )}

                {splitType === 'ppl' && (
                  <>
                    <div className="card-meta">Push / Pull / Legs pro Woche</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {[
                        [1, 1, 1, '3× PPL'],
                        [2, 2, 1, '5× (2/2/1)'],
                        [2, 2, 2, '6× PPL'],
                      ].map(([pu, pl, lg, lbl]) => (
                        <button
                          key={lbl}
                          type="button"
                          className={`helper-pill${pushCount === pu && pullCount === pl && legsCount === lg ? ' on' : ''}`}
                          style={{ minHeight: 30, fontSize: 11.5 }}
                          onClick={() => { setPushCount(pu); setPullCount(pl); setLegsCount(lg); }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <CountStepper label="Push-Tage" value={pushCount} min={0} max={2} onChange={v => { setPushCount(v); if (v + pullCount + legsCount === 0) setPullCount(1); }} />
                    <CountStepper label="Pull-Tage" value={pullCount} min={0} max={2} onChange={v => { setPullCount(v); if (v + pushCount + legsCount === 0) setPushCount(1); }} />
                    <CountStepper label="Beine-Tage" value={legsCount} min={0} max={2} onChange={v => { setLegsCount(v); if (v + pushCount + pullCount === 0) setPushCount(1); }} />
                  </>
                )}

                {splitType === 'arnold' && (
                  <>
                    <div className="card-meta">Arnold-Split Tage pro Woche</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {[
                        [1, 1, 1, '3× Arnold'],
                        [2, 2, 2, '6× Arnold'],
                      ].map(([cb, sa, lg, lbl]) => (
                        <button
                          key={lbl}
                          type="button"
                          className={`helper-pill${chestBackCount === cb && shouldersArmsCount === sa && arnoldLegsCount === lg ? ' on' : ''}`}
                          style={{ minHeight: 30, fontSize: 11.5 }}
                          onClick={() => { setChestBackCount(cb); setShouldersArmsCount(sa); setArnoldLegsCount(lg); }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <CountStepper label="Brust & Rücken" value={chestBackCount} min={0} max={2} onChange={v => { setChestBackCount(v); if (v + shouldersArmsCount + arnoldLegsCount === 0) setShouldersArmsCount(1); }} />
                    <CountStepper label="Schultern & Arme" value={shouldersArmsCount} min={0} max={2} onChange={v => { setShouldersArmsCount(v); if (v + chestBackCount + arnoldLegsCount === 0) setChestBackCount(1); }} />
                    <CountStepper label="Beine" value={arnoldLegsCount} min={0} max={2} onChange={v => { setArnoldLegsCount(v); if (v + chestBackCount + shouldersArmsCount === 0) setChestBackCount(1); }} />
                  </>
                )}

                {(splitType === 'fullBody' || splitType === 'home') && (
                  <>
                    <div className="card-meta">Trainingstage pro Woche</div>
                    <CountStepper label="Einheiten" value={daysCount} min={2} max={5} onChange={setDaysCount} />
                  </>
                )}
              </div>

              {/* Generated Split Preview */}
              <div>
                <div className="card-head" style={{ marginBottom: 6 }}>
                  <span className="card-title">{built.subtitle}</span>
                  <span className="card-meta num">{totalTplSets} Sätze/Wo.</span>
                </div>
                <div className="split-preview-chips">
                  {built.days.map(d => (
                    <span key={d.id} className="cal-chip num">
                      <strong style={{ color: 'var(--ink-1)' }}>{d.abbr}</strong> · {d.sets} S.
                    </span>
                  ))}
                </div>
              </div>

              {/* Editable Week Assignment (Mo–So) */}
              <div>
                <div className="card-meta" style={{ marginBottom: 6 }}>Wochenplan (Mo–So)</div>
                <div className="list">
                  {WEEK_ORDER.map(dow => {
                    const entry = activeTplWeek.find(w => w.dow === dow);
                    return (
                      <div key={dow} className="sched-edit-row">
                        <label className="sched-day-lbl" htmlFor={`tpl-dow-${dow}`}>{DE_FULL[dow]}</label>
                        <select
                          id={`tpl-dow-${dow}`}
                          className="sched-select"
                          value={entry?.id || 'rest'}
                          onChange={e => setTplWeek(prev => (prev || built.week).map(x => (x.dow === dow ? { ...x, id: e.target.value } : x)))}
                        >
                          {built.days.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                          <option value="cardio">Ausdauer</option>
                          <option value="rest">Ruhetag</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="card-meta">Bisherige Trainingslogs und Bestwerte bleiben erhalten.</p>
            </>
          ) : (
            <>
              <label className="field">
                <span className="field-lbl">Split-Titel / Untertitel</span>
                <input
                  className="field-input"
                  maxLength={60}
                  value={customSubtitle}
                  onChange={e => setCustomSubtitle(e.target.value)}
                  placeholder="z. B. 5er Split · 3× OK / 2× UK"
                />
              </label>

              <div className="stack-sm">
                {draftDays.map((d, idx) => (
                  <div key={d.id} className="split-day-card">
                    <div className="ed-grid" style={{ gridTemplateColumns: '1fr 82px' }}>
                      <input
                        className="field-input"
                        style={{ minHeight: 38 }}
                        maxLength={40}
                        value={d.name}
                        onChange={e => updateDraftDay(idx, { name: e.target.value })}
                        aria-label={`Name Tag ${idx + 1}`}
                      />
                      <input
                        className="field-input"
                        style={{ minHeight: 38, textAlign: 'center' }}
                        maxLength={8}
                        value={d.abbr}
                        onChange={e => updateDraftDay(idx, { abbr: e.target.value })}
                        aria-label={`Kürzel Tag ${idx + 1}`}
                      />
                    </div>
                    <input
                      className="field-input"
                      style={{ minHeight: 36, fontSize: 12.5 }}
                      maxLength={80}
                      value={d.focus || ''}
                      placeholder="Fokus (optional)"
                      onChange={e => updateDraftDay(idx, { focus: e.target.value })}
                      aria-label={`Fokus Tag ${idx + 1}`}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="card-meta num">{(d.exercises || []).length} Übungen · {d.sets || 0} S.</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button type="button" className="rest-btn" disabled={idx === 0} onClick={() => moveDraftDay(idx, -1)} aria-label="Nach oben">
                          <IconArrowUp width={14} height={14} strokeWidth={2} aria-hidden="true" />
                        </button>
                        <button type="button" className="rest-btn" disabled={idx === draftDays.length - 1} onClick={() => moveDraftDay(idx, 1)} aria-label="Nach unten">
                          <IconArrowDown width={14} height={14} strokeWidth={2} aria-hidden="true" />
                        </button>
                        <button type="button" className="helper-pill" style={{ minHeight: 30, fontSize: 11.5 }} onClick={() => duplicateDraftDay(idx)}>
                          Kopieren
                        </button>
                        <button
                          type="button"
                          className="rest-btn"
                          disabled={draftDays.length <= 1}
                          onClick={() => deleteDraftDay(idx)}
                          aria-label={`${d.name} löschen`}
                        >
                          <IconTrash width={14} height={14} strokeWidth={1.8} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {addPickerOpen ? (
                <div className="helper-box">
                  <div className="card-head" style={{ marginBottom: 6 }}>
                    <span className="card-meta">Neuen Tag aus Vorlage anlegen</span>
                    <button type="button" className="helper-pill" style={{ minHeight: 28, padding: '0 8px' }} onClick={() => setAddPickerOpen(false)}>
                      <IconX width={13} height={13} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {SPLIT_DAY_PRESETS.map(p => (
                      <button
                        key={p.key}
                        type="button"
                        className="helper-pill"
                        onClick={() => addPresetDay(p)}
                      >
                        + {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={() => setAddPickerOpen(true)}>
                  <IconPlus width={15} height={15} strokeWidth={2} aria-hidden="true" />
                  Trainingstag hinzufügen
                </button>
              )}

              <div>
                <div className="card-meta" style={{ marginBottom: 6 }}>Wochenplan (Mo–So)</div>
                <div className="list">
                  {WEEK_ORDER.map(dow => {
                    const entry = draftWeek.find(w => w.dow === dow);
                    return (
                      <div key={dow} className="sched-edit-row">
                        <label className="sched-day-lbl" htmlFor={`cus-dow-${dow}`}>{DE_FULL[dow]}</label>
                        <select
                          id={`cus-dow-${dow}`}
                          className="sched-select"
                          value={entry?.id || 'rest'}
                          onChange={e => setDraftWeek(prev => {
                            const exists = prev.some(x => x.dow === dow);
                            if (exists) return prev.map(x => (x.dow === dow ? { ...x, id: e.target.value } : x));
                            return [...prev, { dow, id: e.target.value }];
                          })}
                        >
                          {draftDays.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                          <option value="cardio">Ausdauer</option>
                          <option value="rest">Ruhetag</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="sheet-foot">
          <button type="button" className="btn-secondary" onClick={onClose}>Abbrechen</button>
          <button
            type="button"
            className="btn-primary"
            disabled={saving}
            onClick={mode === 'template' ? saveTemplateSplit : saveCustomDays}
          >
            {saving ? 'Speichert…' : mode === 'template' ? 'Split übernehmen' : 'Änderungen speichern'}
          </button>
        </div>
      </div>
    </div>
  );
}
