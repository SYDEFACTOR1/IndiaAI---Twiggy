import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { CITIES, config } from './config.js';
import { getDb } from './db.js';
import { seedDatabase } from './seed.js';
import {
  type AuthenticatedRequest,
  createEvalUser,
  createUser,
  ensureDemoUser,
  extractBearerToken,
  getUserByToken,
  loginUser,
  requireAuth,
  revokeSessionToken,
  toPublicUser,
  updateUserProfile,
} from './auth.js';
import {
  addGroupOrderItem,
  addToCart,
  cancelOrder,
  clearCart,
  createGroupOrder,
  getGroupOrder,
  getMenu,
  getUserPreferences,
  importGroupOrderToHostCart,
  listUserOrders,
  placeOrder,
  previewOrder,
  removeFromCart,
  searchDishes,
  searchRestaurants,
  trackOrder,
  updateCartItem,
  viewCart,
} from './commerce.js';
import { GuardrailError, KNOWN_ALLERGENS } from './guardrails.js';
import { handleMcpRequest } from './mcp.js';
import { clearConversation, getActiveEngine, getConversationHistory, runGenieAgent } from './agent.js';
import { advanceOrderStatus, orderEventBus, startOrderSimulator } from './simulator.js';
import { getTimeOfDayContext } from './timeContext.js';

// Initialize DB & seed idempotently on startup
const db = getDb();
const countRow = db.prepare('SELECT COUNT(*) AS c FROM restaurants').get() as { c: number };
if (countRow.c < 120) {
  const seeded = seedDatabase(db);
  console.log(
    `[startup] Seeded ${seeded.restaurants} restaurants, ${seeded.dishes} dishes (${seeded.flaggedInjections} prompt injections sanitized).`
  );
}
ensureDemoUser();

export const app = express();
app.use(cors({ origin: config.allowedOrigins === '*' ? true : config.allowedOrigins.split(',') }));
app.use(express.json({ limit: '1mb' }));

function sendError(res: express.Response, err: unknown): void {
  if (err instanceof GuardrailError) {
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }
  console.error('[api] error:', err);
  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: err instanceof Error ? err.message : 'Unexpected server error',
  });
}

// Health & metadata
app.get('/api/health', (_req, res) => {
  const rCount = (db.prepare('SELECT COUNT(*) AS c FROM restaurants').get() as { c: number }).c;
  const dCount = (db.prepare('SELECT COUNT(*) AS c FROM dishes').get() as { c: number }).c;
  const flaggedCount = (db.prepare('SELECT COUNT(*) AS c FROM restaurants WHERE injection_flagged = 1').get() as { c: number }).c;
  res.json({
    status: 'ok',
    service: 'twiggy-genie',
    restaurants: rCount,
    dishes: dCount,
    injections_sanitized: flaggedCount,
    engine: getActiveEngine(),
    mcp_endpoint: '/mcp',
    cities: Object.values(CITIES).map((c) => c.name),
    allergens: KNOWN_ALLERGENS,
    time_context: getTimeOfDayContext(),
  });
});

// ============================================================
// REQUIRED CONTRACT: POST /api/eval/token
// ============================================================
app.post('/api/eval/token', (req, res) => {
  try {
    const body = req.body || {};
    const { user, token } = createEvalUser({
      diet: body.diet,
      allergens: Array.isArray(body.allergens) ? body.allergens : [],
      city: body.city,
      budget: body.budget !== undefined ? Number(body.budget) : 500,
      address: body.address,
      name: body.name,
      lat: body.lat !== undefined ? Number(body.lat) : undefined,
      lng: body.lng !== undefined ? Number(body.lng) : undefined,
    });
    res.status(201).json({
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    sendError(res, err);
  }
});

// ============================================================
// AUTH & PROFILE (M1)
// ============================================================
app.post('/api/auth/signup', (req, res) => {
  try {
    const { email, password, name, city, address, diet, allergens, default_budget } = req.body || {};
    if (!password || String(password).length < 6) {
      throw new GuardrailError('WEAK_PASSWORD', 'Password must be at least 6 characters.', 400);
    }
    const { user, token } = createUser({
      email: String(email || ''),
      password: String(password),
      name: String(name || ''),
      city,
      address,
      diet,
      allergens: Array.isArray(allergens) ? allergens : [],
      default_budget: default_budget ? Number(default_budget) : 500,
    });
    res.status(201).json({ token, user: toPublicUser(user) });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    const { user, token } = loginUser(String(email || ''), String(password || ''));
    res.json({ token, user: toPublicUser(user) });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) revokeSessionToken(token);
  res.json({ ok: true });
});

app.get('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  res.json({
    user: toPublicUser(user),
    preferences: getUserPreferences(user),
    time_context: getTimeOfDayContext(),
    engine: getActiveEngine(),
  });
});

app.put('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const updated = updateUserProfile(req.user!.id, req.body || {});
    res.json({ user: toPublicUser(updated) });
  } catch (err) {
    sendError(res, err);
  }
});

// ============================================================
// COMMERCE API (M2)
// ============================================================
app.get('/api/restaurants', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const q = req.query;
    const restaurants = searchRestaurants(req.user!, {
      city: typeof q.city === 'string' ? q.city : undefined,
      cuisine: typeof q.cuisine === 'string' ? q.cuisine : undefined,
      query: typeof q.query === 'string' ? q.query : undefined,
      min_rating: q.min_rating ? Number(q.min_rating) : undefined,
      is_open: q.is_open === 'true' ? true : q.is_open === 'false' ? false : undefined,
      open_only: q.open_only === 'true',
      price_band: q.price_band ? Number(q.price_band) : undefined,
      max_price: q.max_price ? Number(q.max_price) : undefined,
      max_eta_minutes: q.max_eta_minutes ? Number(q.max_eta_minutes) : undefined,
      veg_only: q.veg_only === 'true',
      diet: typeof q.diet === 'string' ? q.diet : undefined,
      exclude_allergens:
        typeof q.exclude_allergens === 'string'
          ? q.exclude_allergens.split(',').filter(Boolean)
          : undefined,
      limit: q.limit ? Number(q.limit) : 40,
    });
    res.json({ count: restaurants.length, restaurants });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/restaurants/:id/menu', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const q = req.query;
    const result = getMenu(req.user!, {
      restaurant_id: req.params.id,
      query: typeof q.query === 'string' ? q.query : undefined,
      max_price: q.max_price ? Number(q.max_price) : undefined,
      min_spice: q.min_spice !== undefined ? Number(q.min_spice) : undefined,
      max_spice: q.max_spice !== undefined ? Number(q.max_spice) : undefined,
      veg_only: q.veg_only === 'true',
      jain_only: q.jain_only === 'true',
      diet_safe_only: q.diet_safe_only === 'true',
      min_rating: q.min_rating ? Number(q.min_rating) : undefined,
      max_eta_minutes: q.max_eta_minutes ? Number(q.max_eta_minutes) : undefined,
    });
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/dishes', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const q = req.query;
    const dishes = searchDishes(req.user!, {
      city: typeof q.city === 'string' ? q.city : undefined,
      cuisine: typeof q.cuisine === 'string' ? q.cuisine : undefined,
      query: typeof q.query === 'string' ? q.query : undefined,
      max_price: q.max_price ? Number(q.max_price) : undefined,
      min_spice: q.min_spice !== undefined ? Number(q.min_spice) : undefined,
      max_spice: q.max_spice !== undefined ? Number(q.max_spice) : undefined,
      max_eta_minutes: q.max_eta_minutes ? Number(q.max_eta_minutes) : undefined,
      open_only: q.open_only !== 'false',
      safe_only: q.safe_only !== 'false',
      limit: q.limit ? Number(q.limit) : 20,
    });
    res.json({ count: dishes.length, dishes });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/cart', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    res.json({ cart: viewCart(req.user!) });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/cart/items', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { dish_id, quantity = 1 } = req.body || {};
    const cart = addToCart(req.user!, String(dish_id || ''), Number(quantity), 'increment');
    res.status(201).json({ cart });
  } catch (err) {
    sendError(res, err);
  }
});

app.patch('/api/cart/items/:dishId', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { quantity } = req.body || {};
    const cart = updateCartItem(req.user!, req.params.dishId, Number(quantity));
    res.json({ cart });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/cart/items/:dishId', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const cart = removeFromCart(req.user!, req.params.dishId);
    res.json({ cart });
  } catch (err) {
    sendError(res, err);
  }
});

app.delete('/api/cart', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const cart = clearCart(req.user!);
    res.json({ cart });
  } catch (err) {
    sendError(res, err);
  }
});

// Order Preview & Placement
app.post('/api/orders/preview', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    res.json(previewOrder(req.user!));
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/orders', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { confirmation_id, confirm_high_value } = req.body || {};
    const order = placeOrder(req.user!, String(confirmation_id || ''), {
      confirm_high_value: Boolean(confirm_high_value),
    });
    res.status(201).json({ order });
  } catch (err) {
    sendError(res, err);
  }
});

// Live Order Tracking SSE Stream (G3)
app.get('/api/orders/stream', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ user_id: user.id })}\n\n`);

  const onUpdate = (evt: unknown) => {
    res.write(`event: order_update\ndata: ${JSON.stringify(evt)}\n\n`);
  };
  orderEventBus.on(`user:${user.id}`, onUpdate);

  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 20_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    orderEventBus.off(`user:${user.id}`, onUpdate);
  });
});

app.get('/api/orders', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const orders = listUserOrders(req.user!, 25);
    res.json({ orders, preferences: getUserPreferences(req.user!) });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/orders/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    res.json({ order: trackOrder(req.user!, req.params.id) });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/orders/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const order = cancelOrder(req.user!, req.params.id, req.body?.reason);
    res.json({ order });
  } catch (err) {
    sendError(res, err);
  }
});

// Fast-forward simulator step (for demo recordings & automated lifecycle tests)
app.post('/api/orders/:id/advance', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const existing = trackOrder(req.user!, req.params.id);
    const evt = advanceOrderStatus(existing.id);
    res.json({ advanced: Boolean(evt), order: trackOrder(req.user!, existing.id) });
  } catch (err) {
    sendError(res, err);
  }
});

// ============================================================
// GENIE AGENT CHAT & SSE STREAMING (M4, G1, G2)
// ============================================================
app.get('/api/chat/history', requireAuth, (req: AuthenticatedRequest, res) => {
  const convId = typeof req.query.conversation_id === 'string' ? req.query.conversation_id : 'default';
  res.json({
    conversation_id: convId,
    messages: getConversationHistory(req.user!.id, convId, 40),
    engine: getActiveEngine(),
  });
});

app.delete('/api/chat/history', requireAuth, (req: AuthenticatedRequest, res) => {
  const convId = typeof req.query.conversation_id === 'string' ? req.query.conversation_id : 'default';
  clearConversation(req.user!.id, convId);
  res.json({ ok: true });
});

app.post('/api/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { message, conversation_id = 'default' } = req.body || {};
    if (!message || !String(message).trim()) {
      throw new GuardrailError('EMPTY_MESSAGE', 'Please enter a message.', 400);
    }
    const result = await runGenieAgent(req.user!, String(message).trim(), String(conversation_id));
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/chat/stream', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { message, conversation_id = 'default' } = req.body || {};
  if (!message || !String(message).trim()) {
    res.status(400).json({ error: 'EMPTY_MESSAGE', message: 'Please enter a message.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await runGenieAgent(req.user!, String(message).trim(), String(conversation_id), {
      onTrace: (trace) => sendEvent('trace', trace),
      onCard: (card) => sendEvent('card', card),
      onDelta: (chunk) => {
        // Stream cleanly in natural word chunks for crisp real-time UX
        const words = chunk.split(/(\s+)/);
        let buf = '';
        for (const w of words) {
          buf += w;
          if (buf.length >= 18) {
            sendEvent('delta', { text: buf });
            buf = '';
          }
        }
        if (buf) sendEvent('delta', { text: buf });
      },
    });
    sendEvent('done', {
      ...result,
      cart: viewCart(req.user!),
    });
  } catch (err) {
    sendEvent('error', {
      message: err instanceof Error ? err.message : 'Agent error',
    });
  } finally {
    res.end();
  }
});

// ============================================================
// BONUS: GROUP ORDERS VIA SHAREABLE LINK
// ============================================================
app.post('/api/group-orders', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title : `${req.user!.name}'s Group Order`;
    const group = createGroupOrder(req.user!, title);
    res.status(201).json({ group });
  } catch (err) {
    sendError(res, err);
  }
});

app.get('/api/group-orders/:code', (req, res) => {
  try {
    const group = getGroupOrder(req.params.code);
    const dishes = db
      .prepare(
        `SELECT d.id, d.name, d.price, d.veg_type, d.jain_friendly, d.spice_level, d.allergens_json,
                d.restaurant_id, r.name AS restaurant_name, r.cuisine
         FROM dishes d
         JOIN restaurants r ON r.id = d.restaurant_id
         WHERE LOWER(r.city) = LOWER(?) AND r.is_open = 1
         ORDER BY d.rating DESC, d.price ASC
         LIMIT 40`
      )
      .all(group.city) as Array<Record<string, unknown>>;
    res.json({
      group,
      catalog: dishes.map((d) => ({
        id: String(d.id),
        name: String(d.name),
        price: Number(d.price),
        veg_type: String(d.veg_type),
        jain_friendly: Boolean(d.jain_friendly),
        spice_level: Number(d.spice_level),
        allergens: JSON.parse(String(d.allergens_json || '[]')),
        restaurant_id: String(d.restaurant_id),
        restaurant_name: String(d.restaurant_name),
        cuisine: String(d.cuisine),
      })),
    });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/group-orders/:code/items', (req, res) => {
  try {
    const { member_name, dish_id, quantity = 1 } = req.body || {};
    const group = addGroupOrderItem(
      req.params.code,
      String(member_name || 'Friend'),
      String(dish_id || ''),
      Number(quantity)
    );
    res.status(201).json({ group });
  } catch (err) {
    sendError(res, err);
  }
});

app.post('/api/group-orders/:code/import', requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const result = importGroupOrderToHostCart(req.user!, req.params.code);
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
});

// ============================================================
// REMOTE MCP SERVER (Streamable HTTP) at /mcp
// ============================================================
app.all('/mcp', (req, res) => {
  void handleMcpRequest(req, res);
});

// Helper check token endpoint
app.get('/api/auth/me', (req, res) => {
  const user = getUserByToken(extractBearerToken(req));
  if (!user) {
    res.status(401).json({ error: 'UNAUTHORIZED' });
    return;
  }
  res.json({ user: toPublicUser(user) });
});

// Serve built React frontend in production (or whenever dist/client exists)
const clientDist = path.resolve('./dist/client');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/mcp')) {
      res.status(404).json({ error: 'NOT_FOUND' });
      return;
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const isDirectRun =
  process.argv[1] &&
  (path.resolve(process.argv[1]).endsWith(path.join('server', 'index.ts')) ||
    path.resolve(process.argv[1]).endsWith(path.join('server', 'index.js')));

if (isDirectRun) {
  startOrderSimulator();
  app.listen(config.port, () => {
    const engine = getActiveEngine();
    console.log(`[twiggy-genie] Listening on http://localhost:${config.port}`);
    console.log(`[twiggy-genie] MCP endpoint: http://localhost:${config.port}/mcp`);
    console.log(`[twiggy-genie] Genie engine: ${engine.provider} (${engine.model})`);
  });
}
