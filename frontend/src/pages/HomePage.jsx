import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTaskGate } from '../hooks/useTaskGate';
import { VideoHeader } from '../components/VideoHeader';
import { VisitorCounter } from '../components/VisitorCounter';
import { ProgressBar } from '../components/ProgressBar';
import { TaskCard } from '../components/TaskCard';

export function HomePage() {
  const navigate = useNavigate();
  const { config, setMainGateCompleted } = useApp();

  const startUrlFor = useCallback((key) => `/api/progress/main/${key}/start`, []);
  const completeUrlFor = useCallback((key) => `/api/progress/main/${key}/complete`, []);
  const handleSync = useCallback(
    (payload) => {
      if (payload && typeof payload.mainGateCompleted === 'boolean') {
        setMainGateCompleted(payload.mainGateCompleted);
      }
    },
    [setMainGateCompleted]
  );

  const { data, tasks, loading, error, startTask, reload } = useTaskGate({
    fetchUrl: '/api/progress/main',
    startUrlFor,
    completeUrlFor,
    onSync: handleSync,
  });

  const completedCount = data?.completedCount ?? 0;
  const totalTasks = data?.totalTasks ?? 3;
  const mainGateCompleted = Boolean(data?.mainGateCompleted);

  return (
    <div className="space-y-8">
      {/* Hero Title */}
      <section className="text-center max-w-3xl mx-auto pt-1">
        <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 border border-indigo-200/80 px-4 py-1.5 text-xs font-bold text-indigo-700 mb-4">
          <Sparkles className="w-3.5 h-3.5" />
          <span>TNUSRB PC &bull; TNUSRB SI &bull; TNPSC Study Portal</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
          Unlock Your Exam Study Materials in{' '}
          <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent">
            3 Simple Steps
          </span>
        </h1>
        <p className="mt-3 text-base sm:text-lg text-slate-600 leading-relaxed">
          {config.tagline ||
            'Complete the sequential steps below to open the Category Dashboard and access Google Drive study materials.'}
        </p>
      </section>

      {/* A. Video Header (16:9 Landscape) */}
      <VideoHeader
        title={config.videoTitle}
        description={config.videoDescription}
        videoUrl={config.videoUrl}
        posterUrl={config.videoPosterUrl}
      />

      {/* B. Live Visitor Counter */}
      <VisitorCounter />

      {/* Main Sequential Task Gate */}
      <section className="space-y-6" aria-labelledby="task-gate-heading">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              Sequential Task Gate
            </p>
            <h2
              id="task-gate-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1"
            >
              Complete Steps in Order
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-600 shadow-xs">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <span>Progress saved automatically on refresh</span>
          </span>
        </div>

        {/* Progress Bar */}
        <ProgressBar
          completed={completedCount}
          total={totalTasks}
          label="Main Unlock Progress"
        />

        {/* Error / Loading / Task Cards */}
        {loading ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-600">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
            <p className="text-sm font-semibold">Loading your sequential task status...</p>
          </div>
        ) : error ? (
          <div className="rounded-3xl bg-rose-50 border border-rose-200 p-8 text-center">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
            <p className="font-bold text-rose-800">{error}</p>
            <button
              type="button"
              onClick={reload}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 text-white px-4 py-2.5 text-sm font-bold hover:bg-rose-700 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {tasks.map((task, idx) => (
              <TaskCard
                key={task.key}
                task={task}
                stepNumber={idx + 1}
                onStart={startTask}
              />
            ))}
          </div>
        )}

        {/* Final CTA: OPEN DASHBOARD */}
        <div
          className={`rounded-3xl border p-6 sm:p-8 text-center transition-all duration-300 ${
            mainGateCompleted
              ? 'bg-gradient-to-br from-indigo-50 via-white to-purple-50 border-indigo-300 shadow-lg shadow-indigo-500/10'
              : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="max-w-xl mx-auto">
            {mainGateCompleted ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-700 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide mb-3">
                <CheckCircle2 className="w-4 h-4" />
                <span>All 3 Steps Completed!</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-slate-600 px-3.5 py-1 text-xs font-bold uppercase tracking-wide mb-3">
                <Lock className="w-3.5 h-3.5" />
                <span>Complete {totalTasks - completedCount} more step(s) to unlock</span>
              </span>
            )}

            <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
              {mainGateCompleted
                ? 'Your Category Dashboard is Unlocked'
                : 'Category Dashboard Locked'}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {mainGateCompleted
                ? 'Choose TNUSRB PC, TNUSRB SI, or TNPSC to unlock your category study materials.'
                : 'Finish Instagram, YouTube, and Telegram sequentially with each 15-second timer to activate the button below.'}
            </p>

            <button
              type="button"
              disabled={!mainGateCompleted}
              onClick={() => navigate('/dashboard')}
              className={`mt-6 inline-flex items-center justify-center gap-2.5 rounded-2xl px-8 py-4 text-base font-extrabold tracking-wide transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                mainGateCompleted
                  ? 'cta-unlocked-glow bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white hover:brightness-110 active:scale-[0.98] cursor-pointer'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              {mainGateCompleted ? (
                <>
                  <Sparkles className="w-5 h-5" />
                  <span>OPEN DASHBOARD</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              ) : (
                <>
                  <Lock className="w-5 h-5" />
                  <span>OPEN DASHBOARD</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
