import React from 'react';
import {
  Compass,
  LogOut,
  Package,
  ShieldCheck,
  Sparkles,
  Users,
  MapPin,
} from 'lucide-react';
import type { EngineInfo, User } from '../types';

interface HeaderProps {
  user: User;
  engine: EngineInfo | null;
  activeOrderCount: number;
  cartCount: number;
  onOpenExplore: () => void;
  onOpenOrders: () => void;
  onOpenProfile: () => void;
  onCreateGroup: () => void;
  onLogout: () => void;
}

const DIET_LABELS: Record<string, { label: string; color: string }> = {
  veg: { label: 'VEG', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
  jain: { label: 'JAIN', color: 'text-amber-300 bg-amber-500/10 border-amber-500/30' },
  eggetarian: { label: 'EGG', color: 'text-yellow-300 bg-yellow-500/10 border-yellow-500/30' },
  nonveg: { label: 'NON-VEG', color: 'text-rose-400 bg-rose-500/10 border-rose-500/30' },
};

export const Header: React.FC<HeaderProps> = ({
  user,
  engine,
  activeOrderCount,
  onOpenExplore,
  onOpenOrders,
  onOpenProfile,
  onCreateGroup,
  onLogout,
}) => {
  const dietMeta = DIET_LABELS[user.diet] || DIET_LABELS.veg;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0d12]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff5a1f] to-[#ff8c42] shadow-lg shadow-[#ff5a1f]/25">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-extrabold tracking-tight text-white">
                Twiggy <span className="text-[#ff6b35]">Genie</span>
              </span>
              <span className="hidden items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-dot" />
                MCP Live
              </span>
            </div>
            <div className="hidden items-center gap-1.5 text-[11px] text-slate-400 md:flex">
              <MapPin className="h-3 w-3 text-[#ff6b35]" />
              <span className="truncate max-w-[180px]">{user.city}</span>
              <span className="text-slate-600">•</span>
              <span>{engine?.mode === 'llm' ? `${engine.provider} (${engine.model})` : 'Built-in MCP Agent'}</span>
            </div>
          </div>
        </div>

        {/* Center Safety Badges (clickable -> Profile) */}
        <button
          onClick={onOpenProfile}
          className="hidden items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs transition hover:border-white/20 hover:bg-white/[0.06] lg:flex"
          title="Edit profile, diet, allergens & copy MCP token"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${dietMeta.color}`}>
            {dietMeta.label}
          </span>
          {user.allergens.length > 0 ? (
            <span className="text-rose-300">
              No {user.allergens.slice(0, 2).join(', ')}
              {user.allergens.length > 2 ? ` +${user.allergens.length - 2}` : ''}
            </span>
          ) : (
            <span className="text-slate-400">No allergens</span>
          )}
          <span className="text-slate-600">|</span>
          <span className="font-mono text-slate-300">₹{user.default_budget}</span>
        </button>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={onOpenExplore}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.09]"
          >
            <Compass className="h-3.5 w-3.5 text-[#ff7a45]" />
            <span className="hidden sm:inline">Explore</span>
          </button>

          <button
            onClick={onCreateGroup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.09]"
            title="Start a shareable group order"
          >
            <Users className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden md:inline">Group</span>
          </button>

          <button
            onClick={onOpenOrders}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/[0.09]"
          >
            <Package className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">Orders</span>
            {activeOrderCount > 0 && (
              <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#ff5a1f] px-1 text-[10px] font-bold text-white">
                {activeOrderCount}
              </span>
            )}
          </button>

          <button
            onClick={onOpenProfile}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-slate-700 to-slate-800 text-xs font-bold text-white ring-1 ring-white/10 transition hover:ring-[#ff5a1f]/60"
            title={`${user.name} — Profile & MCP Token`}
          >
            {user.name.slice(0, 1).toUpperCase()}
          </button>

          <button
            onClick={onLogout}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
