import React, { useState, useRef, useEffect } from 'react';
import {
  Bot,
  User,
  X,
  ArrowUp,
  RotateCcw,
  Zap,
  AlertTriangle,
  ShieldCheck
} from 'lucide-react';

const CHAT_STORAGE_KEY = 'wg_yard_gemini_chat_v1';

const ROLE_OPTIONS = [
  {
    key: 'operations',
    label: 'Operations Advisor',
    model: 'gemini-4-hydrogen',
    description: 'Order expiries, yard allocation & recovery workflow analysis'
  },
  {
    key: 'seizer_desk',
    label: 'Seizer Coordinator',
    model: 'gemini-4-hydrogen',
    description: 'Seizer charges, special approvals & branch follow-up drafts'
  },
  {
    key: 'quick_lookup',
    label: 'Fast Concierge',
    model: 'gemini-3.1-flash-lite',
    description: 'Rapid answers on contract counts, H-numbers & fee totals'
  }
];

const QUICK_PROMPTS = [
  'Summarize active vs expired orders and urgent follow-ups',
  'Which records have pending sub-options or missing H-numbers?',
  'Compare Kurunegala, Homagama, and Offsite yard distribution',
  'Draft a short follow-up note for special termination cases'
];

export default function YardChatbot({ isOpen, onClose, yardSummary }) {
  const [rolePreset, setRolePreset] = useState('operations');
  const [modelMode, setModelMode] = useState('gemini-4-hydrogen');
  const [includeContext, setIncludeContext] = useState(true);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });

  const threadEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {}
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        inputRef.current?.focus();
      }, 60);
    }
  }, [isOpen, messages.length]);

  const handleRoleChange = (roleKey) => {
    setRolePreset(roleKey);
    const matched = ROLE_OPTIONS.find(r => r.key === roleKey);
    if (matched) {
      setModelMode(matched.model);
    }
  };

  const sendMessage = async (overrideText) => {
    const text = String(overrideText ?? inputText).trim();
    if (!text || isSending) return;

    setErrorMsg('');
    const userMsg = {
      id: `${Date.now()}_u`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const nextThread = [...messages, userMsg];
    setMessages(nextThread);
    if (!overrideText) setInputText('');
    setIsSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextThread.map(m => ({ role: m.role, text: m.text })),
          rolePreset,
          model: modelMode,
          yardSummary: includeContext ? yardSummary : undefined
        })
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.error || `Request failed (${res.status})`);
      }

      const modelMsg = {
        id: `${Date.now()}_m`,
        role: 'model',
        text: payload.reply,
        model: payload.model || modelMode,
        rolePreset: payload.rolePreset || rolePreset,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setMessages(prev => [...prev, modelMsg]);
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to reach Gemini assistant.');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearConversation = () => {
    setMessages([]);
    setErrorMsg('');
    try {
      localStorage.removeItem(CHAT_STORAGE_KEY);
    } catch {}
  };

  if (!isOpen) return null;

  const activeRole = ROLE_OPTIONS.find(r => r.key === rolePreset) || ROLE_OPTIONS[0];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Slide-over Assistant Drawer */}
      <aside className="relative z-10 w-full sm:w-[460px] bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#8B151B] text-white flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">WG Yard Assistant</h2>
              <p className="text-[11px] text-slate-500 truncate">
                {activeRole.label} · <span className="font-mono">{modelMode}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={clearConversation}
                title="Clear conversation history"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="Close assistant"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Role & Speed Controls */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/75 rounded-xl">
            {ROLE_OPTIONS.map(role => (
              <button
                key={role.key}
                type="button"
                onClick={() => handleRoleChange(role.key)}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors truncate ${
                  rolePreset === role.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title={role.description}
              >
                {role.label.split(' ')[0]}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <label className="flex items-center gap-1.5 text-slate-600 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={includeContext}
                onChange={(e) => setIncludeContext(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#8B151B]"
              />
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Use live ledger context</span>
            </label>

            <button
              type="button"
              onClick={() =>
                setModelMode(prev =>
                  prev === 'gemini-4-hydrogen' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen'
                )
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold transition-colors ${
                modelMode === 'gemini-3.1-flash-lite'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title="Toggle between Standard (gemini-4-hydrogen) and Fast (gemini-3.1-flash-lite)"
            >
              <Zap className="w-3 h-3" />
              {modelMode === 'gemini-3.1-flash-lite' ? 'Fast' : 'Standard'}
            </button>
          </div>
        </div>

        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-[#f8fafc]">
          {messages.length === 0 ? (
            <div className="py-6 space-y-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <p className="text-xs font-bold text-slate-900 mb-1">{activeRole.label}</p>
                <p className="text-xs text-slate-600 leading-relaxed">{activeRole.description}.</p>
                <p className="text-[11px] text-slate-400 mt-2 font-mono tabular-nums">
                  Context loaded: {yardSummary?.totalRecords || 0} records · {yardSummary?.seizerCount || 0} seizers
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-slate-500 mb-2">Suggested prompts</p>
                <div className="space-y-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="w-full text-left px-3.5 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 hover:border-[#8B151B]/40 rounded-xl text-xs font-medium text-slate-700 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                      isUser ? 'bg-slate-900 text-white' : 'bg-[#8B151B] text-white'
                    }`}
                  >
                    {isUser ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                  </div>

                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-800 border border-slate-200'
                    }`}
                  >
                    {msg.text}
                    <div
                      className={`mt-1.5 text-[10px] font-mono tabular-nums ${
                        isUser ? 'text-slate-400 text-right' : 'text-slate-400'
                      }`}
                    >
                      {msg.timestamp}
                      {!isUser && msg.model ? ` · ${msg.model}` : ''}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#8B151B] text-white flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs text-slate-500">
                Analyzing journal context...
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Assistant Error</div>
                <div className="mt-0.5 text-rose-700">{errorMsg}</div>
              </div>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Message Composer */}
        <div className="p-4 bg-white border-t border-slate-200">
          <div className="flex items-end gap-2 bg-slate-50 border border-slate-200 focus-within:border-[#8B151B] focus-within:bg-white rounded-2xl p-2 transition-colors">
            <textarea
              ref={inputRef}
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Ask ${activeRole.label}...`}
              className="flex-1 bg-transparent resize-none px-2 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => sendMessage()}
              disabled={isSending || !inputText.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-xl bg-[#8B151B] hover:bg-[#700f14] disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400 px-1">
            <span>Enter to send · Shift+Enter for new line</span>
            <span className="font-mono">{messages.length} msg(s)</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
