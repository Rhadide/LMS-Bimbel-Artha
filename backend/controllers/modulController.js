// ==============================================================================
// MODUL CONTROLLER (backend/controllers/modulController.js)
// Menangani katalog modul belajar, filter mapel, pencarian materi,
// pengunggahan berkas PDF fisik modul (US-06), streaming & pengunduhan berkas (US-07)
//
// Alur dokumen (satu sumber kebenaran):
//   Upload PDF asli -> diberi Header "BIMBEL ARTHA BALIKPAPAN" + Watermark
//   -> disimpan sebagai SATU berkas di storage -> berkas yang SAMA dipakai untuk
//   pembaca di aplikasi, buka di tab baru, dan unduh.
// ==============================================================================

const fs = require('fs');
const path = require('path');
const db = require('../config/database');
const A = require('../config/akses');
const J = require('../config/jadwal');
const { stampPdf, generateFullModulPdf } = require('../services/pdfService');

const SEED_STORAGE_DIR = path.join(__dirname, '..', 'storage', 'moduls');
const STORAGE_DIR = process.env.VERCEL
  ? path.join('/tmp', 'artha-moduls')
  : SEED_STORAGE_DIR;
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

function formatSize(bytes) {
  return bytes > 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB'
    : (bytes / 1024).toFixed(1).replace('.', ',') + ' KB';
}

const ALLOWED_TYPES = {
  '.pdf':  { tipe: 'PDF',   mime: 'application/pdf' },
  '.doc':  { tipe: 'WORD',  mime: 'application/msword' },
  '.docx': { tipe: 'WORD',  mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  '.ppt':  { tipe: 'PPT',   mime: 'application/vnd.ms-powerpoint' },
  '.pptx': { tipe: 'PPT',   mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  '.mp4':  { tipe: 'VIDEO', mime: 'video/mp4' },
  '.webm': { tipe: 'VIDEO', mime: 'video/webm' },
  '.mov':  { tipe: 'VIDEO', mime: 'video/quicktime' },
  '.mkv':  { tipe: 'VIDEO', mime: 'video/x-matroska' }
};

function detectFileMeta(namaAsli) {
  const ext = path.extname(String(namaAsli || '')).toLowerCase();
  return ALLOWED_TYPES[ext] ? { ext, ...ALLOWED_TYPES[ext] } : null;
}

// Nama berkas aman (ASCII) untuk header Content-Disposition
function safeFileName(modul) {
  let name = (modul.nama_asli || `Modul_${modul.jenjang}_${modul.mapel}.pdf`)
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '_');
  if (!path.extname(name)) name += '.pdf';
  return name || 'modul.pdf';
}

function contentDisposition(type, fileName) {
  return `${type}; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

// Pastikan berkas fisik ada (khusus PDF jika hilang, dibuat ulang dengan header & watermark)
async function ensureModulFile(modul) {
  const fileName = modul.nama_hash || `${modul.id}.pdf`;
  const diskPath = path.join(STORAGE_DIR, fileName);
  if (fs.existsSync(diskPath)) return diskPath;
  const seedPath = path.join(SEED_STORAGE_DIR, fileName);
  if (fs.existsSync(seedPath)) return seedPath;
  if (!modul.tipe || modul.tipe === 'PDF') {
    const result = await generateFullModulPdf(modul);
    fs.writeFileSync(diskPath, result.buffer);
    return diskPath;
  }
  throw new Error('Berkas fisik tidak ditemukan di server.');
}

const modulController = {
  // GET /api/modul
  getModul: (req, res) => {
    const u = req.user;
    let userJenjang = req.query.jenjang || (u ? u.jenjang : null);
    let userKelas = req.query.kelas || null;
    const { mapel, bab, q } = req.query;

    if (u && u.role === 'siswa') {
      const ks = A.kelasSiswa(u);
      userJenjang = ks.jenjang;
      userKelas = ks.kelas;
    } else if (u && u.role === 'tentor') {
      const allowedJ = A.jenjangDiajar(u);
      if (!userJenjang || userJenjang === 'Semua' || !allowedJ.includes(userJenjang)) {
        userJenjang = allowedJ[0] || 'SMA';
      }
    }

    const data = db.read();
    let list = db.getModul(userJenjang, mapel, bab, q, userKelas);
    if (u && u.role === 'tentor') {
      list = list.filter(m => A.tentorCanKelas(u, m.jenjang, m.kelas, data) && A.tentorCanMapel(u, m.jenjang, m.mapel, m.kelas, data));
    }

    return res.status(200).json({
      success: true,
      message: 'Data modul berhasil dimuat.',
      data: list,
      meta: {
        total: list.length,
        jenjang_aktif: userJenjang,
        kelas_aktif: userKelas
      }
    });
  },

  // GET /api/modul/mapel
  getMapel: (req, res) => {
    const u = req.user;
    let userJenjang = req.query.jenjang || (u ? u.jenjang : null);
    if (u && u.role === 'siswa') {
      userJenjang = u.jenjang;
    } else if (u && u.role === 'tentor') {
      const allowedJ = A.jenjangDiajar(u);
      if (!userJenjang || userJenjang === 'Semua' || !allowedJ.includes(userJenjang)) {
        userJenjang = allowedJ[0] || 'SMA';
      }
    }
    const data = db.read();
    const userKelas = req.query.kelas || null;
    let mapelList = J.getMapelNamesUntukKelas(data, userJenjang, userKelas);
    if (u && u.role === 'tentor') {
      const allowedM = A.mapelTentorPadaKelas(u, userJenjang, userKelas, data);
      mapelList = mapelList.filter(m => allowedM.includes(m));
    }

    return res.status(200).json({
      success: true,
      data: mapelList
    });
  },

  // POST /api/modul (US-06: Pengunggahan Modul PDF fisik oleh Tentor)
  uploadModul: async (req, res) => {
    const uploadedFile = req.file;
    const cleanupTemp = () => {
      if (uploadedFile && fs.existsSync(uploadedFile.path)) {
        try { fs.unlinkSync(uploadedFile.path); } catch (e) {}
      }
    };

    try {
      const { jenjang, mapel, bab, subbab, deskripsi } = req.body;

      // Ambil metadata nama_asli dan file_size dari req.file atau fallback req.body
      const nama_asli = uploadedFile ? uploadedFile.originalname : req.body.nama_asli;
      const file_size_bytes = uploadedFile ? uploadedFile.size : (req.body.file_size_bytes || 2500000);

      let kelas = req.body.kelas;
      if (!kelas && jenjang !== 'SNBT') {
        const parentBab = (db.read().bab || []).find(b => b.judul === bab && b.jenjang === jenjang);
        if (parentBab && parentBab.kelas) kelas = parentBab.kelas;
      }

      // Validasi hak akses tentor sesuai kelas & mapel ampuan per kelas
      if (req.user && req.user.role === 'tentor') {
        const data = db.read();
        const jObj = J.findJenjang(data, jenjang);
        const hasKelas = jObj ? jObj.has_kelas : (jenjang !== 'SNBT');
        if (!A.tentorCanJenjang(req.user, jenjang, data) || (hasKelas && kelas && !A.tentorCanKelas(req.user, jenjang, kelas, data)) || !A.tentorCanMapel(req.user, jenjang, mapel, hasKelas ? kelas : null, data)) {
          cleanupTemp();
          return res.status(403).json({
            success: false,
            message: 'Anda hanya dapat mengunggah modul pada kelas dan mata pelajaran yang Anda ampu.'
          });
        }
      }

      // Validasi kelengkapan data
      if (!jenjang || !mapel || !bab || !subbab || !nama_asli) {
        cleanupTemp();
        return res.status(400).json({
          success: false,
          message: 'Jenjang, mata pelajaran, bab, sub-bab, dan berkas bahan ajar wajib dipilih.'
        });
      }

      // Validasi ekstensi berkas (PDF, Word, PPT, Video)
      const fileMeta = detectFileMeta(nama_asli);
      if (!fileMeta) {
        cleanupTemp();
        return res.status(400).json({
          success: false,
          message: 'Format berkas tidak didukung. Gunakan PDF, Word (.doc/.docx), PPT, atau Video (.mp4/.webm/.mov).'
        });
      }

      // Validasi batas ukuran maksimum: 50 MB
      const MAX_SIZE = 50 * 1024 * 1024;
      if (file_size_bytes && Number(file_size_bytes) > MAX_SIZE) {
        cleanupTemp();
        return res.status(400).json({
          success: false,
          message: 'Ukuran berkas melebihi batas maksimum 50 MB.'
        });
      }

      const uploaderId = req.user ? req.user.id : null;
      const uploaderName = req.user ? req.user.nama_lengkap : (req.body.uploaded_by_name || 'Tentor');
      const hashName = 'modul_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now() + fileMeta.ext;
      const targetDiskPath = path.join(STORAGE_DIR, hashName);
      const modulInfo = { jenjang, kelas, mapel, bab, subbab, uploaded_by_name: uploaderName };

      let pageCount = null;
      let actualFileSize = Number(file_size_bytes) || 0;

      if (fileMeta.tipe === 'PDF') {
        let stamped;
        if (uploadedFile && fs.existsSync(uploadedFile.path)) {
          // Validasi Magic Bytes (%PDF)
          const buf = fs.readFileSync(uploadedFile.path);
          if (buf.slice(0, 4).toString('utf8') !== '%PDF') {
            cleanupTemp();
            return res.status(400).json({
              success: false,
              message: 'Format berkas tidak valid. Berkas bukan merupakan dokumen PDF sah.'
            });
          }

          try {
            stamped = await stampPdf(buf, modulInfo);
          } catch (e) {
            cleanupTemp();
            return res.status(400).json({
              success: false,
              message: 'Berkas PDF tidak dapat dibaca (rusak atau terkunci kata sandi).'
            });
          }
          cleanupTemp();
        } else {
          stamped = await generateFullModulPdf(modulInfo);
        }
        fs.writeFileSync(targetDiskPath, stamped.buffer);
        actualFileSize = stamped.buffer.length;
        pageCount = stamped.pageCount;
      } else {
        if (!uploadedFile || !fs.existsSync(uploadedFile.path)) {
          return res.status(400).json({
            success: false,
            message: 'Berkas unggahan tidak ditemukan.'
          });
        }
        fs.copyFileSync(uploadedFile.path, targetDiskPath);
        actualFileSize = fs.statSync(targetDiskPath).size;
        cleanupTemp();
      }

      const newModul = db.addModul({
        jenjang,
        kelas,
        mapel,
        bab,
        subbab,
        deskripsi: String(deskripsi || '').trim(),
        tipe: fileMeta.tipe,
        mime_type: fileMeta.mime,
        halaman: pageCount,
        ukuran: formatSize(actualFileSize),
        ukuran_byte: actualFileSize,
        file_path: `/storage/moduls/${hashName}`,
        uploaded_by: uploaderId,
        uploaded_by_name: uploaderName,
        nama_asli,
        nama_hash: hashName
      });

      return res.status(201).json({
        success: true,
        message: 'Bahan ajar berhasil diunggah dan terdistribusi ke materi siswa.',
        data: newModul
      });
    } catch (err) {
      cleanupTemp();
      return res.status(400).json({
        success: false,
        message: err.message || 'Gagal mengunggah modul.'
      });
    }
  },

  // GET /api/modul/:id/download (US-07 Pengunduhan Berkas Fisik PDF)
  downloadModul: async (req, res) => {
    try {
      const modul = db.findModulById(req.params.id);
      if (!modul) {
        return res.status(404).json({
          success: false,
          message: 'Dokumen modul tidak ditemukan.'
        });
      }

      const diskPath = await ensureModulFile(modul);
      const mimeType = modul.mime_type || (detectFileMeta(modul.nama_asli) || {}).mime || 'application/pdf';
      return res.sendFile(diskPath, {
        headers: {
          'Content-Type': mimeType,
          'Content-Disposition': contentDisposition('attachment', safeFileName(modul))
        }
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: 'Gagal mengunduh berkas: ' + err.message
      });
    }
  },

  // GET /api/modul/:id/file (Streaming In-Browser PDF Viewer / Tab Baru)
  streamModul: async (req, res) => {
    try {
      const modul = db.findModulById(req.params.id);
      if (!modul) {
        return res.status(404).json({
          success: false,
          message: 'Dokumen modul tidak ditemukan.'
        });
      }

      const diskPath = await ensureModulFile(modul);
      const mimeType = modul.mime_type || (detectFileMeta(modul.nama_asli) || {}).mime || 'application/pdf';
      return res.sendFile(diskPath, {
        headers: {
          'Content-Type': mimeType,
          'Content-Disposition': contentDisposition('inline', safeFileName(modul))
        }
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: 'Gagal memuat pratinjau berkas: ' + err.message
      });
    }
  },

  // DELETE /api/modul/:id
  deleteModul: (req, res) => {
    try {
      const id = req.params.id;
      const modul = db.findModulById(id);
      if (modul && req.user && req.user.role === 'tentor') {
        const data = db.read();
        const jObj = J.findJenjang(data, modul.jenjang);
        const hasKelas = jObj ? jObj.has_kelas : (modul.jenjang !== 'SNBT');
        if (!A.tentorCanJenjang(req.user, modul.jenjang, data) || (hasKelas && modul.kelas && !A.tentorCanKelas(req.user, modul.jenjang, modul.kelas, data)) || !A.tentorCanMapel(req.user, modul.jenjang, modul.mapel, hasKelas ? modul.kelas : null, data)) {
          return res.status(403).json({
            success: false,
            message: 'Modul ini berada di luar kelas atau mata pelajaran yang Anda ampu.'
          });
        }
      }
      db.deleteModul(id);
      return res.status(200).json({
        success: true,
        message: 'Modul berhasil dihapus dari repositori.'
      });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err.message || 'Gagal menghapus modul.'
      });
    }
  }
};

module.exports = modulController;
