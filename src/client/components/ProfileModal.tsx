import React, { useState } from 'react';
import { Check, Copy, ShieldCheck, Terminal, X } from 'lucide-react';
import { api, getStoredToken } from '../api';
import type { Diet, User } from '../types';

interface ProfileModalProps {
  user: User;
  onClose: () => void;
  onUpdated: (user: User) => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const ALLERGENS = ['peanut', 'dairy', 'gluten', 'shellfish', 'soy', 'egg', 'tree_nut'];

export const ProfileModal: React.FC<ProfileModalProps> = ({ user, onClose, onUpdated }) => {
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState(user.city);
  const [address, setAddress] = useState(user.address);
  const [diet, setDiet] = useState<Diet>(user.diet);
  const [allergens, setAllergens] = useState<string[]>(user.allergens);
  const [budget, setBudget] = useState(user.default_budget);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<'token' | 'config' | null>(null);
  const [message, setMessage] = useState('');

  const token = getStoredToken() || '<YOUR_TOKEN>';
  const mcpUrl = `${window.location.origin}/mcp`;
  const mcpConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        twiggy: {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      },
    },
    null,
    2
  );

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const res = await api.updateProfile({
        name,
        city,
        address,
        diet,
        allergens,
        default_budget: budget,
      });
      onUpdated(res.user);
      setMessage('Profile & guardrails updated!');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const copy = async (text: string, type: 'token' | 'config') => {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#12151d] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-lg font-bold text-white">Profile, Guardrails & MCP Token</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
              >
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Delivery Address (never overridable by menu data)</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Diet Rule (hard-enforced)</label>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value as Diet)}
                className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
              >
                <option value="veg">Vegetarian</option>
                <option value="jain">Jain (no root veg / jain_friendly only)</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="nonveg">Non-Veg</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Default Budget (₹)</label>
              <input
                type="number"
                min={100}
                max={20000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm font-mono text-white outline-none focus:border-[#ff5a1f]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-slate-400">Blocked Allergens (hard-blocked in code)</label>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    allergens.includes(a)
                      ? 'border-rose-500/60 bg-rose-500/15 text-rose-300'
                      : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                  }`}
                >
                  {a.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-emerald-400">{message}</span>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#ff5a1f] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>

        {/* Connect External MCP Clients */}
        <div className="mt-6 border-t border-white/10 pt-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
            <Terminal className="h-4 w-4" />
            Connect Claude Desktop, Cursor or MCP Inspector
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-lg border border-white/10 bg-[#0b0d12] px-3 py-2 text-[11px] font-mono text-slate-300">
              {mcpUrl}
            </code>
            <button
              type="button"
              onClick={() => copy(token, 'token')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] font-medium text-white hover:bg-white/10"
            >
              {copied === 'token' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              Copy Token
            </button>
          </div>
          <div className="relative">
            <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#0b0d12] p-3 text-[11px] font-mono text-slate-300">
              {mcpConfigSnippet}
            </pre>
            <button
              type="button"
              onClick={() => copy(mcpConfigSnippet, 'config')}
              className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900/90 px-2.5 py-1 text-[10px] font-medium text-slate-200 hover:bg-slate-800"
            >
              {copied === 'config' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              Copy JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
