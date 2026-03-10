// server.js - MarketHub Backend Server
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const { initializeDatabase } = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// ===== SECURITY MIDDLEWARE =====
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? process.env.PLATFORM_DOMAIN : '*',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200, message: { error: 'طلبات كثيرة، يرجى الانتظار' } });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { error: 'محاولات دخول كثيرة، يرجى الانتظار 15 دقيقة' } });
app.use('/api/', limiter);
app.use('/api/auth/', authLimiter);

// ===== BODY PARSING =====
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ===== LOGGING =====
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

// ===== STATIC FILES (Uploaded images) =====
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// ===== API ROUTES =====
app.use('/api/auth', require('./routes/auth'));
app.use('/api/stores', require('./routes/stores'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/coupons', require('./routes/coupons'));

// ===== HEALTH CHECK =====
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    name: 'MarketHub API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV
  });
});

// ===== SUBDOMAIN ROUTING =====
// e.g., mystore.markethub.repl.co → redirect to /store/mystore
app.use((req, res, next) => {
  const host = req.hostname;
  const baseDomain = process.env.PLATFORM_DOMAIN?.replace('https://', '').replace('http://', '');
  if (baseDomain && host !== baseDomain && host.endsWith('.' + baseDomain)) {
    const storeSlug = host.split('.')[0];
    req.storeSlug = storeSlug;
  }
  next();
});

// Serve frontend in production (Replit serves static files)
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../frontend/dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      message: '🚀 MarketHub API is running!',
      docs: `http://localhost:${PORT}/api/health`,
      endpoints: {
        auth: '/api/auth - register, login, me',
        stores: '/api/stores - CRUD + dashboard',
        products: '/api/products - CRUD + images',
        orders: '/api/orders - checkout + management',
        payments: '/api/payments - Moyasar integration',
        coupons: '/api/coupons - discount codes',
      }
    });
  });
}

// ===== ERROR HANDLING =====
app.use((err, req, res, next) => {
  console.error('💥 Error:', err.stack);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'حجم الملف كبير جداً' });
  if (err.message?.includes('نوع الملف')) return res.status(400).json({ error: err.message });
  res.status(500).json({ error: process.env.NODE_ENV === 'production' ? 'خطأ في الخادم' : err.message });
});

// 404
app.use((req, res) => res.status(404).json({ error: 'المسار غير موجود' }));

// ===== START SERVER =====
async function start() {
  try {
    await initializeDatabase();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`\n🚀 MarketHub Server running on port ${PORT}`);
      console.log(`📡 API: http://localhost:${PORT}/api/health`);
      console.log(`🌍 Mode: ${process.env.NODE_ENV || 'development'}\n`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
}

start();
module.exports = app;
