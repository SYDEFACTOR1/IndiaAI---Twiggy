import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Plus, Sparkles, Users } from 'lucide-react';
import { api, getStoredToken } from '../api';
import type { GroupOrder } from '../types';

interface GroupOrderViewProps {
  code: string;
  onExit: () => void;
}

export const GroupOrderView: React.FC<GroupOrderViewProps> = ({ code, onExit }) => {
  const [group, setGroup] = useState<GroupOrder | null>(null);
  const [catalog, setCatalog] = useState<Array<{
    id: string;
    name: string;
    price: number;
    veg_type: 'veg' | 'egg' | 'nonveg';
    restaurant_name: string;
    cuisine: string;
    allergens: string[];
  }>>([]);
  const [memberName, setMemberName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);

  const load = async () => {
    try {
      const res = await api.getGroupOrder(code);
      setGroup(res.group);
      setCatalog(res.catalog);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Group order not found');
    }
  };

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [code]);

  const handleAdd = async (dishId: string, dishName: string) => {
    const name = memberName.trim() || 'Guest';
    try {
      const res = await api.addGroupOrderItem(code, name, dishId, 1);
      setGroup(res.group);
      setNotice(`Added ${dishName} for ${name}!`);
      setTimeout(() => setNotice(''), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add item');
    }
  };

  const handleImport = async () => {
    try {
      const res = await api.importGroupOrder(code);
      const skippedMsg =
        res.skipped.length > 0
          ? ` (${res.skipped.length} item(s) blocked by your diet/allergen guardrails)`
          : '';
      setNotice(`Imported ${res.added} item(s) into your cart${skippedMsg}!`);
      setTimeout(() => onExit(), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in as the host to import');
    }
  };

  const shareUrl = `${window.location.origin}/group/${code}`;

  return (
    <div className="min-h-screen px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-slate-300 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Twiggy Genie
          </button>
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(shareUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Link Copied!' : `Share /group/${code}`}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">{error}</div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">{notice}</div>
        )}

        {group && (
          <div className="grid gap-6 md:grid-cols-3">
            <div className="md:col-span-2 rounded-2xl border border-white/10 bg-[#12151d] p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <Users className="h-5 w-5 text-amber-400" />
                <div>
                  <h1 className="font-display text-xl font-bold text-white">{group.title}</h1>
                  <p className="text-xs text-slate-400">
                    Hosted by {group.host_name} in {group.city} · Code <code className="text-amber-300">{group.code}</code>
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-400">Your name</label>
                <input
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Enter your name to add dishes..."
                  className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
                />
              </div>

              <div className="grid gap-2 sm:grid-cols-2 max-h-[420px] overflow-y-auto pr-1">
                {catalog.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-white">{d.name}</p>
                      <p className="truncate text-[10px] text-slate-400">{d.restaurant_name} · ₹{d.price}</p>
                    </div>
                    <button
                      onClick={() => handleAdd(d.id, d.name)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#ff5a1f]/20 px-2.5 py-1 text-[11px] font-semibold text-[#ff9164] hover:bg-[#ff5a1f]/30"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#12151d] p-5 flex flex-col">
              <h2 className="font-display text-sm font-bold text-white mb-3">
                Group Basket ({group.items.length})
              </h2>
              <div className="flex-1 space-y-2 overflow-y-auto">
                {group.items.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">No items yet — friends can add from the left!</p>
                ) : (
                  group.items.map((item) => (
                    <div key={item.id} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold text-white">{item.dish_name}</span>
                        <span className="font-mono text-slate-300">₹{item.unit_price * item.quantity}</span>
                      </div>
                      <p className="text-[10px] text-slate-400">Added by {item.member_name}</p>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-4 border-t border-white/10 pt-3 space-y-2">
                <div className="flex justify-between text-sm font-bold text-white">
                  <span>Group Total</span>
                  <span className="font-mono">₹{group.total}</span>
                </div>
                {getStoredToken() && (
                  <button
                    onClick={handleImport}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#ff5a1f] py-2.5 text-xs font-semibold text-white hover:brightness-110"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Import into Host Cart
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
