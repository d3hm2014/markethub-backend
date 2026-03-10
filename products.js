// middleware/auth.js
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');

// Verify JWT token
const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'غير مصرح - يرجى تسجيل الدخول' });
    }
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const result = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [decoded.userId]);
    if (!result.rows.length) return res.status(401).json({ error: 'المستخدم غير موجود' });
    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') return res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً' });
    return res.status(401).json({ error: 'رمز مصادقة غير صالح' });
  }
};

// Optional auth (doesn't block if no token)
const optionalAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      const token = header.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const result = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [decoded.userId]);
      if (result.rows.length) req.user = result.rows[0];
    }
  } catch {}
  next();
};

// Check store ownership
const ownStore = async (req, res, next) => {
  try {
    const storeId = req.params.storeId || req.body.storeId;
    const result = await pool.query('SELECT * FROM stores WHERE id = $1 AND owner_id = $2', [storeId, req.user.id]);
    if (!result.rows.length) return res.status(403).json({ error: 'ليس لديك صلاحية للوصول لهذا المتجر' });
    req.store = result.rows[0];
    next();
  } catch (err) {
    res.status(500).json({ error: 'خطأ في التحقق من صلاحيات المتجر' });
  }
};

// Admin only
const isAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'هذا الإجراء يتطلب صلاحيات المشرف' });
  next();
};

module.exports = { authenticate, optionalAuth, ownStore, isAdmin };
