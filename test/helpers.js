import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seed } from '../src/seed-data.js';

export async function startShop(t) {
  const db = openDb(':memory:');
  seed(db);
  const server = createApp(db).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://localhost:${server.address().port}`;
  return { db, visitor: () => new Visitor(base) };
}

// Acts like a browser: keeps cookies and sends the form token.
class Visitor {
  cookie = '';
  constructor(base) { this.base = base; }

  async request(path, options = {}) {
    const res = await fetch(this.base + path, {
      redirect: 'manual', ...options, headers: { ...options.headers, cookie: this.cookie }
    });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    return { status: res.status, location: res.headers.get('location'), body: await res.text() };
  }
  get(path) { return this.request(path); }

  async post(path, data = {}) {
    const page = await this.get('/login').then((r) => (r.status === 200 ? r : this.get('/')));
    const csrf = page.body.match(/name="csrf" value="(\w+)"/)[1];
    return this.request(path, { method: 'POST', body: new URLSearchParams({ csrf, ...data }) });
  }
  register(email = 'ada@example.com') {
    return this.post('/register', { name: 'Ada', email, password: 'correct horse' });
  }
}
