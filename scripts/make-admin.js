import { openDb } from '../src/db.js';

const email = (process.argv[2] || '').trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run make-admin -- you@example.com');
  process.exit(1);
}
const { changes } = openDb().prepare('UPDATE users SET is_admin = 1 WHERE email = ?').run(email);
console.log(changes ? `${email} is now an admin.` : `No account uses ${email}. Sign up in the shop first.`);
process.exit(changes ? 0 : 1);
