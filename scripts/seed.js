import { openDb } from '../src/db.js';
import { seed } from '../src/seed-data.js';

const added = seed(openDb());
console.log(added ? `Added ${added} books.` : 'The shop already has books, so nothing was added.');
