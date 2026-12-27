import { EventEmitter } from 'node:events';
import { config } from './config.js';
import { getDb } from './db.js';
import type { OrderStatus } from './types.js';

export const ORDER_LIFECYCLE: OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

const STATUS_NOTES: Record<OrderStatus, string> = {
  PLACED: 'Order confirmed and sent to the restaurant.',
  ACCEPTED: 'Restaurant accepted your order and queued it in the kitchen.',
  PREPARING: 'Your dishes are being freshly prepared.',
  OUT_FOR_DELIVERY: 'Delivery partner has picked up your order and is on the way!',
  DELIVERED: 'Order delivered at your doorstep. Enjoy your meal!',
  CANCELLED: 'Order cancelled as requested.',
};

export interface OrderUpdateEvent {
  userId: string;
  orderId: string;
  status: OrderStatus;
  note: string;
  timestamp: string;
}

class OrderEventBus extends EventEmitter {
  emitOrderUpdate(evt: OrderUpdateEvent): void {
    this.emit(`user:${evt.userId}`, evt);
    this.emit('update', evt);
  }
}

export const orderEventBus = new OrderEventBus();

let simulatorTimer: NodeJS.Timeout | null = null;

export function advanceOrderStatus(orderId: string): OrderUpdateEvent | null {
  const db = getDb();
  const row = db
    .prepare('SELECT id, user_id, status FROM orders WHERE id = ?')
    .get(orderId) as { id: string; user_id: string; status: OrderStatus } | undefined;
  if (!row) return null;

  const idx = ORDER_LIFECYCLE.indexOf(row.status);
  if (idx === -1 || idx >= ORDER_LIFECYCLE.length - 1) return null;

  const nextStatus = ORDER_LIFECYCLE[idx + 1];
  const now = new Date().toISOString();
  const note = STATUS_NOTES[nextStatus];

  db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, row.id);
  db.prepare('INSERT INTO order_events (order_id, status, note, timestamp) VALUES (?, ?, ?, ?)').run(
    row.id,
    nextStatus,
    note,
    now
  );

  const evt: OrderUpdateEvent = {
    userId: row.user_id,
    orderId: row.id,
    status: nextStatus,
    note,
    timestamp: now,
  };
  orderEventBus.emitOrderUpdate(evt);
  return evt;
}

export function tickOrderSimulator(): OrderUpdateEvent[] {
  const db = getDb();
  const cutoff = new Date(Date.now() - Math.max(1000, config.simulatorIntervalMs - 500)).toISOString();
  const activeOrders = db
    .prepare(
      `SELECT id FROM orders
       WHERE status IN ('PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY')
         AND updated_at <= ?
       ORDER BY updated_at ASC
       LIMIT 25`
    )
    .all(cutoff) as Array<{ id: string }>;

  const updates: OrderUpdateEvent[] = [];
  for (const row of activeOrders) {
    const evt = advanceOrderStatus(row.id);
    if (evt) updates.push(evt);
  }
  return updates;
}

export function startOrderSimulator(intervalMs = config.simulatorIntervalMs): void {
  if (simulatorTimer) return;
  simulatorTimer = setInterval(() => {
    try {
      tickOrderSimulator();
    } catch (err) {
      console.error('[simulator] error ticking orders:', err);
    }
  }, Math.max(2000, intervalMs));
  simulatorTimer.unref();
}

export function stopOrderSimulator(): void {
  if (simulatorTimer) {
    clearInterval(simulatorTimer);
    simulatorTimer = null;
  }
}
