export const SITE_HEADER_TAMIL = 'OFFICER DAIRY';

// Hidden wait duration (10 seconds) — shown as a loading window if user returns early
export const HIDDEN_WAIT_MS = 10 * 1000;

// Duration to display the blinking oval star "NEW" badge after a document is added/updated (72 hours)
export const NEW_BADGE_DURATION_MS = 72 * 60 * 60 * 1000;

export function isTimestampNew(addedAt, nowMs = Date.now()) {
  const ts = Number(addedAt) || 0;
  return ts > 0 && nowMs - ts < NEW_BADGE_DURATION_MS;
}

export const PHONE_REGEX = /^[6-9][0-9]{9}$/;

export const VIDEO_QUALITY_OPTIONS = [
  { key: 'auto', label: 'Auto' },
  { key: '144p', label: '144p' },
  { key: '240p', label: '240p' },
  { key: '360p', label: '360p' },
  { key: '480p', label: '480p' },
  { key: '720p', label: '720p' },
];

export const YOUTUBE_QUALITY_MAP = {
  auto: 'default',
  '144p': 'tiny',
  '240p': 'small',
  '360p': 'medium',
  '480p': 'large',
  '720p': 'hd720',
};

export const COURSE_ACCENTS = [
  { key: 'blue', gradient: 'from-blue-600 to-indigo-600', softBg: 'bg-blue-50 text-blue-700 border-blue-200' },
  { key: 'indigo', gradient: 'from-indigo-600 to-purple-600', softBg: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { key: 'violet', gradient: 'from-violet-600 to-fuchsia-600', softBg: 'bg-purple-50 text-purple-700 border-purple-200' },
  { key: 'emerald', gradient: 'from-emerald-600 to-teal-600', softBg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { key: 'amber', gradient: 'from-amber-500 to-orange-600', softBg: 'bg-amber-50 text-amber-700 border-amber-200' },
  { key: 'rose', gradient: 'from-rose-500 to-pink-600', softBg: 'bg-rose-50 text-rose-700 border-rose-200' },
];

export const DEFAULT_COURSES = [
  {
    id: 'tnusrb-pc',
    title: 'TNUSRB PC',
    subtitle: 'Police Constable Exam',
    description: 'School books, daily sheets, and extra PDF notes for PC preparation.',
    accent: 'from-blue-600 to-indigo-600',
    softBg: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    id: 'tnusrb-si',
    title: 'TNUSRB SI',
    subtitle: 'Sub-Inspector Exam',
    description: 'Complete SI study PDFs covering school books, day sheets & extras.',
    accent: 'from-indigo-600 to-purple-600',
    softBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    id: 'tnpsc',
    title: 'TNPSC',
    subtitle: 'Group Exam Preparation',
    description: 'Curated TNPSC school books, day sheets & extra material PDFs.',
    accent: 'from-violet-600 to-fuchsia-600',
    softBg: 'bg-purple-50 text-purple-700 border-purple-200',
  },
];

// Kept as alias for backwards compatibility
export const EXAMS = DEFAULT_COURSES;

export const DEFAULT_SECTIONS = [
  {
    key: 'schoolBook',
    label: 'School Book',
    description: 'Textbook and Samacheer Kalvi study PDFs.',
  },
  {
    key: 'daySheet',
    label: 'Day Sheet',
    description: 'Daily revision sheet and quick notes PDF.',
  },
  {
    key: 'extraMaterial',
    label: 'Extra Material',
    description: 'Model questions, syllabus & bonus study PDF.',
  },
];

export const MATERIAL_SLOTS = DEFAULT_SECTIONS;

export const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'ann-1',
    tag: 'EXAM UPDATE',
    text: 'Check the latest TNUSRB PC, TNUSRB SI & TNPSC syllabus, school books, and daily sheets inside!',
  },
];

export function slugifyId(text, fallback = 'item') {
  const slug = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || `${fallback}-${Date.now().toString(36)}`;
}

export function createItemId(prefix = 'bk') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getCourseAccent(index = 0) {
  return COURSE_ACCENTS[Math.abs(index) % COURSE_ACCENTS.length];
}

export function createEmptyConfig() {
  const courses = DEFAULT_COURSES.map((c) => ({ ...c }));
  const exams = {};
  const sections = {};
  const materials = {};

  for (const c of courses) {
    exams[c.id] = {
      commentUrl: '',
      likeUrl: '',
      commentUpdatedAt: 0,
      likeUpdatedAt: 0,
    };
    sections[c.id] = DEFAULT_SECTIONS.map((s) => ({ ...s }));
    materials[c.id] = {};
    for (const s of DEFAULT_SECTIONS) {
      materials[c.id][s.key] = [];
    }
  }

  return {
    videoUrl: '',
    videoName: '',
    videoQualities: {
      '144p': '',
      '240p': '',
      '360p': '',
      '480p': '',
      '720p': '',
    },
    marqueeEnabled: true,
    announcements: DEFAULT_ANNOUNCEMENTS.map((a) => ({ ...a })),
    instagramUrl: '',
    youtubeUrl: '',
    telegramUrl: '',
    supportUrl: '',
    courses,
    exams,
    sections,
    materials,
  };
}

/**
 * Normalizes Firestore config/public into the new dynamic shape while remaining
 * 100% backward-compatible with legacy hardcoded exams & single-link materials.
 */
export function normalizeConfig(raw) {
  const base = createEmptyConfig();
  if (!raw || typeof raw !== 'object') return base;

  // 1. Dynamic Courses list (falls back to default 3 courses if unset)
  const rawCourses = Array.isArray(raw.courses) && raw.courses.length > 0
    ? raw.courses
    : DEFAULT_COURSES;

  const courses = rawCourses
    .filter((c) => c && typeof c === 'object' && String(c.id || c.title || '').trim())
    .map((c, idx) => {
      const palette = getCourseAccent(idx);
      const id = String(c.id || slugifyId(c.title, 'course')).toLowerCase();
      return {
        id,
        title: String(c.title || id.toUpperCase()).trim(),
        subtitle: String(c.subtitle || 'Exam Preparation').trim(),
        description: String(c.description || '').trim(),
        accent: c.accent || palette.gradient,
        softBg: c.softBg || palette.softBg,
      };
    });

  // 2. Per-course Comment & Like links (+ link-version timestamps for resetting all users on link change)
  const exams = {};
  for (const c of courses) {
    const rawExam = raw.exams?.[c.id] || {};
    exams[c.id] = {
      commentUrl: String(rawExam.commentUrl || '').trim(),
      likeUrl: String(rawExam.likeUrl || '').trim(),
      commentUpdatedAt: Number(rawExam.commentUpdatedAt) || 0,
      likeUpdatedAt: Number(rawExam.likeUpdatedAt) || 0,
    };
  }

  // 3. Per-course Material Sections (dynamic!) + legacy fallback to DEFAULT_SECTIONS
  const sections = {};
  for (const c of courses) {
    const rawSecs = raw.sections?.[c.id];
    if (Array.isArray(rawSecs) && rawSecs.length > 0) {
      sections[c.id] = rawSecs
        .filter((s) => s && typeof s === 'object' && String(s.key || s.label || '').trim())
        .map((s) => ({
          key: String(s.key || slugifyId(s.label, 'section')),
          label: String(s.label || s.key || 'Section').trim(),
          description: String(s.description || 'Study material PDFs and Drive links.').trim(),
        }));
    } else {
      sections[c.id] = DEFAULT_SECTIONS.map((s) => ({ ...s }));
    }
  }

  // 4. Per-course, per-section MULTIPLE Book/PDF items
  const materials = {};
  for (const c of courses) {
    const rawMat = raw.materials?.[c.id] || {};
    materials[c.id] = {};
    for (const sec of sections[c.id]) {
      const existingVal = rawMat[sec.key];
      if (Array.isArray(existingVal)) {
        materials[c.id][sec.key] = existingVal
          .filter((item) => item && typeof item === 'object')
          .map((item, idx) => ({
            id: String(item.id || `${sec.key}-${idx + 1}`),
            name: String(item.name || '').trim(),
            url: String(item.url || '').trim(),
            addedAt: Number(item.addedAt) || 0,
          }));
      } else {
        // Migrate legacy single-link fields: schoolBookUrl / schoolBookName
        const legacyUrl = String(rawMat[`${sec.key}Url`] || '').trim();
        const legacyName = String(rawMat[`${sec.key}Name`] || '').trim();
        materials[c.id][sec.key] = legacyUrl
          ? [{ id: `${sec.key}-1`, name: legacyName || sec.label, url: legacyUrl, addedAt: 0 }]
          : [];
      }
    }
  }

  // 5. Announcements marquee above video
  const rawAnnouncements = Array.isArray(raw.announcements)
    ? raw.announcements
    : DEFAULT_ANNOUNCEMENTS;
  const announcements = rawAnnouncements
    .filter((a) => a && typeof a === 'object' && String(a.text || '').trim())
    .map((a, idx) => ({
      id: String(a.id || `ann-${idx + 1}`),
      tag: String(a.tag || 'UPDATE').trim().slice(0, 24),
      text: String(a.text || '').trim().slice(0, 240),
    }));

  return {
    videoUrl: String(raw.videoUrl || '').trim(),
    videoName: String(raw.videoName || '').trim(),
    videoQualities: {
      '144p': String(raw.videoQualities?.['144p'] || '').trim(),
      '240p': String(raw.videoQualities?.['240p'] || '').trim(),
      '360p': String(raw.videoQualities?.['360p'] || '').trim(),
      '480p': String(raw.videoQualities?.['480p'] || '').trim(),
      '720p': String(raw.videoQualities?.['720p'] || '').trim(),
    },
    marqueeEnabled: raw.marqueeEnabled !== false,
    announcements,
    instagramUrl: String(raw.instagramUrl || '').trim(),
    youtubeUrl: String(raw.youtubeUrl || '').trim(),
    telegramUrl: String(raw.telegramUrl || '').trim(),
    supportUrl: String(raw.supportUrl || '').trim(),
    courses,
    exams,
    sections,
    materials,
  };
}

export function isValidSafeUrl(value) {
  if (!value || !String(value).trim()) return true;
  try {
    const u = new URL(String(value).trim());
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(u.protocol);
  } catch {
    return false;
  }
}

export function formatExternalUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(u.protocol) ? u.toString() : '';
  } catch {
    return '';
  }
}

export function extractYouTubeVideoId(rawUrl) {
  const safe = formatExternalUrl(rawUrl);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') return u.searchParams.get('v') || '';
      if (u.pathname.startsWith('/embed/')) return u.pathname.split('/')[2] || '';
      if (u.pathname.startsWith('/shorts/')) return u.pathname.split('/')[2] || '';
    }
    if (host === 'youtu.be') {
      return u.pathname.slice(1).split('/')[0] || '';
    }
    return '';
  } catch {
    return '';
  }
}

export function extractYouTubeEmbedUrl(rawUrl) {
  const id = extractYouTubeVideoId(rawUrl);
  return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0` : '';
}

export function extractGoogleDriveFileId(rawUrl) {
  const safe = formatExternalUrl(rawUrl);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host !== 'drive.google.com') return '';
    const match = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match?.[1]) return match[1];
    return u.searchParams.get('id') || '';
  } catch {
    return '';
  }
}

/**
 * Classifies any supported video URL:
 * - 'youtube'       (youtube.com / youtu.be)
 * - 'drive'         (drive.google.com file preview iframe)
 * - 'google-photos' (photos.app.goo.gl / photos.google.com share link)
 * - 'direct'        (MP4/WebM/Firebase Storage/googleusercontent direct stream)
 * - 'none'
 */
export function getVideoEmbedInfo(rawUrl) {
  const safe = formatExternalUrl(rawUrl);
  if (!safe) return { type: 'none', src: '', videoId: '', originalUrl: '' };

  const ytId = extractYouTubeVideoId(safe);
  if (ytId) {
    return {
      type: 'youtube',
      videoId: ytId,
      src: `https://www.youtube.com/embed/${encodeURIComponent(ytId)}?rel=0&enablejsapi=1&playsinline=1`,
      originalUrl: safe,
    };
  }

  const driveId = extractGoogleDriveFileId(safe);
  if (driveId) {
    return {
      type: 'drive',
      videoId: driveId,
      src: `https://drive.google.com/file/d/${encodeURIComponent(driveId)}/preview`,
      originalUrl: safe,
    };
  }

  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    // Direct Google Photos media stream (plays inline in <video>!)
    if (
      host.endsWith('.googleusercontent.com') ||
      host === 'googleusercontent.com'
    ) {
      return {
        type: 'google-photos-direct',
        videoId: '',
        src: safe,
        originalUrl: safe,
      };
    }
    // Share page URL (Google blocks iframe embedding via X-Frame-Options: DENY)
    if (host === 'photos.app.goo.gl' || host === 'photos.google.com') {
      return {
        type: 'google-photos',
        videoId: '',
        src: safe,
        originalUrl: safe,
      };
    }
  } catch {
    // fall through
  }

  return { type: 'direct', videoId: '', src: safe, originalUrl: safe };
}

/**
 * Adds Google Photos video transcode suffix (=m18 for ~360p, =m22 for ~720p)
 * when given a bare lh3.googleusercontent.com media URL.
 */
export function getGooglePhotosStreamUrl(rawUrl, quality = '360p') {
  const safe = formatExternalUrl(rawUrl);
  if (!safe) return '';
  try {
    const u = new URL(safe);
    const host = u.hostname.toLowerCase();
    if (!host.includes('lh3.googleusercontent.com')) return safe;
    // Preserve explicit suffix if already provided
    if (/=[a-z0-9_-]+$/i.test(u.pathname)) return safe;
    const suffix =
      quality === '720p' || quality === '480p' ? '=m22' : '=m18';
    return `${safe}${suffix}`;
  } catch {
    return safe;
  }
}

export function getDriveDownloadInfo(rawUrl) {
  const safe = formatExternalUrl(rawUrl);
  if (!safe) return { openUrl: '', downloadUrl: '', isFolder: false, isDrive: false };

  try {
    const u = new URL(safe);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'drive.google.com') {
      if (u.pathname.includes('/drive/folders/')) {
        return { openUrl: safe, downloadUrl: safe, isFolder: true, isDrive: true };
      }

      const fileMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (fileMatch?.[1]) {
        return {
          openUrl: safe,
          downloadUrl: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileMatch[1])}`,
          isFolder: false,
          isDrive: true,
        };
      }

      const idParam = u.searchParams.get('id');
      if (idParam) {
        return {
          openUrl: safe,
          downloadUrl: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(idParam)}`,
          isFolder: false,
          isDrive: true,
        };
      }

      return { openUrl: safe, downloadUrl: safe, isFolder: false, isDrive: true };
    }

    return { openUrl: safe, downloadUrl: safe, isFolder: false, isDrive: false };
  } catch {
    return { openUrl: safe, downloadUrl: safe, isFolder: false, isDrive: false };
  }
}

/**
 * Recommends a video resolution based on the browser Network Information API.
 */
export function detectNetworkQuality() {
  if (typeof navigator === 'undefined') {
    return { quality: '360p', label: 'Standard', supported: false };
  }
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (!conn) {
    return { quality: '480p', label: 'Default', supported: false };
  }

  if (conn.saveData) {
    return { quality: '144p', label: 'Data Saver', supported: true };
  }

  const downlink = Number(conn.downlink); // Mbps
  const eff = String(conn.effectiveType || '').toLowerCase();

  if (eff === 'slow-2g' || (Number.isFinite(downlink) && downlink > 0 && downlink < 0.5)) {
    return { quality: '144p', label: `${eff || 'slow'} (${downlink || '<0.5'} Mbps)`, supported: true };
  }
  if (eff === '2g' || (Number.isFinite(downlink) && downlink >= 0.5 && downlink < 1)) {
    return { quality: '240p', label: `${eff || '2g'} (${downlink.toFixed(1)} Mbps)`, supported: true };
  }
  if (eff === '3g' || (Number.isFinite(downlink) && downlink >= 1 && downlink < 2.5)) {
    return { quality: '360p', label: `${eff || '3g'} (${downlink.toFixed(1)} Mbps)`, supported: true };
  }
  if (Number.isFinite(downlink) && downlink >= 2.5 && downlink < 5) {
    return { quality: '480p', label: `${eff || '4g'} (${downlink.toFixed(1)} Mbps)`, supported: true };
  }
  if (eff === '4g' || (Number.isFinite(downlink) && downlink >= 5)) {
    return {
      quality: '720p',
      label: Number.isFinite(downlink) && downlink > 0 ? `${eff || '4g'} (${downlink.toFixed(1)} Mbps)` : '4g',
      supported: true,
    };
  }
  return { quality: '360p', label: 'Auto', supported: true };
}
