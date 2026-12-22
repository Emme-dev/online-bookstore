# Ìwé Books

A small online bookstore. You can search and filter books, fill a cart, place an order with a test payment, and look back at past orders. Admins can manage books, stock and orders.

![The shop's home page](docs/home.png)

## Run it

You need Node.js 22.13 or newer. The database is a SQLite file, so there is nothing else to install.

```bash
npm install
npm run seed
npm start
```

Open http://localhost:3000.

If port 3000 is already in use, pick another one:

```bash
# Windows PowerShell
$env:PORT=4000; npm start

# Mac, Linux or Git Bash
PORT=4000 npm start
```

To use the admin page, create an account in the shop, then run:

```bash
npm run make-admin -- you@example.com
```

Run the tests with `npm test`.

## How it works

- **Express** handles the pages and **EJS** builds the HTML on the server. There is no frontend framework.
- **SQLite** stores everything, through the module built into Node.
- Prices are whole numbers in kobo, so totals have no rounding errors.
- Checkout reads the cart, takes the stock and saves the order in one transaction, so the last copy can only be sold once.
- Orders keep their own copy of each title and price, so they stay correct when a book is edited.
- Passwords are hashed with scrypt, session tokens are hashed in the database, and every form has a CSRF token.

## Settings

| Variable | Default | Use |
|---|---|---|
| `PORT` | `3000` | Port to listen on |
| `DB_FILE` | `data/bookstore.db` | Where the database lives |
| `NODE_ENV` | | Set to `production` behind HTTPS so cookies are marked secure |

## Limits

Payments are simulated and no card details are collected. There are no emails or password resets yet.

The idea came from a list of 99 project ideas. The code was written from scratch.
