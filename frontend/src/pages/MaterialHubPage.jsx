import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  AlertCircle,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useToast } from '../components/ToastProvider';
import { useApp } from '../context/AppContext';
import { MaterialCard } from '../components/MaterialCard';
import { getCategoryVisual } from '../components/BrandIcons';

export function MaterialHubPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { setMainGateCompleted } = useApp();
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/materials/${slug}`);
      setPayload(data);
    } catch (err) {
      if (err.status === 403) {
        if (err.data?.code === 'MAIN_GATE_LOCKED') {
          setMainGateCompleted(false);
          toast.warning(err.message || 'Complete the 3 main Home Page steps first.');
          navigate('/', { replace: true });
        } else {
          toast.warning(err.message || 'Complete both LIKE and COMMENT tasks first.');
          navigate(`/category/${slug}`, { replace: true });
        }
        return;
      }
      setError(err.message || 'Failed to load materials.');
    } finally {
      setLoading(false);
    }
  }, [slug, navigate, setMainGateCompleted, toast]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  const category = payload?.category;
  const materials = payload?.materials || [];
  const { Icon, gradient } = getCategoryVisual(category?.icon);

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-sm font-semibold">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-800"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Category Dashboard</span>
          </Link>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 text-xs font-extrabold text-emerald-700 uppercase tracking-wide">
          <CheckCircle2 className="w-4 h-4" />
          <span>Access Granted</span>
        </span>
      </div>

      {/* Material Hub Banner */}
      <section className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-lg shadow-indigo-500/25`}
          >
            <Icon className="w-8 h-8" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 inline-flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Google Drive Material Hub</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-0.5">
              {category?.name || slug?.toUpperCase()} Material Hub
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
              {category?.description ||
                'Open any resource card below to jump straight to its Google Drive folder or file in a new tab.'}
            </p>
          </div>
        </div>
      </section>

      {/* Materials Grid */}
      {loading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-14 flex flex-col items-center justify-center gap-3 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
          <p className="text-sm font-semibold">Loading Google Drive materials...</p>
        </div>
      ) : error ? (
        <div className="rounded-3xl bg-rose-50 border border-rose-200 p-8 text-center">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
          <p className="font-bold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadMaterials}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 text-white px-4 py-2.5 text-sm font-bold hover:bg-rose-700 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {materials.map((material) => (
            <MaterialCard key={material.id || material.slotKey} material={material} />
          ))}
        </div>
      )}

      {/* Admin Tip */}
      <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/70 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-indigo-900">
        <p>
          <strong>Note:</strong> All OPEN buttons navigate directly to Google Drive links configured by the administrator in the database — no placeholder URLs are used.
        </p>
        <Link
          to="/admin"
          className="shrink-0 font-bold text-indigo-700 hover:text-indigo-900 underline underline-offset-4"
        >
          Manage Drive Links
        </Link>
      </div>
    </div>
  );
}
