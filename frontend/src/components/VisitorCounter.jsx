import React from 'react';
import { Users, Eye } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function VisitorCounter() {
  const { visitors } = useApp();

  return (
    <div className="flex flex-wrap items-center justify-center sm:justify-between gap-4 rounded-2xl bg-white border border-slate-200/80 px-5 py-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="relative flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-md shadow-indigo-500/20">
          <Users className="w-5 h-5" />
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white" />
          </span>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Live Unique Visitors
          </p>
          <p className="font-display text-2xl font-extrabold text-slate-900 tabular-nums leading-tight">
            {visitors.loading || visitors.uniqueVisitors === null
              ? '—'
              : visitors.uniqueVisitors.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="h-9 w-px bg-slate-200 hidden sm:block" />

      <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2">
        <Eye className="w-4 h-4 text-indigo-600" />
        <span className="text-xs font-medium text-slate-600">Total Visits:</span>
        <span className="text-sm font-bold text-slate-900 tabular-nums">
          {visitors.loading || visitors.totalVisits === null
            ? '—'
            : visitors.totalVisits.toLocaleString()}
        </span>
      </div>
    </div>
  );
}
