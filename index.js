// routes/orders.js
const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { authenticate } = require('../middleware/auth');

// Generate order number
const generateOrderNumber = () => 'ORD-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();

// POST /api/orders - Create new order (checkout)
router.post('/', async (req, res) => {
  const { storeId, items, customerName, customerEmail, customerPhone, shippingAddress, paymentMethod, couponCode, notes } = req.body;

  if (!storeId || !items?.length || !customerName || !customerEmail || !shippingAddress) {
    return res.status(400).json({ error: 'بيانات الطلب غير مكتملة' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Verify store exists
    const store = await client.query('SELECT * FROM stores WHERE id = $1 AND is_active = true', [storeId]);
    if (!store.rows.length) return res.status(404).json({ error: 'المتجر غير موجود' });

    // Verify products and calculate total
    let subtotal = 0;
    const processedItems = [];

    for (const item of items) {
      const prod = await client.query(
        'SELECT * FROM products WHERE id = $1 AND store_id = $2 AND is_active = true',
        [item.productId, storeId]
      );
      if (!prod.rows.length) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `المنتج "${item.name}" غير متوفر` });
      }
      const product = prod.rows[0];

      // Check stock
      if (product.track_inventory && product.stock < item.qty) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: `الكمية المطلوبة من "${product.name}" غير متوفرة. المتوفر: ${product.stock}` });
      }

      const itemTotal = product.price * item.qty;
      subtotal += itemTotal;
      processedItems.push({ productId: product.id, name: product.name, price: product.price, qty: item.qty, total: itemTotal, thumbnail: product.thumbnail });

      // Deduct stock
      if (product.track_inventory) {
        await client.query('UPDATE products SET stock = stock - $1, total_sold = total_sold + $1 WHERE id = $2', [item.qty, product.id]);
      }
    }

    // Apply coupon
    let discount = 0;
    if (couponCode) {
      const coupon = await client.query(
        `SELECT * FROM coupons WHERE store_id = $1 AND code = $2 AND is_active = true AND (expires_at IS NULL OR expires_at > NOW()) AND (max_uses IS NULL OR used_count < max_uses)`,
        [storeId, couponCode.toUpperCase()]
      );
      if (coupon.rows.length) {
        const c = coupon.rows[0];
        if (subtotal >= c.min_order) {
          discount = c.type === 'percentage' ? subtotal * (c.value / 100) : c.value;
          await client.query('UPDATE coupons SET used_count = used_count + 1 WHERE id = $1', [c.id]);
        }
      }
    }

    const shippingCost = 0; // Free shipping for now
    const total = Math.max(0, subtotal - discount + shippingCost);

    // Create order
    const orderResult = await client.query(`
      INSERT INTO orders (order_number, store_id, customer_name, customer_email, customer_phone, shipping_address, items, subtotal, discount, shipping_cost, total, payment_method, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *
    `, [generateOrderNumber(), storeId, customerName, customerEmail, customerPhone,
        JSON.stringify(shippingAddress), JSON.stringify(processedItems),
        subtotal, discount, shippingCost, total, paymentMethod, notes]);

    // Update store total sales
    await client.query('UPDATE stores SET total_sales = total_sales + $1 WHERE id = $2', [total, storeId]);

    await client.query('COMMIT');
    res.status(201).json({ message: 'تم إنشاء الطلب بنجاح', order: orderResult.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Order error:', err);
    res.status(500).json({ error: 'حدث خطأ أثناء إنشاء الطلب' });
  } finally {
    client.release();
  }
});

// GET /api/orders/store/:storeId - Merchant: get store orders
router.get('/store/:storeId', authenticate, async (req, res) => {
  try {
    // Verify ownership
    const store = await pool.query('SELECT id FROM stores WHERE id = $1 AND owner_id = $2', [req.params.storeId, req.user.id]);
    if (!store.rows.length) return res.status(403).json({ error: 'ليس لديك صلاحية' });

    const { page = 1, limit = 20, status, search } = req.query;
    const offset = (page - 1) * limit;
    let query = `SELECT * FROM orders WHERE store_id = $1`;
    const params = [req.params.storeId];

    if (status) { params.push(status); query += ` AND status = $${params.length}`; }
    if (search) { params.push(`%${search}%`); query += ` AND (customer_name ILIKE $${params.length} OR customer_email ILIKE $${params.length} OR order_number ILIKE $${params.length})`; }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const [orders, count] = await Promise.all([
      pool.query(query, params),
      pool.query(`SELECT COUNT(*) FROM orders WHERE store_id = $1`, [req.params.storeId])
    ]);

    res.json({ orders: orders.rows, total: parseInt(count.rows[0].count) });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في جلب الطلبات' });
  }
});

// GET /api/orders/:id - Get single order
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT o.*, s.name as store_name FROM orders o
      JOIN stores s ON s.id = o.store_id
      WHERE o.id = $1
    `, [req.params.id]);

    if (!result.rows.length) return res.status(404).json({ error: 'الطلب غير موجود' });
    const order = result.rows[0];

    // Check access: store owner
    const store = await pool.query('SELECT owner_id FROM stores WHERE id = $1', [order.store_id]);
    if (store.rows[0].owner_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'ليس لديك صلاحية' });
    }
    res.json(order);
  } catch (err) {
    res.status(500).json({ error: 'خطأ في جلب الطلب' });
  }
});

// PUT /api/orders/:id/status - Update order status
router.put('/:id/status', authenticate, async (req, res) => {
  const { status, paymentStatus } = req.body;
  const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'];
  if (status && !validStatuses.includes(status)) return res.status(400).json({ error: 'حالة الطلب غير صالحة' });

  try {
    const order = await pool.query('SELECT o.*, s.owner_id FROM orders o JOIN stores s ON s.id = o.store_id WHERE o.id = $1', [req.params.id]);
    if (!order.rows.length) return res.status(404).json({ error: 'الطلب غير موجود' });
    if (order.rows[0].owner_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'ليس لديك صلاحية' });

    const updates = [];
    const values = [];
    if (status) { values.push(status); updates.push(`status = $${values.length}`); }
    if (paymentStatus) { values.push(paymentStatus); updates.push(`payment_status = $${values.length}`); }

    values.push(req.params.id);
    const result = await pool.query(
      `UPDATE orders SET ${updates.join(', ')}, updated_at = NOW() WHERE id = $${values.length} RETURNING *`,
      values
    );
    res.json({ message: 'تم تحديث حالة الطلب', order: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في تحديث الطلب' });
  }
});

// POST /api/orders/track - Track order by number + email (public)
router.post('/track', async (req, res) => {
  const { orderNumber, email } = req.body;
  if (!orderNumber || !email) return res.status(400).json({ error: 'رقم الطلب والبريد مطلوبان' });

  try {
    const result = await pool.query(
      `SELECT order_number, status, payment_status, total, created_at, items, shipping_address FROM orders WHERE order_number = $1 AND customer_email = $2`,
      [orderNumber.toUpperCase(), email.toLowerCase()]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'الطلب غير موجود' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'خطأ في تتبع الطلب' });
  }
});

module.exports = router;
