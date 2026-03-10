// routes/coupons.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate } = require('../middleware/auth');

// GET /api/coupons/:storeId - Get store coupons
router.get('/:storeId', authenticate, async (req, res) => {
  try {
    const store = await pool.query('SELECT id FROM stores WHERE id = $1 AND owner_id = $2', [req.params.storeId, req.user.id]);
    if (!store.rows.length) return res.status(403).json({ error: 'ليس لديك صلاحية' });

    const result = await pool.query('SELECT * FROM coupons WHERE store_id = $1 ORDER BY created_at DESC', [req.params.storeId]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'خطأ في جلب الكوبونات' });
  }
});

// POST /api/coupons/:storeId - Create coupon
router.post('/:storeId', authenticate, async (req, res) => {
  try {
    const store = await pool.query('SELECT id FROM stores WHERE id = $1 AND owner_id = $2', [req.params.storeId, req.user.id]);
    if (!store.rows.length) return res.status(403).json({ error: 'ليس لديك صلاحية' });

    const { code, type, value, minOrder, maxUses, expiresAt } = req.body;
    if (!code || !value) return res.status(400).json({ error: 'الكود والقيمة مطلوبان' });

    const result = await pool.query(
      `INSERT INTO coupons (store_id, code, type, value, min_order, max_uses, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [req.params.storeId, code.toUpperCase(), type || 'percentage', parseFloat(value), parseFloat(minOrder) || 0, maxUses || null, expiresAt || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'هذا الكوبون موجود مسبقاً' });
    res.status(500).json({ error: 'خطأ في إنشاء الكوبون' });
  }
});

// DELETE /api/coupons/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `DELETE FROM coupons c USING stores s WHERE c.store_id = s.id AND c.id = $1 AND s.owner_id = $2 RETURNING c.id`,
      [req.params.id, req.user.id]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'الكوبون غير موجود' });
    res.json({ message: 'تم حذف الكوبون' });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في حذف الكوبون' });
  }
});

// POST /api/coupons/validate - Validate coupon (public, from storefront)
router.post('/validate', async (req, res) => {
  const { storeId, code, orderTotal } = req.body;
  if (!storeId || !code) return res.status(400).json({ error: 'بيانات ناقصة' });

  try {
    const result = await pool.query(
      `SELECT * FROM coupons WHERE store_id = $1 AND code = $2 AND is_active = true AND (expires_at IS NULL OR expires_at > NOW()) AND (max_uses IS NULL OR used_count < max_uses)`,
      [storeId, code.toUpperCase()]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'الكوبون غير صالح أو منتهي الصلاحية' });

    const coupon = result.rows[0];
    if (orderTotal && parseFloat(orderTotal) < coupon.min_order) {
      return res.status(400).json({ error: `الحد الأدنى للطلب هو ${coupon.min_order} ر.س` });
    }

    const discount = coupon.type === 'percentage'
      ? (orderTotal ? parseFloat(orderTotal) * (coupon.value / 100) : null)
      : coupon.value;

    res.json({ valid: true, coupon: { id: coupon.id, code: coupon.code, type: coupon.type, value: coupon.value }, discount });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في التحقق من الكوبون' });
  }
});

module.exports = router;
