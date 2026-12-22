import { Router } from 'express';
import { checkPassword, hashPassword, loginLimiter } from '../auth.js';
import { field } from '../helpers.js';

// Only allow paths on this site, so a login link cannot send people elsewhere.
function safeNext(value) {
  const next = field(value, 300);
  try {
    const url = new URL(next, 'http://shop.local');
    if (next.startsWith('/') && url.origin === 'http://shop.local' && !url.pathname.startsWith('//')) return url.pathname + url.search;
  } catch {}
  return '/';
}

export function accountRoutes(db) {
  const router = Router();
  const limiter = loginLimiter();
  const decoy = hashPassword('not a real account');

  router.get('/register', (req, res) => {
    if (req.user) return res.redirect('/');
    res.render('register', { title: 'Create an account', errors: [], values: {}, next: safeNext(req.query.next) });
  });

  router.post('/register', async (req, res) => {
    const name = field(req.body.name, 80);
    const email = field(req.body.email, 200).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const next = safeNext(req.body.next);

    const errors = [];
    if (!name) errors.push('Enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Enter a valid email address.');
    if (password.length < 8 || password.length > 200) errors.push('Use a password of at least 8 characters.');
    const taken = () => db.prepare('SELECT 1 FROM users WHERE email = ?').get(email);
    const hash = errors.length ? null : await hashPassword(password);
    if (!errors.length && taken()) errors.push('That email already has an account. Log in instead.');
    if (errors.length) {
      return res.status(422).render('register', { title: 'Create an account', errors, values: { name, email }, next });
    }

    const { lastInsertRowid } = db
      .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
      .run(name, email, hash);
    req.logIn(lastInsertRowid);
    req.flash(`Welcome, ${name}.`);
    res.redirect(next);
  });

  router.get('/login', (req, res) => {
    if (req.user) return res.redirect('/');
    res.render('login', { title: 'Log in', errors: [], values: {}, next: safeNext(req.query.next) });
  });

  router.post('/login', async (req, res) => {
    const email = field(req.body.email, 200).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password.slice(0, 200) : '';
    const next = safeNext(req.body.next);
    const fail = (status, message) =>
      res.status(status).render('login', { title: 'Log in', errors: [message], values: { email }, next });

    const key = `${req.ip}|${email}`;
    if (limiter.blocked(key)) return fail(429, 'Too many tries. Wait 15 minutes, then try again.');

    const user = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email);
    // Check a decoy when the email is unknown so both cases take the same time.
    const ok = await checkPassword(password, user ? user.password_hash : await decoy);
    if (!user || !ok) {
      limiter.fail(key);
      return fail(401, 'That email and password do not match.');
    }
    limiter.clear(key);
    req.logIn(user.id);
    res.redirect(next);
  });

  router.post('/logout', (req, res) => {
    req.logOut();
    res.redirect('/');
  });

  return router;
}
