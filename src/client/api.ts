import type {
  CartView,
  ChatActionCard,
  ChatMessage,
  Dish,
  EngineInfo,
  GroupOrder,
  Order,
  OrderPreview,
  Preferences,
  Restaurant,
  TimeContext,
  ToolTraceEntry,
  User,
} from './types';

const TOKEN_KEY = 'twiggy_genie_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(path, { ...init, headers });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiError(resp.status, String(data.error || 'ERROR'), String(data.message || `Request failed (${resp.status})`));
  }
  return data as T;
}

export const api = {
  signup: (payload: {
    email: string;
    password: string;
    name: string;
    city: string;
    address: string;
    diet: string;
    allergens: string[];
    default_budget: number;
  }) => request<{ token: string; user: User }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),

  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getProfile: () =>
    request<{ user: User; preferences: Preferences; time_context: TimeContext; engine: EngineInfo }>('/api/profile'),

  updateProfile: (payload: Partial<Pick<User, 'name' | 'address' | 'city' | 'diet' | 'allergens' | 'default_budget'>>) =>
    request<{ user: User }>('/api/profile', { method: 'PUT', body: JSON.stringify(payload) }),

  getRestaurants: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return request<{ count: number; restaurants: Restaurant[] }>(`/api/restaurants?${qs.toString()}`);
  },

  getMenu: (restaurantId: string, params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return request<{
      restaurant: Restaurant;
      dishes: Dish[];
      total_dishes: number;
      safe_dishes_count: number;
      blocked_for_profile_count: number;
    }>(`/api/restaurants/${encodeURIComponent(restaurantId)}/menu?${qs.toString()}`);
  },

  getCart: () => request<{ cart: CartView }>('/api/cart'),

  addToCart: (dishId: string, quantity = 1) =>
    request<{ cart: CartView }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({ dish_id: dishId, quantity }),
    }),

  updateCartItem: (dishId: string, quantity: number) =>
    request<{ cart: CartView }>(`/api/cart/items/${encodeURIComponent(dishId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }),

  removeFromCart: (dishId: string) =>
    request<{ cart: CartView }>(`/api/cart/items/${encodeURIComponent(dishId)}`, {
      method: 'DELETE',
    }),

  clearCart: () => request<{ cart: CartView }>('/api/cart', { method: 'DELETE' }),

  previewOrder: () => request<OrderPreview>('/api/orders/preview', { method: 'POST' }),

  placeOrder: (confirmationId: string, confirmHighValue = false) =>
    request<{ order: Order }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ confirmation_id: confirmationId, confirm_high_value: confirmHighValue }),
    }),

  getOrders: () => request<{ orders: Order[]; preferences: Preferences }>('/api/orders'),

  trackOrder: (orderId: string) => request<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}`),

  cancelOrder: (orderId: string, reason?: string) =>
    request<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  advanceOrder: (orderId: string) =>
    request<{ advanced: boolean; order: Order }>(`/api/orders/${encodeURIComponent(orderId)}/advance`, {
      method: 'POST',
    }),

  getChatHistory: (conversationId = 'default') =>
    request<{ conversation_id: string; messages: ChatMessage[]; engine: EngineInfo }>(
      `/api/chat/history?conversation_id=${encodeURIComponent(conversationId)}`
    ),

  clearChatHistory: (conversationId = 'default') =>
    request<{ ok: boolean }>(`/api/chat/history?conversation_id=${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
    }),

  createGroupOrder: (title: string) =>
    request<{ group: GroupOrder }>('/api/group-orders', { method: 'POST', body: JSON.stringify({ title }) }),

  getGroupOrder: (code: string) =>
    request<{
      group: GroupOrder;
      catalog: Array<{
        id: string;
        name: string;
        price: number;
        veg_type: 'veg' | 'egg' | 'nonveg';
        jain_friendly: boolean;
        spice_level: number;
        allergens: string[];
        restaurant_id: string;
        restaurant_name: string;
        cuisine: string;
      }>;
    }>(`/api/group-orders/${encodeURIComponent(code)}`),

  addGroupOrderItem: (code: string, memberName: string, dishId: string, quantity = 1) =>
    request<{ group: GroupOrder }>(`/api/group-orders/${encodeURIComponent(code)}/items`, {
      method: 'POST',
      body: JSON.stringify({ member_name: memberName, dish_id: dishId, quantity }),
    }),

  importGroupOrder: (code: string) =>
    request<{
      cart: CartView;
      added: number;
      skipped: Array<{ dish_name: string; member_name: string; reason: string }>;
    }>(`/api/group-orders/${encodeURIComponent(code)}/import`, { method: 'POST' }),
};

export async function streamChatMessage(
  message: string,
  conversationId: string,
  handlers: {
    onTrace: (t: ToolTraceEntry) => void;
    onDelta: (chunk: string) => void;
    onCard: (card: ChatActionCard) => void;
    onDone: (payload: { reply: string; cart: CartView; placed_order?: Order | null }) => void;
    onError: (msg: string) => void;
  }
): Promise<void> {
  const token = getStoredToken();
  const resp = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message, conversation_id: conversationId }),
  });

  if (!resp.ok || !resp.body) {
    const errBody = await resp.json().catch(() => ({ message: 'Stream failed' }));
    handlers.onError(String(errBody.message || 'Unable to stream response'));
    return;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() || '';

    for (const block of blocks) {
      const lines = block.split('\n');
      let event = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      try {
        const parsed = JSON.parse(dataStr);
        if (event === 'trace') handlers.onTrace(parsed as ToolTraceEntry);
        else if (event === 'delta') handlers.onDelta(String(parsed.text || ''));
        else if (event === 'card') handlers.onCard(parsed as ChatActionCard);
        else if (event === 'done') handlers.onDone(parsed);
        else if (event === 'error') handlers.onError(String(parsed.message || 'Agent error'));
      } catch {
        // ignore malformed chunk
      }
    }
  }
}
