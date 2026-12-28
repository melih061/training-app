import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { IconSend, IconX } from './Icons.jsx';

export default function CoachDrawer({
  open,
  onClose,
  userId,
  readiness,
  insight,
  proposals = [],
  hermesConfigured,
  onApplyProposal,
  onDismissProposal,
  onApplyAction,
}) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextH = Math.min(el.scrollHeight, 140);
    el.style.height = `${nextH}px`;
    el.style.overflowY = el.scrollHeight > 140 ? 'auto' : 'hidden';
  }, [input, open]);
  const [messages, setMessages] = useState(() => [
    {
      role: 'coach',
      text: 'Sag mir, was ich anpassen soll — z. B. „Setze Protein auf 195 g“, „Deload an“, „Pause auf 150 s“ oder „Logge 250 g Magerquark“.',
      actions: [],
    },
  ]);

  async function sendMessage(text) {
    const clean = String(text || input).trim();
    if (!clean || sending) return;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: clean }]);
    setSending(true);
    try {
      const res = await api.coachChat(userId, clean);
      setMessages(prev => [
        ...prev,
        { role: 'coach', text: res.reply, actions: res.actions || [], source: res.source },
      ]);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'coach', text: e.message || 'Fehler beim Coach-Aufruf', actions: [] }]);
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  return (
    <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Athlete Intelligence und Coach">
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">Coach</h2>
            <div className="card-meta">{hermesConfigured ? 'Mit Hermes verbunden' : 'Lokal aktiv'}</div>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Schließen">
            <IconX width={18} height={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="sheet-body">
          {/* Readiness Breakdown */}
          <div className="card" style={{ background: 'var(--s-2)' }}>
            <div className="card-head" style={{ marginBottom: 6 }}>
              <span className="ath-kicker">Readiness</span>
              <span className="pill ok">{readiness?.score ?? 80} · {readiness?.label || 'Bereit'}</span>
            </div>
            <div className="card-meta">{insight?.detail}</div>
            {(readiness?.factors || []).length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                {readiness.factors.map(f => (
                  <span key={f.key} className="cal-chip">
                    {f.label}: <strong style={{ color: 'var(--ink-1)' }}>{f.value}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Pending Draft-then-Approve Proposals (from Hermes or automations) */}
          {proposals.length > 0 && (
            <div className="stack-sm">
              <div className="ath-kicker">Offene Vorschläge ({proposals.length})</div>
              {proposals.map(p => (
                <div key={p.id} className="verify-item" style={{ borderColor: 'var(--acc-brd)' }}>
                  <div>
                    <div className="row-title">{p.title}</div>
                    {p.rationale && <div className="card-meta" style={{ marginTop: 2 }}>{p.rationale}</div>}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn-secondary" style={{ flex: 1, minHeight: 38 }} onClick={() => onDismissProposal(p.id)}>
                      Ablehnen
                    </button>
                    <button type="button" className="btn-primary" style={{ flex: 1, minHeight: 38 }} onClick={() => onApplyProposal(p.id)}>
                      Übernehmen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick Instruction Chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['Status & TDEE', 'Setze Protein auf 190 g', 'Deload an', 'Logge 250 g Magerquark'].map(chip => (
              <button key={chip} type="button" className="helper-pill" onClick={() => sendMessage(chip)}>
                {chip}
              </button>
            ))}
          </div>

          {/* Chat History + Executable 1-Tap Action Cards */}
          <div className="chat-log">
            {messages.map((m, idx) => (
              <div key={idx} className="stack-sm" style={{ gap: 6 }}>
                <div className={`chat-msg ${m.role}`}>{m.text.replace(/\*\*/g, '')}</div>
                {(m.actions || []).map(act => (
                  <div key={act.id} className="action-card">
                    <div style={{ minWidth: 0 }}>
                      <div className="row-title">{act.title}</div>
                      <div className="card-meta">{act.summary}</div>
                    </div>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ width: 'auto', minHeight: 36, padding: '0 12px', fontSize: 12 }}
                      onClick={() => onApplyAction(act.kind, act.payload)}
                    >
                      Anwenden
                    </button>
                  </div>
                ))}
              </div>
            ))}
            {sending && <div className="card-meta">Coach analysiert deine Daten…</div>}
          </div>
        </div>

        <form
          className="sheet-foot"
          style={{ alignItems: 'flex-end' }}
          onSubmit={e => { e.preventDefault(); sendMessage(); }}
        >
          <textarea
            ref={inputRef}
            rows={1}
            className="field-input coach-textarea"
            placeholder="Anweisung an Coach / Hermes…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing
                && window.matchMedia?.('(pointer: fine)')?.matches) {
                e.preventDefault();
                sendMessage();
              }
            }}
            aria-label="Nachricht an Coach"
          />
          <button
            type="submit"
            className="btn-primary"
            style={{ flex: 'none', width: 46, minHeight: 44, padding: 0 }}
            disabled={sending || !input.trim()}
            aria-label="Senden"
          >
            <IconSend width={16} height={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
