const express = require('express');
const router = express.Router();
const admin = require('../controllers/adminController');
const { authMiddleware, requireRole } = require('../middleware/authMiddleware');

router.use(authMiddleware, requireRole('admin'));

router.get('/meta', admin.meta);
router.get('/overview', admin.overview);

// Master Data 1: Cabang
router.post('/cabang', admin.cabangTambah);
router.put('/cabang/:id', admin.cabangUbah);
router.delete('/cabang/:id', admin.cabangHapus);

// Master Data 2: Jenjang & Kelas
router.post('/jenjang', admin.jenjangTambah);
router.put('/jenjang/:id', admin.jenjangUbah);
router.delete('/jenjang/:id', admin.jenjangHapus);
router.post('/jenjang/:id/kelas', admin.kelasTambah);
router.put('/jenjang/:id/kelas', admin.kelasUbah);
router.delete('/jenjang/:id/kelas', admin.kelasHapus);

// Master Data 3: Mata Pelajaran per Kelas
router.post('/mapel', admin.mapelTambah);
router.put('/mapel', admin.mapelUbah);
router.delete('/mapel', admin.mapelHapus);

// Master Data 4: Sesi Dinamis (Hari -> Sesi)
router.post('/sesi', admin.sesiTambah);
router.put('/sesi/:id', admin.sesiUbah);
router.delete('/sesi/:id', admin.sesiHapus);

// Tentor & Siswa
router.get('/tentor', admin.tentorList);
router.post('/tentor', admin.tentorTambah);
router.put('/tentor/:id', admin.tentorUbah);

router.get('/siswa', admin.siswaList);
router.post('/siswa', admin.siswaTambah);
router.put('/siswa/:id', admin.siswaUbah);

router.post('/akun/:id/reset-password', admin.resetPassword);
router.delete('/akun/:id', admin.hapusAkun);

module.exports = router;
