import crypto from 'crypto';

const COOKIE_NAME = 'study_unlock_vid';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function attachVisitorSession(req, res, next) {
  let visitorId = req.cookies?.[COOKIE_NAME];

  if (!visitorId || typeof visitorId !== 'string' || !UUID_REGEX.test(visitorId)) {
    visitorId = crypto.randomUUID();
    res.cookie(COOKIE_NAME, visitorId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24 * 365, // 1 year
      path: '/',
    });
    req.isNewVisitorCookie = true;
  } else {
    req.isNewVisitorCookie = false;
  }

  req.visitorId = visitorId;
  next();
}
