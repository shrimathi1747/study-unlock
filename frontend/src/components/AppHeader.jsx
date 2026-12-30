import React from 'react';
import { Link } from 'react-router-dom';
import { Headphones } from 'lucide-react';
import { SITE_HEADER_TAMIL } from '../lib/constants';

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-2xl px-3 sm:px-5 h-15 flex items-center justify-between gap-2.5">
        <Link to="/" className="min-w-0 flex-1">
          <h1 className="font-display text-sm sm:text-lg font-extrabold tracking-wider text-indigo-800 leading-tight truncate">
            {SITE_HEADER_TAMIL}
          </h1>
        </Link>

        <Link
          to="/support"
          className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-emerald-500/25 hover:brightness-110 active:scale-[0.97] transition-all"
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>Support</span>
        </Link>
      </div>
    </header>
  );
}
