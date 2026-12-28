import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  ThumbsUp,
  ArrowRight,
  Lock,
  CheckCircle2,
  Shield,
  Award,
  GraduationCap,
  LogOut,
} from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useToast } from '../components/ToastProvider';
import { EXAMS, formatExternalUrl } from '../lib/constants';

const EXAM_ICONS = {
  'tnusrb-pc': Shield,
  'tnusrb-si': Award,
  tnpsc: GraduationCap,
};

export function ExamSelectionPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    config,
    session,
    page1AllStepsDone,
    tapExamAction,
    isExamOpenEnabled,
    signOutUser,
  } = useSession();

  // Protect Page 2: redirect to Page 1 if not authenticated or steps not complete
  useEffect(() => {
    if (!session.isAuthenticated || !page1AllStepsDone) {
      navigate('/', { replace: true });
    }
  }, [session.isAuthenticated, page1AllStepsDone, navigate]);

  const handleActionClick = (examId, examTitle, action) => {
    const examLinks = config.exams?.[examId] || {};
    const rawUrl = action === 'comment' ? examLinks.commentUrl : examLinks.likeUrl;
    const href = formatExternalUrl(rawUrl);

    if (href) {
      window.open(href, '_blank', 'noopener,noreferrer');
    } else {
      toast.info(`${examTitle} ${action === 'comment' ? 'Comment' : 'Like'} Reel link is not set yet.`);
    }
    tapExamAction(examId, action);
  };

  if (!session.isAuthenticated || !page1AllStepsDone) {
    return null;
  }

  return (
    <div className="mx-auto max-w-2xl px-3 sm:px-5 py-5 space-y-5">
      {/* Intro Row */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
            Select Your Exam
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Tap Comment &amp; Like for your exam to enable its Open button.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            signOutUser();
            navigate('/', { replace: true });
          }}
          className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:text-rose-600 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout</span>
        </button>
      </div>

      {/* Three Exam Sections: TNUSRB PC, TNUSRB SI, TNPSC */}
      <div className="space-y-4">
        {EXAMS.map((exam) => {
          const Icon = EXAM_ICONS[exam.id] || GraduationCap;
          const examState = session.exams?.[exam.id] || {};
          const commentTapped = Boolean(examState.commentTappedAt);
          const likeTapped = Boolean(examState.likeTappedAt);
          const openEnabled = isExamOpenEnabled(exam.id);

          return (
            <section
              key={exam.id}
              className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4"
            >
              {/* Exam Header */}
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${exam.accent} text-white shadow-md`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                    {exam.title}
                  </h3>
                  <p className="text-xs text-slate-500">{exam.subtitle}</p>
                </div>
                {openEnabled && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Ready
                  </span>
                )}
              </div>

              {/* Action Buttons: Comment, Like (No countdown shown!) */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleActionClick(exam.id, exam.title, 'comment')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border py-3 px-3 text-sm font-bold transition-all active:scale-[0.98] cursor-pointer ${
                    commentTapped
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50'
                  }`}
                >
                  {commentTapped ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <MessageSquare className="w-4 h-4 shrink-0 text-violet-600" />
                  )}
                  <span>Comment</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleActionClick(exam.id, exam.title, 'like')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border py-3 px-3 text-sm font-bold transition-all active:scale-[0.98] cursor-pointer ${
                    likeTapped
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-blue-300 hover:bg-blue-50'
                  }`}
                >
                  {likeTapped ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <ThumbsUp className="w-4 h-4 shrink-0 text-blue-600" />
                  )}
                  <span>Like</span>
                </button>
              </div>

              {/* Open Button — enabled silently 10s after both Comment & Like are tapped */}
              <button
                type="button"
                disabled={!openEnabled}
                onClick={() => navigate(`/materials/${exam.id}`)}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm sm:text-base font-extrabold tracking-wide transition-all ${
                  openEnabled
                    ? 'open-ready-glow bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:brightness-105 active:scale-[0.98] cursor-pointer'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                {openEnabled ? (
                  <>
                    <span>Open</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Open</span>
                  </>
                )}
              </button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
