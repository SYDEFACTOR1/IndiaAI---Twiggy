import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../api';
import type { CartView, Order, OrderPreview } from '../types';

interface CartPanelProps {
  cart: CartView | null;
  onCartChange: (cart: CartView) => void;
  onOrderPlaced: (order: Order) => void;
  onCreateGroup: () => void;
}

export const CartPanel: React.FC<CartPanelProps> = ({
  cart,
  onCartChange,
  onOrderPlaced,
  onCreateGroup,
}) => {
  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [highValueStage, setHighValueStage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleQty = async (dishId: string, qty: number) => {
    setBusy(true);
    setError('');
    setPreview(null);
    setHighValueStage(false);
    try {
      const res = await api.updateCartItem(dishId, qty);
      onCartChange(res.cart);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    setPreview(null);
    setHighValueStage(false);
    try {
      const res = await api.clearCart();
      onCartChange(res.cart);
    } finally {
      setBusy(false);
    }
  };

  const handlePreview = async () => {
    setBusy(true);
    setError('');
    setHighValueStage(false);
    try {
      const p = await api.previewOrder();
      setPreview(p);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePlace = async () => {
    if (!preview) return;
    if (preview.requires_high_value_ack && !highValueStage) {
      setHighValueStage(true);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.placeOrder(preview.confirmation_id, preview.requires_high_value_ack);
      setPreview(null);
      setHighValueStage(false);
      onOrderPlaced(res.order);
      const freshCart = await api.getCart();
      onCartChange(freshCart.cart);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order failed');
    } finally {
      setBusy(false);
    }
  };

  const items = cart?.items || [];

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-white/[0.08] bg-[#12151d]/90 backdrop-blur">
      {/* Cart Header */}
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ff5a1f]/15 text-[#ff7a45]">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-white">Live Cart</h2>
            <p className="text-[11px] text-slate-400">
              {cart && cart.item_count > 0 ? `${cart.item_count} item(s) · ETA ~${cart.eta_minutes} min` : 'Synced via MCP'}
            </p>
          </div>
        </div>
        {items.length > 0 && (
          <button
            onClick={handleClear}
            disabled={busy}
            className="text-[11px] text-slate-400 transition hover:text-rose-400"
          >
            Clear
          </button>
        )}
      </div>

      {/* Items */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.04] text-slate-500">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-slate-300">Your cart is empty</p>
            <p className="mt-1 max-w-[220px] text-xs text-slate-500">
              Ask Genie to add dishes, or browse menus via Explore. Every item is checked against your diet & allergens.
            </p>
            <button
              onClick={onCreateGroup}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
            >
              <Users className="h-3.5 w-3.5" />
              Start a Group Order
            </button>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.dish_id}
              className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        item.veg_type === 'veg'
                          ? 'bg-emerald-400'
                          : item.veg_type === 'egg'
                            ? 'bg-yellow-400'
                            : 'bg-rose-500'
                      }`}
                    />
                    <span className="truncate text-xs font-semibold text-white">{item.dish_name}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                    {item.restaurant_name} · ₹{item.unit_price} · spice {item.spice_level}/5
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-white shrink-0">
                  ₹{item.line_total}
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between">
                <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0b0d12] p-0.5">
                  <button
                    onClick={() => handleQty(item.dish_id, item.quantity - 1)}
                    disabled={busy}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-slate-300 hover:bg-white/10"
                  >
                    {item.quantity === 1 ? <Trash2 className="h-3 w-3 text-rose-400" /> : <Minus className="h-3 w-3" />}
                  </button>
                  <span className="w-6 text-center font-mono text-xs font-semibold text-white">{item.quantity}</span>
                  <button
                    onClick={() => handleQty(item.dish_id, item.quantity + 1)}
                    disabled={busy}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-slate-300 hover:bg-white/10"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                {item.jain_friendly && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    Jain
                  </span>
                )}
              </div>
            </div>
          ))
        )}

        {/* Warnings */}
        {cart && cart.guardrail_warnings.length > 0 && (
          <div className="space-y-1.5">
            {cart.guardrail_warnings.map((w, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-400" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-200">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Footer Breakdown & Checkout */}
      {cart && items.length > 0 && (
        <div className="border-t border-white/[0.07] p-4 space-y-3 bg-black/20 rounded-b-2xl">
          <div className="space-y-1 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Subtotal</span>
              <span className="font-mono">₹{cart.subtotal}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Delivery fee</span>
              <span className="font-mono">₹{cart.delivery_fee}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>GST (5%)</span>
              <span className="font-mono">₹{cart.taxes}</span>
            </div>
            <div className="flex justify-between border-t border-white/[0.08] pt-2 text-sm font-bold text-white">
              <span>Total</span>
              <span className="font-mono">₹{cart.total}</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1 truncate max-w-[68%]">
              <MapPin className="h-3 w-3 text-[#ff6b35] shrink-0" />
              <span className="truncate">{cart.delivery_address}</span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 font-mono text-emerald-300">
              <Clock className="h-3 w-3" />
              ~{cart.eta_minutes}m
            </span>
          </div>

          {!preview ? (
            <button
              onClick={handlePreview}
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-[#ff5a1f] to-[#ff7a3d] py-2.5 text-xs font-semibold text-white shadow-lg shadow-[#ff5a1f]/20 transition hover:brightness-110 disabled:opacity-60"
            >
              {busy ? 'Preparing preview...' : 'Preview Order (Generate Confirmation ID)'}
            </button>
          ) : (
            <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Ready to confirm
                </span>
                <code className="rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-emerald-200">
                  {preview.confirmation_id}
                </code>
              </div>

              {highValueStage && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/15 p-2 text-[11px] text-amber-200">
                  <strong>Double-check (&gt;₹2,000):</strong> Click again to explicitly authorize charging ₹{preview.cart.total}.
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => { setPreview(null); setHighValueStage(false); }}
                  className="flex-1 rounded-lg border border-white/10 bg-black/30 py-2 text-[11px] font-medium text-slate-300 hover:bg-black/50"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePlace}
                  disabled={busy}
                  className={`flex-[2] rounded-lg py-2 text-[11px] font-bold text-white transition ${
                    highValueStage
                      ? 'bg-amber-500 hover:bg-amber-400 text-black'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-black'
                  }`}
                >
                  {busy
                    ? 'Placing...'
                    : highValueStage
                      ? `Confirm ₹${preview.cart.total} & Order`
                      : `Place Order · ₹${preview.cart.total}`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
