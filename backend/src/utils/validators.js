export function isValidOptionalHttpUrl(value) {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidOptionalGoogleDriveUrl(value) {
  if (value === undefined || value === null || value === '') return true;
  if (!isValidOptionalHttpUrl(value)) return false;
  try {
    const parsed = new URL(value.trim());
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'drive.google.com' ||
      host === 'docs.google.com' ||
      host.endsWith('.google.com')
    );
  } catch {
    return false;
  }
}

export function sanitizeUrl(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

export function slugifyKey(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function getWaitSeconds(taskWaitSeconds) {
  const envVal = Number(process.env.TASK_WAIT_SECONDS);
  if (Number.isFinite(taskWaitSeconds) && taskWaitSeconds >= 5 && taskWaitSeconds <= 120) {
    return taskWaitSeconds;
  }
  if (Number.isFinite(envVal) && envVal >= 5 && envVal <= 120) {
    return envVal;
  }
  return 15;
}
