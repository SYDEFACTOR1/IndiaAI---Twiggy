import React, { useState } from 'react';
import { ShieldCheck, Sparkles, Lock, Terminal, UtensilsCrossed } from 'lucide-react';
import { api, setStoredToken } from '../api';
import type { User } from '../types';

interface AuthModalProps {
  onAuthenticated: (user: User) => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const ALLERGENS = ['peanut', 'dairy', 'gluten', 'shellfish', 'soy', 'egg', 'tree_nut'];

export const AuthModal: React.FC<AuthModalProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('demo@twiggy.app');
  const [password, setPassword] = useState('password123');
  const [name, setName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [address, setAddress] = useState('42 Indiranagar 100ft Rd, Bengaluru 560038');
  const [diet, setDiet] = useState('veg');
  const [allergens, setAllergens] = useState<string[]>(['peanut']);
  const [budget, setBudget] = useState(500);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'login') {
        const res = await api.login(email, password);
        setStoredToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await api.signup({
          email,
          password,
          name: name || email.split('@')[0],
          city,
          address,
          diet,
          allergens,
          default_budget: budget,
        });
        setStoredToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.login('demo@twiggy.app', 'password123');
      setStoredToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-4xl grid gap-8 md:grid-cols-2 items-center">
        {/* Left Hero */}
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#ff5a1f]/30 bg-[#ff5a1f]/10 px-3 py-1 text-xs font-semibold text-[#ff8654]">
            <Sparkles className="h-3.5 w-3.5" />
            India AI Open · Remote MCP Ordering
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.08]">
            Order food from <span className="bg-gradient-to-r from-[#ff5a1f] to-[#ffb347] bg-clip-text text-transparent">any AI assistant</span>, safely.
          </h1>
          <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
            Twiggy Genie connects 120 restaurants and 3,000 dishes across 6 Indian cities over an authenticated Streamable HTTP MCP server—with hard code-level guardrails for allergens, diet, prompt injections, and ₹2,000+ confirmations.
          </p>

          <div className="grid grid-cols-1 gap-2.5 pt-2 text-xs text-slate-300">
            <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Code-enforced allergen, Jain/veg diet & injection defenses</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5">
              <Lock className="h-4 w-4 text-amber-400 shrink-0" />
              <span>Single-use confirmation IDs + double-check above ₹2,000</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5">
              <Terminal className="h-4 w-4 text-sky-400 shrink-0" />
              <span>Compatible with Claude Desktop, Cursor & MCP Inspector at <code className="text-sky-300">/mcp</code></span>
            </div>
          </div>
        </div>

        {/* Right Form Card */}
        <div className="rounded-2xl border border-white/[0.09] bg-[#12151d]/95 p-6 shadow-2xl shadow-black/60 backdrop-blur">
          <div className="mb-5 flex rounded-xl bg-black/30 p-1">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'login' ? 'bg-[#ff5a1f] text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setEmail(''); setPassword(''); setError(''); }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'signup' ? 'bg-[#ff5a1f] text-white shadow' : 'text-slate-400 hover:text-white'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Nair"
                  className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
              />
            </div>

            {mode === 'signup' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-400">City</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
                    >
                      {CITIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-400">Diet</label>
                    <select
                      value={diet}
                      onChange={(e) => setDiet(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
                    >
                      <option value="veg">Vegetarian</option>
                      <option value="jain">Jain</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="nonveg">Non-Veg</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">Delivery address</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm text-white outline-none focus:border-[#ff5a1f]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-medium text-slate-400">Allergens (hard-blocked in code)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGENS.map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => toggleAllergen(a)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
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

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-400">Default budget (₹)</label>
                  <input
                    type="number"
                    min={100}
                    max={10000}
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-[#0b0d12] px-3 py-2 text-sm font-mono text-white outline-none focus:border-[#ff5a1f]"
                  />
                </div>
              </>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[#ff5a1f] to-[#ff7a3d] py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#ff5a1f]/20 transition hover:brightness-110 disabled:opacity-60"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign in to Genie' : 'Create account & launch Genie'}
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-4 border-t border-white/[0.07] pt-4">
              <button
                type="button"
                onClick={handleQuickDemo}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.08]"
              >
                <UtensilsCrossed className="h-3.5 w-3.5 text-[#ff7a45]" />
                Try Demo Account (Bengaluru · Veg · No Peanut)
              </button>
              <p className="mt-2 text-center text-[11px] text-slate-500 font-mono">
                demo@twiggy.app / password123
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
