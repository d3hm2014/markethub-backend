// routes/products.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { upload, processProductImages } = require('../middleware/upload');
const slugify = require('slugify');

// GET /api/products?storeId=xxx - Get store products (public)
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { storeId, storeSlug, page = 1, limit = 20, category, search, sort = 'newest', featured } = req.query;
    let sid = storeId;

    if (!sid && storeSlug) {
      const s = await pool.query('SELECT id FROM stores WHERE slug = $1', [storeSlug]);
      if (!s.rows.length) return res.status(404).json({ error: 'المتجر غير موجود' });
      sid = s.rows[0].id;
    }
    if (!sid) return res.status(400).json({ error: 'معرف المتجر مطلوب' });

    const offset = (page - 1) * limit;
    let query = `SELECT p.*, COALESCE(AVG(r.rating), 0) as avg_rating, COUNT(DISTINCT r.id) as review_count
      FROM products p LEFT JOIN reviews r ON r.product_id = p.id
      WHERE p.store_id = $1 AND p.is_active = true`;
    const params = [sid];

    if (category) { params.push(category); query += ` AND p.category = $${params.length}`; }
    if (search) { params.push(`%${search}%`); query += ` AND (p.name ILIKE $${params.length} OR p.description ILIKE $${params.length})`; }
    if (featured === 'true') query += ` AND p.is_featured = true`;

    query += ` GROUP BY p.id`;
    const sortMap = { newest: 'p.created_at DESC', oldest: 'p.created_at ASC', price_asc: 'p.price ASC', price_desc: 'p.price DESC', popular: 'p.total_sold DESC' };
    query += ` ORDER BY ${sortMap[sort] || 'p.created_at DESC'} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const [products, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(`SELECT COUNT(*) FROM products WHERE store_id = $1 AND is_active = true`, [sid])
    ]);

    res.json({ products: products.rows, total: parseInt(countResult.rows[0].count), page: parseInt(page) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'خطأ في جلب المنتجات' });
  }
});

// GET /api/products/:id - Single product
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*, s.name as store_name, s.slug as store_slug, s.color as store_color,
        COALESCE(AVG(r.rating), 0) as avg_rating, COUNT(DISTINCT r.id) as review_count
      FROM products p
      JOIN stores s ON s.id = p.store_id
      LEFT JOIN reviews r ON r.product_id = p.id AND r.is_approved = true
      WHERE p.id = $1 AND p.is_active = true
      GROUP BY p.id, s.name, s.slug, s.color
    `, [req.params.id]);

    if (!result.rows.length) return res.status(404).json({ error: 'المنتج غير موجود' });
    const product = result.rows[0];

    // Fetch reviews
    const reviews = await pool.query(
      `SELECT * FROM reviews WHERE product_id = $1 AND is_approved = true ORDER BY created_at DESC LIMIT 10`,
      [product.id]
    );

    // Track view
    await pool.query('UPDATE products SET views = views + 1 WHERE id = $1', [product.id]);
    await pool.query(
      `INSERT INTO analytics (store_id, event_type, product_id) VALUES ($1, 'product_view', $2)`,
      [product.store_id, product.id]
    ).catch(() => {});

    res.json({ ...product, reviews: reviews.rows });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في جلب المنتج' });
  }
});

// POST /api/products - Create product
router.post('/', authenticate, upload.array('images', 6), processProductImages, async (req, res) => {
  try {
    const store = await pool.query('SELECT id FROM stores WHERE owner_id = $1', [req.user.id]);
    if (!store.rows.length) return res.status(404).json({ error: 'المتجر غير موجود' });
    const storeId = store.rows[0].id;

    const { name, description, price, comparePrice, costPrice, stock, sku, category, tags, trackInventory } = req.body;
    if (!name || !price) return res.status(400).json({ error: 'اسم المنتج والسعر مطلوبان' });

    // Generate unique slug
    let baseSlug = slugify(name, { lower: true, strict: true });
    if (!baseSlug) baseSlug = 'product';
    let slug = baseSlug;
    let counter = 1;
    while (true) {
      const ex = await pool.query('SELECT id FROM products WHERE store_id = $1 AND slug = $2', [storeId, slug]);
      if (!ex.rows.length) break;
      slug = `${baseSlug}-${counter++}`;
    }

    const images = req.uploadedImages || [];
    const thumbnail = images[0] || null;
    const parsedTags = tags ? (Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim())) : [];

    const result = await pool.query(`
      INSERT INTO products (store_id, name, slug, description, price, compare_price, cost_price, stock, sku, category, tags, images, thumbnail, track_inventory)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *
    `, [storeId, name.trim(), slug, description, parseFloat(price), comparePrice ? parseFloat(comparePrice) : null,
        costPrice ? parseFloat(costPrice) : null, parseInt(stock) || 0, sku, category,
        parsedTags, images, thumbnail, trackInventory !== 'false']);

    res.status(201).json({ message: 'تم إضافة المنتج بنجاح', product: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'خطأ في إضافة المنتج' });
  }
});

// PUT /api/products/:id - Update product
router.put('/:id', authenticate, upload.array('images', 6), processProductImages, async (req, res) => {
  try {
    const product = await pool.query(`
      SELECT p.* FROM products p JOIN stores s ON s.id = p.store_id WHERE p.id = $1 AND s.owner_id = $2
    `, [req.params.id, req.user.id]);

    if (!product.rows.length) return res.status(404).json({ error: 'المنتج غير موجود أو ليس لديك صلاحية' });

    const { name, description, price, comparePrice, costPrice, stock, sku, category, tags, isActive, isFeatured, existingImages } = req.body;
    const updates = [];
    const values = [];

    const addField = (field, val) => { values.push(val); updates.push(`${field} = $${values.length}`); };

    if (name) addField('name', name.trim());
    if (description !== undefined) addField('description', description);
    if (price) addField('price', parseFloat(price));
    if (comparePrice !== undefined) addField('compare_price', comparePrice ? parseFloat(comparePrice) : null);
    if (costPrice !== undefined) addField('cost_price', costPrice ? parseFloat(costPrice) : null);
    if (stock !== undefined) addField('stock', parseInt(stock) || 0);
    if (sku !== undefined) addField('sku', sku);
    if (category !== undefined) addField('category', category);
    if (isActive !== undefined) addField('is_active', isActive === 'true' || isActive === true);
    if (isFeatured !== undefined) addField('is_featured', isFeatured === 'true' || isFeatured === true);
    if (tags !== undefined) {
      const parsedTags = Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim());
      addField('tags', parsedTags);
    }

    // Merge existing + new images
    if (req.uploadedImages?.length || existingImages !== undefined) {
      const existing = existingImages ? (Array.isArray(existingImages) ? existingImages : [existingImages]) : product.rows[0].images || [];
      const newImages = [...existing, ...(req.uploadedImages || [])];
      addField('images', newImages);
      if (newImages.length > 0 && !product.rows[0].thumbnail) addField('thumbnail', newImages[0]);
    }

    if (!updates.length) return res.status(400).json({ error: 'لا توجد تغييرات' });
    values.push(req.params.id);

    const result = await pool.query(
      `UPDATE products SET ${updates.join(', ')}, updated_at = NOW() WHERE id = $${values.length} RETURNING *`,
      values
    );
    res.json({ message: 'تم تحديث المنتج', product: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في تحديث المنتج' });
  }
});

// DELETE /api/products/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const result = await pool.query(`
      DELETE FROM products p USING stores s
      WHERE p.store_id = s.id AND p.id = $1 AND s.owner_id = $2 RETURNING p.id
    `, [req.params.id, req.user.id]);

    if (!result.rows.length) return res.status(404).json({ error: 'المنتج غير موجود' });
    res.json({ message: 'تم حذف المنتج' });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في حذف المنتج' });
  }
});

// POST /api/products/:id/reviews
router.post('/:id/reviews', authenticate, async (req, res) => {
  const { rating, comment } = req.body;
  if (!rating || rating < 1 || rating > 5) return res.status(400).json({ error: 'التقييم يجب أن يكون بين 1 و 5' });

  try {
    const result = await pool.query(
      `INSERT INTO reviews (product_id, customer_id, customer_name, rating, comment) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.params.id, req.user.id, req.user.name, parseInt(rating), comment]
    );
    res.status(201).json({ message: 'تم إرسال تقييمك وسيتم مراجعته', review: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في إضافة التقييم' });
  }
});

module.exports = router;
