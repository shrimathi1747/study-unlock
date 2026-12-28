import React, { useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Loader2, AlertTriangle } from 'lucide-react';
import { useTaskGate } from '../hooks/useTaskGate';
import { useToast } from '../components/ToastProvider';
import { getCategoryVisual } from '../components/BrandIcons';
import { ProgressBar } from '../components/ProgressBar';
import { TaskCard } from '../components/TaskCard';

export function CategoryGatePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const startUrlFor = useCallback(
    (key) => `/api/categories/${slug}/tasks/${key}/start`,
    [slug]
  );
  const completeUrlFor = useCallback(
    (key) => `/api/categories/${slug}/tasks/${key}/complete`,
    [slug]
  );
  const handleAccessDenied = useCallback(
    (err) => {
      toast.warning(err.message || 'Please complete the Home Page gate first.');
      navigate('/', { replace: true });
    },
    [navigate, toast]
  );

  const { data, tasks, loading, error, startTask, reload } = useTaskGate({
    fetchUrl: `/api/categories/${slug}/progress`,
    startUrlFor,
    completeUrlFor,
    onAccessDenied: handleAccessDenied,
  });

  const category = data?.category;
  const { Icon, gradient } = getCategoryVisual(category?.icon);
  const completedCount = data?.completedCount || 0;
  const totalTasks = data?.totalTasks || 2;
  const unlocked = Boolean(data?.materialsUnlocked);

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Category Dashboard</span>
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-3 rounded-3xl bg-white border border-slate-200 p-14 text-slate-600">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          <span className="font-semibold text-sm">Loading category tasks...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl bg-rose-50 border border-rose-200 p-8 text-center">
          <AlertTriangle className="w-8 h-8 text-rose-500" />
          <p className="font-semibold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={reload}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Category Hero */}
          <div className={`rounded-3xl bg-gradient-to-br ${gradient} p-7 sm:p-10 text-white shadow-xl shadow-indigo-900/10`}>
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 border border-white/25 backdrop-blur-sm">
                <Icon className="w-8 h-8" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                  {category?.subtitle || 'Category Task Gate'}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mt-0.5">
                  {category?.name}
                </h1>
                <p className="mt-2 text-sm sm:text-base text-white/90 max-w-2xl">
                  {category?.description}
                </p>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <ProgressBar
            completed={completedCount}
            total={totalTasks}
            label={`${category?.name} Unlock Progress`}
          />

          {/* 2 Sequential Task Cards */}
          <section className="space-y-4">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Complete Both Tasks to Unlock {category?.name} Materials
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Progress for {category?.name} is saved independently from other categories.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {tasks.map((task, idx) => (
                <TaskCard
                  key={task.key}
                  task={task}
                  stepNumber={idx + 1}
                  onStart={startTask}
                />
              ))}
            </div>
          </section>

          {/* Final CTA: ACCESS MATERIALS */}
          <section className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-8 text-center shadow-sm">
            {unlocked ? (
              <div className="max-w-xl mx-auto space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  {category?.name} Materials Unlocked!
                </div>
                <h3 className="font-display text-2xl font-extrabold text-slate-900">
                  Open Your {category?.name} Material Hub
                </h3>
                <p className="text-sm text-slate-600">
                  Access School Books, Day Sheets, Tests, and Other resources directly on Google Drive.
                </p>
                <button
                  type="button"
                  onClick={() => navigate(`/category/${slug}/materials`)}
                  className="cta-unlocked-glow inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-8 py-4 text-base font-extrabold tracking-wide text-white hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span>ACCESS MATERIALS</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <div className="max-w-xl mx-auto space-y-4">
                <p className="text-sm font-medium text-slate-600">
                  Complete Task 1 (LIKE) and Task 2 (COMMENT) to unlock {category?.name} study materials.
                </p>
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-slate-200 px-8 py-4 text-base font-extrabold tracking-wide text-slate-500 cursor-not-allowed"
                >
                  <Lock className="w-5 h-5" />
                  <span>ACCESS MATERIALS</span>
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
