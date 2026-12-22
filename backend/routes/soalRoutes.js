// ==============================================================================
// SOAL ROUTES (backend/routes/soalRoutes.js)
// Rute Iterasi 2: Bank Soal, Kuis, Pengerjaan, Performance
// ==============================================================================

const express = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const c = require('../controllers/soalController');

const onlyTentor = (req, res, next) => (req.user && req.user.role === 'tentor'
  ? next()
  : res.status(403).json({ success: false, message: 'Akses khusus tentor.' }));
const onlySiswa = (req, res, next) => (req.user && req.user.role === 'siswa'
  ? next()
  : res.status(403).json({ success: false, message: 'Akses khusus siswa.' }));

const bank = express.Router();
bank.use(authMiddleware, onlyTentor);
bank.get('/', c.bankSoal.list);
bank.post('/', c.uploadMiddleware, c.bankSoal.create);
bank.put('/:id', c.uploadMiddleware, c.bankSoal.update);
bank.delete('/:id', c.bankSoal.remove);

const kuis = express.Router();
kuis.use(authMiddleware);
kuis.get('/', c.kuis.list);
kuis.get('/:id', onlyTentor, c.kuis.detail);
kuis.post('/', onlyTentor, c.kuis.create);
kuis.post('/upload-image', onlyTentor, c.uploadSingleMiddleware, c.uploadImage);
kuis.put('/:id', onlyTentor, c.kuis.update);
kuis.patch('/:id/status', onlyTentor, c.kuis.setStatus);
kuis.delete('/:id', onlyTentor, c.kuis.remove);

const pengerjaan = express.Router();
pengerjaan.use(authMiddleware);
pengerjaan.post('/start', onlySiswa, c.pengerjaan.start);
pengerjaan.put('/:id/jawaban', onlySiswa, c.pengerjaan.saveAnswer);
pengerjaan.post('/:id/sinkron', onlySiswa, c.pengerjaan.saveBulk);
pengerjaan.post('/:id/submit', onlySiswa, c.pengerjaan.submit);
pengerjaan.get('/:id', c.pengerjaan.get);

const performa = express.Router();
performa.use(authMiddleware);
performa.get('/siswa', onlySiswa, c.performa.siswa);
performa.get('/tentor', onlyTentor, c.performa.tentor);
performa.get('/dashboard', c.dashboard.ringkas);
performa.get('/dashboard/detail', c.dashboard.detail);
performa.get('/siswa-list', onlyTentor, c.dashboard.daftarSiswa);

module.exports = { bank, kuis, pengerjaan, performa };
