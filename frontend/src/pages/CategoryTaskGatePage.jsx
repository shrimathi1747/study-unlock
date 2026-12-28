import React, { useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  CheckCircle2,
  FolderOpen,
  AlertCircle,
  RefreshCw,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useTaskGate } from '../hooks/useTaskGate';
import { useToast } from '../components/ToastProvider';
import { useApp } from '../context/AppContext';
import { ProgressBar } from '../components/ProgressBar';
import { TaskCard } from '../components/TaskCard';
import { getCategoryVisual } from '../components/BrandIcons';

export function CategoryTaskGatePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { setMainGateCompleted } = useApp();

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
      if (err.data?.code === 'MAIN_GATE_LOCKED') {
        setMainGateCompleted(false);
        toast.warning('Complete all 3 Home Page steps first.');
        navigate('/', { replace: true });
      } else {
        toast.warning(err.message || 'Access denied.');
        navigate('/dashboard', { replace: true });
      }
    },
    [navigate, setMainGateCompleted, toast]
  );

  const { data, tasks, loading, error, startTask, reload } = useTaskGate({
    fetchUrl: `/api/categories/${slug}/progress`,
    startUrlFor,
    completeUrlFor,
    onAccessDenied: handleAccessDenied,
  });

  const category = data?.category;
  const completedCount = data?.completedCount ?? 0;
  const totalTasks = data?.totalTasks ?? 2;
  const materialsUnlocked = Boolean(data?.materialsUnlocked);
  const { Icon, gradient } = getCategoryVisual(category?.icon);

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Category Dashboard</span>
        </Link>
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Independent Category Gate
        </span>
      </div>

      {/* Category Hero */}
      <section className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg shadow-indigo-500/25`}
          >
            <Icon className="w-8 h-8" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              {category?.subtitle || 'Exam Category'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-0.5">
              {category?.name || slug?.toUpperCase()} Unlock Gate
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
              {category?.description ||
                'Complete Task 1 (LIKE) and Task 2 (COMMENT) sequentially to unlock the Google Drive Material Hub for this category.'}
            </p>
          </div>
        </div>
      </section>

      {/* Progress Bar */}
      <ProgressBar
        completed={completedCount}
        total={totalTasks}
        label={`${category?.name || 'Category'} Unlock Progress`}
      />

      {/* Task Cards */}
      {loading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
          <p className="text-sm font-semibold">Loading category tasks...</p>
        </div>
      ) : error ? (
        <div className="rounded-3xl bg-rose-50 border border-rose-200 p-8 text-center">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
          <p className="font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 text-white px-4 py-2.5 text-sm font-bold hover:bg-rose-700 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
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
      )}

      {/* Final Button: ACCESS MATERIALS */}
      <div
        className={`rounded-3xl border p-6 sm:p-8 text-center transition-all duration-300 ${
          materialsUnlocked
            ? 'bg-gradient-to-br from-emerald-50 via-white to-indigo-50 border-emerald-300 shadow-lg shadow-emerald-500/10'
            : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="max-w-xl mx-auto">
          {materialsUnlocked ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-700 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide mb-3">
              <CheckCircle2 className="w-4 h-4" />
              <span>Materials Unlocked!</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-slate-600 px-3.5 py-1 text-xs font-bold uppercase tracking-wide mb-3">
              <Lock className="w-3.5 h-3.5" />
              <span>Complete both tasks to unlock</span>
            </span>
          )}

          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
            {materialsUnlocked
              ? `${category?.name || 'Category'} Material Hub is Ready`
              : `${category?.name || 'Category'} Material Hub Locked`}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Access School Book, Day Sheet, Test, and Others directly on Google Drive.
          </p>

          <button
            type="button"
            disabled={!materialsUnlocked}
            onClick={() => navigate(`/materials/${slug}`)}
            className={`mt-6 inline-flex items-center justify-center gap-2.5 rounded-2xl px-8 py-4 text-base font-extrabold tracking-wide transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
              materialsUnlocked
                ? 'cta-unlocked-glow bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white hover:brightness-110 active:scale-[0.98] cursor-pointer'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            {materialsUnlocked ? (
              <>
                <Sparkles className="w-5 h-5" />
                <FolderOpen className="w-5 h-5" />
                <span>ACCESS MATERIALS</span>
                <ArrowRight className="w-5 h-5" />
              </>
            ) : (
              <>
                <Lock className="w-5 h-5" />
                <span>ACCESS MATERIALS</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
