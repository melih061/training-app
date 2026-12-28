import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import {
  IconCheck,
  IconChevronDown,
  IconDatabase,
  IconPlus,
  IconRefresh,
  IconSend,
  IconSpark,
  IconX,
} from '../components/Icons.jsx';

const QUICK_PROMPTS = [
  'Status & Readiness',
  'Protein auf 190 g',
  'Deload einschätzen',
  'Trainingsplan prüfen',
  'Zone 2 & Kraft',
  '250 g Magerquark loggen',
];

function stripMarkdownBold(text) {
  return String(text || '').replace(/\*\*/g, '').replace(/__/g, '');
}

function normalizeMessage(raw, idx) {
  if (!raw || typeof raw !== 'object') return null;
  const roleRaw = String(raw.role || raw.sender || 'coach').toLowerCase();
  const role = roleRaw === 'user' ? 'user' : 'coach';
  const text = String(raw.text ?? raw.content ?? raw.reply ?? '').trim();
  const actions = Array.isArray(raw.actions) ? raw.actions : [];
  const rawDocs = raw.matchedDocs ?? raw.docs ?? raw.contextDocs ?? raw.sources ?? [];
  const matchedDocs = Array.isArray(rawDocs)
    ? rawDocs
        .map(d => (typeof d === 'string' ? d : d?.filename || d?.title || ''))
        .filter(Boolean)
    : [];
  const source = raw.source || (role === 'coach' ? 'local' : null);
  const id = raw.id ?? `msg-${idx}-${raw.ts ?? raw.createdAt ?? ''}`;
  return {
    id,
    role,
    text,
    actions,
    matchedDocs,
    source,
    ts: raw.ts ?? raw.createdAt ?? raw.created_at ?? null,
  };
}

function extractMessages(res) {
  const list = Array.isArray(res) ? res : (Array.isArray(res?.messages) ? res.messages : []);
  return list.map(normalizeMessage).filter(m => m && m.text);
}

function extractContextInfo(res) {
  if (!res || typeof res !== 'object') return { dir: 'server/kelly-context', docs: [], appDomain: '', hermesConfigured: null };
  const docs = Array.isArray(res.docs) ? res.docs : (Array.isArray(res.files) ? res.files : []);
  return {
    dir: res.dir || res.directory || res.path || 'server/kelly-context',
    docs: docs.map(d => (typeof d === 'string' ? { filename: d, title: d, preview: '' } : d)),
    appDomain: res.appDomain || res.domain || '',
    hermesConfigured: typeof res.hermesConfigured === 'boolean' ? res.hermesConfigured : null,
  };
}

function formatSourceLabel(source, fallbackHermes) {
  const s = String(source || '').toLowerCase();
  if (s === 'hermes' || s.includes('hermes')) return 'Hermes';
  if (s === 'local' || s === 'lokal') return 'Lokal';
  return fallbackHermes ? 'Hermes' : 'Lokal';
}

function cleanParagraphs(text) {
  const cleaned = stripMarkdownBold(text).replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  return cleaned.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
}

function renderMessageBody(text) {
  const blocks = cleanParagraphs(text);
  return blocks.map((block, bIdx) => {
    const lines = block.split('\n');
    return (
      <p key={bIdx} className="kelly-msg-p">
        {lines.map((line, lIdx) => {
          const normalized = line.replace(/^[-*]\s+/, '• ');
          return (
            <span key={lIdx}>
              {normalized}
              {lIdx < lines.length - 1 && <br />}
            </span>
          );
        })}
      </p>
    );
  });
}

function formatTime(ts) {
  if (!ts) return '';
  const d = typeof ts === 'number' ? new Date(ts) : new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

export default function Kelly({
  userId,
  readiness,
  insight,
  proposals = [],
  hermesConfigured = false,
  onApplyProposal,
  onDismissProposal,
  onApplyAction,
}) {
  const [messages, setMessages] = useState([]);
  const [ctxInfo, setCtxInfo] = useState({
    dir: 'server/kelly-context',
    docs: [],
    appDomain: '',
    hermesConfigured: null,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [ctxOpen, setCtxOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);

  const [activeDoc, setActiveDoc] = useState(null);
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState('');

  const [noteFilename, setNoteFilename] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteStatus, setNoteStatus] = useState({ kind: '', text: '' });

  const [appliedActionIds, setAppliedActionIds] = useState(() => new Set());
  const feedEndRef = useRef(null);
  const inputRef = useRef(null);

  const isHermes = ctxInfo.hermesConfigured ?? Boolean(hermesConfigured);
  const docs = ctxInfo.docs || [];

  const loadContext = useCallback(async () => {
    if (typeof api.kellyContext !== 'function') return;
    try {
      const res = await api.kellyContext(userId);
      setCtxInfo(extractContextInfo(res));
    } catch {
      // Keep quiet fallback state if context endpoint is unavailable
    }
  }, [userId]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setActiveDoc(null);
    setDocError('');
    setNoteStatus({ kind: '', text: '' });
    setAppliedActionIds(new Set());

    const msgPromise = typeof api.kellyMessages === 'function'
      ? api.kellyMessages(userId)
      : Promise.resolve({ messages: [] });
    const ctxPromise = typeof api.kellyContext === 'function'
      ? api.kellyContext(userId)
      : Promise.resolve(null);

    const [msgRes, ctxRes] = await Promise.allSettled([msgPromise, ctxPromise]);

    if (msgRes.status === 'fulfilled') {
      setMessages(extractMessages(msgRes.value));
    } else {
      setMessages([]);
      setLoadError(msgRes.reason?.message || 'Verlauf konnte nicht geladen werden.');
    }

    if (ctxRes.status === 'fulfilled' && ctxRes.value) {
      setCtxInfo(extractContextInfo(ctxRes.value));
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!messages.length && !sending) return;
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextH = Math.min(el.scrollHeight, 160);
    el.style.height = `${nextH}px`;
    el.style.overflowY = el.scrollHeight > 160 ? 'auto' : 'hidden';
  }, [input]);

  async function handleOpenDoc(filename) {
    if (!filename) return;
    setCtxOpen(true);
    setDocLoading(true);
    setDocError('');
    try {
      if (typeof api.kellyReadDoc !== 'function') {
        throw new Error('Kontext-Datei kann in diesem Modus nicht gelesen werden.');
      }
      const res = await api.kellyReadDoc(userId, filename);
      setActiveDoc({
        filename: res?.filename || filename,
        title: res?.title || filename,
        content: res?.content ?? res?.text ?? '',
      });
    } catch (e) {
      setActiveDoc(null);
      setDocError(e?.message || 'Datei konnte nicht geladen werden.');
    } finally {
      setDocLoading(false);
    }
  }

  async function handleSaveNote(e) {
    e.preventDefault();
    const rawName = noteFilename.trim();
    const content = noteContent.trim();
    if (!rawName || !content || savingNote) return;
    const filename = rawName.endsWith('.md') || rawName.endsWith('.txt') ? rawName : `${rawName}.md`;

    setSavingNote(true);
    setNoteStatus({ kind: '', text: '' });
    try {
      if (typeof api.kellySaveDoc !== 'function') {
        throw new Error('Speichern ist in diesem Modus nicht verfügbar.');
      }
      await api.kellySaveDoc(userId, filename, content);
      setNoteStatus({ kind: 'ok', text: `${filename} gespeichert.` });
      setNoteFilename('');
      setNoteContent('');
      await loadContext();
      if (activeDoc?.filename === filename) {
        setActiveDoc({ filename, title: activeDoc.title || filename, content });
      }
    } catch (err) {
      setNoteStatus({ kind: 'err', text: err?.message || 'Notiz konnte nicht gespeichert werden.' });
    } finally {
      setSavingNote(false);
    }
  }

  async function handleClearChat() {
    if (clearing) return;
    setClearing(true);
    setLoadError('');
    try {
      if (typeof api.clearKellyMessages === 'function') {
        await api.clearKellyMessages(userId);
      }
      setMessages([]);
      setAppliedActionIds(new Set());
      inputRef.current?.focus();
    } catch (e) {
      setLoadError(e?.message || 'Chat konnte nicht geleert werden.');
    } finally {
      setClearing(false);
    }
  }

  async function handleSend(overrideText) {
    const clean = String(overrideText ?? input).trim();
    if (!clean || sending) return;
    setInput('');
    setLoadError('');
    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      actions: [],
      matchedDocs: [],
      source: null,
      ts: Date.now(),
    };
    setMessages(prev => [...prev, userMsg]);
    setSending(true);
    try {
      const res = await api.coachChat(userId, clean);
      const replyMsg = normalizeMessage(
        {
          id: res?.id ?? `c-${Date.now()}`,
          role: 'coach',
          text: res?.reply ?? res?.text ?? res?.content ?? 'Alles klar.',
          actions: res?.actions || [],
          matchedDocs: res?.matchedDocs ?? res?.docs ?? [],
          source: res?.source,
          ts: res?.ts ?? res?.createdAt ?? Date.now(),
        },
        Date.now(),
      );
      if (replyMsg) {
        setMessages(prev => [...prev, replyMsg]);
      }
    } catch (e) {
      setMessages(prev => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'coach',
          text: e?.message || 'Kelly ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.',
          actions: [],
          matchedDocs: [],
          source: 'local',
          ts: Date.now(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  async function handleApplyAction(act) {
    if (!act || !onApplyAction) return;
    try {
      await onApplyAction(act.kind, act.payload);
      if (act.id != null) {
        setAppliedActionIds(prev => {
          const next = new Set(prev);
          next.add(act.id);
          return next;
        });
      }
    } catch {
      // AppState displays error toast
    }
  }

  const statusMeta = [
    isHermes ? 'Hermes verbunden' : 'Lokal aktiv',
    `${docs.length} Kontext-${docs.length === 1 ? 'Datei' : 'Dateien'}`,
    ctxInfo.appDomain || null,
  ].filter(Boolean).join(' · ');

  return (
    <div className="kelly-page">
      {/* Editorial Header Card */}
      <section className="kelly-hero" aria-label="Kelly Übersicht">
        <div className="kelly-hero-left">
          <div className="kelly-avatar" aria-hidden="true">
            <IconSpark width={20} height={20} strokeWidth={2} />
          </div>
          <div className="kelly-hero-copy">
            <div className="kelly-title-row">
              <h2 className="kelly-title">Kelly</h2>
              <span className="kelly-tag">Fitness Coach</span>
            </div>
            <div className="kelly-status-meta">
              <span className={`kelly-status-dot${isHermes ? ' hermes' : ''}`} aria-hidden="true" />
              <span>{statusMeta}</span>
            </div>
          </div>
        </div>
        <div className="kelly-hero-actions">
          <button
            type="button"
            className={`kelly-pill-btn${ctxOpen ? ' active' : ''}`}
            onClick={() => setCtxOpen(o => !o)}
            aria-expanded={ctxOpen}
          >
            <IconDatabase width={14} height={14} strokeWidth={1.9} aria-hidden="true" />
            <span>Kontext</span>
            <IconChevronDown
              width={13}
              height={13}
              strokeWidth={2}
              className={`kelly-chev${ctxOpen ? ' open' : ''}`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            className="kelly-pill-btn"
            onClick={handleClearChat}
            disabled={clearing || (!messages.length && !loading)}
            aria-label="Neuen Chat starten"
          >
            <IconRefresh width={14} height={14} strokeWidth={1.9} aria-hidden="true" />
            <span>Neu</span>
          </button>
        </div>
      </section>

      {/* Collapsible Kontext & Hermes Panel */}
      {ctxOpen && (
        <section className="kelly-ctx-panel" aria-label="Kontext und Hermes-Einstellungen">
          <div className="kelly-conn-grid">
            <div className="kelly-conn-tile">
              <span className="kelly-conn-label">Hermes</span>
              <span className={`kelly-conn-val${isHermes ? ' accent' : ''}`}>
                {isHermes ? 'Verbunden' : 'Lokal'}
              </span>
            </div>
            <div className="kelly-conn-tile">
              <span className="kelly-conn-label">Domain</span>
              <span className="kelly-conn-val">{ctxInfo.appDomain || 'Standard'}</span>
            </div>
            <div className="kelly-conn-tile">
              <span className="kelly-conn-label">Wissen</span>
              <span className="kelly-conn-val mono">{ctxInfo.dir || 'server/kelly-context'}</span>
            </div>
          </div>

          <div className="kelly-ctx-section">
            <div className="kelly-ctx-head">
              <span className="ath-kicker">Kontext-Dateien ({docs.length})</span>
            </div>
            {docs.length === 0 ? (
              <div className="card-meta">Keine Kontext-Dateien gefunden.</div>
            ) : (
              <div className="kelly-doc-list">
                {docs.map(doc => {
                  const isActive = activeDoc?.filename === doc.filename;
                  return (
                    <button
                      key={doc.filename}
                      type="button"
                      className={`kelly-doc-item${isActive ? ' active' : ''}`}
                      onClick={() => handleOpenDoc(doc.filename)}
                    >
                      <div className="kelly-doc-item-top">
                        <span className="kelly-doc-title">{doc.title || doc.filename}</span>
                        <span className="kelly-doc-file">{doc.filename}</span>
                      </div>
                      {doc.preview && <div className="kelly-doc-item-preview">{doc.preview}</div>}
                    </button>
                  );
                })}
              </div>
            )}

            {docLoading && <div className="card-meta">Datei wird geladen…</div>}
            {docError && <div className="kelly-inline-err">{docError}</div>}

            {activeDoc && !docLoading && (
              <div className="kelly-doc-preview" role="region" aria-label={`Vorschau ${activeDoc.filename}`}>
                <div className="kelly-doc-preview-head">
                  <div style={{ minWidth: 0 }}>
                    <div className="row-title">{activeDoc.title || activeDoc.filename}</div>
                    <div className="card-meta">{activeDoc.filename}</div>
                  </div>
                  <button
                    type="button"
                    className="kelly-close-btn"
                    onClick={() => setActiveDoc(null)}
                    aria-label="Vorschau schließen"
                  >
                    <IconX width={15} height={15} strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
                <pre className="kelly-doc-content">{activeDoc.content}</pre>
              </div>
            )}
          </div>

          <form className="kelly-note-form" onSubmit={handleSaveNote}>
            <div className="kelly-ctx-head">
              <span className="ath-kicker">Notiz hinzufügen / aktualisieren (.md)</span>
            </div>
            <input
              type="text"
              className="field-input kelly-note-input"
              placeholder="Dateiname, z. B. ziele-2026.md"
              value={noteFilename}
              onChange={e => setNoteFilename(e.target.value)}
              aria-label="Dateiname der Kontext-Notiz"
            />
            <textarea
              className="kelly-note-textarea"
              placeholder="Inhalt für Kellys Wissensbasis…"
              rows={3}
              value={noteContent}
              onChange={e => setNoteContent(e.target.value)}
              aria-label="Inhalt der Kontext-Notiz"
            />
            <div className="kelly-note-foot">
              <span className={`card-meta${noteStatus.kind === 'err' ? ' kelly-inline-err' : ''}`}>
                {noteStatus.text}
              </span>
              <button
                type="submit"
                className="kelly-save-btn"
                disabled={savingNote || !noteFilename.trim() || !noteContent.trim()}
              >
                <IconPlus width={14} height={14} strokeWidth={2.2} aria-hidden="true" />
                <span>{savingNote ? 'Speichert…' : 'Speichern'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Pending Proposals Strip */}
      {proposals.length > 0 && (
        <section className="kelly-proposals" aria-label="Offene Vorschläge">
          <div className="kelly-proposals-head">
            <span className="ath-kicker">Offene Vorschläge ({proposals.length})</span>
          </div>
          <div className="stack-sm">
            {proposals.map(p => (
              <div key={p.id} className="verify-item kelly-proposal-card">
                <div>
                  <div className="row-title">{p.title}</div>
                  {p.rationale && <div className="card-meta" style={{ marginTop: 2 }}>{p.rationale}</div>}
                </div>
                <div className="kelly-proposal-acts">
                  <button
                    type="button"
                    className="btn-secondary kelly-proposal-btn"
                    onClick={() => onDismissProposal?.(p.id)}
                  >
                    Ablehnen
                  </button>
                  <button
                    type="button"
                    className="btn-primary kelly-proposal-btn"
                    onClick={() => onApplyProposal?.(p.id)}
                  >
                    Übernehmen
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {loadError && <div className="kelly-inline-err kelly-banner">{loadError}</div>}

      {/* Full Chat Feed */}
      <section className="kelly-feed" aria-label="Chatverlauf mit Kelly" aria-live="polite">
        {loading ? (
          <div className="card kelly-loading-card">
            <div className="card-meta">Kelly lädt deinen Verlauf…</div>
          </div>
        ) : messages.length === 0 ? (
          <div className="kelly-welcome">
            <div className="kelly-welcome-icon" aria-hidden="true">
              <IconSpark width={22} height={22} strokeWidth={1.9} />
            </div>
            <h3 className="kelly-welcome-title">Bereit für dein Training</h3>
            <p className="kelly-welcome-sub">
              {readiness
                ? `Aktuelle Readiness: ${readiness.score} (${readiness.label}). ${insight?.detail || 'Frag mich zu Plan, Makros, Deload oder Erholung.'}`
                : 'Frag mich zu deinem Trainingsplan, Makros, Deload, Zone 2 oder logge Mahlzeiten direkt im Chat.'}
            </p>
            <div className="kelly-welcome-chips">
              {QUICK_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  className="kelly-chip"
                  onClick={() => handleSend(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map(m => {
            const isUser = m.role === 'user';
            const srcLabel = !isUser ? formatSourceLabel(m.source, isHermes) : '';
            const timeLabel = formatTime(m.ts);
            return (
              <div key={m.id} className={`kelly-row ${isUser ? 'user' : 'coach'}`}>
                <div className={`kelly-bubble ${isUser ? 'user' : 'coach'}`}>
                  {!isUser && (
                    <div className="kelly-bubble-meta">
                      <span className="kelly-bubble-author">Kelly</span>
                      <span className={`kelly-src-badge${srcLabel === 'Hermes' ? ' hermes' : ''}`}>
                        {srcLabel}
                      </span>
                      {timeLabel && <span className="kelly-bubble-time">{timeLabel}</span>}
                    </div>
                  )}
                  <div className="kelly-bubble-body">
                    {isUser ? m.text : renderMessageBody(m.text)}
                  </div>
                  {!isUser && m.matchedDocs.length > 0 && (
                    <div className="kelly-doc-chips">
                      {m.matchedDocs.map(docName => (
                        <button
                          key={docName}
                          type="button"
                          className="kelly-doc-chip"
                          onClick={() => handleOpenDoc(docName)}
                        >
                          {docName}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {!isUser && m.actions.length > 0 && (
                  <div className="kelly-actions">
                    {m.actions.map((act, idx) => {
                      const actionKey = act.id ?? `${m.id}-act-${idx}`;
                      const done = act.id != null && appliedActionIds.has(act.id);
                      return (
                        <div key={actionKey} className="action-card kelly-action-card">
                          <div style={{ minWidth: 0 }}>
                            <div className="row-title">{act.title}</div>
                            {act.summary && <div className="card-meta">{act.summary}</div>}
                          </div>
                          <button
                            type="button"
                            className={`kelly-action-btn${done ? ' done' : ''}`}
                            disabled={done}
                            onClick={() => handleApplyAction(act)}
                          >
                            {done ? (
                              <>
                                <IconCheck width={13} height={13} strokeWidth={2.5} aria-hidden="true" />
                                <span>Erledigt</span>
                              </>
                            ) : (
                              <span>Anwenden</span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}

        {sending && (
          <div className="kelly-row coach">
            <div className="kelly-bubble coach kelly-thinking" role="status">
              <div className="kelly-bubble-meta">
                <span className="kelly-bubble-author">Kelly</span>
              </div>
              <div className="kelly-thinking-row">
                <span className="kelly-dot" />
                <span className="kelly-dot" />
                <span className="kelly-dot" />
                <span className="kelly-thinking-text">Kelly denkt nach…</span>
              </div>
            </div>
          </div>
        )}
        <div ref={feedEndRef} style={{ height: 1, scrollMarginBottom: 180 }} />
      </section>

      {/* Sticky Composer */}
      <div className="kelly-composer">
        {messages.length > 0 && (
          <div className="kelly-chips-scroll" aria-label="Schnellbefehle">
            {QUICK_PROMPTS.map(prompt => (
              <button
                key={prompt}
                type="button"
                className="kelly-chip compact"
                onClick={() => handleSend(prompt)}
                disabled={sending}
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
        <form
          className="kelly-input-row"
          onSubmit={e => {
            e.preventDefault();
            handleSend();
          }}
        >
          <textarea
            ref={inputRef}
            rows={1}
            className="kelly-input"
            placeholder="Nachricht an Kelly…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing
                && window.matchMedia?.('(pointer: fine)')?.matches) {
                e.preventDefault();
                handleSend();
              }
            }}
            aria-label="Nachricht an Kelly"
          />
          <button
            type="submit"
            className="kelly-send-btn"
            disabled={sending || !input.trim()}
            aria-label="Nachricht senden"
          >
            <IconSend width={17} height={17} strokeWidth={2.1} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
