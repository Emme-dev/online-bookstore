import { Router } from 'express';
import { plain } from '../db.js';
import { httpError, toId } from '../helpers.js';

const PER_PAGE = 12;
const sorts = {
  title: 'title COLLATE NOCASE',
  'price-low': 'price, title',
  'price-high': 'price DESC, title',
  newest: 'year DESC, title'
};

export function shopRoutes(db) {
  const router = Router();

  router.get('/', (req, res) => {
    const text = (v) => (typeof v === 'string' ? v.trim().slice(0, 100) : '');
    const q = text(req.query.q);
    const category = text(req.query.category);
    const sort = Object.hasOwn(sorts, text(req.query.sort)) ? text(req.query.sort) : 'title';

    const where = ['archived = 0'];
    const args = [];
    if (q) {
      const like = '%' + plain(q).replace(/[\\%_]/g, '\\$&') + '%';
      where.push("(plain(title) LIKE ? ESCAPE '\\' OR plain(author) LIKE ? ESCAPE '\\')");
      args.push(like, like);
    }
    if (category) {
      where.push('category = ?');
      args.push(category);
    }
    const filter = where.join(' AND ');
    const total = db.prepare(`SELECT COUNT(*) AS n FROM books WHERE ${filter}`).get(...args).n;
    const pages = Math.max(1, Math.ceil(total / PER_PAGE));
    const page = Math.min(pages, Math.max(1, Math.trunc(Number(text(req.query.page))) || 1));
    const books = db
      .prepare(`SELECT * FROM books WHERE ${filter} ORDER BY ${sorts[sort]} LIMIT ? OFFSET ?`)
      .all(...args, PER_PAGE, (page - 1) * PER_PAGE);
    const categories = db
      .prepare('SELECT category, COUNT(*) AS n FROM books WHERE archived = 0 GROUP BY category ORDER BY category')
      .all();

    const link = (changes) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries({ q, category, sort, page: 1, ...changes })) {
        if (value && !(key === 'page' && value === 1) && !(key === 'sort' && value === 'title')) params.set(key, value);
      }
      return '/?' + params;
    };
    res.render('home', { title: 'Books', books, categories, q, category, sort, page, pages, total, link });
  });

  router.get('/books/:id', (req, res) => {
    const book = db.prepare('SELECT * FROM books WHERE id = ? AND archived = 0').get(toId(req.params.id));
    if (!book) throw httpError(404, 'We could not find that book.');
    const related = db
      .prepare('SELECT * FROM books WHERE category = ? AND id <> ? AND archived = 0 ORDER BY RANDOM() LIMIT 4')
      .all(book.category, book.id);
    res.render('book', { title: book.title, book, related });
  });

  return router;
}
