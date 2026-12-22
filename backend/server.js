// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - BACKEND REST API SERVER
// Iterasi 1: Fondasi Sistem, Autentikasi Multi-Role, & Repositori Modul PDF
// Iterasi 2: Bank Soal, Paket Kuis, Timer Ujian, Auto-grading & Performance
// ==============================================================================

const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const modulRoutes = require('./routes/modulRoutes');
const kurikulumRoutes = require('./routes/kurikulumRoutes');
const unduhanRoutes = require('./routes/unduhanRoutes');
const soalRoutes = require('./routes/soalRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Sajikan berkas statis frontend jika diakses melalui port web yang sama
app.use(express.static(path.join(__dirname, '..', 'frontend')));
// Sajikan berkas modul PDF & gambar soal (termasuk /tmp pada serverless Vercel)
if (process.env.VERCEL) {
  app.use('/storage/moduls', express.static(path.join('/tmp', 'artha-moduls')));
  app.use('/storage/soal', express.static(path.join('/tmp', 'artha-soal')));
}
app.use('/storage/moduls', express.static(path.join(__dirname, 'storage', 'moduls')));
app.use('/storage/soal', express.static(path.join(__dirname, 'storage', 'soal')));

// Rute API
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/modul', modulRoutes);
app.use('/api/kurikulum', kurikulumRoutes);
app.use('/api/unduhan', unduhanRoutes);
app.use('/api/bank-soal', soalRoutes.bank);
app.use('/api/kuis', soalRoutes.kuis);
app.use('/api/pengerjaan', soalRoutes.pengerjaan);
app.use('/api/performa', soalRoutes.performa);
app.use('/api/admin', adminRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'LMS Bimbel Artha Balikpapan',
    version: '3.0.0 (Master Admin & Penempatan Cabang)',
    timestamp: new Date().toISOString()
  });
});

// Fallback route untuk SPA frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// Jalankan Server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log('====================================================');
    console.log(`🚀 LMS Bimbel Artha Backend berjalan pada port ${PORT}`);
    console.log(`📡 URL API: http://localhost:${PORT}/api`);
    console.log(`🌐 Website: http://localhost:${PORT}`);
    console.log('====================================================');
  });
}

module.exports = app;
