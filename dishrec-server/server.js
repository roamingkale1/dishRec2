// server.js
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());          // allow your RN app to call this API
app.use(express.json());  // parse JSON request bodies

// ----- SQLite setup (creates users.db if it doesn't exist)
const db = new Database('users.db'); // file lives next to server.js
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    username TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL
  );
`);

// Helpers
const getUser = db.prepare('SELECT username, password_hash FROM users WHERE username = ?');
const insertUser = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');

// Healthcheck / debug routes
app.get('/', (req, res) => res.send('Auth server is up'));
app.get('/users', (req, res) => {
  // Debug-only: list usernames (no hashes)
  const rows = db.prepare('SELECT username FROM users ORDER BY username').all();
  res.json({ users: rows.map(r => r.username) });
});

// Register: body = { username, password_hash }
app.post('/register', (req, res) => {
  try {
    const { username, password_hash } = req.body || {};
    if (!username || !password_hash) {
      return res.status(400).json({ error: 'username and password_hash required' });
    }
    const existing = getUser.get(username);
    if (existing) return res.status(409).json({ error: 'username already exists' });

    insertUser.run(username, password_hash);
    return res.status(201).json({ ok: true, username });
  } catch (e) {
    console.error('REGISTER error:', e);
    return res.status(500).json({ error: 'server error' });
  }
});

// Login: body = { username, password_hash }
app.post('/login', (req, res) => {
  try {
    const { username, password_hash } = req.body || {};
    if (!username || !password_hash) {
      return res.status(400).json({ error: 'username and password_hash required' });
    }
    const row = getUser.get(username);
    if (!row) return res.status(404).json({ error: 'user not found' });
    if (row.password_hash !== password_hash) {
      return res.status(401).json({ error: 'invalid password' });
    }
    return res.json({ ok: true, username: row.username });
  } catch (e) {
    console.error('LOGIN error:', e);
    return res.status(500).json({ error: 'server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Auth API listening on http://localhost:${PORT}`);
  console.log('DB file:', require('path').resolve('users.db'));
});
