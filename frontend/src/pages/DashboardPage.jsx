import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Loader2,
  AlertCircle,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useToast } from '../components/ToastProvider';
import { useApp } from '../context/AppContext';
import { getCategoryVisual } from '../components/BrandIcons';

export function DashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { setMainGateCompleted } = useApp();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest('/api/categories');
      setCategories(data.categories || []);
    } catch (err) {
      if (err.status === 403) {
        setMainGateCompleted(false);
        toast.warning(err.message || 'Complete all 3 Home Page steps first.');
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  }, [navigate, setMainGateCompleted, toast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-800 mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Category Dashboard
          </h1>
          <p className="mt-2 text-slate-600 max-w-2xl">
            Select your exam category below. Each category maintains its own independent 2-step unlock progress (LIKE &amp; COMMENT) before opening its Google Drive Material Hub.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 self-start rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 text-xs font-extrabold uppercase tracking-wide">
          <CheckCircle2 className="w-4 h-4" />
          <span>Dashboard Unlocked</span>
        </span>
      </div>

      {/* Category Cards */}
      {loading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-14 flex flex-col items-center justify-center gap-3 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
          <p className="text-sm font-semibold">Loading exam categories...</p>
        </div>
      ) : error ? (
        <div className="rounded-3xl bg-rose-50 border border-rose-200 p-8 text-center">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
          <p className="font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadCategories}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 text-white px-4 py-2.5 text-sm font-bold hover:bg-rose-700 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {categories.map((cat) => {
            const { Icon, gradient, pillBg } = getCategoryVisual(cat.icon);
            const pct = Math.round(((cat.completedCount || 0) / (cat.totalTasks || 2)) * 100);
            const unlocked = Boolean(cat.materialsUnlocked);

            return (
              <article
                key={cat.slug}
                className={`group flex flex-col justify-between rounded-3xl bg-white border p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                  unlocked
                    ? 'border-emerald-300 hover:shadow-emerald-500/10'
                    : 'border-slate-200/90 hover:border-indigo-300 hover:shadow-indigo-500/10'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-5">
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-transform`}
                    >
                      <Icon className="w-7 h-7" />
                    </div>

                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-700 px-3 py-1 text-xs font-extrabold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Unlocked
                      </span>
                    ) : (
                      <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${pillBg}`}>
                        <Lock className="w-3 h-3" />
                        {cat.completedCount}/{cat.totalTasks} Done
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {cat.subtitle}
                  </p>
                  <h2 className="font-display text-2xl font-extrabold text-slate-900 mt-1">
                    {cat.name}
                  </h2>
                  <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                    {cat.description}
                  </p>

                  {/* Independent category progress */}
                  <div className="mt-5">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1.5">
                      <span>Category Progress</span>
                      <span className="tabular-nums font-bold text-slate-700">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          unlocked
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                            : 'bg-gradient-to-r from-blue-600 to-purple-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <Link
                    to={`/category/${cat.slug}`}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-extrabold tracking-wide transition-all ${
                      unlocked
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-500/20'
                        : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/25 hover:brightness-110'
                    }`}
                  >
                    <span>{unlocked ? 'VIEW HUB' : cat.completedCount > 0 ? 'CONTINUE' : 'VIEW'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  {unlocked && (
                    <Link
                      to={`/materials/${cat.slug}`}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Open Material Hub Directly</span>
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
