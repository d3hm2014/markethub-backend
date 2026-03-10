// middleware/upload.js
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

// Local storage (Replit) - files saved to /public/uploads
const storage = multer.memoryStorage(); // use memory for processing with sharp

const fileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error('نوع الملف غير مدعوم. يرجى رفع صور JPEG أو PNG أو WebP فقط'), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max
});

// Process and save image locally
const processImage = async (buffer, filename, options = {}) => {
  const uploadDir = path.join(__dirname, '../public/uploads');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

  const { width = 800, height = 800, quality = 85 } = options;
  const outputPath = path.join(uploadDir, filename);

  await sharp(buffer)
    .resize(width, height, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality })
    .toFile(outputPath.replace(/\.[^.]+$/, '.webp'));

  return `/uploads/${filename.replace(/\.[^.]+$/, '.webp')}`;
};

// Middleware to process uploaded product images
const processProductImages = async (req, res, next) => {
  try {
    if (!req.files && !req.file) return next();

    const files = req.files || (req.file ? [req.file] : []);
    const processedUrls = [];

    for (const file of files) {
      const filename = `product_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const url = await processImage(file.buffer, filename + '.webp', { width: 1000, height: 1000 });
      processedUrls.push(url);
    }

    req.uploadedImages = processedUrls;
    next();
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// Process store logo
const processStoreLogo = async (req, res, next) => {
  try {
    if (!req.file) return next();
    const filename = `store_${Date.now()}`;
    req.logoUrl = await processImage(req.file.buffer, filename + '.webp', { width: 400, height: 400 });
    next();
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

module.exports = { upload, processProductImages, processStoreLogo };
