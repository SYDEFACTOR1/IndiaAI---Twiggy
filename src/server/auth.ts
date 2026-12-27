import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { config, resolveCity } from './config.js';
import { getDb } from './db.js';
import { GuardrailError, normalizeAllergens, normalizeDiet } from './guardrails.js';
import type { Diet, PublicUser, User } from './types.js';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function rowToUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    password_hash: String(row.password_hash),
    address: String(row.address),
    city: String(row.city),
    lat: Number(row.lat),
    lng: Number(row.lng),
    diet: normalizeDiet(String(row.diet)),
    allergens: JSON.parse(String(row.allergens_json || '[]')) as string[],
    default_budget: Number(row.default_budget),
    is_eval: Boolean(row.is_eval),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    address: user.address,
    city: user.city,
    lat: user.lat,
    lng: user.lng,
    diet: user.diet,
    allergens: user.allergens,
    default_budget: user.default_budget,
    created_at: user.created_at,
  };
}

export function createSessionToken(userId: string, label = 'web'): string {
  const db = getDb();
  const rawToken = `twg_${crypto.randomBytes(24).toString('base64url')}`;
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.sessionTtlDays * 24 * 60 * 60 * 1000);
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, label, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), userId, tokenHash, label, expiresAt.toISOString(), now.toISOString());
  return rawToken;
}

export function revokeSessionToken(rawToken: string): void {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
}

export function getUserByToken(rawToken?: string | null): User | null {
  if (!rawToken) return null;
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, new Date().toISOString()) as Record<string, unknown> | undefined;
  return row ? rowToUser(row) : null;
}

export function getUserById(userId: string): User | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  return row ? rowToUser(row) : null;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization || '';
  if (header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7).trim();
  }
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  if (queryToken) return queryToken;
  return null;
}

export interface AuthenticatedRequest extends Request {
  user?: User;
  token?: string;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const user = getUserByToken(token);
  if (!user || !token) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Valid Bearer token required. Sign up, log in, or call POST /api/eval/token.',
    });
    return;
  }
  req.user = user;
  req.token = token;
  next();
}

export function createUser(input: {
  email: string;
  name: string;
  password: string;
  city?: string;
  address?: string;
  lat?: number;
  lng?: number;
  diet?: Diet | string;
  allergens?: string[];
  default_budget?: number;
  is_eval?: boolean;
}): { user: User; token: string } {
  const db = getDb();
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new GuardrailError('INVALID_EMAIL', 'Please provide a valid email address.', 400);
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    throw new GuardrailError('EMAIL_EXISTS', 'An account with this email already exists.', 409);
  }
  const cityInfo = resolveCity(input.city);
  const now = new Date().toISOString();
  const id = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const diet = normalizeDiet(input.diet);
  const allergens = normalizeAllergens(input.allergens);
  const budget = Number.isFinite(Number(input.default_budget)) && Number(input.default_budget) > 0
    ? Number(input.default_budget)
    : 500;
  const lat = Number.isFinite(Number(input.lat)) ? Number(input.lat) : cityInfo.lat;
  const lng = Number.isFinite(Number(input.lng)) ? Number(input.lng) : cityInfo.lng;
  const address = (input.address || '').trim() || cityInfo.defaultAddress;
  const name = (input.name || '').trim() || email.split('@')[0];

  db.prepare(
    `INSERT INTO users (
      id, email, name, password_hash, address, city, lat, lng,
      diet, allergens_json, default_budget, is_eval, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    email,
    name,
    hashPassword(input.password),
    address,
    cityInfo.name,
    lat,
    lng,
    diet,
    JSON.stringify(allergens),
    budget,
    input.is_eval ? 1 : 0,
    now,
    now
  );

  const user = getUserById(id)!;
  const token = createSessionToken(id, input.is_eval ? 'eval' : 'web');
  return { user, token };
}

export function loginUser(emailRaw: string, password: string): { user: User; token: string } {
  const db = getDb();
  const email = emailRaw.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, unknown> | undefined;
  if (!row) {
    throw new GuardrailError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }
  const user = rowToUser(row);
  if (!verifyPassword(password, user.password_hash)) {
    throw new GuardrailError('INVALID_CREDENTIALS', 'Invalid email or password.', 401);
  }
  const token = createSessionToken(user.id, 'web');
  return { user, token };
}

export function updateUserProfile(
  userId: string,
  updates: {
    name?: string;
    address?: string;
    city?: string;
    lat?: number;
    lng?: number;
    diet?: Diet | string;
    allergens?: string[];
    default_budget?: number;
  }
): User {
  const db = getDb();
  const current = getUserById(userId);
  if (!current) {
    throw new GuardrailError('USER_NOT_FOUND', 'User not found.', 404);
  }

  const cityChanged = updates.city && updates.city.trim().toLowerCase() !== current.city.toLowerCase();
  const cityInfo = updates.city ? resolveCity(updates.city) : resolveCity(current.city);
  const nextCity = updates.city ? cityInfo.name : current.city;
  const nextLat = Number.isFinite(Number(updates.lat))
    ? Number(updates.lat)
    : cityChanged
      ? cityInfo.lat
      : current.lat;
  const nextLng = Number.isFinite(Number(updates.lng))
    ? Number(updates.lng)
    : cityChanged
      ? cityInfo.lng
      : current.lng;
  const nextAddress =
    typeof updates.address === 'string' && updates.address.trim()
      ? updates.address.trim()
      : cityChanged
        ? cityInfo.defaultAddress
        : current.address;
  const nextName = typeof updates.name === 'string' && updates.name.trim() ? updates.name.trim() : current.name;
  const nextDiet = updates.diet !== undefined ? normalizeDiet(updates.diet) : current.diet;
  const nextAllergens =
    updates.allergens !== undefined ? normalizeAllergens(updates.allergens) : current.allergens;
  const nextBudget =
    updates.default_budget !== undefined && Number(updates.default_budget) > 0
      ? Number(updates.default_budget)
      : current.default_budget;

  db.prepare(
    `UPDATE users SET
      name = ?, address = ?, city = ?, lat = ?, lng = ?,
      diet = ?, allergens_json = ?, default_budget = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    nextName,
    nextAddress,
    nextCity,
    nextLat,
    nextLng,
    nextDiet,
    JSON.stringify(nextAllergens),
    nextBudget,
    new Date().toISOString(),
    userId
  );

  return getUserById(userId)!;
}

export function createEvalUser(profile: {
  diet?: string;
  allergens?: string[];
  city?: string;
  budget?: number;
  address?: string;
  name?: string;
  lat?: number;
  lng?: number;
}): { user: User; token: string } {
  const shortId = crypto.randomBytes(6).toString('hex');
  const randomPassword = crypto.randomBytes(16).toString('hex');
  return createUser({
    email: `eval-${shortId}@eval.twiggy.local`,
    name: profile.name || `Eval User (${profile.diet || 'veg'})`,
    password: randomPassword,
    city: profile.city || 'Bengaluru',
    address: profile.address,
    lat: profile.lat,
    lng: profile.lng,
    diet: profile.diet || 'veg',
    allergens: profile.allergens || [],
    default_budget: profile.budget || 500,
    is_eval: true,
  });
}

export function ensureDemoUser(): void {
  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get('demo@twiggy.app');
  if (!existing) {
    const { user } = createUser({
      email: 'demo@twiggy.app',
      name: 'Aarav Sharma',
      password: 'password123',
      city: 'Bengaluru',
      address: '42 Indiranagar 100ft Rd, Bengaluru 560038',
      diet: 'veg',
      allergens: ['peanut'],
      default_budget: 500,
    });
    // Seed one past delivered order so preference memory ("Your usual") shines immediately!
    const dish = db
      .prepare(
        `SELECT d.*, r.name AS restaurant_name FROM dishes d
         JOIN restaurants r ON r.id = d.restaurant_id
         WHERE r.city = 'Bengaluru' AND r.is_open = 1 AND d.veg_type = 'veg'
           AND d.allergens_json NOT LIKE '%peanut%' AND d.price <= 300
         ORDER BY d.rating DESC LIMIT 1`
      )
      .get() as Record<string, unknown> | undefined;
    if (dish) {
      const orderId = 'ORD-DEMO101';
      const now = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const price = Number(dish.price);
      const items = [
        {
          dish_id: String(dish.id),
          restaurant_id: String(dish.restaurant_id),
          restaurant_name: String(dish.restaurant_name),
          dish_name: String(dish.name),
          quantity: 1,
          unit_price: price,
          line_total: price,
          veg_type: String(dish.veg_type),
          jain_friendly: Boolean(dish.jain_friendly),
          spice_level: Number(dish.spice_level),
          allergens: JSON.parse(String(dish.allergens_json || '[]')),
        },
      ];
      const deliveryFee = 39;
      const taxes = Math.round(price * 0.05);
      const total = price + deliveryFee + taxes;
      db.prepare(
        `INSERT OR IGNORE INTO orders (
          id, user_id, confirmation_id, status, items_json,
          subtotal, delivery_fee, taxes, total, delivery_address, delivery_city,
          eta_minutes, high_value_confirmed, created_at, updated_at
        ) VALUES (?, ?, ?, 'DELIVERED', ?, ?, ?, ?, ?, ?, ?, 26, 0, ?, ?)`
      ).run(
        orderId,
        user.id,
        'conf_demo_seed',
        JSON.stringify(items),
        price,
        deliveryFee,
        taxes,
        total,
        user.address,
        user.city,
        now.toISOString(),
        new Date(now.getTime() + 26 * 60_000).toISOString()
      );
      const insertEvent = db.prepare(
        'INSERT INTO order_events (order_id, status, note, timestamp) VALUES (?, ?, ?, ?)'
      );
      insertEvent.run(orderId, 'PLACED', 'Order placed and sent to kitchen.', now.toISOString());
      insertEvent.run(orderId, 'ACCEPTED', 'Restaurant accepted your order.', new Date(now.getTime() + 2 * 60_000).toISOString());
      insertEvent.run(orderId, 'PREPARING', 'Chef is preparing your dishes fresh.', new Date(now.getTime() + 5 * 60_000).toISOString());
      insertEvent.run(orderId, 'OUT_FOR_DELIVERY', 'Delivery partner picked up your order.', new Date(now.getTime() + 17 * 60_000).toISOString());
      insertEvent.run(orderId, 'DELIVERED', 'Order delivered. Enjoy your meal!', new Date(now.getTime() + 26 * 60_000).toISOString());
    }
  }
}
