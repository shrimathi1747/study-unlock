import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  Phone,
  CheckCircle2,
  ArrowRight,
  Lock,
  Loader2,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useToast } from '../components/ToastProvider';
import { LoadingWindow } from '../components/LoadingWindow';
import { AnnouncementTicker } from '../components/AnnouncementTicker';
import { VideoPlayerWithQuality } from '../components/VideoPlayerWithQuality';
import { InstagramIcon, YouTubeIcon, TelegramIcon } from '../components/BrandIcons';
import { PHONE_REGEX, formatExternalUrl } from '../lib/constants';

export function LandingUnlockPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    config,
    visitorCount,
    visitorLoading,
    session,
    instagramDone,
    youtubeDone,
    telegramDone,
    page1AllStepsDone,
    activeMainLoading,
    signUpWithPhone,
    tapMainStep,
    signOutUser,
  } = useSession();

  const [phoneInput, setPhoneInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const handlePhoneChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
    setPhoneInput(digitsOnly);
    if (formError) setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!PHONE_REGEX.test(phoneInput)) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      const res = await signUpWithPhone(phoneInput);
      if (res.alreadyRegistered) {
        toast.info('Welcome back! Redirecting to exams.');
        navigate('/exams', { replace: true });
      } else {
        toast.success('Registered! Please complete the steps below.');
        setPhoneInput('');
      }
    } catch (err) {
      setFormError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialTap = (stepKey, rawUrl, label) => {
    const href = formatExternalUrl(rawUrl);
    if (href) {
      window.open(href, '_blank', 'noopener,noreferrer');
    } else {
      toast.info(`${label} link is not set yet in Admin Panel.`);
    }
    tapMainStep(stepKey);
  };

  const maskedPhone = session.phone
    ? `+91 ${session.phone.slice(0, 2)}••••${session.phone.slice(-4)}`
    : '';

  // Reveal steps strictly in sequence after 10s wait (shows LoadingWindow if back early)
  const showStep1 = session.isAuthenticated && !session.isReturningUser;
  const showStep2 = showStep1 && instagramDone;
  const showStep3 = showStep2 && youtubeDone;

  return (
    <div className="mx-auto max-w-2xl px-3 sm:px-5 py-4 sm:py-6 space-y-4">
      {/* Checking Window overlay whenever user returns before 10 seconds finishes */}
      <LoadingWindow
        open={Boolean(activeMainLoading)}
        title="Checking..."
        subtitle={
          activeMainLoading?.label
            ? `${activeMainLoading.label} Please wait a moment while we unlock the next step.`
            : 'Please wait a moment while we unlock the next step.'
        }
      />

      {/* Running Horizontal Scroll Ticker ABOVE the Video (admin editable) */}
      <AnnouncementTicker
        enabled={config.marqueeEnabled !== false}
        items={config.announcements || []}
      />

      {/* Full-width 16:9 Explainer Video (YouTube / Google Drive / Google Photos / MP4 + Quality Switcher) */}
      <VideoPlayerWithQuality
        videoUrl={config.videoUrl}
        videoQualities={config.videoQualities}
      />

      {/* Visitor Count directly below video */}
      <section className="flex items-center justify-center gap-2.5 rounded-2xl bg-white border border-slate-200/80 px-4 py-3 shadow-sm">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
        </span>
        <Eye className="w-4 h-4 text-indigo-600" />
        <span className="text-xs sm:text-sm font-semibold text-slate-600">Total Visitors:</span>
        <span className="font-display text-base sm:text-lg font-extrabold text-slate-900 tabular-nums">
          {visitorLoading || visitorCount === null ? '—' : visitorCount.toLocaleString()}
        </span>
      </section>

      {/* Sign Up ONLY Card (10-digit mobile number, no OTP, no Log In tab) */}
      {!session.isAuthenticated ? (
        <section className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-6 shadow-sm space-y-4">
          <div className="text-center">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
              Sign Up
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter your 10-digit mobile number to continue (no OTP required).
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div>
              <label
                htmlFor="mobile-number"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="mobile-number"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  autoComplete="tel"
                  placeholder="Enter 10-digit mobile number"
                  value={phoneInput}
                  onChange={handlePhoneChange}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-4 py-3.5 text-base font-semibold tracking-wider text-slate-900 placeholder:text-slate-400 placeholder:font-normal placeholder:tracking-normal focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              {formError && (
                <p className="mt-1.5 text-xs font-semibold text-rose-600" role="alert">
                  {formError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 py-3.5 text-sm sm:text-base font-extrabold text-white shadow-md shadow-indigo-500/25 hover:brightness-110 active:scale-[0.98] disabled:opacity-70 transition-all cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Sign Up &amp; Start</span>
            </button>
          </form>

          <p className="text-center text-[11px] text-slate-500">
            Your number is saved securely and visible only to the administrator.
          </p>
        </section>
      ) : (
        <section className="flex items-center justify-between gap-3 rounded-2xl bg-indigo-50/80 border border-indigo-200 px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                Registered User
              </p>
              <p className="text-sm font-extrabold text-slate-900 tabular-nums truncate">
                {maskedPhone}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOutUser}
            className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch</span>
          </button>
        </section>
      )}

      {/* Returning user shortcut if they revisited Home */}
      {session.isAuthenticated && session.isReturningUser && (
        <section className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-2">
          <p className="text-sm font-bold text-emerald-800">
            You are already registered! Click Open below to go to Exam Selection.
          </p>
        </section>
      )}

      {/* Sequential Steps */}
      {showStep1 && (
        <section className="space-y-3" aria-label="Unlock steps">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
            Follow these steps in order to unlock
          </p>

          {/* Step 1: Instagram */}
          <button
            type="button"
            onClick={() => handleSocialTap('instagram', config.instagramUrl, 'Instagram')}
            className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all active:scale-[0.99] cursor-pointer ${
              instagramDone
                ? 'bg-emerald-50 border-emerald-300 shadow-sm'
                : 'bg-white border-rose-200 hover:border-rose-400 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                  instagramDone
                    ? 'bg-emerald-600'
                    : 'bg-gradient-to-br from-pink-500 via-rose-500 to-amber-500'
                }`}
              >
                {instagramDone ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : (
                  <InstagramIcon className="w-6 h-6" />
                )}
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Step 1
                </p>
                <p className="font-display text-base font-extrabold text-slate-900">
                  Follow on Instagram
                </p>
              </div>
            </div>

            {instagramDone ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                Done
              </span>
            ) : session.instagramTappedAt ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                <Loader2 className="w-3 h-3 animate-spin" />
                Checking...
              </span>
            ) : (
              <ExternalLink className="w-5 h-5 text-slate-400 shrink-0" />
            )}
          </button>

          {/* Step 2: YouTube */}
          {showStep2 && (
            <button
              type="button"
              onClick={() => handleSocialTap('youtube', config.youtubeUrl, 'YouTube')}
              className={`animate-reveal w-full flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all active:scale-[0.99] cursor-pointer ${
                youtubeDone
                  ? 'bg-emerald-50 border-emerald-300 shadow-sm'
                  : 'bg-white border-red-200 hover:border-red-400 shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                    youtubeDone ? 'bg-emerald-600' : 'bg-gradient-to-br from-red-500 to-red-600'
                  }`}
                >
                  {youtubeDone ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : (
                    <YouTubeIcon className="w-6 h-6" />
                  )}
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Step 2
                  </p>
                  <p className="font-display text-base font-extrabold text-slate-900">
                    Subscribe on YouTube
                  </p>
                </div>
              </div>

              {youtubeDone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                  Done
                </span>
              ) : session.youtubeTappedAt ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Checking...
                </span>
              ) : (
                <ExternalLink className="w-5 h-5 text-slate-400 shrink-0" />
              )}
            </button>
          )}

          {/* Step 3: Telegram */}
          {showStep3 && (
            <button
              type="button"
              onClick={() => handleSocialTap('telegram', config.telegramUrl, 'Telegram')}
              className={`animate-reveal w-full flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all active:scale-[0.99] cursor-pointer ${
                telegramDone
                  ? 'bg-emerald-50 border-emerald-300 shadow-sm'
                  : 'bg-white border-sky-200 hover:border-sky-400 shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                    telegramDone ? 'bg-emerald-600' : 'bg-gradient-to-br from-sky-500 to-blue-600'
                  }`}
                >
                  {telegramDone ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : (
                    <TelegramIcon className="w-6 h-6" />
                  )}
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Step 3
                  </p>
                  <p className="font-display text-base font-extrabold text-slate-900">
                    Join Telegram Channel
                  </p>
                </div>
              </div>

              {telegramDone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                  Done
                </span>
              ) : session.telegramTappedAt ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Checking...
                </span>
              ) : (
                <ExternalLink className="w-5 h-5 text-slate-400 shrink-0" />
              )}
            </button>
          )}
        </section>
      )}

      {/* Single bottom Open button (enabled only after all 3 steps are done) */}
      <div className="pt-2 pb-4">
        <button
          type="button"
          disabled={!page1AllStepsDone}
          onClick={() => navigate('/exams')}
          className={`w-full inline-flex items-center justify-center gap-2 rounded-2xl py-4 text-base font-extrabold tracking-wide transition-all ${
            page1AllStepsDone
              ? 'open-ready-glow bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:brightness-105 active:scale-[0.98] cursor-pointer'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          {page1AllStepsDone ? (
            <>
              <span>Open</span>
              <ArrowRight className="w-5 h-5" />
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" />
              <span>Open</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
