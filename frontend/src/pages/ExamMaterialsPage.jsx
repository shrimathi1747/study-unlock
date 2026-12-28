import React, { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  FileSpreadsheet,
  FolderOpen,
  ExternalLink,
  Shield,
  Award,
  GraduationCap,
} from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { EXAMS, MATERIAL_SLOTS, formatExternalUrl } from '../lib/constants';

const EXAM_ICONS = {
  'tnusrb-pc': Shield,
  'tnusrb-si': Award,
  tnpsc: GraduationCap,
};

const SLOT_ICONS = {
  schoolBook: BookOpen,
  daySheet: FileSpreadsheet,
  extraMaterial: FolderOpen,
};

export function ExamMaterialsPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { config, session, page1AllStepsDone, isExamOpenEnabled } = useSession();

  const exam = EXAMS.find((e) => e.id === examId);
  const unlocked = Boolean(exam && isExamOpenEnabled(exam.id));

  useEffect(() => {
    if (!exam) {
      navigate('/exams', { replace: true });
      return;
    }
    if (!session.isAuthenticated || !page1AllStepsDone) {
      navigate('/', { replace: true });
      return;
    }
    if (!unlocked) {
      navigate('/exams', { replace: true });
    }
  }, [exam, session.isAuthenticated, page1AllStepsDone, unlocked, navigate]);

  if (!exam || !unlocked) {
    return null;
  }

  const ExamIcon = EXAM_ICONS[exam.id] || GraduationCap;
  const examMaterials = config.materials?.[exam.id] || {};

  return (
    <div className="mx-auto max-w-2xl px-3 sm:px-5 py-5 space-y-5">
      <Link
        to="/exams"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-indigo-700 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Exams</span>
      </Link>

      {/* Exam Banner */}
      <div className={`rounded-3xl bg-gradient-to-br ${exam.accent} p-6 text-white shadow-lg`}>
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 border border-white/25">
            <ExamIcon className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/80">
              Study Materials (PDF)
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">{exam.title}</h2>
          </div>
        </div>
      </div>

      {/* Three Material Cards: School Book, Day Sheet, Extra Material */}
      <div className="space-y-3.5">
        {MATERIAL_SLOTS.map((slot) => {
          const SlotIcon = SLOT_ICONS[slot.key] || FolderOpen;
          const pdfUrl = formatExternalUrl(examMaterials[`${slot.key}Url`]);
          const pdfName = examMaterials[`${slot.key}Name`] || '';

          return (
            <article
              key={slot.key}
              className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${exam.accent} text-white shadow-sm`}
                >
                  <SlotIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-extrabold text-slate-900">
                    {slot.label}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {pdfName || slot.description}
                  </p>
                </div>
              </div>

              {pdfUrl ? (
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-indigo-500/20 hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  <span>Open</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="shrink-0 inline-flex items-center justify-center rounded-xl bg-slate-100 border border-slate-200 px-5 py-3 text-xs font-bold text-slate-500 cursor-not-allowed"
                >
                  Not uploaded yet
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
