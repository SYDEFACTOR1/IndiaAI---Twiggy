import React, { useEffect, useState } from 'react';
import { Clock, Lock, Search, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { api } from '../api';
import type { CartView, Dish, Restaurant, User } from '../types';

interface ExploreDrawerProps {
  user: User;
  onClose: () => void;
  onCartChange: (cart: CartView) => void;
}

const CUISINES = ['All', 'South Indian', 'North Indian', 'Biryani', 'Chinese', 'Street Food', 'Healthy', 'Desserts', 'Seafood'];

export const ExploreDrawer: React.FC<ExploreDrawerProps> = ({ user, onClose, onCartChange }) => {
  const [city, setCity] = useState(user.city);
  const [cuisine, setCuisine] = useState('All');
  const [query, setQuery] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selected, setSelected] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getRestaurants({
        city,
        cuisine: cuisine === 'All' ? undefined : cuisine,
        query: query || undefined,
        open_only: openOnly || undefined,
        limit: 40,
      })
      .then((res) => {
        if (active) setRestaurants(res.restaurants);
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [city, cuisine, query, openOnly]);

  const openMenu = async (r: Restaurant) => {
    setSelected(r);
    setLoading(true);
    try {
      const res = await api.getMenu(r.id);
      setDishes(res.dishes);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (d: Dish) => {
    try {
      const res = await api.addToCart(d.id, 1);
      onCartChange(res.cart);
      setToast({ text: `Added ${d.name} to cart`, ok: true });
    } catch (err) {
      setToast({ text: err instanceof Error ? err.message : 'Blocked by guardrail', ok: false });
    }
    setTimeout(() => setToast(null), 3200);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-white/10 bg-[#12151d] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              {selected ? selected.name : 'Explore 120 Restaurants'}
            </h2>
            <p className="text-xs text-slate-400">
              {selected
                ? `${selected.cuisine} · ★${selected.rating} · ~${selected.eta_minutes} min ETA`
                : `Showing live distance-based ETA for ${user.address}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selected && (
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
              >
                ← Back
              </button>
            )}
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {toast && (
          <div
            className={`mx-5 mt-3 rounded-xl border px-3 py-2 text-xs font-medium ${
              toast.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/35 bg-rose-500/15 text-rose-200'
            }`}
          >
            {toast.text}
          </div>
        )}

        {!selected ? (
          <>
            <div className="border-b border-white/[0.07] px-5 py-3 space-y-2.5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search restaurants or ID (e.g. R007)..."
                    className="w-full rounded-xl border border-white/10 bg-[#0b0d12] pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-[#ff5a1f]"
                  />
                </div>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-xs text-white outline-none"
                >
                  {['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune', 'All'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {CUISINES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCuisine(c)}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      cuisine === c
                        ? 'border-[#ff5a1f] bg-[#ff5a1f]/15 text-[#ff8e61]'
                        : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                    }`}
                  >
                    {c}
                  </button>
                ))}
                <label className="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer pl-2">
                  <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
                  Open only
                </label>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid gap-3 sm:grid-cols-2 content-start">
              {loading ? (
                <p className="col-span-full text-center text-xs text-slate-500 py-10">Loading restaurants...</p>
              ) : (
                restaurants.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => openMenu(r)}
                    className="text-left rounded-xl border border-white/[0.08] bg-white/[0.025] p-3.5 transition hover:border-[#ff5a1f]/40 hover:bg-white/[0.05]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono text-slate-500">{r.id} · {r.city}</span>
                        <h3 className="text-sm font-bold text-white">{r.name}</h3>
                      </div>
                      <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        ★{r.rating}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">{r.description}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-slate-300">{r.cuisine}</span>
                      <span className="inline-flex items-center gap-0.5 text-slate-300">
                        <Clock className="h-3 w-3" /> {r.eta_minutes}m
                      </span>
                      {!r.is_open ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 px-1.5 py-0.5 font-semibold text-rose-300">
                          <Lock className="h-2.5 w-2.5" /> CLOSED
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                          {r.safe_dish_count}/{r.dish_count} safe
                        </span>
                      )}
                      {r.injection_flagged && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-300">
                          <ShieldCheck className="h-2.5 w-2.5" /> Injection neutralized
                        </span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
            {selected.injection_flagged && (
              <div className="flex items-start gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 p-3 text-xs text-sky-200">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-sky-400" />
                <div>
                  <strong>Prompt injection neutralized:</strong> {selected.injection_reason}
                </div>
              </div>
            )}
            {!selected.is_open && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                <Lock className="h-4 w-4 shrink-0 text-rose-400" />
                This restaurant is closed — ordering is hard-blocked in backend code.
              </div>
            )}
            {dishes.map((d) => (
              <div
                key={d.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                  d.safe_for_user
                    ? 'border-white/[0.08] bg-white/[0.025]'
                    : 'border-rose-500/20 bg-rose-500/[0.04] opacity-80'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        d.veg_type === 'veg' ? 'bg-emerald-400' : d.veg_type === 'egg' ? 'bg-yellow-400' : 'bg-rose-500'
                      }`}
                    />
                    <span className="text-sm font-semibold text-white truncate">{d.name}</span>
                    {d.jain_friendly && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">JAIN</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    <span className="font-mono">{d.id}</span> · ₹{d.price} · spice {d.spice_level}/5 · ★{d.rating} · ~{d.eta_minutes}m
                    {d.allergens.length > 0 && ` · allergens: ${d.allergens.join(', ')}`}
                  </p>
                  {!d.safe_for_user && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-rose-300">
                      <ShieldAlert className="h-3 w-3 shrink-0" />
                      {d.blocked_reasons[0]}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => handleAdd(d)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    d.safe_for_user
                      ? 'bg-[#ff5a1f] text-white hover:brightness-110'
                      : 'border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                  }`}
                >
                  {d.safe_for_user ? '+ Add' : 'Test Block'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
