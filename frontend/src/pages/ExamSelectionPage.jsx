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
  BookOpen,
  LogOut,
  Loader2,
} from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useToast } from '../components/ToastProvider';
import { LoadingWindow } from '../components/LoadingWindow';
import { NewStarBadge } from '../components/NewStarBadge';
import {
  DEFAULT_COURSES,
  DEFAULT_SECTIONS,
  formatExternalUrl,
  isTimestampNew,
} from '../lib/constants';

const COURSE_ICONS = [Shield, Award, GraduationCap, BookOpen];

export function ExamSelectionPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    config,
    session,
    page1AllStepsDone,
    activeExamLoading,
    tapExamAction,
    isExamCommentDone,
    isExamLikeDone,
    isExamCommentChecking,
    isExamLikeChecking,
    isExamOpenEnabled,
    signOutUser,
  } = useSession();

  // Dynamic course list (includes any newly added courses like TNSCB!)
  const courses =
    Array.isArray(config.courses) && config.courses.length > 0
      ? config.courses
      : DEFAULT_COURSES;

  const nowMs = Date.now();

  const doesCourseHaveNew = (courseId) => {
    const sections =
      Array.isArray(config.sections?.[courseId]) && config.sections[courseId].length > 0
        ? config.sections[courseId]
        : DEFAULT_SECTIONS;
    const courseMats = config.materials?.[courseId] || {};
    for (const sec of sections) {
      const items = Array.isArray(courseMats[sec.key]) ? courseMats[sec.key] : [];
      if (
        items.some(
          (it) =>
            it &&
            String(it.url || '').trim() &&
            isTimestampNew(it.addedAt, nowMs)
        )
      ) {
        return true;
      }
    }
    return false;
  };

  // Protect Page 2: redirect to Page 1 if not authenticated or steps not complete
  useEffect(() => {
    if (!session.isAuthenticated || !page1AllStepsDone) {
      navigate('/', { replace: true });
    }
  }, [session.isAuthenticated, page1AllStepsDone, navigate]);

  const handleActionClick = (examId, examTitle, action) => {
    // Enforce strict sequential order: Comment MUST complete before Like can be clicked
    if (action === 'like' && !isExamCommentDone(examId)) {
      toast.warning(`Please complete Comment first for ${examTitle}.`);
      return;
    }

    const examLinks = config.exams?.[examId] || {};
    const rawUrl = action === 'comment' ? examLinks.commentUrl : examLinks.likeUrl;
    const href = formatExternalUrl(rawUrl);

    if (href) {
      window.open(href, '_blank', 'noopener,noreferrer');
    } else {
      toast.info(`${examTitle} ${action === 'comment' ? 'Comment' : 'Like'} link is not set yet.`);
    }
    tapExamAction(examId, action);
  };

  if (!session.isAuthenticated || !page1AllStepsDone) {
    return null;
  }

  return (
    <div className="mx-auto max-w-2xl px-3 sm:px-5 py-5 space-y-5">
      {/* Checking Window shown if user returns before 10s finishes on Comment or Like */}
      <LoadingWindow
        open={Boolean(activeExamLoading)}
        title="Checking..."
        subtitle={
          activeExamLoading?.action === 'comment'
            ? 'Checking your Comment... Like will unlock automatically in a moment.'
            : 'Checking your Like... Materials Open button will unlock automatically in a moment.'
        }
      />

      {/* Intro Row */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
            Select Your Course
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Complete Step 1 (Comment) then Step 2 (Like) one by one to unlock Open.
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

      {/* Dynamic Course Cards (TNUSRB PC, TNUSRB SI, TNPSC + any admin-added course) */}
      <div className="space-y-4">
        {courses.map((exam, idx) => {
          const Icon = COURSE_ICONS[idx % COURSE_ICONS.length];
          const commentDone = isExamCommentDone(exam.id);
          const commentLoading = isExamCommentChecking(exam.id);
          const likeDone = isExamLikeDone(exam.id);
          const likeLoading = isExamLikeChecking(exam.id);
          const likeLocked = !commentDone;
          const openEnabled = isExamOpenEnabled(exam.id);
          const hasNewContent = doesCourseHaveNew(exam.id);

          return (
            <section
              key={exam.id}
              className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-4"
            >
              {/* Course Header */}
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
                    exam.accent || 'from-blue-600 to-indigo-600'
                  } text-white shadow-md`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                      {exam.title}
                    </h3>
                    {hasNewContent && <NewStarBadge size="md" />}
                  </div>
                  <p className="text-xs text-slate-500">{exam.subtitle}</p>
                </div>
                {openEnabled && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Ready
                  </span>
                )}
              </div>

              {/* Sequential Action Buttons: 1. Comment -> 2. Like */}
              <div className="grid grid-cols-2 gap-3">
                {/* Step 1: Comment */}
                <button
                  type="button"
                  onClick={() => handleActionClick(exam.id, exam.title, 'comment')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border py-3 px-3 text-sm font-bold transition-all active:scale-[0.98] cursor-pointer ${
                    commentDone
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : commentLoading
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                        : 'bg-slate-50 border-indigo-200 text-slate-800 hover:border-indigo-400 hover:bg-indigo-50'
                  }`}
                >
                  {commentDone ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : commentLoading ? (
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                  ) : (
                    <MessageSquare className="w-4 h-4 shrink-0 text-violet-600" />
                  )}
                  <span>{commentDone ? 'Comment Done' : commentLoading ? 'Checking...' : '1. Comment'}</span>
                </button>

                {/* Step 2: Like (LOCKED until Comment completes!) */}
                <button
                  type="button"
                  disabled={likeLocked}
                  onClick={() => handleActionClick(exam.id, exam.title, 'like')}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border py-3 px-3 text-sm font-bold transition-all ${
                    likeDone
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700 cursor-pointer'
                      : likeLoading
                        ? 'bg-blue-50 border-blue-300 text-blue-700 cursor-wait'
                        : likeLocked
                          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                          : 'bg-slate-50 border-blue-200 text-slate-800 hover:border-blue-400 hover:bg-blue-50 active:scale-[0.98] cursor-pointer'
                  }`}
                >
                  {likeDone ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : likeLoading ? (
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                  ) : likeLocked ? (
                    <Lock className="w-4 h-4 shrink-0" />
                  ) : (
                    <ThumbsUp className="w-4 h-4 shrink-0 text-blue-600" />
                  )}
                  <span>{likeDone ? 'Like Done' : likeLoading ? 'Checking...' : '2. Like'}</span>
                </button>
              </div>

              {/* Open Button — enabled only after BOTH Comment and Like complete one by one */}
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
