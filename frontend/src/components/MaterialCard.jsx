import React from 'react';
import { ExternalLink, AlertCircle, CheckCircle2 } from 'lucide-react';
import { getMaterialVisual } from './BrandIcons';

export function MaterialCard({ material }) {
  const { Icon, gradient } = getMaterialVisual(material.slotKey);
  const configured = Boolean(material.configured && material.driveUrl);

  return (
    <article className="flex flex-col justify-between rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm hover:shadow-xl hover:shadow-indigo-500/10 hover:border-indigo-200 transition-all duration-300">
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div
            className={`flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} text-white shadow-md shadow-indigo-500/20`}
          >
            <Icon className="w-6 h-6" />
          </div>

          {configured ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2.5 py-1 text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Ready
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-2.5 py-1 text-xs font-bold">
              <AlertCircle className="w-3.5 h-3.5" />
              Link Pending
            </span>
          )}
        </div>

        <h3 className="font-display text-xl font-extrabold text-slate-900">
          {material.title}
        </h3>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed mb-6">
          {material.description || 'Curated Google Drive study material resource.'}
        </p>
      </div>

      {configured ? (
        <a
          href={material.driveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-4 py-3.5 text-sm font-extrabold tracking-wide text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 active:scale-[0.98] transition-all"
        >
          <span>OPEN</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      ) : (
        <button
          type="button"
          disabled
          title="Administrator has not added a Google Drive link for this material yet."
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-100 border border-slate-200 px-4 py-3.5 text-sm font-bold text-slate-500 cursor-not-allowed"
        >
          <span>DRIVE LINK NOT CONFIGURED</span>
        </button>
      )}
    </article>
  );
}
