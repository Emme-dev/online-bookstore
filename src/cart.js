const DELIVERY = 2500_00;
const FREE_DELIVERY_FROM = 40000_00;

export function getCart(db, sessionId) {
  const items = db.prepare(`
    SELECT b.id, b.title, b.author, b.category, b.price, b.stock, b.archived, c.quantity,
           b.price * c.quantity AS subtotal
    FROM cart_items c JOIN books b ON b.id = c.book_id
    WHERE c.session_id = ? ORDER BY b.title`).all(sessionId);
  for (const item of items) {
    if (item.archived || item.stock === 0) item.problem = 'Sold out. Remove it to continue.';
    else if (item.quantity > item.stock) item.problem = `Only ${item.stock} left. Lower the quantity to continue.`;
  }
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const delivery = !items.length || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY;
  return { items, subtotal, delivery, total: subtotal + delivery, ready: items.length > 0 && !items.some((i) => i.problem) };
}
