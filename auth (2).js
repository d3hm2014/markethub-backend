# ==============================
# MarketHub - Environment Config
# ==============================

# Server
PORT=3000
NODE_ENV=development

# Database (PostgreSQL - Replit DB or Neon.tech مجاني)
DATABASE_URL=postgresql://username:password@host:5432/markethub

# JWT Secret (غيّره لشيء عشوائي طويل)
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRES_IN=30d

# Moyasar (بوابة الدفع السعودية)
MOYASAR_API_KEY=your_moyasar_api_key
MOYASAR_PUBLIC_KEY=your_moyasar_public_key

# Cloudinary (رفع الصور - مجاني)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Platform Domain
PLATFORM_DOMAIN=markethub.repl.co

# Admin Secret (لإنشاء حساب أدمن)
ADMIN_SECRET=your_admin_secret_key
