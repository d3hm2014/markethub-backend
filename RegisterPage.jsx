// routes/auth.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const slugify = require('slugify');

const generateToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '30d' });

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { name, email, password, storeName, storeCategory, phone } = req.body;

  if (!name || !email || !password || !storeName) {
    return res.status(400).json({ error: 'جميع الحقول مطلوبة' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Check email uniqueness
    const existing = await client.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length) return res.status(409).json({ error: 'البريد الإلكتروني مستخدم مسبقاً' });

    // Hash password
    const hashed = await bcrypt.hash(password, 12);

    // Create user
    const userResult = await client.query(
      `INSERT INTO users (name, email, password, phone) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role`,
      [name.trim(), email.toLowerCase().trim(), hashed, phone]
    );
    const user = userResult.rows[0];

    // Generate unique store slug
    let baseSlug = slugify(storeName, { lower: true, strict: true, locale: 'ar' });
    if (!baseSlug) baseSlug = 'store';
    let slug = baseSlug;
    let counter = 1;
    while (true) {
      const existing = await client.query('SELECT id FROM stores WHERE slug = $1', [slug]);
      if (!existing.rows.length) break;
      slug = `${baseSlug}-${counter++}`;
    }

    // Create store
    const storeResult = await client.query(
      `INSERT INTO stores (owner_id, name, slug, category) VALUES ($1, $2, $3, $4) RETURNING *`,
      [user.id, storeName.trim(), slug, storeCategory || 'عام']
    );

    await client.query('COMMIT');

    const token = generateToken(user.id);
    res.status(201).json({
      message: 'تم إنشاء الحساب بنجاح',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      store: storeResult.rows[0]
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Register error:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء إنشاء الحساب' });
  } finally {
    client.release();
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'البريد وكلمة المرور مطلوبان' });

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (!result.rows.length) return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });

    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });

    const store = await pool.query('SELECT * FROM stores WHERE owner_id = $1 LIMIT 1', [user.id]);
    const token = generateToken(user.id);

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar_url: user.avatar_url },
      store: store.rows[0] || null
    });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ في تسجيل الدخول' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  try {
    const store = await pool.query('SELECT * FROM stores WHERE owner_id = $1 LIMIT 1', [req.user.id]);
    res.json({ user: req.user, store: store.rows[0] || null });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في جلب بيانات المستخدم' });
  }
});

// PUT /api/auth/update-password
router.put('/update-password', authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return res.status(400).json({ error: 'الحقول مطلوبة' });
  if (newPassword.length < 8) return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل' });

  try {
    const result = await pool.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
    const match = await bcrypt.compare(currentPassword, result.rows[0].password);
    if (!match) return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة' });

    const hashed = await bcrypt.hash(newPassword, 12);
    await pool.query('UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2', [hashed, req.user.id]);
    res.json({ message: 'تم تغيير كلمة المرور بنجاح' });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ' });
  }
});

module.exports = router;
