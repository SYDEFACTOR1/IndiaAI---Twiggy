import React, { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { api, getStoredToken, setStoredToken, streamChatMessage } from './api';
import { AuthModal } from './components/AuthModal';
import { CartPanel } from './components/CartPanel';
import { ChatPanel } from './components/ChatPanel';
import { ExploreDrawer } from './components/ExploreDrawer';
import { GroupOrderView } from './components/GroupOrderView';
import { Header } from './components/Header';
import { OrdersDrawer } from './components/OrdersDrawer';
import { ProfileModal } from './components/ProfileModal';
import type {
  CartView,
  ChatActionCard,
  ChatMessage,
  EngineInfo,
  GroupOrder,
  Order,
  Preferences,
  TimeContext,
  ToolTraceEntry,
  User,
} from './types';

function detectGroupCodeFromUrl(): string | null {
  const m = window.location.pathname.match(/^\/group\/([A-Za-z0-9]+)$/);
  return m ? m[1].toUpperCase() : null;
}

export default function App() {
  const [groupCode, setGroupCode] = useState<string | null>(detectGroupCodeFromUrl());
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [engine, setEngine] = useState<EngineInfo | null>(null);
  const [timeContext, setTimeContext] = useState<TimeContext | null>(null);
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [cart, setCart] = useState<CartView | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);

  const [showExplore, setShowExplore] = useState(false);
  const [showOrders, setShowOrders] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [groupModal, setGroupModal] = useState<GroupOrder | null>(null);
  const [copiedGroup, setCopiedGroup] = useState(false);

  const loadWorkspace = async () => {
    try {
      const [prof, cartRes, ordRes, chatRes] = await Promise.all([
        api.getProfile(),
        api.getCart(),
        api.getOrders(),
        api.getChatHistory('default'),
      ]);
      setUser(prof.user);
      setPreferences(prof.preferences);
      setTimeContext(prof.time_context);
      setEngine(prof.engine);
      setCart(cartRes.cart);
      setOrders(ordRes.orders);
      setMessages(chatRes.messages);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setAuthChecked(true);
    }
  };

  useEffect(() => {
    if (getStoredToken()) {
      void loadWorkspace();
    } else {
      setAuthChecked(true);
    }
  }, []);

  // G3: Live order status SSE stream pushed into chat & Orders drawer
  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) return;
    const es = new EventSource(`/api/orders/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('order_update', (e) => {
      try {
        const evt = JSON.parse((e as MessageEvent).data) as {
          orderId: string;
          status: Order['status'];
          note: string;
          timestamp: string;
        };
        setOrders((prev) =>
          prev.map((o) =>
            o.id === evt.orderId
              ? {
                  ...o,
                  status: evt.status,
                  updated_at: evt.timestamp,
                  events: [...o.events, { status: evt.status, note: evt.note, timestamp: evt.timestamp }],
                }
              : o
          )
        );
      } catch {
        // ignore parse errors
      }
    });
    return () => es.close();
  }, [user]);

  const handleSend = async (text: string) => {
    if (!user || sending) return;
    setSending(true);
    const userMsg: ChatMessage = {
      id: `local_u_${Date.now()}`,
      conversation_id: 'default',
      role: 'user',
      content: text,
      tool_traces: [],
      cards: [],
      created_at: new Date().toISOString(),
    };
    const asstId = `local_a_${Date.now() + 1}`;
    const asstMsg: ChatMessage = {
      id: asstId,
      conversation_id: 'default',
      role: 'assistant',
      content: '',
      tool_traces: [],
      cards: [],
      created_at: new Date().toISOString(),
      streaming: true,
    };

    setMessages((prev) => [...prev, userMsg, asstMsg]);

    try {
      await streamChatMessage(text, 'default', {
        onTrace: (trace: ToolTraceEntry) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === asstId ? { ...m, tool_traces: [...m.tool_traces, trace] } : m))
          );
        },
        onDelta: (chunk: string) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === asstId ? { ...m, content: m.content + chunk } : m))
          );
        },
        onCard: (card: ChatActionCard) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === asstId ? { ...m, cards: [...m.cards, card] } : m))
          );
        },
        onDone: (payload) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === asstId ? { ...m, content: payload.reply, streaming: false } : m))
          );
          if (payload.cart) setCart(payload.cart);
          if (payload.placed_order) {
            setOrders((prev) => [payload.placed_order!, ...prev.filter((o) => o.id !== payload.placed_order!.id)]);
          }
        },
        onError: (msg) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === asstId ? { ...m, content: `Error: ${msg}`, streaming: false } : m))
          );
        },
      });
    } finally {
      setSending(false);
    }
  };

  const handleQuickAddDish = async (dishId: string) => {
    try {
      const res = await api.addToCart(dishId, 1);
      setCart(res.cart);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Blocked by guardrail');
    }
  };

  const handleOrderPlacedFromCart = (order: Order) => {
    setOrders((prev) => [order, ...prev]);
    setMessages((prev) => [
      ...prev,
      {
        id: `ord_${Date.now()}`,
        conversation_id: 'default',
        role: 'assistant',
        content: `Order **${order.id}** placed from your cart! Live tracking updates are streaming below.`,
        tool_traces: [],
        cards: [{ type: 'order_status', data: { order } }],
        created_at: new Date().toISOString(),
      },
    ]);
  };

  const handleCreateGroup = async () => {
    if (!user) return;
    try {
      const res = await api.createGroupOrder(`${user.name}'s Twiggy Group Order`);
      setGroupModal(res.group);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not create group order');
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setCart(null);
    setOrders([]);
    setMessages([]);
  };

  if (groupCode) {
    return (
      <GroupOrderView
        code={groupCode}
        onExit={() => {
          window.history.pushState({}, '', '/');
          setGroupCode(null);
          if (getStoredToken()) void loadWorkspace();
        }}
      />
    );
  }

  if (!authChecked) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-slate-400">
        Loading Twiggy Genie...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthModal
        onAuthenticated={() => {
          void loadWorkspace();
        }}
      />
    );
  }

  const activeOrderCount = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
  const liveOrderMap = Object.fromEntries(orders.map((o) => [o.id, o]));

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <Header
        user={user}
        engine={engine}
        activeOrderCount={activeOrderCount}
        cartCount={cart?.item_count || 0}
        onOpenExplore={() => setShowExplore(true)}
        onOpenOrders={() => setShowOrders(true)}
        onOpenProfile={() => setShowProfile(true)}
        onCreateGroup={handleCreateGroup}
        onLogout={handleLogout}
      />

      <main className="mx-auto grid w-full max-w-[1440px] flex-1 min-h-0 gap-4 p-3 sm:p-4 lg:grid-cols-[1fr_360px]">
        <ChatPanel
          user={user}
          messages={messages}
          sending={sending}
          timeContext={timeContext}
          preferences={preferences}
          onSend={handleSend}
          onAddDish={handleQuickAddDish}
          onClearChat={async () => {
            await api.clearChatHistory('default');
            setMessages([]);
          }}
          liveOrderMap={liveOrderMap}
        />

        <div className="hidden lg:block min-h-0">
          <CartPanel
            cart={cart}
            onCartChange={setCart}
            onOrderPlaced={handleOrderPlacedFromCart}
            onCreateGroup={handleCreateGroup}
          />
        </div>
      </main>

      {showExplore && (
        <ExploreDrawer user={user} onClose={() => setShowExplore(false)} onCartChange={setCart} />
      )}

      {showOrders && (
        <OrdersDrawer
          orders={orders}
          onClose={() => setShowOrders(false)}
          onRefresh={async () => {
            const res = await api.getOrders();
            setOrders(res.orders);
          }}
          onCartChange={setCart}
        />
      )}

      {showProfile && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfile(false)}
          onUpdated={(updated) => {
            setUser(updated);
            void api.getCart().then((r) => setCart(r.cart));
          }}
        />
      )}

      {groupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#12151d] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Group Order Created!</h3>
              <button onClick={() => setGroupModal(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Share this link with friends in {groupModal.city}. They can add dishes, then you import them safely with your allergen &amp; diet checks applied.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-amber-300">
                {`${window.location.origin}/group/${groupModal.code}`}
              </code>
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(`${window.location.origin}/group/${groupModal.code}`);
                  setCopiedGroup(true);
                  setTimeout(() => setCopiedGroup(false), 1800);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#ff5a1f] px-3 py-2 text-xs font-semibold text-white"
              >
                {copiedGroup ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedGroup ? 'Copied' : 'Copy'}
              </button>
            </div>
            <button
              onClick={() => {
                const c = groupModal.code;
                setGroupModal(null);
                window.history.pushState({}, '', `/group/${c}`);
                setGroupCode(c);
              }}
              className="w-full rounded-xl border border-white/15 bg-white/[0.05] py-2 text-xs font-medium text-white hover:bg-white/10"
            >
              Open Group Order Page →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
