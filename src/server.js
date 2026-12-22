import { createApp } from './app.js';
import { openDb } from './db.js';

const port = process.env.PORT || 3000;
createApp(openDb()).listen(port, () => console.log(`Bookstore running on http://localhost:${port}`));
