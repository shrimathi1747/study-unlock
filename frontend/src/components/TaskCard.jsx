import React from 'react';
import {
  CheckCircle2,
  Lock,
  ExternalLink,
  Loader2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { getTaskVisual } from './BrandIcons';

export function TaskCard({ task, stepNumber, onStart }) {
  const { Icon, badgeClass } = getTaskVisual(task.key);
  const status = task.displayStatus; // completed | checking | in_progress | active | blocked | locked
  const waitSeconds = task.waitSeconds || 15;
  const remaining = task.remainingSeconds || 0;
  const elapsedPercent =
    status === 'in_progress'
      ? Math.min(100, Math.max(0, ((waitSeconds - remaining) / waitSeconds) * 100))
      : status === 'checking' || status === 'completed'
        ? 100
        : 0;

  const isCompleted = status === 'completed';
  const isChecking = status === 'checking';
  const isCounting = status === 'in_progress';
  const isActive = status === 'active';
  const isDisabled = !isActive || task.isStarting;

  const cardTheme = isCompleted
    ? 'bg-emerald-50/60 border-emerald-300 shadow-emerald-500/5'
    : isCounting || isChecking
      ? 'bg-blue-50/70 border-blue-400 shadow-lg shadow-blue-500/15 ring-2 ring-blue-500/20'
      : isActive
        ? 'bg-white border-indigo-200 hover:border-blue-400 hover:shadow-xl hover:shadow-indigo-500/10 hover:-translate-y-0.5'
        : 'bg-slate-50/90 border-slate-200 opacity-75';

  const statusPill = isCompleted ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-1 text-xs font-bold">
      <CheckCircle2 className="w-3.5 h-3.5" />
      Completed
    </span>
  ) : isChecking ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 text-purple-700 px-2.5 py-1 text-xs font-bold">
      <Loader2 className="w-3.5 h-3.5 animate-spin" />
      Checking...
    </span>
  ) : isCounting ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 text-blue-700 px-2.5 py-1 text-xs font-bold tabular-nums">
      <Clock className="w-3.5 h-3.5" />
      {remaining}s left
    </span>
  ) : isActive ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 text-xs font-bold">
      <Sparkles className="w-3.5 h-3.5" />
      Ready
    </span>
  ) : status === 'blocked' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-700 px-2.5 py-1 text-xs font-bold">
      <Clock className="w-3.5 h-3.5" />
      Wait...
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 text-slate-600 px-2.5 py-1 text-xs font-bold">
      <Lock className="w-3.5 h-3.5" />
      Locked
    </span>
  );

  return (
    <article
      className={`relative flex flex-col justify-between rounded-3xl border p-6 transition-all duration-300 shadow-sm ${cardTheme}`}
    >
      <div>
        {/* Top Row */}
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl text-white shadow-md transition-all ${
                isCompleted
                  ? 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/25'
                  : isActive || isCounting || isChecking
                    ? `bg-gradient-to-br ${badgeClass} shadow-indigo-500/20`
                    : 'bg-slate-300 shadow-none'
              }`}
            >
              {isCompleted ? <CheckCircle2 className="w-7 h-7" /> : <Icon className="w-6 h-6" />}
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Step {stepNumber}
              </p>
              <h3 className="font-display text-lg font-extrabold text-slate-900 leading-snug">
                {task.title}
              </h3>
            </div>
          </div>
          {statusPill}
        </div>

        {/* Description */}
        <p className="text-sm text-slate-600 leading-relaxed mb-5">
          {task.description}
        </p>

        {!task.hasUrl && !isCompleted && (
          <p className="mb-4 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-2">
            Link pending setup in Admin Panel (timer preview still works).
          </p>
        )}

        {/* Active Countdown / Checking Box */}
        {(isCounting || isChecking) && (
          <div
            className={`mb-5 rounded-2xl p-3.5 border ${
              isChecking
                ? 'bg-purple-600 text-white border-purple-700 checking-shimmer'
                : 'bg-white border-blue-200'
            }`}
          >
            {isChecking ? (
              <div className="flex items-center justify-center gap-2.5 py-1">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="font-display font-extrabold tracking-wide text-sm uppercase">
                  CHECKING...
                </span>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-2">
                  <span className="inline-flex items-center gap-1.5 text-blue-700">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Please wait {remaining} {remaining === 1 ? 'second' : 'seconds'}
                  </span>
                  <span className="text-slate-500 tabular-nums">{Math.round(elapsedPercent)}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-blue-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-purple-600 transition-all duration-300 ease-linear"
                    style={{ width: `${elapsedPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Action Button */}
      <button
        type="button"
        disabled={isDisabled}
        onClick={() => onStart(task)}
        className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold tracking-wide transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
          isCompleted
            ? 'bg-emerald-600 text-white cursor-default shadow-sm'
            : isChecking
              ? 'bg-purple-600 text-white cursor-wait opacity-95'
              : isCounting
                ? 'bg-blue-600/90 text-white cursor-wait tabular-nums'
                : isActive
                  ? 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 active:scale-[0.98] cursor-pointer'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
        }`}
      >
        {isCompleted ? (
          <>
            <CheckCircle2 className="w-4 h-4" />
            <span>COMPLETED</span>
          </>
        ) : isChecking ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>CHECKING...</span>
          </>
        ) : isCounting ? (
          <>
            <Clock className="w-4 h-4" />
            <span>WAIT {remaining}S...</span>
          </>
        ) : isActive ? (
          <>
            <span>{task.isStarting ? 'STARTING...' : task.buttonLabel}</span>
            <ExternalLink className="w-4 h-4" />
          </>
        ) : status === 'blocked' ? (
          <>
            <Clock className="w-4 h-4" />
            <span>FINISH ACTIVE STEP</span>
          </>
        ) : (
          <>
            <Lock className="w-4 h-4" />
            <span>LOCKED</span>
          </>
        )}
      </button>
    </article>
  );
}
