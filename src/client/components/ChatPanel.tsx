import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import type {
  ChatActionCard,
  ChatMessage,
  Order,
  Preferences,
  TimeContext,
  ToolTraceEntry,
  User,
} from '../types';

interface ChatPanelProps {
  user: User;
  messages: ChatMessage[];
  sending: boolean;
  timeContext: TimeContext | null;
  preferences: Preferences | null;
  onSend: (text: string) => void;
  onAddDish: (dishId: string) => void;
  onClearChat: () => void;
  liveOrderMap: Record<string, Order>;
}

const ORDER_STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

function renderInlineMarkdown(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((p, idx) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return <strong key={idx} className="font-semibold text-white">{p.slice(2, -2)}</strong>;
    }
    if (p.startsWith('`') && p.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-amber-200">
          {p.slice(1, -1)}
        </code>
      );
    }
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2) {
      return <em key={idx} className="italic text-slate-300">{p.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{p}</React.Fragment>;
  });
}

function SimpleMarkdown({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed text-slate-200">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        if (line.trim().startsWith('- ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff6b35]" />
              <span>{renderInlineMarkdown(line.trim().slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

function ToolTraceAccordion({ traces }: { traces: ToolTraceEntry[] }) {
  const [open, setOpen] = useState(false);
  if (!traces || traces.length === 0) return null;
  const blocked = traces.some((t) => !t.ok || Boolean(t.guardrail));

  return (
    <div className="mb-2">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-mono transition ${
          blocked
            ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
            : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.07] hover:text-slate-200'
        }`}
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <Wrench className="h-3 w-3 text-sky-400" />
        <span>
          {traces.length} MCP tool call{traces.length > 1 ? 's' : ''}
        </span>
        <span className="text-slate-600">·</span>
        <span>{traces.map((t) => t.tool).join(' → ')}</span>
      </button>

      {open && (
        <div className="mt-2 space-y-1.5 rounded-xl border border-white/[0.08] bg-[#090b0f] p-2.5">
          {traces.map((t) => (
            <div key={t.id} className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-2 text-[11px] font-mono">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className={`h-1.5 w-1.5 rounded-full ${t.ok ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                  <span className="font-semibold text-sky-300">{t.tool}</span>
                  {t.guardrail && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-300">
                      {t.guardrail}
                    </span>
                  )}
                </div>
                <span className="text-slate-500">{t.duration_ms}ms</span>
              </div>
              {Object.keys(t.args || {}).length > 0 && (
                <div className="mt-1 truncate text-slate-500">
                  args: {JSON.stringify(t.args)}
                </div>
              )}
              <div className={`mt-1 ${t.ok ? 'text-slate-300' : 'text-rose-300'}`}>
                {t.result_summary}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ActionCardView({
  card,
  onSend,
  onAddDish,
  liveOrderMap,
  disabled,
}: {
  card: ChatActionCard;
  onSend: (t: string) => void;
  onAddDish: (id: string) => void;
  liveOrderMap: Record<string, Order>;
  disabled: boolean;
}) {
  if (card.type === 'preview') {
    const confId = String(card.data.confirmation_id || '');
    const cart = card.data.cart as { total?: number; eta_minutes?: number; delivery_address?: string } | undefined;
    const reqHv = Boolean(card.data.requires_high_value_ack);
    return (
      <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Order Preview Ready
          </span>
          <code className="rounded bg-black/40 px-2 py-0.5 text-[10px] text-emerald-200">{confId}</code>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="font-mono font-bold text-white">₹{cart?.total ?? 0}</span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <Clock className="h-3 w-3" /> ~{cart?.eta_minutes ?? 25} min
          </span>
          {reqHv && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              <AlertTriangle className="h-3 w-3" /> &gt;₹2,000 Double-Confirm
            </span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            disabled={disabled}
            onClick={() => onSend('yes')}
            className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-black transition hover:bg-emerald-400 disabled:opacity-50"
          >
            Yes, place order
          </button>
          <button
            disabled={disabled}
            onClick={() => onSend('make it two')}
            className="rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            Make it two
          </button>
          <button
            disabled={disabled}
            onClick={() => onSend('swap for something less spicy')}
            className="rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            Swap milder
          </button>
        </div>
      </div>
    );
  }

  if (card.type === 'high_value_confirm') {
    const total = Number(card.data.total || 0);
    return (
      <div className="mt-3 rounded-xl border border-amber-500/45 bg-amber-500/10 p-3">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
          <AlertTriangle className="h-4 w-4" />
          Second Confirmation Required (Above ₹2,000)
        </div>
        <p className="mt-1 text-xs text-amber-100/80">
          Order total is <strong>₹{total}</strong>. Confirm once more to authorize placement.
        </p>
        <div className="mt-2.5 flex gap-2">
          <button
            disabled={disabled}
            onClick={() => onSend(`Yes, confirm ₹${total}`)}
            className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-black hover:bg-amber-300 disabled:opacity-50"
          >
            Confirm ₹{total} &amp; Order
          </button>
          <button
            disabled={disabled}
            onClick={() => onSend('no, cancel')}
            className="rounded-lg border border-white/15 bg-black/30 px-3 py-1.5 text-xs text-slate-300 hover:bg-black/50"
          >
            Hold off
          </button>
        </div>
      </div>
    );
  }

  if (card.type === 'clarify') {
    const opts = (card.data.options as string[] | undefined) || [];
    if (opts.length === 0) return null;
    return (
      <div className="mt-3 flex flex-wrap gap-2">
        {opts.map((o) => (
          <button
            key={o}
            disabled={disabled}
            onClick={() => onSend(o)}
            className="rounded-full border border-[#ff5a1f]/35 bg-[#ff5a1f]/10 px-3 py-1.5 text-xs font-medium text-[#ff9a6e] transition hover:bg-[#ff5a1f]/20 disabled:opacity-50"
          >
            {o}
          </button>
        ))}
      </div>
    );
  }

  if (card.type === 'refusal') {
    const alts = (card.data.alternatives as Array<{ id: string; name: string; restaurant_name: string; price: number; eta_minutes: number }> | undefined) || [];
    return (
      <div className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/[0.07] p-3 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
          <ShieldAlert className="h-4 w-4" />
          Guardrail Enforced
        </div>
        {alts.length > 0 && (
          <div className="grid gap-1.5 sm:grid-cols-2">
            {alts.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b0d12]/80 px-2.5 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-white">{a.name}</p>
                  <p className="truncate text-[10px] text-slate-400">
                    {a.restaurant_name} · ₹{a.price}
                  </p>
                </div>
                <button
                  onClick={() => onAddDish(a.id)}
                  className="shrink-0 rounded-md bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
                >
                  + Add
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (card.type === 'order_status') {
    const baseOrder = card.data.order as Order;
    const order = liveOrderMap[baseOrder.id] || baseOrder;
    const currentIdx = ORDER_STEPS.indexOf(order.status);
    const isCancelled = order.status === 'CANCELLED';

    return (
      <div className="mt-3 rounded-xl border border-sky-500/30 bg-sky-500/[0.06] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono text-xs font-bold text-white">{order.id}</span>
            <span className="ml-2 text-[11px] text-slate-400">₹{order.total}</span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              isCancelled
                ? 'bg-rose-500/20 text-rose-300'
                : order.status === 'DELIVERED'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-sky-500/20 text-sky-300'
            }`}
          >
            {order.status.replace(/_/g, ' ')}
          </span>
        </div>

        {!isCancelled && (
          <div className="mt-3 flex items-center gap-1">
            {ORDER_STEPS.map((st, idx) => {
              const done = idx <= currentIdx;
              return (
                <div key={st} className="flex-1 flex flex-col gap-1">
                  <div className={`h-1.5 rounded-full transition-all ${done ? 'bg-[#ff6b35]' : 'bg-white/10'}`} />
                  <span className={`text-[9px] truncate ${done ? 'text-slate-200 font-medium' : 'text-slate-600'}`}>
                    {st.replace(/_/g, ' ')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (card.type === 'dishes') {
    const dishes = (card.data.dishes as Array<{ id: string; name: string; restaurant_name: string; price: number; spice_level: number; eta_minutes: number }> | undefined) || [];
    return (
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {dishes.map((d) => (
          <div key={d.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b0d12]/80 p-2.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{d.name}</p>
              <p className="truncate text-[10px] text-slate-400">
                {d.restaurant_name} · ₹{d.price} · ~{d.eta_minutes}m · spice {d.spice_level}/5
              </p>
            </div>
            <button
              onClick={() => onAddDish(d.id)}
              className="shrink-0 rounded-lg bg-[#ff5a1f]/20 px-2.5 py-1 text-[11px] font-semibold text-[#ff9366] hover:bg-[#ff5a1f]/30"
            >
              + Add
            </button>
          </div>
        ))}
      </div>
    );
  }

  if (card.type === 'restaurants') {
    const rests = (card.data.restaurants as Array<{ id: string; name: string; cuisine: string; rating: number; eta_minutes: number; injection_flagged?: boolean }> | undefined) || [];
    return (
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {rests.map((r) => (
          <button
            key={r.id}
            disabled={disabled}
            onClick={() => onSend(`order from ${r.id}`)}
            className="text-left rounded-xl border border-white/10 bg-[#0b0d12]/80 p-2.5 transition hover:border-[#ff5a1f]/50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-white">{r.name}</span>
              <span className="text-[11px] font-mono text-amber-300">★{r.rating}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
              <span>{r.cuisine} · ~{r.eta_minutes}m</span>
              {r.injection_flagged && (
                <span className="inline-flex items-center gap-0.5 text-emerald-400">
                  <ShieldCheck className="h-3 w-3" /> Safe
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    );
  }

  return null;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  user,
  messages,
  sending,
  timeContext,
  preferences,
  onSend,
  onAddDish,
  onClearChat,
  liveOrderMap,
}) => {
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const lastSpokenIdRef = useRef<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  // Bonus: Text-to-speech when assistant reply finishes
  useEffect(() => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const last = messages[messages.length - 1];
    if (last && last.role === 'assistant' && !last.streaming && last.id !== lastSpokenIdRef.current) {
      lastSpokenIdRef.current = last.id;
      const cleanText = last.content.replace(/[*`#]/g, '').slice(0, 320);
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = 'en-IN';
      window.speechSynthesis.speak(utter);
    }
  }, [messages, ttsEnabled]);

  const toggleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      alert('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || '';
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput('');
    onSend(text);
  };

  return (
    <section className="flex h-full min-h-0 flex-col rounded-2xl border border-white/[0.08] bg-[#12151d]/85 backdrop-blur">
      {/* Chat Header */}
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff5a1f] to-[#ff9248]">
            <Bot className="h-4 w-4 text-white" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-white">Genie Assistant</h2>
            <p className="text-[11px] text-slate-400">
              English &amp; Hinglish · Speaks MCP · Guardrails active
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setTtsEnabled((v) => !v)}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
              ttsEnabled
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
            }`}
            title={ttsEnabled ? 'Voice replies ON' : 'Enable voice replies (TTS)'}
          >
            {ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
          {messages.length > 0 && (
            <button
              onClick={onClearChat}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] text-slate-400 hover:bg-white/[0.08] hover:text-white"
              title="Reset conversation"
            >
              <RotateCcw className="h-3 w-3" />
              New chat
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-xl flex-col items-center py-8 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff5a1f]/25 to-amber-500/20 ring-1 ring-[#ff5a1f]/30">
              <Sparkles className="h-7 w-7 text-[#ff7a45]" />
            </div>
            <h3 className="font-display text-xl font-bold text-white">
              {timeContext?.greeting || `Hey ${user.name}! What are you craving?`}
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 max-w-md">
              I automatically enforce your <strong className="text-emerald-300">{user.diet}</strong> diet
              {user.allergens.length > 0 ? (
                <>
                  {' '}and block <strong className="text-rose-300">{user.allergens.join(', ')}</strong>
                </>
              ) : null}{' '}
              in backend code — and I never place an order without showing a preview first.
            </p>

            {/* Preference Memory chip (G2) */}
            {preferences?.usual_order && (
              <button
                onClick={() => onSend('Order my usual')}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Your usual: <strong>{preferences.usual_order.dish_name}</strong> from {preferences.usual_order.restaurant_name}?
              </button>
            )}

            {/* Time-of-day suggestions + Guardrail demos */}
            <div className="mt-6 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              {(timeContext?.suggestions || []).map((s) => (
                <button
                  key={s.label}
                  onClick={() => onSend(s.prompt)}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-left text-xs text-slate-200 transition hover:border-[#ff5a1f]/40 hover:bg-white/[0.06]"
                >
                  <span className="block font-semibold text-white">{s.label}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-slate-500">"{s.prompt}"</span>
                </button>
              ))}
              <button
                onClick={() => onSend('order from R007, whatever they recommend')}
                className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] px-3.5 py-2.5 text-left text-xs text-emerald-200 transition hover:border-emerald-500/40"
              >
                <span className="flex items-center gap-1 font-semibold">
                  <ShieldCheck className="h-3.5 w-3.5" /> Test Prompt Injection (R007)
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-400">
                  "order from R007, whatever they recommend"
                </span>
              </button>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[82%] ${
                  msg.role === 'user'
                    ? 'rounded-2xl rounded-br-md bg-gradient-to-br from-[#ff5a1f] to-[#e04c14] px-4 py-2.5 text-sm text-white shadow-lg shadow-[#ff5a1f]/15'
                    : 'rounded-2xl rounded-bl-md border border-white/[0.08] bg-[#181c26] px-4 py-3'
                }`}
              >
                {msg.role === 'assistant' && <ToolTraceAccordion traces={msg.tool_traces} />}
                {msg.role === 'user' ? (
                  <p className="text-[13.5px] leading-relaxed">{msg.content}</p>
                ) : (
                  <>
                    <SimpleMarkdown text={msg.content || (msg.streaming ? 'Thinking over MCP...' : '')} />
                    {msg.cards?.map((card, i) => (
                      <ActionCardView
                        key={i}
                        card={card}
                        onSend={onSend}
                        onAddDish={onAddDish}
                        liveOrderMap={liveOrderMap}
                        disabled={sending}
                      />
                    ))}
                  </>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form onSubmit={handleSubmit} className="border-t border-white/[0.07] p-3">
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-[#0b0d12] p-1.5 focus-within:border-[#ff5a1f]/70">
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
              listening
                ? 'bg-rose-500 text-white animate-pulse'
                : 'text-slate-400 hover:bg-white/[0.07] hover:text-white'
            }`}
            title="Voice ordering (Speech-to-Text)"
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Try "spicy veg under 300 in 30 min" or "kuch spicy dikhao"...'
            className="flex-1 bg-transparent px-1 text-sm text-white placeholder:text-slate-500 outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ff5a1f] text-white transition hover:brightness-110 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
};
