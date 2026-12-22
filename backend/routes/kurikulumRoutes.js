// ==============================================================================
// KURIKULUM ROUTES (backend/routes/kurikulumRoutes.js)
// Rute REST API Manajemen Kurikulum & Hierarki Bab/Sub-Bab (Iterasi 1)
// ==============================================================================

const express = require('express');
const router = express.Router();
const kurikulumController = require('../controllers/kurikulumController');
const { authMiddleware, optionalAuth } = require('../middleware/authMiddleware');

// Endpoint terbuka / terproteksi (menggunakan optionalAuth agar jika ada token tentor, isolasi kelas berlaku)
router.get('/structure', optionalAuth, kurikulumController.getStructure);
router.get('/jenjang', kurikulumController.getJenjang);

// Endpoint khusus modifikasi (terproteksi auth)
router.post('/mapel', authMiddleware, kurikulumController.addMapel);
router.put('/mapel', authMiddleware, kurikulumController.updateMapel);
router.delete('/mapel', authMiddleware, kurikulumController.deleteMapel);

router.post('/bab', authMiddleware, kurikulumController.addBab);
router.put('/bab/:id', authMiddleware, kurikulumController.updateBab);
router.delete('/bab/:id', authMiddleware, kurikulumController.deleteBab);

router.post('/subbab', authMiddleware, kurikulumController.addSubbab);
router.put('/subbab/:id', authMiddleware, kurikulumController.updateSubbab);
router.delete('/subbab/:id', authMiddleware, kurikulumController.deleteSubbab);

module.exports = router;
