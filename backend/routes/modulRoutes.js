// ==============================================================================
// MODUL ROUTES (backend/routes/modulRoutes.js)
// Menangani routing Repositori Modul PDF & Pengunggahan Berkas Fisik (Iterasi 1)
// ==============================================================================

const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const modulController = require('../controllers/modulController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');

const TEMP_UPLOAD_DIR = process.env.VERCEL
  ? path.join('/tmp', 'artha-temp')
  : path.join(__dirname, '..', 'storage', 'temp');
if (!fs.existsSync(TEMP_UPLOAD_DIR)) {
  fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
}

// Konfigurasi Multer untuk berkas unggahan tentor (PDF, Word, PPT, Video)
const upload = multer({
  dest: TEMP_UPLOAD_DIR,
  limits: {
    fileSize: 50 * 1024 * 1024 // Batas 50 MB untuk mendukung dokumen & video tutorial
  }
});

// Middleware penangkap error batas ukuran multer
const uploadMiddleware = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'Ukuran berkas melebihi batas maksimum 50 MB.'
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || 'Gagal memproses berkas unggahan.'
      });
    }
    next();
  });
};

router.get('/', optionalAuth, modulController.getModul);
router.get('/mapel', optionalAuth, modulController.getMapel);

// Endpoint Unduh & Streaming Berkas Fisik PDF (US-07)
router.get('/:id/download', modulController.downloadModul);
router.get('/:id/file', modulController.streamModul);

// Unggah & Hapus Modul oleh Tentor (US-06)
router.post('/', authMiddleware, uploadMiddleware, modulController.uploadModul);
router.delete('/:id', authMiddleware, modulController.deleteModul);

module.exports = router;
