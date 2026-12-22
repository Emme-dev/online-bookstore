import { Router } from 'express';
import { getCart } from '../cart.js';
import { httpError, toId } from '../helpers.js';

export const cartCount = (db) => (req, res, next) => {
  res.locals.cartCount = db
    .prepare('SELECT COALESCE(SUM(quantity), 0) AS n FROM cart_items WHERE session_id = ?')
    .get(req.session.id).n;
  next();
};

export function cartRoutes(db) {
  const router = Router();

  router.get('/cart', (req, res) => res.render('cart', { title: 'Your cart', cart: getCart(db, req.session.id) }));

  router.post('/cart/add', (req, res) => {
    const book = db.prepare('SELECT id, title, stock FROM books WHERE id = ? AND archived = 0').get(toId(req.body.book));
    if (!book) throw httpError(404, 'We could not find that book.');
    const inCart = db
      .prepare('SELECT quantity FROM cart_items WHERE session_id = ? AND book_id = ?')
      .get(req.session.id, book.id)?.quantity || 0;
    if (inCart >= book.stock) {
      req.flash(book.stock ? `You already have all ${book.stock} copies of ${book.title}.` : `${book.title} is sold out.`);
    } else {
      db.prepare(`INSERT INTO cart_items (session_id, book_id, quantity) VALUES (?, ?, 1)
                  ON CONFLICT DO UPDATE SET quantity = quantity + 1`).run(req.session.id, book.id);
      req.flash(`${book.title} is in your cart.`);
    }
    res.redirect('/cart');
  });

  // Quantity 0 removes the book.
  router.post('/cart/update', (req, res) => {
    const id = toId(req.body.book);
    const quantity = Number(req.body.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) throw httpError(422, 'Enter a whole number for the quantity.');
    if (quantity === 0) {
      db.prepare('DELETE FROM cart_items WHERE session_id = ? AND book_id = ?').run(req.session.id, id);
    } else {
      const stock = db.prepare('SELECT stock FROM books WHERE id = ?').get(id)?.stock || 0;
      if (quantity > stock) req.flash(`We only have ${stock} of that book.`);
      if (stock) {
        db.prepare('UPDATE cart_items SET quantity = ? WHERE session_id = ? AND book_id = ?')
          .run(Math.min(quantity, stock), req.session.id, id);
      }
    }
    res.redirect('/cart');
  });

  return router;
}
