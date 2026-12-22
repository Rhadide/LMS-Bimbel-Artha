// ==============================================================================
// USER CONTROLLER (backend/controllers/userController.js)
// Menangani pembaruan data profil dan pergantian kata sandi (Acceptance Criteria US-03)
// ==============================================================================

const db = require('../config/database');
const { profilLengkap } = require('./authController');

const userController = {
  // PUT /api/user/password
  updatePassword: (req, res) => {
    const userId = req.user.id;
    const { lama, baru, ulang } = req.body;

    if (!lama || !baru || !ulang) {
      return res.status(400).json({
        success: false,
        message: 'Semua kolom kata sandi wajib diisi.'
      });
    }

    const currentUser = db.findUserById(userId);
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan.'
      });
    }

    // Verifikasi kata sandi lama
    const isOldValid = db.verifyPassword(currentUser, lama);
    if (!isOldValid) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi saat ini tidak cocok.'
      });
    }

    // Validasi kriteria kata sandi baru (minimal 8 karakter, huruf + angka)
    if (baru.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi baru minimal 8 karakter.'
      });
    }

    if (!/[a-zA-Z]/.test(baru) || !/\d/.test(baru)) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi baru wajib mengandung kombinasi huruf dan angka (alfanumerik).'
      });
    }

    if (baru !== ulang) {
      return res.status(400).json({
        success: false,
        message: 'Konfirmasi kata sandi baru tidak cocok.'
      });
    }

    // Perbarui kata sandi di database
    db.setPassword(userId, baru);

    return res.status(200).json({
      success: true,
      message: 'Kata sandi berhasil diperbarui. Sesi diakhiri untuk login ulang.'
    });
  },

  // PUT /api/user/profile
  updateProfile: (req, res) => {
    const userId = req.user.id;
    const { nama_lengkap, email, no_kontak, no_kontak_ortu } = req.body;

    const updates = {};
    if (nama_lengkap) updates.nama_lengkap = nama_lengkap.trim();
    if (email) updates.email = email.trim();
    if (no_kontak) updates.no_kontak = no_kontak.trim();
    if (no_kontak_ortu !== undefined) updates.no_kontak_ortu = no_kontak_ortu ? no_kontak_ortu.trim() : null;

    const updated = db.updateUser(userId, updates);
    const safeUser = profilLengkap(updated);

    return res.status(200).json({
      success: true,
      message: 'Data kontak berhasil disimpan.',
      data: safeUser
    });
  }
};

module.exports = userController;
