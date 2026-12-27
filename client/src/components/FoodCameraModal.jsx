import { useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { IconCamera, IconPlus, IconUpload, IconX } from './Icons.jsx';

const MEAL_SLOT_OPTIONS = [
  { key: 'breakfast', label: 'Frühstück' },
  { key: 'lunch', label: 'Mittag' },
  { key: 'dinner', label: 'Abend' },
  { key: 'camera', label: 'Snack' },
];

const QUICK_HINTS = [
  '200g Hähnchen, 220g Reis',
  '250g Skyr, Beeren',
  '80g Haferflocken, 30g Whey',
];

export default function FoodCameraModal({ open, onClose, userId, onLogMeal, showToast }) {
  const camRef = useRef(null);
  const galleryRef = useRef(null);
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [plateCm, setPlateCm] = useState(26);
  const [mealSlot, setMealSlot] = useState('lunch');
  const [hint, setHint] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [items, setItems] = useState([]);
  const [extraOpen, setExtraOpen] = useState(false);
  const [extraName, setExtraName] = useState('');
  const [extraGrams, setExtraGrams] = useState(100);
  const [extraKcal100, setExtraKcal100] = useState('');
  const [extraProt100, setExtraProt100] = useState('');

  function resetAll() {
    setImageDataUrl('');
    setHint('');
    setResult(null);
    setItems([]);
    setExtraOpen(false);
  }

  function onFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImageDataUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  }

  async function runAnalyze() {
    setAnalyzing(true);
    try {
      const res = await api.analyzeFoodPhoto(userId, { imageDataUrl, hint, plateCm });
      setResult(res);
      setItems((res.items || []).map(it => ({ ...it })));
    } catch (e) {
      showToast?.(e.message || 'Analyse fehlgeschlagen', 'err');
    } finally {
      setAnalyzing(false);
    }
  }

  function updateGrams(idx, nextG) {
    const g = Math.max(5, Math.min(1500, Math.round(Number(nextG) || 5)));
    setItems(prev => prev.map((it, i) => (i === idx ? { ...it, grams: g } : it)));
  }

  function removeItem(idx) {
    setItems(prev => prev.filter((_, i) => i !== idx));
  }

  function addHiddenFat(label, grams, kcal100, fat100) {
    setItems(prev => [
      ...prev,
      { foodId: `extra-${Date.now()}`, name: label, state: 'fertig', grams, minG: 2, maxG: 60, kcal100, prot100: 0, carb100: 0, fat100, confidence: 1 },
    ]);
  }

  function addManualIngredient(e) {
    e.preventDefault();
    if (!extraName.trim() || extraKcal100 === '') return;
    setItems(prev => [
      ...prev,
      {
        foodId: `manual-${Date.now()}`,
        name: extraName.trim(),
        state: 'fertig',
        grams: Math.max(5, Math.round(Number(extraGrams) || 100)),
        minG: 5,
        maxG: 1000,
        kcal100: Math.max(0, Number(extraKcal100) || 0),
        prot100: Math.max(0, Number(extraProt100) || 0),
        carb100: 0,
        fat100: 0,
        confidence: 1,
      },
    ]);
    setExtraName('');
    setExtraGrams(100);
    setExtraKcal100('');
    setExtraProt100('');
    setExtraOpen(false);
  }

  const totals = useMemo(() => items.reduce((a, it) => {
    const f = (Number(it.grams) || 0) / 100;
    return {
      kcal: a.kcal + Math.round((Number(it.kcal100) || 0) * f),
      prot: a.prot + Math.round((Number(it.prot100) || 0) * f),
      carb: a.carb + Math.round((Number(it.carb100) || 0) * f),
      fat: a.fat + Math.round((Number(it.fat100) || 0) * f),
      grams: a.grams + Math.round(Number(it.grams) || 0),
    };
  }, { kcal: 0, prot: 0, carb: 0, fat: 0, grams: 0 }), [items]);

  async function logAll() {
    if (!items.length) return;
    const summaryLabel = items.length === 1
      ? items[0].name
      : `${items[0].name.split(' ')[0]} + ${items.length - 1} weitere`;
    const ok = await onLogMeal({
      mealKey: mealSlot,
      label: summaryLabel.slice(0, 80),
      kcal: totals.kcal,
      prot: totals.prot,
      carb: totals.carb,
      fat: totals.fat,
      grams: totals.grams,
      source: 'camera',
    });
    if (ok) {
      resetAll();
      onClose();
    }
  }

  if (!open) return null;

  return (
    <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Foto-Scan Mahlzeit">
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">Foto-Scan</h2>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Schließen">
            <IconX width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          <input ref={galleryRef} type="file" accept="image/*" hidden onChange={onFile} />

          {/* Viewfinder Frame with crisp Strava-Orange corner brackets */}
          <div className="scan-frame">
            <span className="scan-corner tl" aria-hidden="true" />
            <span className="scan-corner tr" aria-hidden="true" />
            <span className="scan-corner bl" aria-hidden="true" />
            <span className="scan-corner br" aria-hidden="true" />

            {imageDataUrl ? (
              <>
                <img src={imageDataUrl} alt="Vorschau der Mahlzeit" className="cam-preview" style={{ maxHeight: 210, borderRadius: 10, border: 'none' }} />
                <span className="scan-overlay-pill" style={{ left: 16, bottom: 16 }}>Ø {plateCm} cm</span>
                <button
                  type="button"
                  className="helper-pill"
                  style={{ position: 'absolute', top: 10, right: 10 }}
                  onClick={() => camRef.current?.click()}
                >
                  Neu
                </button>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '20px 14px', textAlign: 'center' }}>
                <span className="nut-trigger-ico" style={{ width: 42, height: 42, borderRadius: 12 }}>
                  <IconCamera width={21} height={21} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <div className="row-title">Mahlzeit fotografieren oder wählen</div>
                  <div className="card-meta" style={{ marginTop: 2 }}>Mit Teller-Referenz für genauere Gramm-Schätzung</div>
                </div>
                <div style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 260 }}>
                  <button type="button" className="btn-primary" style={{ flex: 1, minHeight: 38, fontSize: 12.5 }} onClick={() => camRef.current?.click()}>
                    <IconCamera width={14} height={14} strokeWidth={2} aria-hidden="true" />
                    Kamera
                  </button>
                  <button type="button" className="btn-secondary" style={{ flex: 1, minHeight: 38, fontSize: 12.5 }} onClick={() => galleryRef.current?.click()}>
                    <IconUpload width={14} height={14} strokeWidth={2} aria-hidden="true" />
                    Galerie
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Meal Slot Selector */}
          <div className="mini-seg" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', width: '100%' }} role="group" aria-label="Mahlzeit wählen">
            {MEAL_SLOT_OPTIONS.map(s => (
              <button key={s.key} type="button" className={mealSlot === s.key ? 'acc on' : ''} style={{ padding: '0 4px', fontSize: 11.5 }} onClick={() => setMealSlot(s.key)}>
                {s.label}
              </button>
            ))}
          </div>

          <div className="field-row">
            <div className="field">
              <span className="field-lbl">Teller-Referenz</span>
              <div className="mini-seg" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 4 }}>
                {[22, 26, 30].map(cm => (
                  <button
                    key={cm}
                    type="button"
                    className={`helper-pill${plateCm === cm ? ' on' : ''}`}
                    style={{ justifyContent: 'center', whiteSpace: 'nowrap', padding: '0 6px', fontSize: 11.5 }}
                    onClick={() => setPlateCm(cm)}
                  >
                    {cm}&nbsp;cm
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              <span className="field-lbl">Hinweis (optional)</span>
              <input
                className="field-input"
                placeholder="z. B. Hähnchen, Reis"
                value={hint}
                onChange={e => setHint(e.target.value)}
              />
            </label>
          </div>

          {!result && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {QUICK_HINTS.map(q => (
                  <button key={q} type="button" className="helper-pill" style={{ minHeight: 30, fontSize: 11.5 }} onClick={() => setHint(q)}>
                    {q}
                  </button>
                ))}
              </div>
              <button type="button" className="btn-primary" disabled={analyzing} onClick={runAnalyze}>
                {analyzing ? 'Analysiere…' : 'Analysieren'}
              </button>
            </>
          )}

          {result && (
            <>
              {/* Live Summary Banner */}
              <div className="scan-summary-bar">
                <div>
                  <div className="card-meta">Summe · {totals.grams} g</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--acc)', lineHeight: 1.15 }} className="num">
                    {totals.kcal} kcal
                  </div>
                </div>
                <div className="card-meta num" style={{ textAlign: 'right' }}>
                  <div><strong style={{ color: 'var(--ink-1)' }}>{totals.prot} g</strong> P</div>
                  <div>{totals.carb} g KH · {totals.fat} g F</div>
                </div>
              </div>

              {result.notice && <div className="card-meta">{result.notice}</div>}

              <div className="stack-sm">
                {items.map((it, idx) => {
                  const f = (Number(it.grams) || 0) / 100;
                  const kcal = Math.round((Number(it.kcal100) || 0) * f);
                  const prot = Math.round((Number(it.prot100) || 0) * f);
                  return (
                    <div key={it.foodId + idx} className="verify-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div>
                          <div className="row-title">{it.name}</div>
                          <div className="card-meta num">{it.state} · {kcal} kcal · {prot} g P</div>
                        </div>
                        <button type="button" className="helper-pill" style={{ padding: '0 8px' }} onClick={() => removeItem(idx)} aria-label={`${it.name} entfernen`}>
                          <IconX width={13} height={13} strokeWidth={2} aria-hidden="true" />
                        </button>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button type="button" className="rest-btn" onClick={() => updateGrams(idx, it.grams - 25)}>−25g</button>
                        <input
                          type="range"
                          className="verify-range"
                          min={Math.max(5, Math.min(20, it.grams - 100))}
                          max={Math.max(250, it.grams + 200)}
                          step={5}
                          value={it.grams}
                          onChange={e => updateGrams(idx, e.target.value)}
                          aria-label={`${it.name} Gramm`}
                        />
                        <button type="button" className="rest-btn" onClick={() => updateGrams(idx, it.grams + 25)}>+25g</button>
                        <span className="num" style={{ minWidth: 46, textAlign: 'right', fontWeight: 700 }}>{it.grams} g</span>
                      </div>
                      <div style={{ display: 'flex', gap: 5 }}>
                        {[100, 150, 250].map(g => (
                          <button key={g} type="button" className={`helper-pill${it.grams === g ? ' on' : ''}`} style={{ minHeight: 28, fontSize: 11 }} onClick={() => updateGrams(idx, g)}>
                            {g} g
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <div className="card-meta" style={{ marginBottom: 6 }}>{result.hiddenFatPrompt}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button type="button" className="helper-pill" onClick={() => addHiddenFat('Olivenöl (1 TL)', 5, 884, 100)}>
                    <IconPlus width={12} height={12} strokeWidth={2} aria-hidden="true" /> 1 TL Öl (+44 kcal)
                  </button>
                  <button type="button" className="helper-pill" onClick={() => addHiddenFat('Olivenöl (1 EL)', 12, 884, 100)}>
                    <IconPlus width={12} height={12} strokeWidth={2} aria-hidden="true" /> 1 EL Öl (+106 kcal)
                  </button>
                  <button type="button" className="helper-pill" onClick={() => addHiddenFat('Sauce / Dressing', 25, 220, 18)}>
                    <IconPlus width={12} height={12} strokeWidth={2} aria-hidden="true" /> +Sauce (+55 kcal)
                  </button>
                  <button type="button" className={`helper-pill${extraOpen ? ' on' : ''}`} onClick={() => setExtraOpen(o => !o)}>
                    <IconPlus width={12} height={12} strokeWidth={2} aria-hidden="true" /> Zutat
                  </button>
                </div>
              </div>

              {extraOpen && (
                <form onSubmit={addManualIngredient} className="verify-item">
                  <div className="card-meta">Weitere Zutat hinzufügen (Werte pro 100 g)</div>
                  <input className="field-input" placeholder="Name (z. B. Avocado)" value={extraName} onChange={e => setExtraName(e.target.value)} />
                  <div className="field-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    <input className="field-input" type="number" inputMode="numeric" placeholder="Gramm" value={extraGrams} onChange={e => setExtraGrams(e.target.value)} />
                    <input className="field-input" type="number" inputMode="decimal" placeholder="kcal/100g" value={extraKcal100} onChange={e => setExtraKcal100(e.target.value)} />
                    <input className="field-input" type="number" inputMode="decimal" placeholder="P/100g" value={extraProt100} onChange={e => setExtraProt100(e.target.value)} />
                  </div>
                  <button type="submit" className="btn-secondary" style={{ minHeight: 38 }}>Übernehmen</button>
                </form>
              )}
            </>
          )}
        </div>

        <div className="sheet-foot">
          {result ? (
            <>
              <button type="button" className="btn-secondary" onClick={resetAll}>Zurück</button>
              <button type="button" className="btn-primary" disabled={!items.length} onClick={logAll}>
                Mahlzeit loggen
              </button>
            </>
          ) : (
            <button type="button" className="btn-secondary" onClick={onClose}>Schließen</button>
          )}
        </div>
      </div>
    </div>
  );
}
