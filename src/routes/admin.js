import { Router } from 'express';
import { requireAdmin } from '../auth.js';
import { transaction } from '../db.js';
import { field, httpError, toId } from '../helpers.js';

// Where an order can go next from each status.
const nextSteps = { paid: ['shipped', 'cancelled'], shipped: ['delivered'], delivered: [], cancelled: [] };

function readBook(body) {
  const values = {
    title: field(body.title, 200),
    author: field(body.author, 200),
    category: field(body.category, 40),
    year: field(body.year, 4),
    price: field(body.price, 12),
    stock: field(body.stock, 6),
    description: field(body.description, 2000)
  };
  const errors = [];
  if (!values.title) errors.push('Enter a title.');
  if (!values.author) errors.push('Enter an author.');
  if (!values.category) errors.push('Enter a category.');
  if (values.year && !/^\d{1,4}$/.test(values.year)) errors.push('Enter the year as a number.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(values.price)) errors.push('Enter the price in naira, like 5500.');
  if (!/^\d+$/.test(values.stock)) errors.push('Enter the stock as a whole number.');
  const row = [
    values.title, values.author, values.category, values.year ? Number(values.year) : null,
    Math.round(Number(values.price) * 100), Number(values.stock), values.description
  ];
  return { values, errors, row };
}

export function adminRoutes(db) {
  const router = Router();
  router.use(requireAdmin);

  const categories = () => db.prepare('SELECT DISTINCT category FROM books ORDER BY category').all().map((r) => r.category);
  const findBook = (id) => {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(toId(id));
    if (!book) throw httpError(404, 'We could not find that book.');
    return book;
  };
  const form = (res, status, data) => res.status(status).render('admin/book-form', { categories: categories(), ...data });

  router.get('/', (req, res) => {
    const stats = db.prepare(`
      SELECT COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total END), 0) AS sales,
             COUNT(CASE WHEN status <> 'cancelled' THEN 1 END) AS orders,
             COUNT(CASE WHEN status = 'paid' THEN 1 END) AS to_ship
      FROM orders`).get();
    const orders = db.prepare(`
      SELECT o.*, (SELECT GROUP_CONCAT(quantity || ' × ' || title, ', ') FROM order_items WHERE order_id = o.id) AS books
      FROM orders o ORDER BY status = 'paid' DESC, id DESC LIMIT 100`).all();
    res.render('admin/orders', { title: 'Orders', stats, orders, nextSteps });
  });

  router.post('/orders/:id/status', (req, res) => {
    const id = toId(req.params.id);
    const status = field(req.body.status, 20);
    transaction(db, () => {
      const order = db.prepare('SELECT status FROM orders WHERE id = ?').get(id);
      if (!order) throw httpError(404, 'We could not find that order.');
      if (!nextSteps[order.status].includes(status)) {
        throw httpError(409, `This order is already ${order.status}, so it cannot be changed to that.`);
      }
      db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
      if (status === 'cancelled') {
        db.prepare(`UPDATE books SET stock = stock + i.quantity
                    FROM order_items i WHERE i.book_id = books.id AND i.order_id = ?`).run(id);
      }
    });
    req.flash(`Order ${id} is now ${status}.`);
    res.redirect('/admin');
  });

  router.get('/books', (req, res) => {
    const books = db.prepare('SELECT * FROM books ORDER BY archived, title COLLATE NOCASE').all();
    res.render('admin/books', { title: 'Manage books', books });
  });

  router.get('/books/new', (req, res) =>
    form(res, 200, { title: 'Add a book', action: '/admin/books', errors: [], values: {} }));

  router.post('/books', (req, res) => {
    const { values, errors, row } = readBook(req.body);
    if (errors.length) return form(res, 422, { title: 'Add a book', action: '/admin/books', errors, values });
    db.prepare('INSERT INTO books (title, author, category, year, price, stock, description) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(...row);
    req.flash(`${values.title} was added.`);
    res.redirect('/admin/books');
  });

  router.get('/books/:id', (req, res) => {
    const book = findBook(req.params.id);
    form(res, 200, { title: 'Edit book', action: `/admin/books/${book.id}`, errors: [], values: { ...book, price: book.price / 100 } });
  });

  router.post('/books/:id', (req, res) => {
    const book = findBook(req.params.id);
    const { values, errors, row } = readBook(req.body);
    if (errors.length) return form(res, 422, { title: 'Edit book', action: `/admin/books/${book.id}`, errors, values });
    db.prepare(`UPDATE books SET title = ?, author = ?, category = ?, year = ?, price = ?, stock = ?, description = ?
                WHERE id = ?`).run(...row, book.id);
    req.flash(`${values.title} was saved.`);
    res.redirect('/admin/books');
  });

  // Books are hidden, not deleted, because past orders still point to them.
  router.post('/books/:id/archive', (req, res) => {
    const book = findBook(req.params.id);
    db.prepare('UPDATE books SET archived = 1 - archived WHERE id = ?').run(book.id);
    req.flash(`${book.title} is now ${book.archived ? 'back in the shop' : 'hidden from the shop'}.`);
    res.redirect('/admin/books');
  });

  return router;
}
