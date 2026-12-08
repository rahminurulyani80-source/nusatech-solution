require('dotenv').config();
const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const helmet = require('helmet');
const path = require('node:path');
const rateLimit = require('express-rate-limit');
const db = require('./db');

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
  throw new Error('SESSION_SECRET wajib diisi minimal 32 karakter. Lihat .env.example.');
}

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '256kb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));
app.use(session({
  store: new SQLiteStore({ db: 'sessions.sqlite', dir: path.resolve('./data') }),
  name: 'lpk.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: Number(process.env.SESSION_MAX_AGE_MS || 28800000)
  }
}));

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });
app.use('/api/auth/login', loginLimiter);
app.use('/api', require('./routes'));

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'ujian-online-lpk' }));
app.use(express.static(path.resolve(__dirname, '../public')));
app.get('*', (_req, res) => res.sendFile(path.resolve(__dirname, '../public/index.html')));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Ujian Online LPK listening on port ${port}`);
});
