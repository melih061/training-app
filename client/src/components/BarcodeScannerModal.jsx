import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { api } from '../api.js';
import { IconBarcode, IconX } from './Icons.jsx';

const RECENT_KEY = 'ta_recent_barcodes';

function readRecent() {
  try {
    const arr = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(arr) ? arr.slice(0, 6) : [];
  } catch { return []; }
}

function saveRecent(item) {
  try {
    const prev = readRecent().filter(x => x.id !== item.id && x.name !== item.name);
    const next = [item, ...prev].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    return next;
  } catch { return readRecent(); }
}

export default function BarcodeScannerModal({ open, onClose, userId, onLogMeal, showToast }) {
  const containerId = 'ta-barcode-reader';
  const scannerRef = useRef(null);
  const [manualCode, setManualCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [status, setStatus] = useState('');
  const [food, setFood] = useState(null);
  const [sourceTag, setSourceTag] = useState('');
  const [grams, setGrams] = useState(100);
  const [recent, setRecent] = useState(() => readRecent());
  const [savingCustom, setSavingCustom] = useState(false);

  async function stopScanner() {
    if (scannerRef.current) {
      try { await scannerRef.current.stop(); } catch { /* ignore */ }
      try { scannerRef.current.clear(); } catch { /* ignore */ }
      scannerRef.current = null;
    }
    setScanning(false);
  }

  useEffect(() => {
    if (!open) { stopScanner(); return; }
    setFood(null);
    setSourceTag('');
    setStatus('');
    setRecent(readRecent());
    return () => { stopScanner(); };
  }, [open]);

  function selectFood(item, srcLabel = '') {
    setFood(item);
    setSourceTag(srcLabel || item.source || 'Open Food Facts');
    setGrams(item.defaultG || 100);
  }

  async function lookupBarcode(rawCode) {
    const code = String(rawCode || '').replace(/[^0-9A-Za-z]/g, '');
    if (code.length < 6) { setStatus('Bitte gültige EAN eingeben (mind. 6 Stellen)'); return; }
    setStatus('Suche in Open Food Facts DE…');
    try {
      const res = await api.foodByBarcode(code);
      const src = res.source === 'cache' ? 'Cache' : 'Open Food Facts';
      selectFood(res.food, src);
      setRecent(saveRecent({ ...res.food, barcode: code, source: src }));
      setStatus(res.source === 'cache' ? 'Aus lokalem Cache geladen' : 'Über Open Food Facts gefunden');
      await stopScanner();
    } catch (e) {
      setStatus(e.message || 'Produkt nicht gefunden');
    }
  }

  async function startCameraScan() {
    setStatus('Starte Kamera…');
    try {
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;
      setScanning(true);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 120 } },
        decoded => {
          setManualCode(decoded);
          lookupBarcode(decoded);
        },
        () => {}
      );
      setStatus('Barcode im Rahmen ausrichten');
    } catch {
      setScanning(false);
      setStatus('Kamera nicht verfügbar — EAN manuell eingeben.');
    }
  }

  async function saveAsCustom() {
    if (!food || !userId || savingCustom) return;
    setSavingCustom(true);
    try {
      await api.createFood(userId, {
        name: food.name,
        brand: food.brand || '',
        barcode: food.barcode || manualCode || undefined,
        kcal: Number(food.kcal) || 0,
        prot: Number(food.prot) || 0,
        carb: Number(food.carb) || 0,
        fat: Number(food.fat) || 0,
        defaultG: Math.round(Number(grams) || 100),
      });
      showToast?.('Als eigenes Lebensmittel gespeichert', 'ok');
    } catch (e) {
      showToast?.(e.message || 'Speichern fehlgeschlagen', 'err');
    } finally {
      setSavingCustom(false);
    }
  }

  async function logSelected() {
    if (!food) return;
    const f = grams / 100;
    const ok = await onLogMeal({
      mealKey: 'barcode',
      label: food.brand ? `${food.name} (${food.brand})`.slice(0, 80) : food.name.slice(0, 80),
      kcal: Math.round(food.kcal * f),
      prot: Math.round(food.prot * f),
      carb: Math.round(food.carb * f),
      fat: Math.round(food.fat * f),
      grams,
      source: 'barcode',
      foodId: food.id,
    });
    if (ok) onClose();
  }

  if (!open) return null;
  const f = grams / 100;
  const chipGrams = [...new Set([30, 50, 100, 150, 250, ...(food?.defaultG ? [Math.round(food.defaultG)] : [])])]
    .filter(g => g >= 5 && g <= 1000)
    .sort((a, b) => a - b);

  return (
    <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) { stopScanner(); onClose(); } }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Barcode-Scanner">
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">Barcode scannen</h2>
          </div>
          <button type="button" className="sheet-close" onClick={() => { stopScanner(); onClose(); }} aria-label="Schließen">
            <IconX width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          {!food && (
            <>
              {/* Crisp Viewfinder Frame (no glowing animated laser) */}
              <div className="scan-frame barcode">
                <span className="scan-corner tl" aria-hidden="true" />
                <span className="scan-corner tr" aria-hidden="true" />
                <span className="scan-corner bl" aria-hidden="true" />
                <span className="scan-corner br" aria-hidden="true" />
                <div id={containerId} className="barcode-box" style={{ display: scanning ? 'block' : 'none', border: 'none', minHeight: 190 }} />
                {scanning && <div className="scan-guide-line" aria-hidden="true" />}
                {!scanning && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '24px 16px', textAlign: 'center' }}>
                    <span className="nut-trigger-ico" style={{ width: 42, height: 42, borderRadius: 12 }}>
                      <IconBarcode width={22} height={22} strokeWidth={1.8} aria-hidden="true" />
                    </span>
                    <div className="card-meta">EAN / GTIN auf der Verpackung scannen</div>
                  </div>
                )}
                <span className="scan-overlay-pill" style={{ left: 16, bottom: 16 }}>
                  {scanning ? 'Kamera aktiv' : 'Bereit'}
                </span>
              </div>

              {!scanning ? (
                <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={startCameraScan}>
                  Kamera-Scanner starten
                </button>
              ) : (
                <button type="button" className="btn-secondary" style={{ width: '100%' }} onClick={stopScanner}>
                  Kamera stoppen
                </button>
              )}

              <form onSubmit={e => { e.preventDefault(); lookupBarcode(manualCode); }} style={{ display: 'flex', gap: 8 }}>
                <input
                  className="field-input"
                  inputMode="numeric"
                  placeholder="EAN-Nummer eingeben (z. B. 4008400…)"
                  value={manualCode}
                  onChange={e => setManualCode(e.target.value)}
                  aria-label="EAN Barcode"
                  style={{ flex: 1 }}
                />
                <button type="submit" className="btn-secondary" style={{ minWidth: 86 }}>Suchen</button>
              </form>

              {recent.length > 0 && (
                <div>
                  <div className="card-meta" style={{ marginBottom: 6 }}>Zuletzt gescannt</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {recent.map(item => (
                      <button
                        key={item.id || item.name}
                        type="button"
                        className="helper-pill"
                        style={{ minHeight: 32, fontSize: 12 }}
                        onClick={() => selectFood(item, item.source || 'Cache')}
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {status && <div className="card-meta">{status}</div>}

          {food && (
            <div className="stack-sm">
              <div className="verify-item">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="row-title">{food.name}</div>
                    {food.brand && <div className="card-meta">{food.brand}</div>}
                  </div>
                  <span className="food-src-tag">{sourceTag}</span>
                </div>

                {/* per 100g strip */}
                <div className="scan-per100">
                  <div><span className="card-meta">kcal/100g</span><strong className="num">{food.kcal}</strong></div>
                  <div><span className="card-meta">Protein</span><strong className="num">{food.prot} g</strong></div>
                  <div><span className="card-meta">KH</span><strong className="num">{food.carb} g</strong></div>
                  <div><span className="card-meta">Fett</span><strong className="num">{food.fat} g</strong></div>
                </div>
              </div>

              <div className="verify-item">
                <div className="card-meta">Portion wählen</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {chipGrams.map(g => (
                    <button key={g} type="button" className={`helper-pill${grams === g ? ' on' : ''}`} style={{ minHeight: 30, fontSize: 11.5 }} onClick={() => setGrams(g)}>
                      {g} g
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  className="verify-range"
                  min={5}
                  max={600}
                  step={5}
                  value={Math.min(600, grams)}
                  onChange={e => setGrams(Math.max(5, Math.min(2000, Number(e.target.value) || 5)))}
                  aria-label="Portion in Gramm"
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button type="button" className="rest-btn" onClick={() => setGrams(g => Math.max(5, g - 25))}>−25g</button>
                  <input
                    className="field-input"
                    type="number" inputMode="numeric" min="5" max="2000"
                    value={grams}
                    onChange={e => setGrams(Math.max(5, Math.min(2000, Number(e.target.value) || 5)))}
                    style={{ textAlign: 'center', flex: 1 }}
                  />
                  <button type="button" className="rest-btn" onClick={() => setGrams(g => Math.min(2000, g + 25))}>+25g</button>
                </div>
              </div>

              <div className="scan-summary-bar">
                <div>
                  <div className="card-meta">Portion ({grams} g)</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--acc)', lineHeight: 1.15 }} className="num">
                    {Math.round(food.kcal * f)} kcal
                  </div>
                </div>
                <div className="card-meta num" style={{ textAlign: 'right' }}>
                  <div><strong style={{ color: 'var(--ink-1)' }}>{Math.round(food.prot * f)} g</strong> P</div>
                  <div>{Math.round(food.carb * f)} g KH · {Math.round(food.fat * f)} g F</div>
                </div>
              </div>

              {userId && food.source !== 'custom' && (
                <button type="button" className="btn-secondary" style={{ width: '100%', minHeight: 38, fontSize: 12.5 }} disabled={savingCustom} onClick={saveAsCustom}>
                  {savingCustom ? 'Speichert…' : 'Als eigenes speichern'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="sheet-foot">
          {food ? (
            <>
              <button type="button" className="btn-secondary" onClick={() => setFood(null)}>Neu scannen</button>
              <button type="button" className="btn-primary" onClick={logSelected}>Zu Heute hinzufügen</button>
            </>
          ) : (
            <button type="button" className="btn-secondary" onClick={() => { stopScanner(); onClose(); }}>Schließen</button>
          )}
        </div>
      </div>
    </div>
  );
}
