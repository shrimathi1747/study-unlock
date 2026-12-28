import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Sparkles, LayoutDashboard, ShieldCheck, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Navbar() {
  const { config, mainGateCompleted } = useApp();

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/25 group-hover:scale-105 transition-transform">
            <Sparkles className="w-5 h-5" />
          </span>
          <div className="leading-tight">
            <span className="block font-display text-base sm:text-lg font-extrabold tracking-tight bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-700 bg-clip-text text-transparent">
              {config.siteName || 'Study Unlock'}
            </span>
            <span className="hidden sm:block text-[11px] font-medium text-slate-500">
              TNUSRB &amp; TNPSC Portal
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main navigation">
          <NavLink to="/" end className={navLinkClass}>
            <span>Home</span>
          </NavLink>

          <NavLink to="/dashboard" className={navLinkClass}>
            {mainGateCompleted ? (
              <LayoutDashboard className="w-4 h-4 text-emerald-600" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span className="hidden sm:inline">Dashboard</span>
          </NavLink>

          <NavLink to="/admin" className={navLinkClass}>
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <span className="hidden sm:inline">Admin</span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
