/* File-based knowledge store and keyword retriever for Kelly.
   Docs live in KELLY_CONTEXT_DIR (default: server/kelly-context). */

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BadRequest } from '../shared/validate.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_CONTEXT_DIR = join(__dirname, 'kelly-context');

const READ_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(md|txt)$/;
const SAVE_FILENAME_RE = /^[a-z0-9][a-z0-9_-]{0,58}\.md$/i;
const MAX_DOC_BYTES = 32 * 1024;

const STOPWORDS = new Set([
  'und', 'oder', 'aber', 'dass', 'das', 'der', 'die', 'den', 'dem', 'des', 'ein', 'eine', 'einer', 'einem',
  'einen', 'ist', 'sind', 'war', 'wie', 'was', 'wer', 'wann', 'warum', 'welche', 'welcher', 'welches',
  'ich', 'du', 'wir', 'ihr', 'sie', 'mir', 'dir', 'uns', 'mich', 'dich', 'mein', 'dein', 'meine', 'deine',
  'mit', 'von', 'für', 'auf', 'aus', 'bei', 'nach', 'über', 'unter', 'noch', 'schon', 'auch', 'nur', 'mal',
  'sehr', 'viel', 'mehr', 'kann', 'soll', 'sollte', 'muss', 'will', 'habe', 'hab', 'bin', 'bist', 'hat',
  'the', 'and', 'for', 'with', 'how', 'what', 'when', 'why', 'about', 'should', 'can', 'this', 'that',
]);

const SYNONYMS = {
  squat: ['kniebeuge'],
  bench: ['bankdrücken', 'bankdruecken'],
  deadlift: ['kreuzheben'],
  row: ['rudern'],
  strength: ['kraft', 'krafttraining', 'hypertrophie'],
  hypertrophy: ['hypertrophie', 'muskelaufbau'],
  volume: ['volumen', 'sätze', 'mev', 'mav', 'mrv'],
  rest: ['pause', 'erholung', 'ruhetag'],
  protein: ['protein', 'eiweiß', 'eiweiss'],
  eiweiss: ['protein', 'eiweiß'],
  macro: ['makro', 'makros'],
  macros: ['makro', 'makros'],
  calories: ['kalorien', 'kcal', 'tdee'],
  kcal: ['kalorien', 'kcal', 'tdee'],
  diet: ['ernährung', 'defizit'],
  carb: ['kohlenhydrate', 'carb', 'cycling'],
  carbs: ['kohlenhydrate', 'carb', 'cycling'],
  hydration: ['hydration', 'flüssigkeit', 'wasser'],
  run: ['lauf', 'laufen', 'läufe'],
  running: ['lauf', 'laufen', 'ausdauer', 'zone'],
  endurance: ['ausdauer', 'zone', 'laufen'],
  pace: ['tempo', 'pace', 'intervall'],
  interval: ['intervall', 'intervalle'],
  shoes: ['schuh', 'schuhe'],
  sleep: ['schlaf', 'erholung'],
  recovery: ['erholung', 'regeneration', 'readiness'],
  fatigue: ['ermüdung', 'fatigue', 'readiness'],
  soreness: ['muskelkater'],
  deload: ['deload', 'ermüdung'],
};

export function getContextDir() {
  return process.env.KELLY_CONTEXT_DIR || DEFAULT_CONTEXT_DIR;
}

function assertSafePath(dir, filename, regex, label) {
  const name = String(filename ?? '');
  if (!name || name.includes('..') || name.includes('/') || name.includes('\\') || name.includes('\0')) {
    throw new BadRequest(`Ungültiger ${label}`);
  }
  if (!regex.test(name)) {
    throw new BadRequest(`Ungültiger ${label}`);
  }
  const base = resolve(dir);
  const full = resolve(base, name);
  if (!full.startsWith(base + sep)) {
    throw new BadRequest(`Ungültiger ${label}`);
  }
  return { name, full };
}

function extractTitle(content, filename) {
  const lines = String(content || '').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*#\s+(.+?)\s*$/);
    if (m) return m[1].trim();
  }
  return filename.replace(/\.(md|txt)$/i, '');
}

function extractPreview(content) {
  const lines = String(content || '').split(/\r?\n/);
  const parts = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    parts.push(t.replace(/^[-*]\s+/, ''));
    if (parts.join(' ').length >= 160) break;
  }
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return joined.length > 160 ? `${joined.slice(0, 157)}...` : joined;
}

function tokenizeQuery(query) {
  const raw = String(query || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}/-]+/gu, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 2 && !STOPWORDS.has(t));
  const expanded = new Set(raw);
  for (const tok of raw) {
    const syns = SYNONYMS[tok];
    if (syns) for (const s of syns) expanded.add(s);
  }
  return [...expanded];
}

function scoreDoc(tokens, doc) {
  if (!tokens.length) return 0;
  const filenameLower = doc.filename.toLowerCase();
  const titleLower = doc.title.toLowerCase();
  const contentLower = doc.content.toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (titleLower.includes(tok)) score += 4;
    if (filenameLower.includes(tok)) score += 3;
    if (contentLower.includes(tok)) score += 2;
    else if (tok.length >= 5 && contentLower.includes(tok.slice(0, tok.length - 1))) score += 1;
  }
  return score;
}

function loadDocRecord(name, fullPath) {
  const content = readFileSync(fullPath, 'utf8');
  const st = statSync(fullPath);
  return {
    filename: name,
    title: extractTitle(content, name),
    content,
    bytes: Buffer.byteLength(content, 'utf8'),
    updatedAt: st.mtime.toISOString(),
    preview: extractPreview(content),
    injectable: name !== 'README.md',
  };
}

export function listContextDocs(dir = getContextDir()) {
  const base = resolve(dir);
  if (!existsSync(base)) return [];
  const entries = readdirSync(base, { withFileTypes: true });
  const docs = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!READ_FILENAME_RE.test(entry.name) || entry.name.includes('..')) continue;
    const full = resolve(base, entry.name);
    if (!full.startsWith(base + sep)) continue;
    const rec = loadDocRecord(entry.name, full);
    docs.push({
      filename: rec.filename,
      title: rec.title,
      bytes: rec.bytes,
      updatedAt: rec.updatedAt,
      preview: rec.preview,
      injectable: rec.injectable,
    });
  }
  return docs.sort((a, b) => a.filename.localeCompare(b.filename));
}

export function readContextDoc(filename, dir = getContextDir()) {
  const { name, full } = assertSafePath(dir, filename, READ_FILENAME_RE, 'Dateiname');
  if (!existsSync(full)) {
    const err = new Error('Kontext-Datei nicht gefunden');
    err.status = 404;
    throw err;
  }
  return loadDocRecord(name, full);
}

export function saveContextDoc(filename, content, dir = getContextDir()) {
  const { name, full } = assertSafePath(dir, filename, SAVE_FILENAME_RE, 'Dateiname (erlaubt: a-z, 0-9, _, -, Endung .md)');
  if (typeof content !== 'string') {
    throw new BadRequest('Inhalt muss Text sein');
  }
  if (!content.trim()) {
    throw new BadRequest('Inhalt darf nicht leer sein');
  }
  const bytes = Buffer.byteLength(content, 'utf8');
  if (bytes > MAX_DOC_BYTES) {
    throw new BadRequest('Kontext-Datei ist zu groß (max. 32 KB UTF-8)');
  }
  const base = resolve(dir);
  mkdirSync(base, { recursive: true });
  writeFileSync(full, content, 'utf8');
  return loadDocRecord(name, full);
}

export function retrieveRelevantContext(query, { maxChars = 6000, dir = getContextDir() } = {}) {
  const base = resolve(dir);
  if (!existsSync(base)) {
    return { systemText: '', matchedDocs: [], totalDocs: 0 };
  }
  const entries = readdirSync(base, { withFileTypes: true })
    .filter(e => e.isFile() && READ_FILENAME_RE.test(e.name) && !e.name.includes('..'))
    .map(e => e.name)
    .sort((a, b) => a.localeCompare(b));

  const injectableRecords = [];
  for (const name of entries) {
    if (name === 'README.md') continue;
    const full = resolve(base, name);
    if (!full.startsWith(base + sep)) continue;
    injectableRecords.push(loadDocRecord(name, full));
  }

  const totalDocs = injectableRecords.length;
  if (!totalDocs) {
    return { systemText: '', matchedDocs: [], totalDocs: 0 };
  }

  const tokens = tokenizeQuery(query);
  const persona = injectableRecords.find(d => d.filename === '00-persona.md') || null;
  const others = injectableRecords
    .filter(d => d.filename !== '00-persona.md')
    .map(doc => ({ doc, score: scoreDoc(tokens, doc) }))
    .sort((a, b) => b.score - a.score || a.doc.filename.localeCompare(b.doc.filename));

  const hasMatches = others.some(item => item.score > 0);
  const candidates = hasMatches ? others.filter(item => item.score > 0) : others;

  const selected = [];
  const sections = [];
  let usedChars = 0;

  if (persona) {
    const block = `### ${persona.title} (${persona.filename})\n${persona.content.trim()}`;
    const trimmed = block.length > maxChars ? block.slice(0, maxChars) : block;
    sections.push(trimmed);
    usedChars += trimmed.length;
    selected.push({
      filename: persona.filename,
      title: persona.title,
      score: scoreDoc(tokens, persona),
    });
  }

  for (const { doc, score } of candidates) {
    const block = `### ${doc.title} (${doc.filename})\n${doc.content.trim()}`;
    const separator = sections.length ? 2 : 0;
    if (usedChars + separator + block.length <= maxChars) {
      sections.push(block);
      usedChars += separator + block.length;
      selected.push({ filename: doc.filename, title: doc.title, score });
      continue;
    }
    const remaining = maxChars - usedChars - separator;
    if (remaining >= 240 && selected.length <= 1) {
      sections.push(block.slice(0, remaining));
      usedChars += separator + remaining;
      selected.push({ filename: doc.filename, title: doc.title, score });
    }
  }

  return {
    systemText: sections.join('\n\n'),
    matchedDocs: selected,
    totalDocs,
  };
}
