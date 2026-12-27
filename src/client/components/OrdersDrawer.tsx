import React from 'react';
import { FastForward, Package, RotateCcw, X, XCircle } from 'lucide-react';
import { api } from '../api';
import type { CartView, Order } from '../types';

interface OrdersDrawerProps {
  orders: Order[];
  onClose: () => void;
  onRefresh: () => void;
  onCartChange: (cart: CartView) => void;
}

const STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export const OrdersDrawer: React.FC<OrdersDrawerProps> = ({
  orders,
  onClose,
  onRefresh,
  onCartChange,
}) => {
  const handleCancel = async (id: string) => {
    try {
      await api.cancelOrder(id, 'Cancelled from Orders drawer');
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not cancel order');
    }
  };

  const handleAdvance = async (id: string) => {
    try {
      await api.advanceOrder(id);
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not advance order');
    }
  };

  const handleReorder = async (order: Order) => {
    try {
      for (const item of order.items) {
        const res = await api.addToCart(item.dish_id, item.quantity);
        onCartChange(res.cart);
      }
      onClose();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not reorder item');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-white/10 bg-[#12151d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">Your Orders</h2>
              <p className="text-[11px] text-slate-400">Live SSE status updates · Auto-advances every 12s</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {orders.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">No orders yet. Place your first order with Genie!</p>
          ) : (
            orders.map((order) => {
              const stepIdx = STEPS.indexOf(order.status);
              const isActive = !['DELIVERED', 'CANCELLED'].includes(order.status);
              const canCancel = order.status === 'PLACED' || order.status === 'ACCEPTED';

              return (
                <div key={order.id} className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-white">{order.id}</span>
                      <p className="text-[11px] text-slate-400">
                        {new Date(order.created_at).toLocaleString()} · ₹{order.total}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        order.status === 'CANCELLED'
                          ? 'bg-rose-500/20 text-rose-300'
                          : order.status === 'DELIVERED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-slate-300">
                    {order.items.map((item) => (
                      <div key={item.dish_id} className="flex justify-between">
                        <span>{item.quantity}× {item.dish_name}</span>
                        <span className="font-mono text-slate-400">₹{item.line_total}</span>
                      </div>
                    ))}
                  </div>

                  {order.status !== 'CANCELLED' && (
                    <div className="flex gap-1">
                      {STEPS.map((st, idx) => (
                        <div key={st} className="flex-1">
                          <div className={`h-1.5 rounded-full ${idx <= stepIdx ? 'bg-[#ff6b35]' : 'bg-white/10'}`} />
                          <span className="mt-1 block truncate text-[9px] text-slate-500">{st.split('_')[0]}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {canCancel && (
                      <button
                        onClick={() => handleCancel(order.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                      >
                        <XCircle className="h-3 w-3" /> Cancel
                      </button>
                    )}
                    {isActive && (
                      <button
                        onClick={() => handleAdvance(order.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
                      >
                        <FastForward className="h-3 w-3" /> Step Status
                      </button>
                    )}
                    <button
                      onClick={() => handleReorder(order)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10"
                    >
                      <RotateCcw className="h-3 w-3" /> Reorder
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
