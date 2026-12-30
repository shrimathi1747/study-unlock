import React from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';

/**
 * Clean loading window overlay shown when the user returns to the site
 * before the 10-second task wait window completes (no countdown seconds shown).
 */
export function LoadingWindow({
  open,
  title = 'Checking...',
  subtitle = 'Please wait a moment while we check and unlock the next step.',
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="animate-toast-in w-full max-w-xs sm:max-w-sm rounded-3xl bg-white border border-slate-200/80 p-7 text-center shadow-2xl shadow-indigo-900/20 space-y-4">
        <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/30">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>

        <div className="space-y-1.5">
          <h3 className="font-display text-xl font-extrabold text-slate-900">{title}</h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{subtitle}</p>
        </div>

        <div className="h-1.5 w-full rounded-full bg-indigo-100 overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 loading-bar-slide" />
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
          <span>Do not close this window</span>
        </div>
      </div>
    </div>
  );
}
