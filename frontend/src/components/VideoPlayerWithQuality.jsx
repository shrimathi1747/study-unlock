import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PlayCircle,
  ExternalLink,
  Settings,
  Wifi,
  Check,
  ChevronDown,
} from 'lucide-react';
import {
  VIDEO_QUALITY_OPTIONS,
  YOUTUBE_QUALITY_MAP,
  detectNetworkQuality,
  formatExternalUrl,
  getGooglePhotosStreamUrl,
  getVideoEmbedInfo,
} from '../lib/constants';

const YT_SCRIPT_ID = 'youtube-iframe-api-script';

function ensureYouTubeApiLoaded() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.YT?.Player) return Promise.resolve(window.YT);

  return new Promise((resolve) => {
    const existing = document.getElementById(YT_SCRIPT_ID);
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      resolve(window.YT);
    };

    if (!existing) {
      const script = document.createElement('script');
      script.id = YT_SCRIPT_ID;
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

export function VideoPlayerWithQuality({ videoUrl, videoQualities = {} }) {
  const embed = useMemo(() => getVideoEmbedInfo(videoUrl), [videoUrl]);
  const [selectedQuality, setSelectedQuality] = useState('auto');
  const [menuOpen, setMenuOpen] = useState(false);
  const [networkInfo, setNetworkInfo] = useState(() => detectNetworkQuality());
  const [ytReady, setYtReady] = useState(false);

  const ytContainerRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const videoElRef = useRef(null);
  const pendingSeekRef = useRef(null);
  const menuRef = useRef(null);

  // Track user network speed changes for Auto quality mode
  useEffect(() => {
    const update = () => setNetworkInfo(detectNetworkQuality());
    update();
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn?.addEventListener) {
      conn.addEventListener('change', update);
      return () => conn.removeEventListener('change', update);
    }
    return undefined;
  }, []);

  // Close quality menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [menuOpen]);

  const effectiveQuality =
    selectedQuality === 'auto' ? networkInfo.quality : selectedQuality;

  // Determine available per-quality MP4 sources configured by admin
  const qualityUrlMap = useMemo(() => {
    const map = {};
    for (const opt of VIDEO_QUALITY_OPTIONS) {
      if (opt.key === 'auto') continue;
      const safe = formatExternalUrl(videoQualities?.[opt.key]);
      if (safe) map[opt.key] = safe;
    }
    return map;
  }, [videoQualities]);

  const hasMultiQualityMp4 = Object.keys(qualityUrlMap).length > 0;

  const activeDirectSrc = useMemo(() => {
    if (embed.type === 'google-photos-direct') {
      return getGooglePhotosStreamUrl(embed.src, effectiveQuality);
    }
    if (embed.type !== 'direct') return '';
    if (qualityUrlMap[effectiveQuality]) return qualityUrlMap[effectiveQuality];
    // Pick nearest available quality URL if Auto/chosen resolution isn't configured directly
    if (hasMultiQualityMp4) {
      const order = ['144p', '240p', '360p', '480p', '720p'];
      const targetIdx = Math.max(0, order.indexOf(effectiveQuality));
      for (let dist = 1; dist < order.length; dist++) {
        if (qualityUrlMap[order[targetIdx - dist]]) return qualityUrlMap[order[targetIdx - dist]];
        if (qualityUrlMap[order[targetIdx + dist]]) return qualityUrlMap[order[targetIdx + dist]];
      }
    }
    return embed.src;
  }, [embed, effectiveQuality, qualityUrlMap, hasMultiQualityMp4]);

  // Preserve playback timestamp when swapping MP4 resolution source
  const lastDirectSrcRef = useRef(activeDirectSrc);
  useEffect(() => {
    if (embed.type !== 'direct' && embed.type !== 'google-photos-direct') return;
    if (lastDirectSrcRef.current && lastDirectSrcRef.current !== activeDirectSrc) {
      const el = videoElRef.current;
      if (el) {
        pendingSeekRef.current = {
          time: el.currentTime || 0,
          shouldPlay: !el.paused,
        };
      }
    }
    lastDirectSrcRef.current = activeDirectSrc;
  }, [activeDirectSrc, embed.type]);

  const handleLoadedMetadata = () => {
    const el = videoElRef.current;
    const seek = pendingSeekRef.current;
    if (el && seek) {
      try {
        el.currentTime = seek.time;
        if (seek.shouldPlay) el.play().catch(() => {});
      } catch {
        // ignore seek race
      }
      pendingSeekRef.current = null;
    }
  };

  // Initialize YouTube IFrame Player API when video type is YouTube
  useEffect(() => {
    if (embed.type !== 'youtube' || !embed.videoId || !ytContainerRef.current) {
      return undefined;
    }

    let cancelled = false;
    setYtReady(false);

    ensureYouTubeApiLoaded().then((YT) => {
      if (cancelled || !YT?.Player || !ytContainerRef.current) return;
      if (ytPlayerRef.current?.destroy) {
        ytPlayerRef.current.destroy();
      }
      ytPlayerRef.current = new YT.Player(ytContainerRef.current, {
        videoId: embed.videoId,
        playerVars: {
          rel: 0,
          playsinline: 1,
          modestbranding: 1,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            setYtReady(true);
            const ytQ = YOUTUBE_QUALITY_MAP[selectedQuality] || 'default';
            try {
              if (selectedQuality === 'auto') {
                const autoQ = YOUTUBE_QUALITY_MAP[networkInfo.quality] || 'default';
                ytPlayerRef.current?.setPlaybackQualityRange?.(autoQ, 'hd720');
              } else {
                ytPlayerRef.current?.setPlaybackQualityRange?.(ytQ, ytQ);
                ytPlayerRef.current?.setPlaybackQuality?.(ytQ);
              }
            } catch {
              // ignore API errors on restricted browsers
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current?.destroy) {
        ytPlayerRef.current.destroy();
        ytPlayerRef.current = null;
      }
    };
  }, [embed.type, embed.videoId]);

  // Apply quality changes to active YouTube player
  useEffect(() => {
    if (embed.type !== 'youtube' || !ytReady || !ytPlayerRef.current) return;
    try {
      if (selectedQuality === 'auto') {
        const autoQ = YOUTUBE_QUALITY_MAP[networkInfo.quality] || 'default';
        ytPlayerRef.current.setPlaybackQualityRange?.(autoQ, 'hd720');
        ytPlayerRef.current.setPlaybackQuality?.('default');
      } else {
        const ytQ = YOUTUBE_QUALITY_MAP[selectedQuality] || 'default';
        ytPlayerRef.current.setPlaybackQualityRange?.(ytQ, ytQ);
        ytPlayerRef.current.setPlaybackQuality?.(ytQ);
      }
    } catch {
      // ignore
    }
  }, [embed.type, ytReady, selectedQuality, networkInfo.quality]);

  const qualitySummary =
    selectedQuality === 'auto'
      ? `Auto (${effectiveQuality})`
      : selectedQuality;

  return (
    <section className="rounded-2xl overflow-hidden bg-slate-950 shadow-lg border border-slate-200/80">
      {/* 16:9 Video Area */}
      <div className="relative aspect-video w-full">
        {embed.type === 'youtube' ? (
          <div ref={ytContainerRef} className="absolute inset-0 h-full w-full" />
        ) : embed.type === 'drive' ? (
          <iframe
            src={embed.src}
            title="Explainer video (Google Drive)"
            className="absolute inset-0 h-full w-full border-0"
            allow="autoplay; fullscreen"
            allowFullScreen
          />
        ) : embed.type === 'google-photos' ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white bg-gradient-to-br from-blue-700 via-indigo-700 to-purple-800">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15 border border-white/25 mb-3">
              <PlayCircle className="w-8 h-8 text-white" />
            </div>
            <p className="font-display text-base sm:text-lg font-extrabold">
              Inline playback unavailable for Google Photos share links
            </p>
            <p className="mt-1.5 text-xs text-indigo-100 max-w-md leading-relaxed">
              Google Photos blocks playing share links inside other websites. To play on this screen, Admin should use a <strong>Google Drive</strong> video link, <strong>YouTube (Unlisted)</strong> link, or <strong>Upload Video / MP4</strong>.
            </p>
            <a
              href={embed.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-xs font-extrabold text-indigo-700 shadow-lg hover:bg-white transition-all"
            >
              <span>Open in Google Photos</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ) : embed.type === 'direct' || embed.type === 'google-photos-direct' ? (
          <video
            ref={videoElRef}
            src={activeDirectSrc}
            controls
            playsInline
            preload="metadata"
            onLoadedMetadata={handleLoadedMetadata}
            className="absolute inset-0 h-full w-full object-cover"
          >
            Your browser does not support video playback.
          </video>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white bg-gradient-to-br from-blue-700 via-indigo-700 to-purple-800">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15 border border-white/25 mb-3">
              <PlayCircle className="w-8 h-8 text-white" />
            </div>
            <p className="font-display text-lg sm:text-xl font-extrabold">
              How to Unlock Your Exam PDFs
            </p>
            <p className="mt-1.5 text-xs sm:text-sm text-indigo-100 max-w-md">
              Sign up with your 10-digit mobile number below, complete the social steps, and open your study materials.
            </p>
            <p className="mt-3 text-[11px] text-indigo-200/85">
              Admin can add a YouTube, Google Drive, Google Photos, or MP4 video link from the Admin Panel.
            </p>
          </div>
        )}
      </div>

      {/* Resolution / Quality Bar (shown whenever a video is configured) */}
      {embed.type !== 'none' && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border-t border-slate-800 px-3.5 py-2 text-xs text-slate-200">
          <div className="flex items-center gap-1.5 text-slate-300 min-w-0">
            <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">
              {selectedQuality === 'auto'
                ? `Auto quality by network: ${effectiveQuality} (${networkInfo.label})`
                : `Selected quality: ${selectedQuality}`}
            </span>
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1 text-xs font-bold text-white transition-colors cursor-pointer"
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
            >
              <Settings className="w-3.5 h-3.5 text-indigo-300" />
              <span>Quality: {qualitySummary}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {menuOpen && (
              <div
                role="listbox"
                aria-label="Video resolution"
                className="absolute right-0 bottom-full mb-2 w-48 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden z-30"
              >
                <div className="px-3 py-2 border-b border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Video Resolution
                </div>
                {VIDEO_QUALITY_OPTIONS.map((opt) => {
                  const active = selectedQuality === opt.key;
                  const unavailableMp4 =
                    embed.type === 'direct' &&
                    opt.key !== 'auto' &&
                    hasMultiQualityMp4 &&
                    !qualityUrlMap[opt.key];

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        setSelectedQuality(opt.key);
                        setMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <span>
                        {opt.label}
                        {opt.key === 'auto' ? ` (${networkInfo.quality})` : ''}
                        {unavailableMp4 ? ' (fallback)' : ''}
                      </span>
                      {active && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
                {embed.type === 'drive' && (
                  <p className="px-3 py-2 text-[10px] text-amber-300 bg-slate-950/70 border-t border-slate-800">
                    For Google Drive videos, you can also pick resolution using the gear icon inside the player.
                  </p>
                )}
                {embed.type === 'direct' && !hasMultiQualityMp4 && (
                  <p className="px-3 py-2 text-[10px] text-slate-400 bg-slate-950/70 border-t border-slate-800">
                    Single video source loaded. Admin can add 144p–720p URLs for adaptive switching.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
