// ==============================================================================
// SOAL CONTROLLER (backend/controllers/soalController.js)
// Iterasi 2: Bank Soal (US-08/09), Paket Kuis (US-10/11/12), Pengerjaan &
// Auto-grading (US-13/14/15) dan agregasi Performance.
// Timer dijangkarkan di server (deadline_at) sehingga tidak bisa dimanipulasi klien.
// ==============================================================================

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const db = require('../config/database');
const A = require('../config/akses');
const J = require('../config/jadwal');

const SOAL_DIR = process.env.VERCEL
  ? path.join('/tmp', 'artha-soal')
  : path.join(__dirname, '..', 'storage', 'soal');
fs.mkdirSync(SOAL_DIR, { recursive: true });

const OPSI = ['A', 'B', 'C', 'D', 'E'];
const GRACE_MS = 3000; // toleransi jaringan untuk simpan jawaban terakhir

// ---------------------------------------------------------------- upload gambar
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, SOAL_DIR),
  filename: (req, file, cb) => {
    const ext = file.mimetype === 'image/png' ? '.png' : '.jpg';
    cb(null, `soal-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (['image/jpeg', 'image/png'].includes(file.mimetype)) return cb(null, true);
    cb(new Error('Format gambar harus JPG atau PNG.'));
  }
}).fields([{ name: 'gambar', maxCount: 1 }].concat(OPSI.map(k => ({ name: `gambar_${k}`, maxCount: 1 }))));

const uploadMiddleware = (req, res, next) => {
  upload(req, res, err => {
    if (!err) return next();
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran gambar maksimal 2 MB.' : err.message;
    return res.status(400).json({ success: false, message: msg });
  });
};

const singleUpload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (['image/jpeg', 'image/png'].includes(file.mimetype)) return cb(null, true);
    cb(new Error('Format gambar harus JPG atau PNG.'));
  }
}).single('gambar');

const uploadSingleMiddleware = (req, res, next) => {
  singleUpload(req, res, err => {
    if (!err) return next();
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran gambar maksimal 2 MB.' : err.message;
    return res.status(400).json({ success: false, message: msg });
  });
};

const uploadImage = (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'Tidak ada berkas gambar yang diunggah.' });
  return res.status(200).json({
    success: true,
    message: 'Gambar berhasil diunggah.',
    data: { url: `/storage/soal/${req.file.filename}` }
  });
};

// ---------------------------------------------------------------- helper umum
const ok = (res, data, message = 'OK', code = 200) => res.status(code).json({ success: true, message, data });
const fail = (res, message, code = 400) => res.status(code).json({ success: false, message });
const isTentor = u => u && u.role === 'tentor';
const nextId = list => (list.length ? Math.max(...list.map(x => x.id || 0)) + 1 : 1);
const nowMs = () => Date.now();

function tentorCanJenjang(user, jenjang, data = null) {
  return A.tentorCanJenjang(user, jenjang, data);
}
// Kuis boleh diakses tentor bila kelasnya diampu dan minimal satu mapelnya diampu pada kelas tersebut.
function tentorCanKuis(user, k, data = null) {
  return A.tentorCanKelas(user, k.jenjang, k.kelas, data) && A.tentorPunyaMapel(user, k.jenjang, mapelKuis(k), k.kelas, data);
}
function userKelas(user) {
  return user.kelas_nama || A.kelasDariLabel(user.kelas);
}
function removeFile(url) {
  if (!url) return;
  const f = path.join(SOAL_DIR, path.basename(url));
  if (f.startsWith(SOAL_DIR) && fs.existsSync(f)) { try { fs.unlinkSync(f); } catch (e) { /* abaikan */ } }
}
function cleanupUploaded(files) {
  Object.values(files || {}).flat().forEach(f => { try { fs.unlinkSync(f.path); } catch (e) { /* abaikan */ } });
}
const fileUrl = f => (f ? `/storage/soal/${f.filename}` : null);

// Versi aman untuk siswa: tanpa kunci & pembahasan
function soalUntukSiswa(q) {
  return {
    id: q.id, teks: q.teks, gambar: q.gambar, bab_judul: q.bab_judul, subbab_judul: q.subbab_judul,
    subtes: q.subtes || null,
    opsi: OPSI.map(k => ({ key: k, teks: q.opsi[k].teks, gambar: q.opsi[k].gambar }))
  };
}

// ---------------------------------------------------------------- penilaian
function hitungNilai(p, kuis, data) {
  const soal = kuis.soal_ids.map(id => data.bank_soal.find(q => q.id === id)).filter(Boolean);
  let benar = 0, salah = 0, kosong = 0;
  soal.forEach(q => {
    const j = p.jawaban[q.id];
    if (!j) kosong++;
    else if (j === q.kunci) benar++;
    else salah++;
  });
  const total = soal.length || 1;
  p.benar = benar; p.salah = salah; p.kosong = kosong;
  p.skor = Math.round((benar / total) * 10000) / 100;
}

// Finalisasi lazy: bila batas waktu lewat, pengerjaan otomatis dikumpulkan
function autoFinalize(p, data) {
  if (p.status !== 'IN_PROGRESS') return false;
  if (nowMs() <= new Date(p.deadline_at).getTime() + GRACE_MS) return false;
  const kuis = data.kuis.find(k => k.id === p.kuis_id);
  if (!kuis) return false;
  p.status = 'AUTO_SUBMITTED';
  p.submitted_at = p.deadline_at;
  hitungNilai(p, kuis, data);
  return true;
}
function finalizeAll(data) {
  let changed = false;
  (data.pengerjaan || []).forEach(p => { if (autoFinalize(p, data)) changed = true; });
  if (changed) db.write(data);
}

function kuisWindow(k) {
  const t = nowMs();
  if (k.status !== 'ACTIVE') return { open: false, alasan: k.status === 'CLOSED' ? 'Sesi sudah ditutup tentor.' : 'Kuis belum dibuka.' };
  if (k.mulai && t < new Date(k.mulai).getTime()) return { open: false, alasan: 'Belum waktunya dimulai.' };
  if (k.selesai && t > new Date(k.selesai).getTime()) return { open: false, alasan: 'Batas waktu pengerjaan sudah lewat.' };
  return { open: true, alasan: null };
}

function ringkasAttempt(p) {
  return {
    id: p.id, attempt: p.attempt, status: p.status, skor: p.skor, benar: p.benar, salah: p.salah, kosong: p.kosong,
    started_at: p.started_at, submitted_at: p.submitted_at
  };
}

// ============================================================================
// BANK SOAL
// ============================================================================
function parseSoalBody(req, existing) {
  const b = req.body || {};
  const files = req.files || {};
  const data = db.read();
  const bab = data.bab.find(x => x.id === Number(b.bab_id));
  const sub = data.subbab.find(x => x.id === Number(b.subbab_id));
  if (!bab) throw new Error('Bab wajib dipilih.');
  if (!sub || sub.bab_id !== bab.id) throw new Error('Sub-bab wajib dipilih dan harus milik bab tersebut.');
  if (!tentorCanJenjang(req.user, bab.jenjang, data) || !A.tentorCanKelas(req.user, bab.jenjang, bab.kelas, data) || !A.tentorCanMapel(req.user, bab.jenjang, bab.mapel, bab.kelas, data)) {
    const e = new Error('Anda hanya berwenang mengelola soal pada kelas dan mata pelajaran yang Anda ampu.');
    e.code = 403;
    throw e;
  }

  const teks = (b.teks || '').trim();
  const gambar = files.gambar ? fileUrl(files.gambar[0]) : (b.hapus_gambar === '1' ? null : (existing ? existing.gambar : null));
  if (!teks && !gambar) throw new Error('Isi soal wajib berupa teks atau gambar.');

  const opsi = {};
  OPSI.forEach(k => {
    const t = (b[`opsi_${k}`] || '').trim();
    const g = files[`gambar_${k}`] ? fileUrl(files[`gambar_${k}`][0])
      : (b[`hapus_gambar_${k}`] === '1' ? null : (existing ? existing.opsi[k].gambar : null));
    if (!t && !g) throw new Error(`Opsi ${k} wajib berisi teks atau gambar.`);
    opsi[k] = { teks: t, gambar: g };
  });
  if (!OPSI.includes(b.kunci)) throw new Error('Kunci jawaban wajib dipilih (A-E).');
  const tingkat = ['Mudah', 'Sedang', 'Sulit'].includes(b.tingkat) ? b.tingkat : 'Sedang';

  return {
    jenjang: bab.jenjang, kelas: bab.kelas, semester: bab.semester || null, mapel: bab.mapel,
    bab_id: bab.id, bab_judul: bab.judul, subbab_id: sub.id, subbab_judul: sub.judul,
    tingkat, teks, gambar, opsi, kunci: b.kunci, pembahasan: (b.pembahasan || '').trim()
  };
}

function soalDipakaiKuis(data, soalId) {
  return data.kuis.filter(k => k.soal_ids.includes(soalId));
}

const bankSoal = {
  list: (req, res) => {
    const data = db.read();
    const q = req.query;
    let rows = data.bank_soal;
    rows = rows.filter(s => A.tentorCanJenjang(req.user, s.jenjang, data) && A.tentorCanKelas(req.user, s.jenjang, s.kelas, data) && A.tentorCanMapel(req.user, s.jenjang, s.mapel, s.kelas, data));
    if (q.jenjang && q.jenjang !== 'Semua') rows = rows.filter(s => s.jenjang === q.jenjang);
    if (q.kelas) rows = rows.filter(s => s.kelas === q.kelas);
    if (q.semester) rows = rows.filter(s => Number(s.semester) === Number(q.semester));
    if (q.mapel) rows = rows.filter(s => s.mapel === q.mapel);
    if (q.bab_ids) { const ids = q.bab_ids.split(',').map(Number); rows = rows.filter(s => ids.includes(s.bab_id)); }
    if (q.subbab_ids) { const ids = q.subbab_ids.split(',').map(Number); rows = rows.filter(s => ids.includes(s.subbab_id)); }
    if (q.tingkat) rows = rows.filter(s => s.tingkat === q.tingkat);
    if (q.q) rows = rows.filter(s => (s.teks || '').toLowerCase().includes(q.q.toLowerCase()));
    rows = rows.map(s => Object.assign({}, s, { dipakai_kuis: soalDipakaiKuis(data, s.id).length }));
    return ok(res, rows.sort((a, b) => b.id - a.id));
  },

  create: (req, res) => {
    try {
      const data = db.read();
      const item = Object.assign({ id: nextId(data.bank_soal) }, parseSoalBody(req), {
        created_by: req.user.id, created_at: new Date().toISOString()
      });
      data.bank_soal.push(item);
      db.write(data);
      return ok(res, item, 'Soal berhasil disimpan ke bank soal.', 201);
    } catch (e) {
      cleanupUploaded(req.files);
      return fail(res, e.message, e.code === 403 ? 403 : 400);
    }
  },

  update: (req, res) => {
    try {
      const data = db.read();
      const idx = data.bank_soal.findIndex(s => s.id === Number(req.params.id));
      if (idx < 0) { cleanupUploaded(req.files); return fail(res, 'Soal tidak ditemukan.', 404); }
      const old = data.bank_soal[idx];
      if (!tentorCanJenjang(req.user, old.jenjang, data) || !A.tentorCanKelas(req.user, old.jenjang, old.kelas, data) || !A.tentorCanMapel(req.user, old.jenjang, old.mapel, old.kelas, data)) { cleanupUploaded(req.files); return fail(res, 'Akses ditolak.', 403); }
      const upd = parseSoalBody(req, old);
      // hapus berkas lama yang diganti/dihapus
      if (old.gambar && old.gambar !== upd.gambar) removeFile(old.gambar);
      OPSI.forEach(k => { if (old.opsi[k].gambar && old.opsi[k].gambar !== upd.opsi[k].gambar) removeFile(old.opsi[k].gambar); });
      data.bank_soal[idx] = Object.assign({}, old, upd, { updated_at: new Date().toISOString() });
      db.write(data);
      return ok(res, data.bank_soal[idx], 'Soal berhasil diperbarui.');
    } catch (e) {
      cleanupUploaded(req.files);
      return fail(res, e.message, e.code === 403 ? 403 : 400);
    }
  },

  remove: (req, res) => {
    const data = db.read();
    const id = Number(req.params.id);
    const idx = data.bank_soal.findIndex(s => s.id === id);
    if (idx < 0) return fail(res, 'Soal tidak ditemukan.', 404);
    const s = data.bank_soal[idx];
    if (!tentorCanJenjang(req.user, s.jenjang, data) || !A.tentorCanKelas(req.user, s.jenjang, s.kelas, data) || !A.tentorCanMapel(req.user, s.jenjang, s.mapel, s.kelas, data)) return fail(res, 'Akses ditolak.', 403);
    const used = soalDipakaiKuis(data, id);
    const terkunci = used.filter(k => k.status !== 'DRAFT' || data.pengerjaan.some(p => p.kuis_id === k.id));
    if (terkunci.length) {
      return fail(res, `Soal tidak dapat dihapus karena dipakai pada kuis: ${terkunci.map(k => k.judul).join(', ')}.`, 409);
    }
    used.forEach(k => { k.soal_ids = k.soal_ids.filter(x => x !== id); });
    removeFile(s.gambar); OPSI.forEach(k => removeFile(s.opsi[k].gambar));
    data.bank_soal.splice(idx, 1);
    db.write(data);
    return ok(res, null, 'Soal berhasil dihapus.');
  }
};

// ============================================================================
// KUIS
// ============================================================================
function kuisStat(data, k) {
  const ps = data.pengerjaan.filter(p => p.kuis_id === k.id && p.status !== 'IN_PROGRESS');
  const peserta = new Set(ps.map(p => p.user_id)).size;
  const avg = ps.length ? Math.round(ps.reduce((a, p) => a + p.skor, 0) / ps.length * 10) / 10 : null;
  return { peserta, jumlah_pengerjaan: ps.length, rata_rata: avg };
}

function parseKuisBody(req, existing) {
  const b = req.body || {};
  const data = db.read();
  const judul = (b.judul || '').trim();
  if (!judul) throw new Error('Judul kuis wajib diisi.');
  const durasi = Number(b.durasi_menit);
  if (!Number.isInteger(durasi) || durasi < 1 || durasi > 300) throw new Error('Durasi harus berupa bilangan bulat 1-300 menit.');
  
  const targetStatus = b.status || (existing ? existing.status : 'DRAFT');
  let soalIds = [];

  // Jika dikirim soal_list (Google Forms / Quizizz style builder):
  if (Array.isArray(b.soal_list)) {
    b.soal_list.forEach(sq => {
      const teks = (sq.teks || '').trim();
      const gambar = sq.gambar || null;
      if (!teks && !gambar) return; // lewati soal kosong

      const opsi = {};
      OPSI.forEach(k => {
        const op = (sq.opsi && sq.opsi[k]) ? sq.opsi[k] : {};
        opsi[k] = {
          teks: (op.teks || '').trim(),
          gambar: op.gambar || null
        };
      });

      const kunci = OPSI.includes(sq.kunci) ? sq.kunci : 'A';
      const pembahasan = (sq.pembahasan || '').trim();
      const gambar_pembahasan = sq.gambar_pembahasan || null;
      const babId = Number(sq.bab_id) || (Array.isArray(b.bab_ids) && b.bab_ids[0]) || 1;
      const subbabId = Number(sq.subbab_id) || (Array.isArray(b.subbab_ids) && b.subbab_ids[0]) || 1;

      const babObj = (data.bab || []).find(x => x.id === babId) || {};
      const subObj = (data.subbab || []).find(x => x.id === subbabId) || {};
      const resolvedJenjang = req.user.jenjang && req.user.jenjang !== 'Semua' ? req.user.jenjang : (b.jenjang || babObj.jenjang || 'SMA');
      const subtes = sq.subtes || (resolvedJenjang === 'SNBT' ? (babObj.mapel || sq.mapel || null) : null);

      let soalItem;
      if (sq.id && data.bank_soal.some(s => s.id === Number(sq.id))) {
        const qIdx = data.bank_soal.findIndex(s => s.id === Number(sq.id));
        soalItem = Object.assign(data.bank_soal[qIdx], {
          teks,
          gambar,
          opsi,
          kunci,
          pembahasan,
          gambar_pembahasan,
          subtes,
          bab_id: babId,
          bab_judul: subtes || babObj.judul || sq.bab_judul || 'Bab Umum',
          subbab_id: subbabId,
          subbab_judul: subtes || subObj.judul || sq.subbab_judul || 'Sub-bab Umum',
          mapel: sq.mapel || (Array.isArray(b.mapels) && b.mapels[0]) || (Array.isArray(b.mapel) ? b.mapel[0] : b.mapel) || babObj.mapel || (subtes ? 'Simulasi UTBK / SNBT' : 'Matematika'),
          kelas: b.kelas || babObj.kelas || (b.jenjang === 'SNBT' ? 'Persiapan SNBT' : 'Kelas 11'),
          semester: b.semester ? Number(b.semester) : (babObj.semester || 1),
          jenjang: req.user.jenjang && req.user.jenjang !== 'Semua' ? req.user.jenjang : (b.jenjang || babObj.jenjang || 'SMA'),
          tingkat: sq.tingkat || 'Sedang',
          updated_at: new Date().toISOString()
        });
      } else {
        const newId = nextId(data.bank_soal);
        soalItem = {
          id: newId,
          jenjang: req.user.jenjang && req.user.jenjang !== 'Semua' ? req.user.jenjang : (b.jenjang || babObj.jenjang || 'SMA'),
          kelas: b.kelas || babObj.kelas || (b.jenjang === 'SNBT' ? 'Persiapan SNBT' : 'Kelas 11'),
          semester: b.semester ? Number(b.semester) : (babObj.semester || 1),
          mapel: sq.mapel || (Array.isArray(b.mapels) && b.mapels[0]) || (Array.isArray(b.mapel) ? b.mapel[0] : b.mapel) || babObj.mapel || (subtes ? 'Simulasi UTBK / SNBT' : 'Matematika'),
          bab_id: babId,
          bab_judul: subtes || babObj.judul || sq.bab_judul || 'Bab Umum',
          subbab_id: subbabId,
          subbab_judul: subtes || subObj.judul || sq.subbab_judul || 'Sub-bab Umum',
          tingkat: sq.tingkat || 'Sedang',
          teks,
          gambar,
          opsi,
          kunci,
          pembahasan,
          gambar_pembahasan,
          subtes,
          created_by: req.user.id,
          created_at: new Date().toISOString()
        };
        data.bank_soal.push(soalItem);
      }
      soalIds.push(soalItem.id);
    });
  } else if (Array.isArray(b.soal_ids)) {
    soalIds = Array.from(new Set(b.soal_ids.map(Number)));
  } else if (existing && Array.isArray(existing.soal_ids)) {
    soalIds = existing.soal_ids;
  }

  if (existing && targetStatus === 'ACTIVE' && !soalIds.length) {
    throw new Error('Kuis wajib memiliki minimal 1 butir soal untuk dapat dibuka sesinya.');
  }

  let jenjang = req.user.jenjang && req.user.jenjang !== 'Semua' ? req.user.jenjang : (b.jenjang || 'SMA');
  let kelas = b.kelas || (existing ? existing.kelas : 'Kelas 11');
  let semester = b.semester ? Number(b.semester) : (existing ? existing.semester : 1);
  let mapels = Array.isArray(b.mapels) ? b.mapels : (Array.isArray(b.mapel) ? b.mapel : (typeof b.mapel === 'string' ? b.mapel.split(',').map(s => s.trim()).filter(Boolean) : (existing && existing.mapels ? existing.mapels : [])));
  let mapel = mapels.length > 0 ? mapels.join(', ') : (b.mapel || (existing ? existing.mapel : 'Matematika'));

  if (soalIds.length > 0) {
    const soal = soalIds.map(id => data.bank_soal.find(s => s.id === id)).filter(Boolean);
    if (soal.length > 0) {
      if (!b.jenjang) jenjang = soal[0].jenjang;
      if (!b.kelas) kelas = soal[0].kelas;
      if (!b.semester && soal[0].semester) semester = soal[0].semester;
      if (!b.mapel && !b.mapels) {
        const foundMapels = Array.from(new Set(soal.map(s => s.mapel)));
        mapel = foundMapels.length === 1 ? foundMapels[0] : foundMapels.join(', ');
        mapels = foundMapels;
      }
    }
  }

  if (!tentorCanJenjang(req.user, jenjang, data)) {
    const e = new Error('Anda tidak mengampu jenjang ini.');
    e.code = 403;
    throw e;
  }
  if (!A.tentorCanKelas(req.user, jenjang, kelas, data)) {
    const e = new Error(`Anda tidak mengampu ${kelas}.`);
    e.code = 403;
    throw e;
  }
  if (!A.tentorCanMapel(req.user, jenjang, mapels.length ? mapels : mapel, kelas, data)) {
    const e = new Error('Mata pelajaran tidak sesuai dengan penugasan kelas ini.');
    e.code = 403;
    throw e;
  }

  const mulai = b.mulai ? new Date(b.mulai) : null;
  const selesai = b.selesai ? new Date(b.selesai) : null;
  if ((mulai && isNaN(mulai)) || (selesai && isNaN(selesai))) throw new Error('Format jadwal tidak valid.');
  if (mulai && selesai && selesai <= mulai) throw new Error('Waktu selesai harus setelah waktu mulai.');
  if (mulai && selesai && (selesai - mulai) < durasi * 60000) throw new Error('Rentang jadwal lebih pendek daripada durasi pengerjaan.');

  const babIds = Array.isArray(b.bab_ids) ? b.bab_ids.map(Number) : (existing ? existing.bab_ids : []);
  const subbabIds = Array.isArray(b.subbab_ids) ? b.subbab_ids.map(Number) : (existing ? existing.subbab_ids : []);

  db.write(data);

  return {
    judul,
    deskripsi: (b.deskripsi || '').trim(),
    tipe: ['Kuis', 'UTS', 'UAS', 'Tryout'].includes(b.tipe) ? b.tipe : 'Kuis',
    jenjang,
    kelas,
    semester,
    mapel,
    mapels,
    bab_id: b.bab_id ? Number(b.bab_id) : (existing ? existing.bab_id : null),
    bab_judul: b.bab_judul || (existing ? existing.bab_judul : null),

    bab_ids: babIds,
    subbab_ids: subbabIds,
    soal_ids: soalIds,
    durasi_menit: durasi,
    status: targetStatus,
    mulai: mulai ? mulai.toISOString() : null,
    selesai: selesai ? selesai.toISOString() : null,
    tampil_pembahasan: b.tampil_pembahasan !== false && b.tampil_pembahasan !== 'false'
  };
}

const kuis = {
  list: (req, res) => {
    const data = db.read();
    finalizeAll(data);
    const q = req.query;
    if (isTentor(req.user)) {
      let rows = data.kuis;
      rows = rows.filter(k => tentorCanKuis(req.user, k));
      if (q.kelas && q.kelas !== 'Semua') rows = rows.filter(k => k.kelas === q.kelas);
      if (q.semester && q.semester !== 'Semua') rows = rows.filter(k => Number(k.semester) === Number(q.semester));
      if (q.mapel && q.mapel !== 'Semua') rows = rows.filter(k => k.mapel === q.mapel);
      if (q.status && q.status !== 'Semua') rows = rows.filter(k => k.status === q.status);
      if (q.q) {
        const kw = q.q.toLowerCase();
        rows = rows.filter(k => (k.judul || '').toLowerCase().includes(kw) || (k.deskripsi || '').toLowerCase().includes(kw));
      }
      return ok(res, rows.map(k => {
        const creator = data.users.find(u => u.id === k.created_by);
        const created_by_name = creator ? (creator.nama_lengkap || creator.username) : 'Tentor';
        return Object.assign({}, k, kuisStat(data, k), {
          created_by_name,
          jumlah_soal: (k.soal_ids || []).length
        });
      }).sort((a, b) => b.id - a.id));
    }
    const kelas = userKelas(req.user);
    let rows = data.kuis.filter(k => k.jenjang === req.user.jenjang && k.status !== 'DRAFT');
    if (kelas) rows = rows.filter(k => k.kelas === kelas);
    if (q.semester) rows = rows.filter(k => Number(k.semester) === Number(q.semester));
    const mine = data.pengerjaan.filter(p => p.user_id === req.user.id);
    return ok(res, rows.map(k => {
      const attempts = mine.filter(p => p.kuis_id === k.id).sort((a, b) => a.attempt - b.attempt);
      const done = attempts.filter(p => p.status !== 'IN_PROGRESS');
      const w = kuisWindow(k);
      const creator = data.users.find(u => u.id === k.created_by);
      const created_by_name = creator ? (creator.nama_lengkap || creator.username) : 'Tentor';
      return {
        id: k.id, judul: k.judul, deskripsi: k.deskripsi, tipe: k.tipe, mapel: k.mapel, semester: k.semester,
        kelas: k.kelas, status: k.status, durasi_menit: k.durasi_menit, jumlah_soal: (k.soal_ids || []).length,
        created_by_name,
        mulai: k.mulai, selesai: k.selesai, bisa_mulai: w.open, alasan_tutup: w.alasan,
        tampil_pembahasan: k.tampil_pembahasan,
        sedang_berjalan: attempts.find(p => p.status === 'IN_PROGRESS') ? attempts.find(p => p.status === 'IN_PROGRESS').id : null,
        attempts: done.map(ringkasAttempt),
        skor_terbaik: done.length ? Math.max(...done.map(p => p.skor)) : null,
        skor_terakhir: done.length ? done[done.length - 1].skor : null
      };
    }).sort((a, b) => b.id - a.id));
  },

  detail: (req, res) => {
    const data = db.read();
    finalizeAll(data);
    const k = data.kuis.find(x => x.id === Number(req.params.id));
    if (!k) return fail(res, 'Kuis tidak ditemukan.', 404);
    if (!tentorCanKuis(req.user, k)) return fail(res, 'Akses ditolak.', 403);
    
    const creator = data.users.find(u => u.id === k.created_by);
    const created_by_name = creator ? (creator.nama_lengkap || creator.username) : 'Tentor';

    // Pengerjaan yang sudah selesai untuk kuis ini
    const ps = data.pengerjaan.filter(p => p.kuis_id === k.id && p.status !== 'IN_PROGRESS');
    const pesertaSet = new Set(ps.map(p => p.user_id));
    const total_pengerjaan = ps.length;
    const skorList = ps.map(p => p.skor);
    const rata_rata = skorList.length ? Math.round(skorList.reduce((a, b) => a + b, 0) / skorList.length * 10) / 10 : null;
    const skor_tertinggi = skorList.length ? Math.max(...skorList) : null;
    const skor_terendah = skorList.length ? Math.min(...skorList) : null;

    // Rekapitulasi per peserta (untuk panel samping kanan)
    const byUser = {};
    ps.forEach(p => { (byUser[p.user_id] = byUser[p.user_id] || []).push(p); });
    const peserta = Object.keys(byUser).map(uid => {
      const u = data.users.find(x => x.id === Number(uid)) || {};
      const list = byUser[uid].sort((a, b) => a.attempt - b.attempt);
      const latest = list[list.length - 1];
      return {
        user_id: Number(uid),
        nama_lengkap: u.nama_lengkap || u.username,
        kelas: u.kelas || k.kelas,
        attempts_count: list.length,
        skor_terbaik: Math.max(...list.map(p => p.skor)),
        skor_terakhir: latest.skor,
        last_submitted_at: latest.submitted_at,
        attempts: list.map(p => {
          const salahNomor = [];
          (k.soal_ids || []).forEach((sid, idx) => {
            const q = data.bank_soal.find(s => s.id === sid);
            if (q && (!p.jawaban || !p.jawaban[sid] || p.jawaban[sid] !== q.kunci)) {
              salahNomor.push(idx + 1);
            }
          });
          return {
            attempt: p.attempt,
            skor: p.skor,
            benar: p.benar,
            salah: (p.salah || 0) + (p.kosong || 0),
            kosong: p.kosong || 0,
            submitted_at: p.submitted_at,
            soal_salah_nomor: salahNomor
          };
        })
      };
    }).sort((a, b) => b.skor_terbaik - a.skor_terbaik);

    // Butir soal dengan diagnostik instan per butir
    const soal = (k.soal_ids || []).map((id, idx) => {
      const q = data.bank_soal.find(s => s.id === id);
      if (!q) return null;
      
      let benar = 0, salah = 0, kosong = 0;
      const sebaran = { A: 0, B: 0, C: 0, D: 0, E: 0, KOSONG: 0 };
      
      ps.forEach(p => {
        const ans = p.jawaban ? p.jawaban[id] : null;
        if (!ans) {
          kosong++;
          sebaran.KOSONG++;
        } else {
          if (sebaran[ans] !== undefined) sebaran[ans]++;
          if (ans === q.kunci) benar++;
          else salah++;
        }
      });

      const total = ps.length;
      const salahTotal = salah + kosong;
      const persen_benar = total > 0 ? Math.round((benar / total) * 100) : 0;
      const persen_salah = total > 0 ? (100 - persen_benar) : 0;

      return Object.assign({}, q, {
        nomor: idx + 1,
        diagnostik: {
          total_peserta: pesertaSet.size,
          total_pengerjaan: total,
          benar,
          salah: salahTotal,
          kosong,
          persen_benar,
          persen_salah,
          sebaran
        }
      });
    }).filter(Boolean);

    return ok(res, Object.assign({}, k, {
      created_by_name,
      kuis_stat: {
        total_peserta: pesertaSet.size,
        total_pengerjaan,
        rata_rata,
        skor_tertinggi,
        skor_terendah
      },
      peserta,
      soal
    }));
  },

  create: (req, res) => {
    try {
      const parsed = parseKuisBody(req);
      const data = db.read();
      const item = Object.assign({ id: nextId(data.kuis) }, parsed, {
        created_by: req.user.id,
        created_at: new Date().toISOString()
      });
      data.kuis.push(item);
      db.write(data);
      return ok(res, item, `Paket kuis berhasil disimpan (${item.status === 'ACTIVE' ? 'SESI DIBUKA' : 'DRAFT'}).`, 201);
    } catch (e) { return fail(res, e.message, e.code === 403 ? 403 : 400); }
  },

  update: (req, res) => {
    try {
      const initialData = db.read();
      const initialIdx = initialData.kuis.findIndex(k => k.id === Number(req.params.id));
      if (initialIdx < 0) return fail(res, 'Kuis tidak ditemukan.', 404);
      const old = initialData.kuis[initialIdx];
      if (!tentorCanKuis(req.user, old)) return fail(res, 'Akses ditolak.', 403);
      const hasAttempt = initialData.pengerjaan.some(p => p.kuis_id === old.id);
      const upd = parseKuisBody(req, old);
      if (hasAttempt) {
        if (JSON.stringify(upd.soal_ids) !== JSON.stringify(old.soal_ids)) {
          return fail(res, 'Susunan butir soal tidak dapat diubah karena sudah ada siswa yang mengerjakan kuis ini.', 409);
        }
      }
      const data = db.read();
      const idx = data.kuis.findIndex(k => k.id === Number(req.params.id));
      data.kuis[idx] = Object.assign({}, data.kuis[idx], upd, { updated_at: new Date().toISOString() });
      db.write(data);
      return ok(res, data.kuis[idx], 'Paket kuis & soal berhasil diperbarui.');
    } catch (e) { return fail(res, e.message, e.code === 403 ? 403 : 400); }
  },

  setStatus: (req, res) => {
    const data = db.read();
    const k = data.kuis.find(x => x.id === Number(req.params.id));
    if (!k) return fail(res, 'Kuis tidak ditemukan.', 404);
    if (!tentorCanKuis(req.user, k)) return fail(res, 'Akses ditolak.', 403);
    const to = req.body.status;
    const allowed = { DRAFT: ['ACTIVE'], ACTIVE: ['CLOSED', 'DRAFT'], CLOSED: ['ACTIVE'] };
    if (!(allowed[k.status] || []).includes(to)) return fail(res, `Status ${k.status} tidak dapat diubah ke ${to}.`, 409);
    if (to === 'DRAFT' && data.pengerjaan.some(p => p.kuis_id === k.id)) return fail(res, 'Kuis yang sudah dikerjakan tidak dapat dikembalikan ke DRAFT. Tutup saja sesinya.', 409);
    if (to === 'ACTIVE' && !(k.soal_ids || []).length) return fail(res, 'Kuis belum memiliki butir soal.', 409);
    k.status = to;
    db.write(data);
    return ok(res, k, to === 'ACTIVE' ? 'Sesi kuis dibuka untuk siswa.' : (to === 'CLOSED' ? 'Sesi kuis ditutup.' : 'Kuis dikembalikan ke DRAFT.'));
  },

  remove: (req, res) => {
    const data = db.read();
    const idx = data.kuis.findIndex(k => k.id === Number(req.params.id));
    if (idx < 0) return fail(res, 'Kuis tidak ditemukan.', 404);
    const k = data.kuis[idx];
    if (!tentorCanKuis(req.user, k)) return fail(res, 'Akses ditolak.', 403);
    if (data.pengerjaan.some(p => p.kuis_id === k.id)) return fail(res, 'Kuis sudah memiliki riwayat pengerjaan siswa. Tutup sesinya, jangan dihapus.', 409);
    data.kuis.splice(idx, 1);
    db.write(data);
    return ok(res, null, 'Kuis berhasil dihapus.');
  }
};

// ============================================================================
// PENGERJAAN (SISWA)
// ============================================================================
function examState(p, k, data) {
  const soal = k.soal_ids.map(id => data.bank_soal.find(s => s.id === id)).filter(Boolean).map(soalUntukSiswa);
  return {
    pengerjaan_id: p.id, attempt: p.attempt, status: p.status, jawaban: p.jawaban,
    deadline_at: p.deadline_at, server_now: new Date().toISOString(),
    kuis: { id: k.id, judul: k.judul, tipe: k.tipe, durasi_menit: k.durasi_menit, mapel: k.mapel },
    soal
  };
}

function reviewPayload(p, k, data) {
  const bolehBahas = k.tampil_pembahasan || k.status === 'CLOSED';
  const soal = k.soal_ids.map(id => data.bank_soal.find(s => s.id === id)).filter(Boolean).map((q, i) => {
    const j = p.jawaban[q.id] || null;
    const base = Object.assign(soalUntukSiswa(q), {
      nomor: i + 1, jawaban_siswa: j, benar: j ? j === q.kunci : null
    });
    if (bolehBahas) {
      base.kunci = q.kunci;
      base.pembahasan = q.pembahasan;
      base.gambar_pembahasan = q.gambar_pembahasan || null;
    }
    return base;
  });
  return {
    pengerjaan: ringkasAttempt(p), kuis: { id: k.id, judul: k.judul, tipe: k.tipe, mapel: k.mapel, jumlah_soal: k.soal_ids.length },
    pembahasan_terbuka: bolehBahas, soal
  };
}

const pengerjaan = {
  start: (req, res) => {
    if (isTentor(req.user)) return fail(res, 'Hanya siswa yang dapat mengerjakan kuis.', 403);
    const data = db.read();
    finalizeAll(data);
    const k = data.kuis.find(x => x.id === Number(req.body.kuis_id));
    if (!k) return fail(res, 'Kuis tidak ditemukan.', 404);
    const kelas = userKelas(req.user);
    if (k.jenjang !== req.user.jenjang || (kelas && k.kelas !== kelas)) return fail(res, 'Kuis ini bukan untuk kelas Anda.', 403);

    // lanjutkan pengerjaan yang masih berjalan
    const running = data.pengerjaan.find(p => p.kuis_id === k.id && p.user_id === req.user.id && p.status === 'IN_PROGRESS');
    if (running) return ok(res, examState(running, k, data), 'Melanjutkan pengerjaan sebelumnya.');

    const w = kuisWindow(k);
    if (!w.open) return fail(res, w.alasan, 403);
    const mine = data.pengerjaan.filter(p => p.kuis_id === k.id && p.user_id === req.user.id);
    const started = nowMs();
    let deadline = started + k.durasi_menit * 60000;
    if (k.selesai) deadline = Math.min(deadline, new Date(k.selesai).getTime());
    const p = {
      id: nextId(data.pengerjaan), kuis_id: k.id, user_id: req.user.id, attempt: mine.length + 1,
      started_at: new Date(started).toISOString(), deadline_at: new Date(deadline).toISOString(),
      submitted_at: null, status: 'IN_PROGRESS', jawaban: {}, skor: null, benar: null, salah: null, kosong: null
    };
    data.pengerjaan.push(p);
    db.write(data);
    return ok(res, examState(p, k, data), `Pengerjaan ke-${p.attempt} dimulai.`, 201);
  },

  saveAnswer: (req, res) => {
    const data = db.read();
    const p = data.pengerjaan.find(x => x.id === Number(req.params.id));
    if (!p || p.user_id !== req.user.id) return fail(res, 'Pengerjaan tidak ditemukan.', 404);
    if (autoFinalize(p, data)) db.write(data);
    if (p.status !== 'IN_PROGRESS') return fail(res, 'Waktu habis, pengerjaan telah dikumpulkan otomatis.', 409);
    const k = data.kuis.find(x => x.id === p.kuis_id);
    const soalId = Number(req.body.soal_id);
    if (!k.soal_ids.includes(soalId)) return fail(res, 'Soal tidak termasuk dalam kuis ini.');
    const j = req.body.jawaban;
    if (j === null || j === '' || j === undefined) delete p.jawaban[soalId];
    else if (OPSI.includes(j)) p.jawaban[soalId] = j;
    else return fail(res, 'Pilihan jawaban tidak valid.');
    db.write(data);
    return ok(res, { tersimpan: Object.keys(p.jawaban).length, server_now: new Date().toISOString() }, 'Jawaban tersimpan.');
  },

  // Sinkronisasi massal (dipakai saat koneksi sempat terputus)
  saveBulk: (req, res) => {
    const data = db.read();
    const p = data.pengerjaan.find(x => x.id === Number(req.params.id));
    if (!p || p.user_id !== req.user.id) return fail(res, 'Pengerjaan tidak ditemukan.', 404);
    if (autoFinalize(p, data)) db.write(data);
    if (p.status !== 'IN_PROGRESS') return fail(res, 'Waktu habis, pengerjaan telah dikumpulkan otomatis.', 409);
    const k = data.kuis.find(x => x.id === p.kuis_id);
    const jw = req.body.jawaban || {};
    Object.keys(jw).forEach(sid => {
      if (k.soal_ids.includes(Number(sid)) && OPSI.includes(jw[sid])) p.jawaban[sid] = jw[sid];
    });
    db.write(data);
    return ok(res, { jawaban: p.jawaban }, 'Sinkronisasi berhasil.');
  },

  submit: (req, res) => {
    const data = db.read();
    const p = data.pengerjaan.find(x => x.id === Number(req.params.id));
    if (!p || p.user_id !== req.user.id) return fail(res, 'Pengerjaan tidak ditemukan.', 404);
    const k = data.kuis.find(x => x.id === p.kuis_id);
    if (p.status === 'IN_PROGRESS') {
      const jw = req.body && req.body.jawaban;
      if (jw && !autoFinalize(p, data)) {
        Object.keys(jw).forEach(sid => { if (k.soal_ids.includes(Number(sid)) && OPSI.includes(jw[sid])) p.jawaban[sid] = jw[sid]; });
      }
      if (p.status === 'IN_PROGRESS') {
        p.status = 'SUBMITTED';
        p.submitted_at = new Date().toISOString();
        hitungNilai(p, k, data);
      }
      db.write(data);
    }
    return ok(res, reviewPayload(p, k, data), 'Jawaban berhasil dikumpulkan.');
  },

  get: (req, res) => {
    const data = db.read();
    finalizeAll(data);
    const p = data.pengerjaan.find(x => x.id === Number(req.params.id));
    if (!p) return fail(res, 'Pengerjaan tidak ditemukan.', 404);
    const k = data.kuis.find(x => x.id === p.kuis_id);
    if (isTentor(req.user)) {
      if (!tentorCanKuis(req.user, k)) return fail(res, 'Akses ditolak.', 403);
      const full = reviewPayload(p, k, data);
      // tentor selalu melihat kunci & pembahasan
      full.soal = k.soal_ids.map(id => data.bank_soal.find(s => s.id === id)).filter(Boolean).map((q, i) => {
        const j = p.jawaban[q.id] || null;
        return Object.assign(soalUntukSiswa(q), {
          nomor: i + 1,
          jawaban_siswa: j,
          benar: j ? j === q.kunci : null,
          kunci: q.kunci,
          pembahasan: q.pembahasan,
          gambar_pembahasan: q.gambar_pembahasan || null,
          subtes: q.subtes || null
        });
      });
      full.pembahasan_terbuka = true;
      return ok(res, full);
    }
    if (p.user_id !== req.user.id) return fail(res, 'Akses ditolak.', 403);
    if (p.status === 'IN_PROGRESS') return ok(res, Object.assign({ mode: 'exam' }, examState(p, k, data)));
    return ok(res, Object.assign({ mode: 'review' }, reviewPayload(p, k, data)));
  }
};

// ============================================================================
// PERFORMANCE
// ============================================================================
const performa = {
  siswa: (req, res) => {
    const data = db.read();
    finalizeAll(data);
    const done = data.pengerjaan.filter(p => p.user_id === req.user.id && p.status !== 'IN_PROGRESS')
      .sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at));
    const tren = done.map(p => {
      const k = data.kuis.find(x => x.id === p.kuis_id) || {};
      return { pengerjaan_id: p.id, kuis_id: p.kuis_id, judul: k.judul, mapel: k.mapel, attempt: p.attempt, skor: p.skor, tanggal: p.submitted_at };
    });
    // Penguasaan per bab (dari seluruh jawaban)
    const babMap = {};
    done.forEach(p => {
      const k = data.kuis.find(x => x.id === p.kuis_id);
      if (!k) return;
      k.soal_ids.forEach(id => {
        const q = data.bank_soal.find(s => s.id === id);
        if (!q) return;
        const key = q.bab_id;
        babMap[key] = babMap[key] || { bab_id: q.bab_id, bab_judul: q.bab_judul, mapel: q.mapel, benar: 0, total: 0 };
        babMap[key].total++;
        if (p.jawaban[id] === q.kunci) babMap[key].benar++;
      });
    });
    const bab = Object.values(babMap).map(b => Object.assign(b, { persen: Math.round(b.benar / b.total * 100) }))
      .sort((a, b) => a.persen - b.persen);
    const skor = done.map(p => p.skor);
    const kuisMap = {};
    tren.forEach(t => {
      kuisMap[t.kuis_id] = kuisMap[t.kuis_id] || { kuis_id: t.kuis_id, judul: t.judul, mapel: t.mapel, percobaan: 0, terbaik: 0, terakhir: 0, pertama: t.skor };
      const e = kuisMap[t.kuis_id];
      e.percobaan++; e.terbaik = Math.max(e.terbaik, t.skor); e.terakhir = t.skor;
    });
    return ok(res, {
      ringkasan: {
        total_pengerjaan: done.length,
        rata_rata: skor.length ? Math.round(skor.reduce((a, b) => a + b, 0) / skor.length * 10) / 10 : null,
        tertinggi: skor.length ? Math.max(...skor) : null,
        terakhir: skor.length ? skor[skor.length - 1] : null,
        kuis_dikerjakan: Object.keys(kuisMap).length
      },
      tren, per_kuis: Object.values(kuisMap), per_bab: bab,
      fokus_belajar: bab.filter(b => b.persen < 70).slice(0, 3)
    });
  },

  tentor: (req, res) => {
    const data = db.read();
    finalizeAll(data);
    let kuisList = data.kuis;
    kuisList = kuisList.filter(k => tentorCanKuis(req.user, k));
    if (req.query.kelas) kuisList = kuisList.filter(k => k.kelas === req.query.kelas);
    if (req.query.semester) kuisList = kuisList.filter(k => Number(k.semester) === Number(req.query.semester));

    // Hanya hitung pengerjaan dari murid bimbingan tentor ini (cabang, kelas, sesi)
    const binaanIds = new Set();
    J.getJenjangNames(data).forEach(j => {
      if (A.tentorCanJenjang(req.user, j, data)) A.siswaBimbingan(data, req.user, j).forEach(s => binaanIds.add(s.id));
    });

    const soalAcc = {};
    const result = kuisList.map(k => {
      const ps = data.pengerjaan.filter(p => p.kuis_id === k.id && p.status !== 'IN_PROGRESS' && binaanIds.has(p.user_id));
      const byUser = {};
      ps.forEach(p => { (byUser[p.user_id] = byUser[p.user_id] || []).push(p); });
      const peserta = Object.keys(byUser).map(uid => {
        const u = data.users.find(x => x.id === Number(uid)) || {};
        const list = byUser[uid].sort((a, b) => a.attempt - b.attempt);
        return {
          user_id: Number(uid), nama: u.nama_lengkap || u.username, kelas: u.kelas,
          percobaan: list.length, terbaik: Math.max(...list.map(p => p.skor)), terakhir: list[list.length - 1].skor,
          attempts: list.map(ringkasAttempt)
        };
      }).sort((a, b) => b.terbaik - a.terbaik);
      ps.forEach(p => k.soal_ids.forEach(id => {
        soalAcc[id] = soalAcc[id] || { benar: 0, total: 0 };
        soalAcc[id].total++;
        if (p.jawaban[id] && data.bank_soal.find(s => s.id === id) && p.jawaban[id] === data.bank_soal.find(s => s.id === id).kunci) soalAcc[id].benar++;
      }));
      const skor = ps.map(p => p.skor);
      return {
        kuis_id: k.id, judul: k.judul, tipe: k.tipe, mapel: k.mapel, kelas: k.kelas, semester: k.semester, status: k.status,
        jumlah_soal: k.soal_ids.length, peserta_count: peserta.length, pengerjaan_count: ps.length,
        rata_rata: skor.length ? Math.round(skor.reduce((a, b) => a + b, 0) / skor.length * 10) / 10 : null,
        tertinggi: skor.length ? Math.max(...skor) : null, terendah: skor.length ? Math.min(...skor) : null,
        peserta
      };
    });
    const tersulit = Object.keys(soalAcc).map(id => {
      const q = data.bank_soal.find(s => s.id === Number(id));
      if (!q) return null;
      return { soal_id: q.id, teks: q.teks || '(soal bergambar)', bab_judul: q.bab_judul, mapel: q.mapel,
        persen_benar: Math.round(soalAcc[id].benar / soalAcc[id].total * 100), dijawab: soalAcc[id].total };
    }).filter(Boolean).sort((a, b) => a.persen_benar - b.persen_benar).slice(0, 5);

    const all = result.filter(r => r.rata_rata !== null);
    return ok(res, {
      ringkasan: {
        total_kuis: kuisList.length,
        kuis_aktif: kuisList.filter(k => k.status === 'ACTIVE').length,
        total_pengerjaan: result.reduce((a, r) => a + r.pengerjaan_count, 0),
        rata_rata: all.length ? Math.round(all.reduce((a, r) => a + r.rata_rata, 0) / all.length * 10) / 10 : null,
        bank_soal: data.bank_soal.filter(s => A.tentorCanJenjang(req.user, s.jenjang)).length
      },
      kuis: result, soal_tersulit: tersulit
    });
  }
};

// ============================================================================
// DASHBOARD PERKEMBANGAN SISWA & TENTOR (Iterasi 3)
// - Siswa: grafik tren per mapel (SNBT: 1 kartu Tryout UTBK), detail 2 kartu horizontal (Bab & Sub-bab)
// - Tentor: grafik rata-rata kelas + garis putus-putus batas atas (tertinggi) & batas bawah (terendah),
//           detail kiri = kartu nilai masing-masing anak, kanan = 2 kartu vertikal (Bab & Sub-bab)
// ============================================================================
const AMBANG_BAIK = 70;
const KARTU_UTBK = 'UTBK';

function mapelKuis(k) {
  return (Array.isArray(k.mapels) && k.mapels.length) ? k.mapels : String(k.mapel || '').split(',').map(s => s.trim()).filter(Boolean);
}

function pengerjaanTerakhirSiswa(data, siswaId) {
  const latest = {};
  data.pengerjaan.filter(p => p.user_id === siswaId && p.status !== 'IN_PROGRESS').forEach(p => {
    if (!latest[p.kuis_id] || p.attempt > latest[p.kuis_id].attempt) latest[p.kuis_id] = p;
  });
  return latest;
}

function daftarMapelJenjang(data, jenjang, kelas) {
  const jObj = J.findJenjang(data, jenjang);
  if ((jObj && !jObj.has_kelas) || jenjang === 'SNBT') return [KARTU_UTBK];
  const dariMasterKelas = J.getMapelNamesUntukKelas(data, jenjang, kelas);
  if (dariMasterKelas.length) return dariMasterKelas;
  const dariBab = (data.bab || []).filter(b => b.jenjang === jenjang && (!kelas || b.kelas === kelas)).map(b => b.mapel);
  return Array.from(new Set(dariBab));
}

function hitungEvaluasiBabSubbab(data, pasanganPengerjaanKuis, snbt, kode) {
  const accBab = {};
  const accSub = {};

  pasanganPengerjaanKuis.forEach(({ p, k }) => {
    (k.soal_ids || []).forEach(id => {
      const q = data.bank_soal.find(s => s.id === id);
      if (!q) return;
      if (!snbt && mapelKuis(k).length > 1 && q.mapel !== kode) return;

      const namaBab = snbt ? (q.subtes || q.bab_judul || 'Subtes UTBK') : (q.bab_judul || 'Bab Umum');
      const namaSub = q.subbab_judul || namaBab;
      const isBenar = Boolean(p.jawaban && p.jawaban[id] === q.kunci);

      accBab[namaBab] = accBab[namaBab] || { nama: namaBab, benar: 0, total: 0 };
      accBab[namaBab].total++;
      if (isBenar) accBab[namaBab].benar++;

      const subKey = `${namaBab}__${namaSub}`;
      accSub[subKey] = accSub[subKey] || { nama: namaSub, bab: namaBab, benar: 0, total: 0 };
      accSub[subKey].total++;
      if (isBenar) accSub[subKey].benar++;
    });
  });

  const listBab = Object.values(accBab)
    .map(b => Object.assign(b, { persen: Math.round((b.benar / b.total) * 100) }))
    .sort((a, b) => a.persen - b.persen);

  const listSub = Object.values(accSub)
    .map(s => {
      const induk = accBab[s.bab] || { persen: 0, benar: 0, total: 0 };
      return Object.assign(s, {
        persen: Math.round((s.benar / s.total) * 100),
        bab_persen: induk.persen,
        bab_benar: induk.benar,
        bab_total: induk.total
      });
    })
    .sort((a, b) => a.persen - b.persen);

  return {
    bab_lemah: listBab.filter(i => i.persen < AMBANG_BAIK),
    bab_baik: listBab.filter(i => i.persen >= AMBANG_BAIK).sort((a, b) => b.persen - a.persen),
    lemah: listSub.filter(i => i.persen < AMBANG_BAIK),
    baik: listSub.filter(i => i.persen >= AMBANG_BAIK).sort((a, b) => b.persen - a.persen)
  };
}

// Cakupan dashboard tentor: TERPISAH KETAT PER KELAS (tidak pernah menggabungkan Kelas 10, 11, 12).
function tentorScope(data, user, q) {
  const opsiJenjang = A.jenjangDiajar(user, data);
  const jenjang = opsiJenjang.includes(q.jenjang) ? q.jenjang : (opsiJenjang[0] || 'SMA');
  const jObj = J.findJenjang(data, jenjang);
  const snbt = jObj ? !jObj.has_kelas : (jenjang === 'SNBT');
  const semuaKelasDiajar = snbt ? [] : A.kelasDiajarPadaJenjang(user, jenjang, data);

  let kelasPilih = null;
  if (!snbt && semuaKelasDiajar.length) {
    if (q.kelas && semuaKelasDiajar.includes(q.kelas)) {
      kelasPilih = q.kelas;
    } else {
      // Pilih kelas pertama yang memiliki murid binaan aktif, atau kelas pertama yang diampu
      const withStudents = semuaKelasDiajar.find(kl => A.siswaBimbingan(data, user, jenjang, kl).length > 0);
      kelasPilih = withStudents || semuaKelasDiajar[0];
    }
  }

  const siswaKelas = A.siswaBimbingan(data, user, jenjang, kelasPilih);
  const kelasSet = new Set(snbt ? [] : (kelasPilih ? [kelasPilih] : []));
  const kelasLabel = snbt ? J.labelKelas(jenjang, null, data) : (kelasPilih || jenjang);
  const allowedMapelKelas = A.mapelTentorPadaKelas(user, jenjang, kelasPilih, data);
  const mapelKartu = nama => snbt ? nama : nama.filter(m => allowedMapelKelas.includes(m));
  const labelSesiSiswa = s => A.sesiBersama(s, user, data);
  const cabangNama = ((data.cabang || []).find(c => c.id === user.cabang_id) || {}).nama || null;

  return {
    opsiJenjang,
    jenjang,
    snbt,
    opsiKelas: semuaKelasDiajar,
    kelasPilih,
    siswaKelas,
    kelasSet,
    kelasLabel,
    allowedMapelKelas,
    mapelKartu,
    labelSesiSiswa,
    cabangNama
  };
}

const dashboard = {
  daftarSiswa: (req, res) => {
    const data = db.read();
    let rows = [];
    J.getJenjangNames(data).forEach(j => {
      if (A.tentorCanJenjang(req.user, j, data)) rows = rows.concat(A.siswaBimbingan(data, req.user, j));
    });
    rows = rows.map(u => ({ id: u.id, nama: u.nama_lengkap || u.username, kelas: u.kelas, jenjang: u.jenjang }));
    return ok(res, rows);
  },

  ringkas: (req, res) => {
    const data = db.read();
    finalizeAll(data);

    // MODE TENTOR: Dipisah per kelas tunggal (Kelas 10 / Kelas 11 / Kelas 12 memiliki grafik masing-masing)
    if (isTentor(req.user)) {
      const sc = tentorScope(data, req.user, req.query);
      const { jenjang, snbt, siswaKelas, kelasSet, kelasPilih, kelasLabel } = sc;
      const semester = snbt ? null : ([1, 2].includes(Number(req.query.semester)) ? Number(req.query.semester) : 1);

      const namaKartu = sc.mapelKartu(daftarMapelJenjang(data, jenjang, kelasPilih));
      const latestPerSiswa = {};
      siswaKelas.forEach(s => { latestPerSiswa[s.id] = pengerjaanTerakhirSiswa(data, s.id); });

      const kartu = namaKartu.map(nama => {
        const kuisMapel = data.kuis.filter(k => {
          if (k.jenjang !== jenjang || k.status === 'DRAFT') return false;
          if (!snbt && (!kelasSet.has(k.kelas) || Number(k.semester) !== semester)) return false;
          return snbt || mapelKuis(k).includes(nama);
        });

        const tes = [];
        kuisMapel.forEach(k => {
          const pengerjaanKuis = siswaKelas.map(s => latestPerSiswa[s.id][k.id]).filter(Boolean);
          if (!pengerjaanKuis.length) return;
          const skors = pengerjaanKuis.map(p => p.skor);
          const avg = Math.round(skors.reduce((a, b) => a + b, 0) / skors.length);
          const max = Math.max(...skors);
          const min = Math.min(...skors);
          const tgl = pengerjaanKuis.map(p => p.submitted_at).sort()[0];
          tes.push({
            kuis_id: k.id,
            judul: k.judul,
            tanggal: tgl,
            skor: avg,
            avg,
            max,
            min,
            peserta: pengerjaanKuis.length
          });
        });
        tes.sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));

        const avgs = tes.map(t => t.skor);
        return {
          kode: nama,
          judul: snbt ? 'Tryout UTBK' : nama,
          tes,
          terakhir: avgs.length ? avgs[avgs.length - 1] : null,
          selisih: avgs.length > 1 ? Math.round((avgs[avgs.length - 1] - avgs[avgs.length - 2]) * 10) / 10 : null,
          rata_rata: avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null,
          tertinggi: tes.length ? Math.max(...tes.map(t => t.max)) : null,
          terendah: tes.length ? Math.min(...tes.map(t => t.min)) : null
        };
      });

      return ok(res, {
        mode: 'tentor',
        boleh_pilih_jenjang: sc.opsiJenjang.length > 1,
        opsi_jenjang: sc.opsiJenjang,
        opsi_kelas: sc.opsiKelas,
        kelas_aktif: sc.kelasPilih,
        cabang: sc.cabangNama,
        jenjang,
        siswa: { id: null, nama: req.user.nama_lengkap || req.user.username, kelas: `${kelasLabel} · ${siswaKelas.length} siswa`, jenjang },
        jumlah_siswa: siswaKelas.length,
        snbt,
        semester,
        kartu
      });
    }

    // MODE SISWA
    const siswa = req.user;
    const snbt = siswa.jenjang === 'SNBT';
    const semester = snbt ? null : ([1, 2].includes(Number(req.query.semester)) ? Number(req.query.semester) : (Number(siswa.semester) || 1));
    const kelas = userKelas(siswa);
    const latest = pengerjaanTerakhirSiswa(data, siswa.id);
    const rows = Object.values(latest).map(p => ({ p, k: data.kuis.find(x => x.id === p.kuis_id) })).filter(({ k }) => {
      if (!k || k.jenjang !== siswa.jenjang) return false;
      if (snbt) return true;
      return (!kelas || k.kelas === kelas) && Number(k.semester) === semester;
    }).sort((a, b) => new Date(a.p.submitted_at) - new Date(b.p.submitted_at));

    const namaKartu = daftarMapelJenjang(data, siswa.jenjang, kelas);
    const kartu = namaKartu.map(nama => {
      const tes = rows.filter(({ k }) => snbt || mapelKuis(k).includes(nama)).map(({ p, k }) => ({
        pengerjaan_id: p.id, kuis_id: k.id, judul: k.judul, tanggal: p.submitted_at, skor: p.skor
      }));
      const skor = tes.map(t => t.skor);
      return {
        kode: nama, judul: snbt ? 'Tryout UTBK' : nama, tes,
        terakhir: skor.length ? skor[skor.length - 1] : null,
        selisih: skor.length > 1 ? Math.round((skor[skor.length - 1] - skor[skor.length - 2]) * 10) / 10 : null,
        rata_rata: skor.length ? Math.round(skor.reduce((a, b) => a + b, 0) / skor.length) : null
      };
    });
    return ok(res, {
      mode: 'siswa',
      siswa: { id: siswa.id, nama: siswa.nama_lengkap || siswa.username, kelas: siswa.kelas, jenjang: siswa.jenjang },
      snbt, semester, semester_aktif: snbt ? null : (Number(siswa.semester) || 1), kartu
    });
  },

  detail: (req, res) => {
    const data = db.read();
    finalizeAll(data);
    const kode = String(req.query.kode || '');

    // MODE TENTOR: Kiri = KPI Min/Max/Avg + Tabel Nilai Murid (per tes / semua tes), Kanan = 2 kartu evaluasi
    if (isTentor(req.user)) {
      const sc = tentorScope(data, req.user, req.query);
      const { jenjang, snbt, siswaKelas, kelasSet, kelasLabel } = sc;
      const semester = snbt ? null : ([1, 2].includes(Number(req.query.semester)) ? Number(req.query.semester) : 1);
      if (!snbt && kode && !sc.allowedMapelKelas.includes(kode)) {
        return fail(res, 'Mata pelajaran ini bukan bagian penugasan Anda pada kelas ini.', 403);
      }

      const semuaPasangan = [];
      const kuisMap = {};

      const nilaiAnak = siswaKelas.map(s => {
        const latest = pengerjaanTerakhirSiswa(data, s.id);
        const rows = Object.values(latest).map(p => ({ p, k: data.kuis.find(x => x.id === p.kuis_id) })).filter(({ k }) => {
          if (!k || k.jenjang !== jenjang || k.status === 'DRAFT') return false;
          if (!snbt && (!kelasSet.has(k.kelas) || Number(k.semester) !== semester)) return false;
          return snbt || mapelKuis(k).includes(kode);
        }).sort((a, b) => new Date(a.p.submitted_at) - new Date(b.p.submitted_at));

        const skorPerKuis = {};
        rows.forEach(r => {
          semuaPasangan.push(r);
          skorPerKuis[r.k.id] = r.p.skor;
          if (!kuisMap[r.k.id]) {
            kuisMap[r.k.id] = { kuis: r.k, tanggal: r.p.submitted_at, skors: [] };
          }
          kuisMap[r.k.id].skors.push(r.p.skor);
          if (new Date(r.p.submitted_at) < new Date(kuisMap[r.k.id].tanggal)) {
            kuisMap[r.k.id].tanggal = r.p.submitted_at;
          }
        });

        const skors = rows.map(r => r.p.skor);
        const avgExact = skors.length ? Math.round((skors.reduce((a, b) => a + b, 0) / skors.length) * 100) / 100 : null;
        return {
          id: s.id,
          nama: s.nama_lengkap || s.username,
          kelas: s.kelas,
          sesi: sc.labelSesiSiswa(s).label,
          sesi_ids: sc.labelSesiSiswa(s).ids,
          jumlah_tes: skors.length,
          rata_rata: avgExact != null ? Math.round(avgExact) : 0,
          rata_rata_desimal: avgExact,
          tertinggi: skors.length ? Math.max(...skors) : 0,
          terendah: skors.length ? Math.min(...skors) : 0,
          skor_per_kuis: skorPerKuis,
          riwayat: rows.map((r, idx) => ({ ke: idx + 1, kuis_id: r.k.id, judul: r.k.judul, skor: r.p.skor }))
        };
      }).sort((a, b) => (b.rata_rata_desimal || 0) - (a.rata_rata_desimal || 0));

      const daftarTes = Object.values(kuisMap)
        .sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal))
        .map(({ kuis, tanggal, skors }) => {
          const avgExact = skors.length ? Math.round((skors.reduce((a, b) => a + b, 0) / skors.length) * 100) / 100 : 0;
          return {
            kuis_id: kuis.id,
            judul: kuis.judul,
            tanggal,
            avg: Math.round(avgExact),
            avg_desimal: avgExact,
            max: skors.length ? Math.max(...skors) : 0,
            min: skors.length ? Math.min(...skors) : 0,
            peserta: skors.length
          };
        });

      const evalData = hitungEvaluasiBabSubbab(data, semuaPasangan, snbt, kode);
      const evaluasiPerKuis = {};
      daftarTes.forEach(t => {
        const subset = semuaPasangan.filter(r => r.k.id === t.kuis_id);
        evaluasiPerKuis[t.kuis_id] = hitungEvaluasiBabSubbab(data, subset, snbt, kode);
      });

      return ok(res, Object.assign({
        mode: 'tentor',
        snbt,
        kode,
        judul: snbt ? 'Tryout UTBK' : kode,
        semester,
        ambang: AMBANG_BAIK,
        cabang: sc.cabangNama,
        kelas_label: kelasLabel,
        opsi_kelas: sc.opsiKelas,
        kelas_aktif: sc.kelasPilih,
        daftar_tes: daftarTes,
        nilai_anak: nilaiAnak,
        evaluasi_per_kuis: evaluasiPerKuis
      }, evalData));
    }

    // MODE SISWA
    const siswa = req.user;
    const snbt = siswa.jenjang === 'SNBT';
    const semester = snbt ? null : ([1, 2].includes(Number(req.query.semester)) ? Number(req.query.semester) : (Number(siswa.semester) || 1));
    const kelas = userKelas(siswa);
    const latest = pengerjaanTerakhirSiswa(data, siswa.id);
    const rows = Object.values(latest).map(p => ({ p, k: data.kuis.find(x => x.id === p.kuis_id) })).filter(({ k }) => {
      if (!k || k.jenjang !== siswa.jenjang) return false;
      if (!snbt && ((kelas && k.kelas !== kelas) || Number(k.semester) !== semester)) return false;
      return snbt || mapelKuis(k).includes(kode);
    }).sort((a, b) => new Date(a.p.submitted_at) - new Date(b.p.submitted_at));

    const evalData = hitungEvaluasiBabSubbab(data, rows, snbt, kode);
    return ok(res, Object.assign({
      mode: 'siswa',
      snbt,
      kode,
      judul: snbt ? 'Tryout UTBK' : kode,
      semester,
      ambang: AMBANG_BAIK,
      jumlah_tes: rows.length
    }, evalData));
  }
};

module.exports = {
  dashboard,
  uploadMiddleware,
  uploadSingleMiddleware,
  uploadImage,
  bankSoal,
  kuis,
  pengerjaan,
  performa
};
