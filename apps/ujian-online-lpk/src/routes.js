const express = require('express');
const bcrypt = require('bcrypt');
const db = require('./db');
const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'Silakan login.' });
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.session.user || !roles.includes(req.session.user.role)) {
      return res.status(403).json({ error: 'Akses tidak diizinkan.' });
    }
    next();
  };
}
function audit(req, action, entityType, entityId = null, metadata = {}) {
  db.prepare(`INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,metadata_json,ip_address)
    VALUES(?,?,?,?,?,?)`).run(req.session.user?.id || null, action, entityType, entityId,
      JSON.stringify(metadata), req.ip);
}

router.get('/auth/me', (req, res) => res.json({ user: req.session.user || null }));
router.post('/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password || email.length > 254 || password.length > 200) {
    return res.status(400).json({ error: 'Email dan password wajib diisi.' });
  }
  const user = db.prepare('SELECT id,name,email,password_hash,role,is_active FROM users WHERE email=?').get(email);
  if (!user || !user.is_active || !bcrypt.compareSync(password, user.password_hash)) {
    audit(req, 'auth.login_failed', 'user', user?.id || null);
    return res.status(401).json({ error: 'Email atau password tidak sesuai.' });
  }
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ error: 'Tidak dapat membuat sesi.' });
    req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    audit(req, 'auth.login', 'user', user.id);
    res.json({ user: req.session.user });
  });
});
router.post('/auth/logout', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  audit(req, 'auth.logout', 'user', userId);
  req.session.destroy(() => res.json({ success: true }));
});

router.get('/dashboard', requireAuth, (req, res) => {
  const role = req.session.user.role;
  if (role === 'student') {
    const available = db.prepare(`SELECT COUNT(*) AS total FROM exams e
      WHERE e.status='published' AND (e.starts_at IS NULL OR e.starts_at <= datetime('now'))
      AND (e.ends_at IS NULL OR e.ends_at >= datetime('now'))`).get().total;
    const attempts = db.prepare('SELECT COUNT(*) AS total FROM exam_attempts WHERE student_id=?').get(req.session.user.id).total;
    return res.json({ role, availableExams: available, attempts });
  }
  res.json({
    role,
    students: db.prepare("SELECT COUNT(*) AS total FROM users WHERE role='student' AND is_active=1").get().total,
    questions: db.prepare('SELECT COUNT(*) AS total FROM questions WHERE is_active=1').get().total,
    exams: db.prepare("SELECT COUNT(*) AS total FROM exams WHERE status='published'").get().total
  });
});

router.get('/subjects', requireAuth, (_req, res) => {
  res.json({ items: db.prepare('SELECT id,name,description FROM subjects ORDER BY name').all() });
});
router.post('/subjects', requireRole('admin','teacher'), (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name || name.length > 150) return res.status(400).json({ error: 'Nama mata pelajaran wajib diisi (maks. 150 karakter).' });
  const result = db.prepare('INSERT INTO subjects(name,description) VALUES(?,?)')
    .run(name, String(req.body.description || '').slice(0,2000));
  audit(req, 'subject.create', 'subject', result.lastInsertRowid);
  res.status(201).json({ id: result.lastInsertRowid, name });
});

router.get('/questions', requireRole('admin','teacher'), (_req, res) => {
  const items = db.prepare(`SELECT q.id,q.subject_id,q.type,q.prompt,q.difficulty,q.points,q.is_active,
    (SELECT COUNT(*) FROM question_options o WHERE o.question_id=q.id) AS option_count
    FROM questions q ORDER BY q.created_at DESC LIMIT 200`).all();
  res.json({ items });
});
router.post('/questions', requireRole('admin','teacher'), (req, res) => {
  const { subjectId, type, prompt, options } = req.body;
  const allowed = ['multiple_choice','true_false','essay'];
  if (!Number.isInteger(Number(subjectId)) || !allowed.includes(type) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 10000) {
    return res.status(400).json({ error: 'Data soal tidak valid.' });
  }
  const subject = db.prepare('SELECT id FROM subjects WHERE id=?').get(Number(subjectId));
  if (!subject) return res.status(400).json({ error: 'Mata pelajaran tidak ditemukan.' });
  if (type !== 'essay' && (!Array.isArray(options) || options.length < 2 || options.length > 10 || options.filter(o => o && o.isCorrect === true).length !== 1)) {
    return res.status(400).json({ error: 'Soal objektif memerlukan 2-10 opsi dan tepat satu jawaban benar.' });
  }
  const create = db.transaction(() => {
    const q = db.prepare(`INSERT INTO questions(subject_id,type,prompt,difficulty,points,created_by)
      VALUES(?,?,?,?,?,?)`).run(Number(subjectId), type, prompt.trim(),
        ['easy','medium','hard'].includes(req.body.difficulty) ? req.body.difficulty : 'medium',
        Math.min(100, Math.max(0.1, Number(req.body.points) || 1)), req.session.user.id);
    if (type !== 'essay') {
      const insert = db.prepare('INSERT INTO question_options(question_id,option_text,is_correct,position) VALUES(?,?,?,?)');
      options.forEach((o, i) => insert.run(q.lastInsertRowid, String(o.text || '').trim().slice(0,2000), o.isCorrect ? 1 : 0, i));
    }
    return q.lastInsertRowid;
  });
  const id = create();
  audit(req, 'question.create', 'question', id);
  res.status(201).json({ id });
});

router.get('/institution', requireRole('admin'), (_req, res) => {
  const settings = db.prepare('SELECT institution_name,official_address,public_https_url,logo_path,signatory_name,signatory_title,signature_path FROM institution_settings WHERE id=1').get();
  res.json({ settings });
});

module.exports = router;
