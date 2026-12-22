// ==============================================================================
// AUTH CONTROLLER (backend/controllers/authController.js)
// Menangani alur login, logout, dan status otorisasi pengguna (Siswa, Tentor, Master Admin)
// ==============================================================================

const db = require('../config/database');
const J = require('../config/jadwal');
const A = require('../config/akses');

function profilLengkap(user) {
  const safe = db.sanitizeUser(user);
  const data = db.read();
  const cabang = (data.cabang || []).find(c => c.id === safe.cabang_id);
  safe.cabang_nama = cabang ? cabang.nama : null;
  safe.cabang_alamat = cabang ? (cabang.alamat || '') : null;

  if (safe.role === 'siswa') {
    const validJadwal = (safe.jadwal || []).filter(s => J.slotValid(s.hari, s.sesi, data));
    safe.jadwal = validJadwal;
    safe.jadwal_label = validJadwal.map(s => {
      const tObj = s.tentor_id ? (data.users || []).find(u => u.id === Number(s.tentor_id) && u.role === 'tentor') : null;
      return {
        hari: s.hari,
        sesi: s.sesi,
        tentor_id: tObj ? tObj.id : (s.tentor_id ? Number(s.tentor_id) : null),
        tentor_nama: tObj ? tObj.nama_lengkap : null,
        sesi_nama: J.namaSesi(s.sesi, data),
        waktu: J.labelSesi(s.sesi, data)
      };
    });
  }

  if (safe.role === 'tentor') {
    safe.penugasan = A.penugasanTentor(safe) || [];
    safe.kelas_ajar = A.kelasAjar(safe) || [];
    const validJadwalAjar = (safe.jadwal_ajar || []).filter(s => J.slotValid(s.hari, s.sesi, data));
    safe.jadwal_ajar = validJadwalAjar;
    const sesiIds = validJadwalAjar.length
      ? Array.from(new Set(validJadwalAjar.map(s => Number(s.sesi))))
      : (safe.sesi_ajar || []).map(Number).filter(id => Boolean(J.cariSesi(id, data)));
    safe.sesi_ajar = sesiIds;
    safe.sesi_ajar_label = sesiIds.map(id => ({
      id,
      nama: J.namaSesi(id, data),
      waktu: J.labelSesi(id, data)
    }));
    safe.jadwal_ajar_label = validJadwalAjar.map(s => ({
      hari: s.hari,
      sesi: s.sesi,
      sesi_nama: J.namaSesi(s.sesi, data),
      waktu: J.labelSesi(s.sesi, data)
    }));
  }
  return safe;
}

const authController = {
  profilLengkap,

  login: (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username dan kata sandi wajib diisi.'
      });
    }

    const user = db.findUserByUsername(String(username));
    if (!user || !db.verifyPassword(user, password)) {
      return res.status(401).json({
        success: false,
        message: 'Username atau kata sandi tidak valid.'
      });
    }

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: 'Akun Anda nonaktif. Hubungi Master Admin.'
      });
    }

    if (!user.password_hash) db.setPassword(user.id, password);

    const token = db.signToken(user.id);

    return res.status(200).json({
      success: true,
      message: 'Autentikasi berhasil.',
      data: {
        token,
        user: profilLengkap(db.findUserById(user.id))
      }
    });
  },

  logout: (req, res) => {
    const authHeader = req.headers['authorization'];
    if (authHeader) {
      const token = authHeader.replace(/^Bearer\s+/i, '');
      db.revokeToken(token);
    } else if (req.token) {
      db.revokeToken(req.token);
    }
    return res.status(200).json({
      success: true,
      message: 'Sesi berhasil diakhiri.'
    });
  },

  me: (req, res) => {
    return res.status(200).json({
      success: true,
      data: profilLengkap(req.user)
    });
  }
};

module.exports = authController;
