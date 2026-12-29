import React from 'react';
import { Megaphone } from 'lucide-react';

export function AnnouncementTicker({ enabled = true, items = [] }) {
  const validItems = (items || []).filter((item) => item && String(item.text || '').trim());
  if (!enabled || validItems.length === 0) return null;

  // Duplicate list so the horizontal marquee loops seamlessly
  const loopItems = [...validItems, ...validItems];
  const durationSeconds = Math.max(18, validItems.length * 10);

  return (
    <section
      aria-label="Important announcements"
      className="rounded-2xl bg-gradient-to-r from-indigo-900 via-blue-900 to-purple-900 text-white shadow-md overflow-hidden border border-indigo-700/60"
    >
      <div className="flex items-center">
        {/* Static Badge */}
        <div className="shrink-0 z-10 inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-md">
          <Megaphone className="w-3.5 h-3.5" />
          <span className="hidden xs:inline">Updates</span>
        </div>

        {/* Running Horizontal Scroll */}
        <div className="relative flex-1 overflow-hidden py-2.5 group">
          <div
            className="marquee-track flex items-center gap-8 whitespace-nowrap w-max group-hover:[animation-play-state:paused]"
            style={{ animationDuration: `${durationSeconds}s` }}
          >
            {loopItems.map((item, idx) => (
              <span
                key={`${item.id || idx}-${idx}`}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-indigo-50"
              >
                {item.tag && (
                  <span className="rounded-md bg-white/15 border border-white/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    {item.tag}
                  </span>
                )}
                <span>{item.text}</span>
                <span className="text-indigo-300/60 pl-4" aria-hidden="true">
                  &bull;
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
