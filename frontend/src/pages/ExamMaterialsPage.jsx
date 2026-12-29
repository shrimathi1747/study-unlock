import React, { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  FileSpreadsheet,
  FolderOpen,
  ExternalLink,
  Download,
  Shield,
  Award,
  GraduationCap,
  FileText,
} from 'lucide-react';
import { useSession } from '../context/SessionContext';
import {
  DEFAULT_COURSES,
  DEFAULT_SECTIONS,
  getDriveDownloadInfo,
} from '../lib/constants';

const COURSE_ICONS = [Shield, Award, GraduationCap, BookOpen];

function getSectionIcon(key) {
  if (key === 'schoolBook') return BookOpen;
  if (key === 'daySheet') return FileSpreadsheet;
  if (key === 'extraMaterial') return FolderOpen;
  return FileText;
}

export function ExamMaterialsPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { config, session, page1AllStepsDone, isExamOpenEnabled } = useSession();

  const courses =
    Array.isArray(config.courses) && config.courses.length > 0
      ? config.courses
      : DEFAULT_COURSES;

  const examIndex = courses.findIndex((e) => e.id === examId);
  const exam = examIndex >= 0 ? courses[examIndex] : null;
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

  const ExamIcon = COURSE_ICONS[examIndex % COURSE_ICONS.length];
  const examSections =
    Array.isArray(config.sections?.[exam.id]) && config.sections[exam.id].length > 0
      ? config.sections[exam.id]
      : DEFAULT_SECTIONS;
  const examMaterials = config.materials?.[exam.id] || {};

  return (
    <div className="mx-auto max-w-2xl px-3 sm:px-5 py-5 space-y-5">
      <Link
        to="/exams"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-indigo-700 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Courses</span>
      </Link>

      {/* Course Banner */}
      <div
        className={`rounded-3xl bg-gradient-to-br ${
          exam.accent || 'from-blue-600 to-indigo-600'
        } p-6 text-white shadow-lg`}
      >
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 border border-white/25">
            <ExamIcon className="w-7 h-7" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/80">
              Study Materials (Google Drive / PDF)
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold">{exam.title}</h2>
          </div>
        </div>
      </div>

      {/* Dynamic Sections with MULTIPLE book/PDF links inside every section */}
      <div className="space-y-4">
        {examSections.map((section) => {
          const SectionIcon = getSectionIcon(section.key);
          const rawItems = examMaterials[section.key];
          const items = Array.isArray(rawItems)
            ? rawItems.filter((it) => it && String(it.url || '').trim())
            : [];

          return (
            <section
              key={section.key}
              className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4"
            >
              {/* Section Header */}
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${
                    exam.accent || 'from-blue-600 to-indigo-600'
                  } text-white shadow-sm`}
                >
                  <SectionIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-lg font-extrabold text-slate-900">
                    {section.label}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {section.description || 'Study material PDFs and Drive links.'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 tabular-nums">
                  {items.length} {items.length === 1 ? 'link' : 'links'}
                </span>
              </div>

              {/* Book / Material Items inside this section */}
              {items.length === 0 ? (
                <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 px-4 py-4 text-center text-xs font-semibold text-slate-400">
                  No links or PDFs added to {section.label} yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {items.map((item, idx) => {
                    const { openUrl, downloadUrl, isFolder } = getDriveDownloadInfo(item.url);
                    const displayTitle = item.name || `${section.label} #${idx + 1}`;
                    return (
                      <article
                        key={item.id || `${section.key}-${idx}`}
                        className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-xs font-extrabold text-indigo-700 tabular-nums">
                            {idx + 1}
                          </span>
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {displayTitle}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={openUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:brightness-110 active:scale-[0.98] transition-all"
                          >
                            <span>Open</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          <a
                            href={downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={!isFolder ? `${displayTitle}.pdf` : undefined}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] transition-all"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{isFolder ? 'Folder' : 'Download'}</span>
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
