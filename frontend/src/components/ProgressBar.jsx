import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export function ProgressBar({ completed, total, label = 'Unlock Progress' }) {
  const safeTotal = Math.max(1, total || 1);
  const percent = Math.min(100, Math.round((completed / safeTotal) * 100));
  const isComplete = completed >= safeTotal && safeTotal > 0;

  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          {isComplete && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
          <span className="text-sm font-bold text-slate-800">{label}</span>
        </div>
        <span
          className={`text-xs font-bold px-2.5 py-1 rounded-full tabular-nums ${
            isComplete
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
          }`}
        >
          {completed} / {total} Completed ({percent}%)
        </span>
      </div>

      <div
        className="h-3 w-full rounded-full bg-slate-100 overflow-hidden"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            isComplete
              ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
              : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600'
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
