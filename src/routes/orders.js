import { Router } from 'express';
import { requireLogin } from '../auth.js';
import { getCart } from '../cart.js';
import { transaction } from '../db.js';
import { field, httpError, toId } from '../helpers.js';
import { states } from '../states.js';

export function orderRoutes(db) {
  const router = Router();

  router.get('/checkout', requireLogin, (req, res) => {
    const cart = getCart(db, req.session.id);
    if (!cart.ready) return res.redirect('/cart');
    res.render('checkout', { title: 'Checkout', cart, states, errors: [], values: { full_name: req.user.name } });
  });

  router.post('/checkout', requireLogin, (req, res) => {
    const values = {
      full_name: field(req.body.full_name, 100),
      phone: field(req.body.phone, 20),
      address: field(req.body.address, 300),
      state: field(req.body.state, 30)
    };
    const errors = [];
    if (!values.full_name) errors.push('Enter the name of the person receiving the books.');
    if (!/^(\+234|0)[789]\d{9}$/.test(values.phone.replace(/[\s-]/g, ''))) errors.push('Enter a Nigerian mobile number, like 0803 123 4567.');
    if (values.address.length < 8) errors.push('Enter the full delivery address.');
    if (!states.includes(values.state)) errors.push('Choose a state.');

    const show = (status, cart) =>
      res.status(status).render('checkout', { title: 'Checkout', cart, states, errors, values });
    if (errors.length) {
      const cart = getCart(db, req.session.id);
      return cart.ready ? show(422, cart) : res.redirect('/cart');
    }

    // Reading the cart, taking stock and saving the order happen together,
    // so two people can never buy the same last copy.
    const result = transaction(db, () => {
      const cart = getCart(db, req.session.id);
      if (!cart.ready) return { redirect: '/cart' };
      if (String(cart.total) !== req.body.total) {
        errors.push('The total changed since you opened this page. Check it and pay again.');
        return { status: 409, cart };
      }
      if (req.body.test_payment !== 'approve') {
        errors.push('The test payment was declined. You have not been charged and your cart is still here.');
        return { status: 402, cart };
      }
      const id = db.prepare(`INSERT INTO orders (user_id, full_name, phone, address, state, delivery, total)
                             VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(req.user.id, values.full_name, values.phone, values.address, values.state, cart.delivery, cart.total)
        .lastInsertRowid;
      for (const item of cart.items) {
        db.prepare('UPDATE books SET stock = stock - ? WHERE id = ?').run(item.quantity, item.id);
        db.prepare('INSERT INTO order_items (order_id, book_id, title, price, quantity) VALUES (?, ?, ?, ?, ?)')
          .run(id, item.id, item.title, item.price, item.quantity);
      }
      db.prepare('DELETE FROM cart_items WHERE session_id = ?').run(req.session.id);
      return { redirect: `/orders/${id}`, placed: true };
    });

    if (result.placed) req.flash('Thank you. Your order is in.');
    if (result.redirect) return res.redirect(result.redirect);
    show(result.status, result.cart);
  });

  router.get('/orders', requireLogin, (req, res) => {
    const orders = db.prepare(`
      SELECT o.*, (SELECT SUM(quantity) FROM order_items WHERE order_id = o.id) AS books
      FROM orders o WHERE user_id = ? ORDER BY id DESC`).all(req.user.id);
    res.render('orders', { title: 'My orders', orders });
  });

  router.get('/orders/:id', requireLogin, (req, res) => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(toId(req.params.id), req.user.id);
    if (!order) throw httpError(404, 'We could not find that order.');
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY title').all(order.id);
    res.render('order', { title: `Order ${order.id}`, order, items });
  });

  return router;
}
