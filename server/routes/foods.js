/* Foods database (German BLS cache + Open Food Facts DE live search & barcode)
   plus hybrid precision photo analysis endpoint. */

import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { db, getUser } from '../db.js';
import { BadRequest, validateFoodItem } from '../../shared/validate.js';

const r = Router();

const mapFoodRow = row => ({
  id: row.id,
  barcode: row.barcode || null,
  name: row.name,
  brand: row.brand || '',
  category: row.category || 'Basis',
  source: row.source || 'bls',
  kcal: Math.round((Number(row.kcal) || 0) * 10) / 10,
  prot: Math.round((Number(row.prot) || 0) * 10) / 10,
  carb: Math.round((Number(row.carb) || 0) * 10) / 10,
  fat: Math.round((Number(row.fat) || 0) * 10) / 10,
  defaultG: Number(row.default_g) || 100,
  state: row.state || 'fertig',
});

const parseOffProduct = p => {
  if (!p || !p.product_name) return null;
  const n = p.nutriments || {};
  const kcal = Number(n['energy-kcal_100g'] ?? n['energy-kcal'] ?? (Number(n.energy_100g) ? Number(n.energy_100g) / 4.184 : NaN));
  if (!Number.isFinite(kcal) || kcal < 0 || kcal > 1200) return null;
  const code = String(p.code || '').replace(/[^0-9]/g, '').slice(0, 32) || null;
  return {
    id: code ? `off-${code}` : `off-${randomUUID().slice(0, 12)}`,
    barcode: code,
    name: String(p.product_name_de || p.product_name || '').trim().slice(0, 100),
    brand: String(p.brands || '').split(',')[0].trim().slice(0, 60),
    category: 'Open Food Facts',
    source: 'off',
    kcal: Math.round(kcal * 10) / 10,
    prot: Math.round(Math.max(0, Math.min(100, Number(n.proteins_100g) || 0)) * 10) / 10,
    carb: Math.round(Math.max(0, Math.min(100, Number(n.carbohydrates_100g) || 0)) * 10) / 10,
    fat: Math.round(Math.max(0, Math.min(100, Number(n.fat_100g) || 0)) * 10) / 10,
    defaultG: 100,
    state: 'fertig',
  };
};

function cacheOffFood(f) {
  if (!f?.id || !f.name) return;
  try {
    db.prepare(`
      INSERT INTO foods (id, user_id, barcode, name, brand, category, source, aliases, kcal, prot, carb, fat, default_g, state, ts)
      VALUES (?, NULL, ?, ?, ?, ?, 'off', '', ?, ?, ?, ?, ?, 'fertig', ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name, brand = excluded.brand, kcal = excluded.kcal,
        prot = excluded.prot, carb = excluded.carb, fat = excluded.fat, ts = excluded.ts
    `).run(f.id, f.barcode, f.name, f.brand, f.category, f.kcal, f.prot, f.carb, f.fat, f.defaultG, Date.now());
  } catch { /* ignore cache write conflict */ }
}

async function fetchWithTimeout(url, timeoutMs = 3500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'TrainingApp/2.0 (personal fitness tracker)' },
    });
  } finally {
    clearTimeout(timer);
  }
}

/* GET /api/foods/search?q=... */
r.get('/foods/search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 80);
  const userId = req.user?.id ?? null;

  const localRows = q
    ? db.prepare(`
        SELECT * FROM foods
        WHERE (user_id IS NULL OR user_id = ?)
          AND (lower(name) LIKE ? OR lower(aliases) LIKE ? OR lower(brand) LIKE ?)
        ORDER BY CASE WHEN user_id IS NOT NULL THEN 0 WHEN source = 'bls' THEN 1 ELSE 2 END, name ASC
        LIMIT 25
      `).all(userId, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`)
    : db.prepare(`
        SELECT * FROM foods
        WHERE (user_id IS NULL OR user_id = ?)
        ORDER BY CASE WHEN user_id IS NOT NULL THEN 0 WHEN source = 'bls' THEN 1 ELSE 2 END, name ASC
        LIMIT 30
      `).all(userId);

  const local = localRows.map(mapFoodRow);
  const remoteDisabled = req.query.local === '1' || process.env.DISABLE_REMOTE_FOODS === '1';

  if (!q || q.length < 3 || local.length >= 12 || remoteDisabled) {
    return res.json({ query: q, items: local, remoteUsed: false });
  }

  let remoteUsed = false;
  try {
    const url = `https://de.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=10&fields=code,product_name,product_name_de,brands,nutriments`;
    const offRes = await fetchWithTimeout(url, 3200);
    if (offRes.ok) {
      remoteUsed = true;
      const json = await offRes.json();
      const seen = new Set(local.map(x => x.id));
      for (const p of (json.products || [])) {
        const parsed = parseOffProduct(p);
        if (!parsed || seen.has(parsed.id)) continue;
        seen.add(parsed.id);
        cacheOffFood(parsed);
        local.push(parsed);
        if (local.length >= 25) break;
      }
    }
  } catch { /* graceful offline fallback */ }

  res.json({ query: q, items: local, remoteUsed });
});

/* GET /api/foods/barcode/:code */
r.get('/foods/barcode/:code', async (req, res) => {
  const code = String(req.params.code || '').replace(/[^0-9A-Za-z]/g, '').slice(0, 32);
  if (code.length < 6) throw new BadRequest('Ungültiger Barcode');
  const userId = req.user?.id ?? null;

  const cached = db.prepare(
    'SELECT * FROM foods WHERE barcode = ? AND (user_id IS NULL OR user_id = ?) LIMIT 1'
  ).get(code, userId);
  if (cached) return res.json({ food: mapFoodRow(cached), source: 'cache' });

  if (process.env.DISABLE_REMOTE_FOODS === '1') {
    return res.status(404).json({ error: 'Barcode nicht in lokaler Datenbank gefunden' });
  }

  try {
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,product_name_de,brands,nutriments`;
    const offRes = await fetchWithTimeout(url, 4000);
    if (offRes.ok) {
      const json = await offRes.json();
      if (json.status === 1 && json.product) {
        const parsed = parseOffProduct({ ...json.product, code });
        if (parsed) {
          cacheOffFood(parsed);
          return res.json({ food: parsed, source: 'openfoodfacts' });
        }
      }
    }
  } catch {
    return res.status(503).json({ error: 'Open Food Facts momentan nicht erreichbar' });
  }

  res.status(404).json({ error: 'Produkt zu diesem Barcode nicht gefunden' });
});

/* POST /api/users/:id/foods — custom user food */
r.post('/users/:id/foods', (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });
  const item = validateFoodItem(req.body);
  const id = `custom-${user.id}-${randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO foods (id, user_id, barcode, name, brand, category, source, aliases, kcal, prot, carb, fat, default_g, state, ts)
    VALUES (?, ?, ?, ?, ?, ?, 'custom', '', ?, ?, ?, ?, ?, ?, ?)
  `).run(id, user.id, item.barcode, item.name, item.brand, item.category, item.kcal, item.prot, item.carb, item.fat, item.defaultG, item.state, Date.now());
  const row = db.prepare('SELECT * FROM foods WHERE id = ?').get(id);
  res.status(201).json({ food: mapFoodRow(row) });
});

/* Local deterministic parser matching user hint text against SQLite BLS foods */
function matchFoodsFromHint(hint = '', plateCm = 26) {
  const scale = plateCm === 30 ? 1.18 : plateCm === 22 ? 0.85 : 1.0;
  const text = String(hint || '').toLowerCase().trim();
  const allFoods = db.prepare("SELECT * FROM foods WHERE user_id IS NULL AND source = 'bls'").all();

  if (text) {
    const hits = [];
    const parts = text.split(/[,;\n+]|(?:\bund\b)/i).map(s => s.trim()).filter(Boolean);
    for (const part of parts) {
      const gramMatch = part.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramm|ml)\b/i);
      const countMatch = !gramMatch ? part.match(/^(\d+)\s+(?:x\s+)?/) : null;
      const cleaned = part
        .replace(/(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramm|ml|el|tl|x)\b/gi, '')
        .replace(/\b(?:mit|ein|eine|einer|ca|etwa|gekocht|roh|gebraten|frisch|dazu|von)\b/gi, '')
        .trim();
      if (!cleaned) continue;

      let best = null;
      let bestScore = 0;
      for (const f of allFoods) {
        const hay = `${f.name} ${f.aliases}`.toLowerCase();
        const words = cleaned.split(/\s+/).filter(w => w.length >= 3);
        let s = 0;
        if (hay.includes(cleaned)) s += 5;
        for (const w of words) if (hay.includes(w)) s += 2;
        if (s > bestScore) { bestScore = s; best = f; }
      }
      if (best && bestScore >= 2) {
        let grams = best.default_g || 100;
        if (gramMatch) grams = Number(gramMatch[1].replace(',', '.'));
        else if (/\bel\b/.test(part)) grams = 12;
        else if (/\btl\b/.test(part)) grams = 5;
        else if (countMatch) grams = Math.min(8, Number(countMatch[1])) * (best.default_g || 60);
        grams = Math.max(5, Math.min(1200, Math.round(grams)));
        hits.push({
          foodId: best.id,
          name: best.name,
          state: best.state || 'fertig',
          grams,
          minG: Math.max(5, Math.round(grams * 0.8)),
          maxG: Math.round(grams * 1.2),
          kcal100: best.kcal,
          prot100: best.prot,
          carb100: best.carb,
          fat100: best.fat,
          confidence: gramMatch ? 0.96 : 0.78,
        });
      }
    }
    if (hits.length) return hits;
  }

  // Realistic high-protein plate preview when no text hint matched (no Vision API configured)
  const picks = [
    ['bls-haehnchen-gebr', Math.round(180 * scale)],
    ['bls-basmati-gek', Math.round(210 * scale)],
    ['bls-brokkoli', Math.round(140 * scale)],
  ];
  return picks.map(([id, grams]) => {
    const f = allFoods.find(x => x.id === id);
    if (!f) return null;
    return {
      foodId: f.id,
      name: f.name,
      state: f.state || 'gekocht',
      grams,
      minG: Math.round(grams * 0.82),
      maxG: Math.round(grams * 1.18),
      kcal100: f.kcal,
      prot100: f.prot,
      carb100: f.carb,
      fat100: f.fat,
      confidence: 0.72,
    };
  }).filter(Boolean);
}

/* POST /api/users/:id/nutrition/analyze-photo */
r.post('/users/:id/nutrition/analyze-photo', async (req, res) => {
  const user = getUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'Profil nicht gefunden' });

  const imageDataUrl = String(req.body?.imageDataUrl || '');
  const hint = String(req.body?.hint || '').trim().slice(0, 300);
  const plateCm = [22, 26, 30].includes(Number(req.body?.plateCm)) ? Number(req.body.plateCm) : 26;

  // Attempt Hermes Vision if configured
  const hermesUrl = process.env.HERMES_URL;
  const hermesKey = process.env.HERMES_API_KEY;
  if (hermesUrl && hermesKey && imageDataUrl.startsWith('data:image/')) {
    try {
      const prompt = [
        `Analysiere diese Mahlzeit (Teller-Referenz: ${plateCm} cm${hint ? `, Hinweis: "${hint}"` : ''}).`,
        'Antworte ausschließlich als JSON-Array ohne Markdown:',
        '[{"name":"Zutat","state":"gekocht|roh|fertig","grams":180,"kcal100":165,"prot100":31,"carb100":0,"fat100":3.6,"confidence":0.82}]',
      ].join('\n');
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 18000);
      const hr = await fetch(`${hermesUrl.replace(/\/$/, '')}/v1/chat/completions`, {
        method: 'POST',
        signal: ctrl.signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${hermesKey}`,
        },
        body: JSON.stringify({
          model: process.env.HERMES_MODEL || 'kelly-mac',
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: imageDataUrl } },
            ],
          }],
        }),
      });
      clearTimeout(t);
      if (hr.ok) {
        const data = await hr.json();
        const raw = data?.choices?.[0]?.message?.content || '';
        const jsonMatch = raw.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed) && parsed.length) {
            return res.json({
              engine: 'hermes-vision',
              plateCm,
              hiddenFatPrompt: 'Wurde Öl, Butter oder Dressing zum Zubereiten verwendet?',
              items: parsed.slice(0, 12).map((it, idx) => ({
                foodId: `vision-${idx}`,
                name: String(it.name || 'Zutat').slice(0, 80),
                state: ['roh', 'gekocht', 'fertig'].includes(it.state) ? it.state : 'fertig',
                grams: Math.max(5, Math.min(1500, Math.round(Number(it.grams) || 100))),
                minG: Math.max(5, Math.round((Number(it.grams) || 100) * 0.8)),
                maxG: Math.round((Number(it.grams) || 100) * 1.2),
                kcal100: Math.max(0, Number(it.kcal100) || 100),
                prot100: Math.max(0, Number(it.prot100) || 0),
                carb100: Math.max(0, Number(it.carb100) || 0),
                fat100: Math.max(0, Number(it.fat100) || 0),
                confidence: Math.max(0.2, Math.min(0.99, Number(it.confidence) || 0.75)),
              })),
            });
          }
        }
      }
    } catch { /* fallback cleanly to local BLS matcher below */ }
  }

  const items = matchFoodsFromHint(hint, plateCm);
  res.json({
    engine: hint ? 'local-bls-hint' : 'local-bls-preview',
    plateCm,
    notice: 'Lokale BLS-Schätzung aktiv — verbinde Hermes Vision für echte Foto-Objekterkennung. Mengen per Regler in 2 Sekunden prüfen.',
    hiddenFatPrompt: 'Wurde Öl, Butter oder Dressing zum Zubereiten verwendet?',
    items,
  });
});

export default r;
