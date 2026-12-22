import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { httpError } from './helpers.js';

const scryptAsync = promisify(scrypt);
const WEEK = 7 * 24 * 60 * 60 * 1000;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function checkPassword(password, stored) {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
  return timingSafeEqual(key, await scryptAsync(password, salt, 64));
}

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [key, value] = part.trim().split('=');
    if (key === name) return value;
  }
}

// Only a hash of the session token is stored, so a leaked database cannot be used to log in.
export function sessions(db) {
  const find = db.prepare(`
    SELECT s.id, s.csrf, s.user_id, s.flash, u.name, u.email, u.is_admin
    FROM sessions s LEFT JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`);

  const setCookie = (res, token) =>
    res.cookie('sid', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: WEEK
    });

  return (req, res, next) => {
    const token = readCookie(req, 'sid');
    let session = token && find.get(hashToken(token), Date.now());
    if (!session) {
      const fresh = randomBytes(32).toString('hex');
      db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
      db.prepare('INSERT INTO sessions (token_hash, csrf, expires_at) VALUES (?, ?, ?)')
        .run(hashToken(fresh), randomBytes(24).toString('hex'), Date.now() + WEEK);
      session = find.get(hashToken(fresh), Date.now());
      setCookie(res, fresh);
    }

    req.session = session;
    req.user = session.user_id
      ? { id: session.user_id, name: session.name, email: session.email, isAdmin: session.is_admin === 1 }
      : null;

    // A new token on login stops an old session id from being reused.
    req.logIn = (userId) => {
      const fresh = randomBytes(32).toString('hex');
      db.prepare('UPDATE sessions SET token_hash = ?, csrf = ?, user_id = ?, expires_at = ? WHERE id = ?')
        .run(hashToken(fresh), randomBytes(24).toString('hex'), userId, Date.now() + WEEK, session.id);
      setCookie(res, fresh);
    };
    req.logOut = () => {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(session.id);
      res.clearCookie('sid');
    };
    req.flash = (message) => db.prepare('UPDATE sessions SET flash = ? WHERE id = ?').run(message, session.id);

    if (req.method === 'GET' && session.flash) {
      res.locals.flash = session.flash;
      db.prepare('UPDATE sessions SET flash = NULL WHERE id = ?').run(session.id);
    }
    res.locals.user = req.user;
    res.locals.csrf = session.csrf;
    next();
  };
}

export function checkCsrf(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  if (req.body?.csrf !== req.session.csrf) {
    throw httpError(403, 'This page went out of date. Go back, refresh it and try again.');
  }
  next();
}

export function requireLogin(req, res, next) {
  if (req.user) return next();
  res.redirect('/login?next=' + encodeURIComponent(req.method === 'GET' ? req.originalUrl : '/'));
}

export function requireAdmin(req, res, next) {
  if (!req.user) return requireLogin(req, res, next);
  if (!req.user.isAdmin) throw httpError(404, 'We could not find that page.');
  next();
}

// Slows down password guessing: 8 wrong tries per address and email in 15 minutes.
export function loginLimiter(limit = 8, windowMs = 15 * 60 * 1000) {
  const tries = new Map();
  return {
    blocked(key) {
      const entry = tries.get(key);
      if (entry && entry.until <= Date.now()) tries.delete(key);
      return (tries.get(key)?.count || 0) >= limit;
    },
    fail(key) {
      for (const [k, entry] of tries) if (entry.until <= Date.now()) tries.delete(k);
      const entry = tries.get(key) || { count: 0, until: Date.now() + windowMs };
      entry.count++;
      tries.set(key, entry);
    },
    clear: (key) => tries.delete(key)
  };
}
