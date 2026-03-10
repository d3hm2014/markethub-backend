# MarketHub ✦ — منصة تجارة إلكترونية مثل سلة وزد

## 🏗️ هيكل المشروع

```
markethub/
├── backend/                  ← Node.js + Express API
│   ├── config/
│   │   └── database.js       ← PostgreSQL connection + schema
│   ├── middleware/
│   │   ├── auth.js           ← JWT authentication
│   │   └── upload.js         ← Image upload + processing
│   ├── routes/
│   │   ├── auth.js           ← Register / Login / Me
│   │   ├── stores.js         ← Store CRUD + Dashboard
│   │   ├── products.js       ← Products CRUD + Images
│   │   ├── orders.js         ← Orders + Checkout
│   │   ├── payments.js       ← Moyasar Payment Gateway
│   │   └── coupons.js        ← Discount Codes
│   ├── server.js             ← Main entry point
│   ├── package.json
│   └── .env.example          ← Copy to .env and fill
│
└── frontend/                 ← React.js App
    ├── src/
    │   ├── api/client.js     ← Axios API client
    │   ├── store/index.js    ← Zustand state (auth + cart)
    │   ├── App.jsx           ← Routing
    │   └── pages/
    │       ├── LandingPage.jsx
    │       ├── LoginPage.jsx
    │       ├── RegisterPage.jsx
    │       ├── TrackOrderPage.jsx
    │       ├── dashboard/
    │       │   ├── DashboardLayout.jsx
    │       │   ├── Overview.jsx       ← Stats + Charts
    │       │   ├── Products.jsx       ← Image upload
    │       │   ├── Orders.jsx         ← Manage orders
    │       │   ├── Customers.jsx
    │       │   ├── Coupons.jsx
    │       │   └── Settings.jsx
    │       └── storefront/
    │           ├── StorefrontPage.jsx ← Public store
    │           ├── CheckoutPage.jsx   ← Moyasar payment
    │           └── OrderSuccessPage.jsx
    └── public/index.html
```

---

## 🚀 تشغيل على Replit (خطوة بخطوة)

### الخطوة 1: أنشئ قاعدة بيانات مجانية

اذهب إلى **neon.tech** (مجاني):
1. سجّل حساب → New Project
2. انسخ الـ `DATABASE_URL` (يبدأ بـ `postgresql://`)

### الخطوة 2: أنشئ مشروع Replit

1. افتح **replit.com** → Create Repl
2. اختر **Import from GitHub** أو **Node.js**
3. ارفع ملفات الـ `backend/` فقط (للبداية)

### الخطوة 3: إعداد المتغيرات

في Replit، اذهب لـ **Secrets** (🔒) وأضف:
```
DATABASE_URL = postgresql://...من neon.tech
JWT_SECRET = any_random_long_string_here_min_32_chars
NODE_ENV = production
PORT = 3000
```

### الخطوة 4: تشغيل الـ Backend

في Shell:
```bash
cd backend
npm install
npm start
```

### الخطوة 5: تشغيل الـ Frontend (Replit ثانية)

أنشئ Repl جديد لـ React، ارفع ملفات `frontend/`

في ملف `.env`:
```
REACT_APP_API_URL = https://your-backend.repl.co/api
```

```bash
npm install
npm start
```

---

## 💳 إعداد Moyasar (اختياري)

1. سجّل في **moyasar.com**
2. من لوحة التحكم → API Keys
3. أضف للـ Secrets:
```
MOYASAR_API_KEY = sk_test_...
```

---

## 📡 API Endpoints

| Method | Endpoint | الوصف |
|--------|----------|-------|
| POST | `/api/auth/register` | إنشاء حساب + متجر |
| POST | `/api/auth/login` | تسجيل دخول |
| GET | `/api/auth/me` | بيانات المستخدم |
| GET | `/api/stores` | قائمة المتاجر (عام) |
| GET | `/api/stores/:slug` | متجر بالـ slug |
| GET | `/api/stores/my/dashboard` | لوحة التحكم |
| PUT | `/api/stores/:id` | تعديل المتجر |
| GET | `/api/products?storeId=x` | منتجات متجر |
| POST | `/api/products` | إضافة منتج + صور |
| PUT | `/api/products/:id` | تعديل منتج |
| DELETE | `/api/products/:id` | حذف منتج |
| POST | `/api/orders` | إنشاء طلب (checkout) |
| GET | `/api/orders/store/:id` | طلبات المتجر |
| PUT | `/api/orders/:id/status` | تحديث حالة الطلب |
| POST | `/api/orders/track` | تتبع طلب |
| POST | `/api/payments/initiate` | بدء الدفع (Moyasar) |
| POST | `/api/payments/callback` | استقبال نتيجة الدفع |
| POST | `/api/coupons/:storeId` | إنشاء كوبون |
| POST | `/api/coupons/validate` | التحقق من كوبون |

---

## 🔧 التقنيات المستخدمة

### Backend
- **Node.js + Express** — الخادم
- **PostgreSQL** — قاعدة البيانات
- **JWT** — المصادقة
- **bcryptjs** — تشفير كلمات المرور
- **Multer + Sharp** — رفع ومعالجة الصور
- **Helmet + Rate Limiting** — الأمان
- **Axios** — Moyasar API

### Frontend
- **React 18** — الواجهة
- **React Router v6** — التنقل
- **TanStack Query** — إدارة الطلبات
- **Zustand** — الحالة (auth + cart)
- **react-hot-toast** — الإشعارات

---

## 🌟 الميزات الكاملة

✅ تسجيل التجار وإنشاء متاجر  
✅ إضافة منتجات مع رفع صور حقيقية  
✅ سلة تسوق ذكية (تتذكر المتجر)  
✅ صفحة Checkout مع تحقق من المخزون  
✅ كوبونات خصم (نسبة أو مبلغ ثابت)  
✅ بوابة دفع Moyasar  
✅ لوحة تحكم مع رسوم بيانية  
✅ إدارة الطلبات وتغيير حالتها  
✅ قائمة العملاء  
✅ تتبع الطلبات  
✅ حماية JWT + Rate Limiting + Helmet  
✅ رفع ومعالجة الصور (Sharp → WebP)  
✅ متجاوب مع الجوال  
