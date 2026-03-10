// routes/payments.js
const express = require('express');
const router = express.Router();
const axios = require('axios');
const { pool } = require('../config/database');
const { authenticate } = require('../middleware/auth');

const MOYASAR_BASE = 'https://api.moyasar.com/v1';

// Helper: Moyasar auth headers
const moyasarAuth = () => ({
  auth: { username: process.env.MOYASAR_API_KEY, password: '' },
  headers: { 'Content-Type': 'application/json' }
});

// POST /api/payments/initiate - Start payment for an order
router.post('/initiate', async (req, res) => {
  const { orderId, callbackUrl } = req.body;
  if (!orderId) return res.status(400).json({ error: 'معرف الطلب مطلوب' });

  try {
    const orderResult = await pool.query(
      'SELECT o.*, s.name as store_name, s.currency FROM orders o JOIN stores s ON s.id = o.store_id WHERE o.id = $1',
      [orderId]
    );
    if (!orderResult.rows.length) return res.status(404).json({ error: 'الطلب غير موجود' });
    const order = orderResult.rows[0];
    if (order.payment_status === 'paid') return res.status(400).json({ error: 'الطلب مدفوع مسبقاً' });

    // Create Moyasar payment
    const payment = await axios.post(`${MOYASAR_BASE}/payments`, {
      amount: Math.round(order.total * 100), // Convert to halalas
      currency: order.currency || 'SAR',
      description: `طلب ${order.order_number} - ${order.store_name}`,
      callback_url: callbackUrl || `${process.env.PLATFORM_DOMAIN}/payment/callback`,
      metadata: { order_id: order.id, order_number: order.order_number },
      source: { type: 'creditcard' }
    }, moyasarAuth());

    // Save payment ID to order
    await pool.query('UPDATE orders SET payment_id = $1 WHERE id = $2', [payment.data.id, orderId]);

    res.json({
      paymentId: payment.data.id,
      paymentUrl: payment.data.source?.transaction_url,
      amount: order.total,
      currency: order.currency || 'SAR'
    });
  } catch (err) {
    console.error('Payment init error:', err.response?.data || err.message);
    if (err.response?.status === 401) {
      return res.status(400).json({ error: 'مفتاح Moyasar غير صحيح - يرجى التحقق من الإعدادات' });
    }
    res.status(500).json({ error: 'خطأ في بدء عملية الدفع' });
  }
});

// POST /api/payments/callback - Moyasar webhook / callback
router.post('/callback', async (req, res) => {
  try {
    const { id, status, metadata } = req.body;
    if (!metadata?.order_id) return res.status(400).json({ error: 'بيانات غير صالحة' });

    if (status === 'paid') {
      await pool.query(
        `UPDATE orders SET payment_status = 'paid', status = 'confirmed', payment_id = $1, updated_at = NOW() WHERE id = $2`,
        [id, metadata.order_id]
      );
    } else if (status === 'failed') {
      await pool.query(
        `UPDATE orders SET payment_status = 'failed', updated_at = NOW() WHERE id = $1`,
        [metadata.order_id]
      );
    }
    res.json({ received: true });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في معالجة callback' });
  }
});

// GET /api/payments/:paymentId/status - Check payment status
router.get('/:paymentId/status', async (req, res) => {
  try {
    const payment = await axios.get(`${MOYASAR_BASE}/payments/${req.params.paymentId}`, moyasarAuth());
    const { status, metadata } = payment.data;

    if (status === 'paid' && metadata?.order_id) {
      await pool.query(
        `UPDATE orders SET payment_status = 'paid', status = 'confirmed' WHERE id = $1 AND payment_status != 'paid'`,
        [metadata.order_id]
      );
    }
    res.json({ status, paymentId: req.params.paymentId });
  } catch (err) {
    res.status(500).json({ error: 'خطأ في التحقق من حالة الدفع' });
  }
});

// POST /api/payments/refund - Refund an order
router.post('/refund', authenticate, async (req, res) => {
  const { orderId, amount, reason } = req.body;

  try {
    const order = await pool.query(
      'SELECT o.*, s.owner_id FROM orders o JOIN stores s ON s.id = o.store_id WHERE o.id = $1',
      [orderId]
    );
    if (!order.rows.length) return res.status(404).json({ error: 'الطلب غير موجود' });
    if (order.rows[0].owner_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'ليس لديك صلاحية' });
    if (order.rows[0].payment_status !== 'paid') return res.status(400).json({ error: 'لا يمكن استرداد مبلغ طلب غير مدفوع' });

    const refundAmount = amount ? Math.round(amount * 100) : Math.round(order.rows[0].total * 100);

    const refund = await axios.post(
      `${MOYASAR_BASE}/payments/${order.rows[0].payment_id}/refunds`,
      { amount: refundAmount, description: reason || 'استرداد المبلغ' },
      moyasarAuth()
    );

    await pool.query(
      `UPDATE orders SET payment_status = 'refunded', status = 'refunded', updated_at = NOW() WHERE id = $1`,
      [orderId]
    );

    res.json({ message: 'تم إرسال طلب الاسترداد بنجاح', refund: refund.data });
  } catch (err) {
    console.error('Refund error:', err.response?.data);
    res.status(500).json({ error: 'خطأ في عملية الاسترداد' });
  }
});

// GET /api/payments/store/:storeId/summary - Payment summary for merchant
router.get('/store/:storeId/summary', authenticate, async (req, res) => {
  try {
    const store = await pool.query('SELECT id FROM stores WHERE id = $1 AND owner_id = $2', [req.params.storeId, req.user.id]);
    if (!store.rows.length) return res.status(403).json({ error: 'ليس لديك صلاحية' });

    const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE payment_status = 'paid') as paid_orders,
        COALESCE(SUM(total) FILTER (WHERE payment_status = 'paid'), 0) as total_revenue,
        COUNT(*) FILTER (WHERE payment_status = 'unpaid') as unpaid_orders,
        COALESCE(SUM(total) FILTER (WHERE payment_status = 'unpaid'), 0) as unpaid_amount,
        COUNT(*) FILTER (WHERE payment_status = 'refunded') as refunded_orders
      FROM orders WHERE store_id = $1
    `, [req.params.storeId]);

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'خطأ في جلب ملخص المدفوعات' });
  }
});

module.exports = router;
