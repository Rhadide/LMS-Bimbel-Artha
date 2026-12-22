// ==============================================================================
// UNDUHAN CONTROLLER (backend/controllers/unduhanController.js)
// Menangani fitur "Unduhan Saya" (Acceptance Criteria US-07 & Riwayat Unduhan)
// ==============================================================================

const db = require('../config/database');

const unduhanController = {
  // GET /api/unduhan
  getUnduhan: (req, res) => {
    const userId = req.user ? req.user.id : null;
    const items = userId ? db.getUnduhanByUserId(userId) : [];

    return res.status(200).json({
      success: true,
      message: 'Riwayat unduhan berhasil dimuat.',
      data: items,
      meta: {
        total: items.length
      }
    });
  },

  // POST /api/unduhan
  recordUnduhan: (req, res) => {
    const userId = req.user ? req.user.id : null;
    const { modul_id } = req.body;

    if (!userId || !modul_id) {
      return res.status(400).json({
        success: false,
        message: 'User ID dan Modul ID wajib disertakan.'
      });
    }

    db.recordUnduhan(userId, modul_id);
    const items = db.getUnduhanByUserId(userId);

    return res.status(200).json({
      success: true,
      message: 'Riwayat unduhan berhasil dicatat.',
      data: items,
      meta: {
        total: items.length
      }
    });
  }
};

module.exports = unduhanController;
