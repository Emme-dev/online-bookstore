// title, author, category, first published, price in naira, stock, description
const rows = [
  ['Things Fall Apart', 'Chinua Achebe', 'Fiction', 1958, 5500, 14, 'Okonkwo is a proud wrestler and farmer in Umuofia whose world shifts when missionaries and colonial rule arrive.'],
  ['Half of a Yellow Sun', 'Chimamanda Ngozi Adichie', 'Fiction', 2006, 7800, 9, 'Twin sisters, a professor and a houseboy try to hold their lives together through the Biafran war.'],
  ['Purple Hibiscus', 'Chimamanda Ngozi Adichie', 'Fiction', 2003, 6200, 11, 'Fifteen-year-old Kambili finds a freer way of living when she leaves her strict home for her aunt\'s house in Nsukka.'],
  ['The Palm-Wine Drinkard', 'Amos Tutuola', 'Fiction', 1952, 4800, 6, 'A man travels through a land of spirits and strange creatures to bring back his dead palm-wine tapster.'],
  ['Stay With Me', 'Ayọ̀bámi Adébáyọ̀', 'Fiction', 2017, 6900, 8, 'Yejide and Akin\'s marriage is tested by family pressure, secrets and the wish for a child in 1980s Ilesa.'],
  ['My Sister, the Serial Killer', 'Oyinkan Braithwaite', 'Fiction', 2018, 6500, 3, 'Korede, a Lagos nurse, keeps cleaning up after her younger sister, whose boyfriends keep ending up dead.'],
  ['The Joys of Motherhood', 'Buchi Emecheta', 'Fiction', 1979, 5200, 7, 'Nnu Ego leaves her village for Lagos and gives everything to raising her children in a changing city.'],
  ['Weep Not, Child', 'Ngũgĩ wa Thiong\'o', 'Fiction', 1964, 4900, 5, 'Njoroge dreams of school while the Mau Mau uprising pulls his family apart.'],
  ['Pride and Prejudice', 'Jane Austen', 'Classics', 1813, 3800, 16, 'Elizabeth Bennet and Mr Darcy misjudge each other, then slowly learn better.'],
  ['Frankenstein', 'Mary Shelley', 'Classics', 1818, 3600, 12, 'A young scientist brings a creature to life and refuses to take responsibility for it.'],
  ['Death and the King\'s Horseman', 'Wole Soyinka', 'Classics', 1975, 4700, 4, 'A play set in Oyo, where a colonial officer steps in to stop a ritual he does not understand.'],
  ['Long Walk to Freedom', 'Nelson Mandela', 'Biography', 1994, 9500, 6, 'Mandela\'s own account of his childhood, his politics, twenty-seven years in prison and what came after.'],
  ['Born a Crime', 'Trevor Noah', 'Biography', 2016, 7200, 10, 'Stories from a childhood in South Africa, at a time when his parents\' relationship was against the law.'],
  ['Computer Networking: A Top-Down Approach', 'James Kurose and Keith Ross', 'Technology', 2000, 24500, 5, 'Explains networks from the application layer down to the link, with the web and email as starting points.'],
  ['Designing Data-Intensive Applications', 'Martin Kleppmann', 'Technology', 2017, 28000, 4, 'How databases, replication, streams and distributed systems behave, and what you trade when you choose one.'],
  ['The Pragmatic Programmer', 'Andrew Hunt and David Thomas', 'Technology', 1999, 21000, 7, 'Practical habits for writing software that is easy to change and staying useful throughout a career.'],
  ['Clean Code', 'Robert C. Martin', 'Technology', 2008, 19500, 0, 'Advice and worked examples on naming, functions, tests and keeping code readable.'],
  ['Sapiens', 'Yuval Noah Harari', 'History', 2011, 8900, 9, 'A wide look at how humans went from small bands of foragers to running the planet.']
];

export function seed(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM books').get().n > 0) return 0;
  const add = db.prepare(`INSERT INTO books (title, author, category, year, price, stock, description)
                          VALUES (?, ?, ?, ?, ?, ?, ?)`);
  for (const [title, author, category, year, naira, stock, description] of rows) {
    add.run(title, author, category, year, naira * 100, stock, description);
  }
  return rows.length;
}
