import React from 'react';
import { PlayCircle, CheckCircle2, Timer, FolderOpen, Sparkles } from 'lucide-react';

function extractYouTubeEmbedUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v');
        return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
      }
      if (u.pathname.startsWith('/embed/')) {
        return rawUrl.trim();
      }
      if (u.pathname.startsWith('/shorts/')) {
        const id = u.pathname.split('/')[2];
        return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
      }
    }
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1).split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function VideoHeader({ title, description, videoUrl, posterUrl }) {
  const youtubeEmbed = extractYouTubeEmbedUrl(videoUrl);
  const hasDirectVideo = Boolean(videoUrl && !youtubeEmbed);

  return (
    <section className="rounded-3xl bg-white border border-slate-200/80 shadow-xl shadow-indigo-900/5 overflow-hidden">
      <div className="relative aspect-video w-full bg-slate-950">
        {youtubeEmbed ? (
          <iframe
            src={youtubeEmbed}
            title={title || 'Instructional video guide'}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : hasDirectVideo ? (
          <video
            src={videoUrl}
            poster={posterUrl || undefined}
            controls
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover"
          >
            Your browser does not support HTML5 video playback.
          </video>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 sm:p-10 text-white bg-gradient-to-br from-blue-700 via-indigo-700 to-purple-800">
            <div className="pointer-events-none absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_25%_25%,white_0%,transparent_45%),radial-gradient(circle_at_75%_75%,white_0%,transparent_40%)]" />
            <div className="relative z-10 max-w-2xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/25 px-3.5 py-1 text-xs font-semibold tracking-wide uppercase mb-4 backdrop-blur-sm">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Quick Walkthrough Guide</span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight leading-tight">
                {title || 'How to Unlock Your Free Study Materials'}
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-indigo-100 max-w-xl mx-auto">
                {description || 'Follow the 3 simple steps below to unlock TNUSRB PC, TNUSRB SI, and TNPSC Google Drive study materials.'}
              </p>

              <div className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-4 text-left">
                <div className="rounded-2xl bg-white/10 border border-white/20 p-3 sm:p-4 backdrop-blur-sm">
                  <PlayCircle className="w-5 h-5 text-cyan-300 mb-1.5" />
                  <p className="text-xs sm:text-sm font-bold">1. Open Step</p>
                  <p className="hidden sm:block text-xs text-indigo-100/90 mt-0.5">Click each active social task in order.</p>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/20 p-3 sm:p-4 backdrop-blur-sm">
                  <Timer className="w-5 h-5 text-amber-300 mb-1.5" />
                  <p className="text-xs sm:text-sm font-bold">2. Wait 15s</p>
                  <p className="hidden sm:block text-xs text-indigo-100/90 mt-0.5">Timer verifies automatically &amp; unlocks next.</p>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/20 p-3 sm:p-4 backdrop-blur-sm">
                  <FolderOpen className="w-5 h-5 text-emerald-300 mb-1.5" />
                  <p className="text-xs sm:text-sm font-bold">3. Access Files</p>
                  <p className="hidden sm:block text-xs text-indigo-100/90 mt-0.5">Open Drive study books, sheets &amp; tests.</p>
                </div>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-indigo-100/80">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span>Admin can attach a YouTube or MP4 explainer video URL anytime from the Admin Dashboard.</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
