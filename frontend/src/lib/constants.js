export const SITE_HEADER_TAMIL = 'நான் பெற்ற இன்பம் பெறுக இவ்வையகம்';

// Hidden wait duration (10 seconds) — never shown as a countdown in UI
export const HIDDEN_WAIT_MS = 10 * 1000;

export const PHONE_REGEX = /^[6-9][0-9]{9}$/;

export const EXAMS = [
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

export const MATERIAL_SLOTS = [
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

export function createEmptyConfig() {
  return {
    videoUrl: '',
    videoName: '',
    instagramUrl: '',
    youtubeUrl: '',
    telegramUrl: '',
    supportUrl: '',
    exams: {
      'tnusrb-pc': { commentUrl: '', likeUrl: '' },
      'tnusrb-si': { commentUrl: '', likeUrl: '' },
      tnpsc: { commentUrl: '', likeUrl: '' },
    },
    materials: {
      'tnusrb-pc': {
        schoolBookUrl: '',
        schoolBookName: '',
        daySheetUrl: '',
        daySheetName: '',
        extraMaterialUrl: '',
        extraMaterialName: '',
      },
      'tnusrb-si': {
        schoolBookUrl: '',
        schoolBookName: '',
        daySheetUrl: '',
        daySheetName: '',
        extraMaterialUrl: '',
        extraMaterialName: '',
      },
      tnpsc: {
        schoolBookUrl: '',
        schoolBookName: '',
        daySheetUrl: '',
        daySheetName: '',
        extraMaterialUrl: '',
        extraMaterialName: '',
      },
    },
  };
}

export function normalizeConfig(raw) {
  const base = createEmptyConfig();
  if (!raw || typeof raw !== 'object') return base;

  return {
    videoUrl: raw.videoUrl || '',
    videoName: raw.videoName || '',
    instagramUrl: raw.instagramUrl || '',
    youtubeUrl: raw.youtubeUrl || '',
    telegramUrl: raw.telegramUrl || '',
    supportUrl: raw.supportUrl || '',
    exams: {
      'tnusrb-pc': { ...base.exams['tnusrb-pc'], ...(raw.exams?.['tnusrb-pc'] || {}) },
      'tnusrb-si': { ...base.exams['tnusrb-si'], ...(raw.exams?.['tnusrb-si'] || {}) },
      tnpsc: { ...base.exams.tnpsc, ...(raw.exams?.tnpsc || {}) },
    },
    materials: {
      'tnusrb-pc': { ...base.materials['tnusrb-pc'], ...(raw.materials?.['tnusrb-pc'] || {}) },
      'tnusrb-si': { ...base.materials['tnusrb-si'], ...(raw.materials?.['tnusrb-si'] || {}) },
      tnpsc: { ...base.materials.tnpsc, ...(raw.materials?.tnpsc || {}) },
    },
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
