export const naira = (kobo) =>
  '₦' + (kobo / 100).toLocaleString('en-NG', { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 });

// Covers are drawn from the book's id and category, so no image files are needed.
const covers = {
  Fiction: ['#24338c', '#b9c6ff'],
  Classics: ['#7a2440', '#f6bccb'],
  Biography: ['#0f5a55', '#a5e3d5'],
  Technology: ['#1c2230', '#f4b942'],
  History: ['#8a4312', '#ffd2a3']
};
const patterns = [
  '<circle cx="20" cy="20" r="14"/><circle cx="20" cy="20" r="8"/><circle cx="20" cy="20" r="2"/>',
  '<path d="M20 3 37 20 20 37 3 20Z"/><path d="M20 12 28 20 20 28 12 20Z"/>',
  '<path d="M0 10q10-10 20 0t20 0M0 20q10-10 20 0t20 0M0 30q10-10 20 0t20 0M0 40q10-10 20 0t20 0"/>',
  '<path d="M4 4h32v32H4zM4 4l32 32M36 4 4 36"/><circle cx="20" cy="20" r="5"/>',
  '<path d="M20 4v32M4 20h32M9 9l22 22M31 9 9 31"/><circle cx="20" cy="20" r="16"/>'
];

export function coverArt(book) {
  const [ground, line] = covers[book.category] || ['#3b3f4c', '#dfe3ee'];
  const id = `p${book.id}`;
  return `<svg aria-hidden="true" width="100%" height="100%"><defs><pattern id="${id}" width="40" height="40" patternUnits="userSpaceOnUse"><g fill="none" stroke="${line}" stroke-width="1.6">${patterns[book.id % patterns.length]}</g></pattern></defs><rect width="100%" height="100%" fill="${ground}"/><rect width="100%" height="100%" fill="url(#${id})"/></svg>`;
}

export function httpError(status, message) {
  return Object.assign(new Error(message), { status, expose: true });
}

export function toId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw httpError(404, 'We could not find that page.');
  return id;
}

export const field = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export const showDate = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
