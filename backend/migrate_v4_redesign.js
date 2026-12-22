// ==============================================================================
// MIGRASI V4: Master Data Dinamis Lengkap (Cabang + Alamat/Telp, Jenjang & Kelas,
// Mata Pelajaran Per Kelas, Master Sesi per Hari) & Pohon Penugasan Tentor.
// Aman dijalankan ulang (idempoten) tanpa merusak akun, soal, kuis, atau nilai.
// ==============================================================================

const fs = require('fs');
const path = require('path');
const db = require('./config/database');
const J = require('./config/jadwal');

const DB_PATH = path.join(__dirname, 'database', 'db.json');
const BAK = DB_PATH + '.bak-v4-redesign';
if (!fs.existsSync(BAK)) fs.copyFileSync(DB_PATH, BAK);

const data = db.read();

// 1. Cabang Artha 1-8 lengkap dengan alamat, telepon, & penanggung jawab
const CABANG_META = [
  { id: 1, nama: 'Artha 1', alamat: 'Jl. MT Haryono No. 18, Damai, Balikpapan Selatan', telepon: '0811-5401-101', pic: 'Rizky Pratama' },
  { id: 2, nama: 'Artha 2', alamat: 'Jl. Soekarno Hatta KM 3.5, Batu Ampar, Balikpapan Utara', telepon: '0811-5401-102', pic: 'Nadia Kusuma' },
  { id: 3, nama: 'Artha 3', alamat: 'Jl. Syarifuddin Yoes No. 42, Sepinggan, Balikpapan Selatan', telepon: '0811-5401-103', pic: 'Hendra Wijaya' },
  { id: 4, nama: 'Artha 4', alamat: 'Jl. Jenderal Sudirman No. 88, Klandasan Ilir, Balikpapan Kota', telepon: '0811-5401-104', pic: 'Dina Mariana' },
  { id: 5, nama: 'Artha 5', alamat: 'Jl. Mulawarman No. 21, Manggar, Balikpapan Timur', telepon: '0811-5401-105', pic: 'Arif Rahman' },
  { id: 6, nama: 'Artha 6', alamat: 'Jl. Ahmad Yani No. 54, Gunung Sari Ilir, Balikpapan Tengah', telepon: '0811-5401-106', pic: 'Larasati Putri' },
  { id: 7, nama: 'Artha 7', alamat: 'Jl. Soekarno Hatta KM 11, Karang Joang, Balikpapan Utara', telepon: '0811-5401-107', pic: 'Fajar Nugroho' },
  { id: 8, nama: 'Artha 8', alamat: 'Jl. Letjen Suprapto No. 15, Baru Ilir, Balikpapan Barat', telepon: '0811-5401-108', pic: 'Sinta Dewi' }
];

if (!Array.isArray(data.cabang) || !data.cabang.length) {
  data.cabang = CABANG_META.map(c => Object.assign({}, c, { is_active: true }));
} else {
  data.cabang = data.cabang.map((c, idx) => {
    const def = CABANG_META.find(x => x.id === c.id) || CABANG_META[idx] || {};
    return Object.assign({
      alamat: def.alamat || 'Balikpapan',
      telepon: def.telepon || '0811-5401-100',
      pic: def.pic || '',
      is_active: true
    }, c, {
      alamat: c.alamat || def.alamat || 'Balikpapan',
      telepon: c.telepon || def.telepon || '0811-5401-100',
      pic: c.pic !== undefined ? c.pic : (def.pic || '')
    });
  });
}

// 2. Jenjang & Kelas Dinamis
const JENJANG_META = {
  SMP: {
    deskripsi: 'Program reguler penguatan konsep eksak SMP',
    has_kelas: true,
    kelas_items: [
      { nama: 'Kelas 7', keterangan: 'Fondasi Aljabar & Sains SMP' },
      { nama: 'Kelas 8', keterangan: 'Pendalaman Konsep & Analisis' },
      { nama: 'Kelas 9', keterangan: 'Persiapan Ujian Akhir & Masuk SMA' }
    ]
  },
  SMA: {
    deskripsi: 'Program pendalaman sains & matematika SMA',
    has_kelas: true,
    kelas_items: [
      { nama: 'Kelas 10', keterangan: 'Fase E Kurikulum Nasional' },
      { nama: 'Kelas 11', keterangan: 'Fase F Peminatan MIPA' },
      { nama: 'Kelas 12', keterangan: 'Fase F Akhir & Persiapan Kampus' }
    ]
  },
  SNBT: {
    deskripsi: 'Program intensif 7 subtes seleksi masuk PTN (UTBK-SNBT)',
    has_kelas: false,
    program_label: 'Persiapan SNBT 2027',
    kelas_items: []
  }
};

data.jenjang = (data.jenjang || []).map(j => {
  const m = JENJANG_META[j.nama] || { deskripsi: '', has_kelas: j.nama !== 'SNBT', kelas_items: [] };
  return Object.assign({}, j, {
    deskripsi: j.deskripsi || m.deskripsi,
    has_kelas: j.has_kelas !== undefined ? j.has_kelas : m.has_kelas,
    program_label: j.program_label || m.program_label || j.nama,
    kelas_items: Array.isArray(j.kelas_items) && j.kelas_items.length ? j.kelas_items : m.kelas_items
  });
});

// 3. Mata Pelajaran Per Kelas (db.mapel_kelas)
const KODE_MAP = {
  'Matematika': 'MAT',
  'IPA': 'IPA',
  'Fisika': 'FIS',
  'Kimia': 'KIM',
  'Penalaran Umum (PU)': 'PU',
  'Pengetahuan dan Pemahaman Umum (PPU)': 'PPU',
  'Pemahaman Bacaan dan Menulis (PBM)': 'PBM',
  'Pengetahuan Kuantitatif (PK)': 'PK',
  'Literasi dalam Bahasa Indonesia': 'LBI',
  'Literasi dalam Bahasa Inggris': 'LBE',
  'Penalaran Matematika': 'PM'
};

if (!data.mapel_kelas || typeof data.mapel_kelas !== 'object') {
  data.mapel_kelas = {};
}

J.getJenjangObjects(data).forEach(j => {
  const baseMapels = (data.mata_pelajaran && data.mata_pelajaran[j.nama]) || [];
  if (!j.has_kelas) {
    const key = J.mapelKey(j.nama, null);
    if (!Array.isArray(data.mapel_kelas[key])) {
      data.mapel_kelas[key] = baseMapels.map(nama => ({
        nama,
        kode: KODE_MAP[nama] || nama.slice(0, 3).toUpperCase(),
        kkm: 70,
        deskripsi: 'Subtes UTBK-SNBT'
      }));
    }
  } else {
    J.getKelasNames(data, j.nama).forEach(kl => {
      const key = J.mapelKey(j.nama, kl);
      if (!Array.isArray(data.mapel_kelas[key])) {
        const num = kl.replace(/\D+/g, '');
        data.mapel_kelas[key] = baseMapels.map(nama => ({
          nama,
          kode: `${KODE_MAP[nama] || nama.slice(0, 3).toUpperCase()}-${num || j.kode.toUpperCase()}`,
          kkm: 70,
          deskripsi: `${nama} ${kl}`
        }));
      }
    });
  }
});
J.syncLegacyMataPelajaran(data);

// 4. Master Sesi Dinamis
if (!Array.isArray(data.sesi) || !data.sesi.length) {
  data.sesi = J.DEFAULT_SESI.map(s => Object.assign({}, s, { is_active: true }));
}

// 5. Upgrade struktur penugasan Tentor (penugasan per kelas + jadwal_ajar hari+sesi)
function buildJadwalAjarFromSesi(sesiIds) {
  const slots = [];
  (sesiIds || []).forEach(id => {
    const s = J.sesiById(id, data);
    if (!s) return;
    (s.hari || []).forEach(h => slots.push({ hari: h, sesi: Number(id) }));
  });
  return slots;
}

const customPenugasan = {
  'tentor.sma': [
    { jenjang: 'SMA', kelas: 'Kelas 10', mapel: ['Matematika', 'Fisika'] },
    { jenjang: 'SMA', kelas: 'Kelas 11', mapel: ['Matematika', 'Fisika'] },
    { jenjang: 'SMA', kelas: 'Kelas 12', mapel: ['Matematika', 'Fisika'] }
  ],
  'tentor.sma2': [
    { jenjang: 'SMA', kelas: 'Kelas 10', mapel: ['Kimia'] },
    { jenjang: 'SMA', kelas: 'Kelas 11', mapel: ['Kimia'] },
    { jenjang: 'SMA', kelas: 'Kelas 12', mapel: ['Kimia'] }
  ],
  'tentor.smp': [
    { jenjang: 'SMP', kelas: 'Kelas 7', mapel: ['Matematika', 'IPA'] },
    { jenjang: 'SMP', kelas: 'Kelas 8', mapel: ['Matematika', 'IPA'] },
    { jenjang: 'SMP', kelas: 'Kelas 9', mapel: ['Matematika', 'IPA'] }
  ],
  'tentor.snbt': [
    { jenjang: 'SNBT', kelas: null, mapel: J.getMapelNamesUntukKelas(data, 'SNBT', null) }
  ]
};

data.users.filter(u => u.role === 'tentor').forEach(u => {
  if (!Array.isArray(u.penugasan) || !u.penugasan.length) {
    if (customPenugasan[u.username]) {
      u.penugasan = customPenugasan[u.username];
    } else if (Array.isArray(u.kelas_ajar) && u.kelas_ajar.length) {
      u.penugasan = u.kelas_ajar.map(k => {
        const avail = J.getMapelNamesUntukKelas(data, k.jenjang, k.kelas);
        const picked = Array.isArray(u.mapel_ajar) ? u.mapel_ajar.filter(m => avail.includes(m)) : avail;
        return {
          jenjang: k.jenjang,
          kelas: k.jenjang === 'SNBT' ? null : k.kelas,
          mapel: picked.length ? picked : avail
        };
      });
    }
  }
  if (!Array.isArray(u.jadwal_ajar) || !u.jadwal_ajar.length) {
    u.jadwal_ajar = buildJadwalAjarFromSesi(u.sesi_ajar || [2, 4]);
  }
});

// Tambah 2 siswa SMA Kelas 10 & Kelas 12 di Artha 1 bila belum ada, agar pemisahan grafik Kelas 10 vs 11 vs 12 langsung terlihat nyata
if (!data.users.some(u => u.role === 'siswa' && u.kelas === 'SMA · Kelas 10')) {
  const nextId = Math.max(...data.users.map(u => u.id || 0)) + 1;
  data.users.push({
    id: nextId,
    username: 'ilham',
    password_hash: db.hashPassword('password123'),
    nama_lengkap: 'Ilham Ahmad Fariji',
    email: 'ilham@bimbelartha.com',
    no_kontak: '0812 5500 1010',
    no_kontak_ortu: '0813 5500 1011',
    kelas: 'SMA · Kelas 10',
    kelas_nama: 'Kelas 10',
    jenjang: 'SMA',
    semester: 1,
    nis: '2026-SMA-1001',
    role: 'siswa',
    is_active: true,
    cabang_id: 1,
    jadwal: [{ hari: 'Senin', sesi: 2 }, { hari: 'Rabu', sesi: 4 }, { hari: 'Jumat', sesi: 2 }]
  });
  // Seed pengerjaan pada kuis Kelas 10 jika kuis Kelas 10 tersedia
  const k10 = (data.kuis || []).find(k => k.jenjang === 'SMA' && k.kelas === 'Kelas 10');
  if (k10 && Array.isArray(k10.soal_ids) && k10.soal_ids.length) {
    const pId = (data.pengerjaan || []).length ? Math.max(...data.pengerjaan.map(p => p.id || 0)) + 1 : 1;
    const jwb = {};
    let benar = 0;
    k10.soal_ids.forEach((sid, idx) => {
      const q = (data.bank_soal || []).find(s => s.id === sid);
      const ans = q ? (idx % 4 === 0 ? 'A' : q.kunci) : 'A';
      jwb[sid] = ans;
      if (q && ans === q.kunci) benar++;
    });
    const skor = Math.round((benar / k10.soal_ids.length) * 100);
    data.pengerjaan.push({
      id: pId,
      kuis_id: k10.id,
      user_id: nextId,
      attempt: 1,
      started_at: '2026-10-10T08:00:00.000Z',
      deadline_at: '2026-10-10T08:30:00.000Z',
      submitted_at: '2026-10-10T08:21:00.000Z',
      status: 'SUBMITTED',
      jawaban: jwb,
      benar,
      salah: k10.soal_ids.length - benar,
      kosong: 0,
      skor
    });
  }
}

db.write(data);
console.log('Migrasi V4 selesai: Cabang=', data.cabang.length, 'Jenjang=', data.jenjang.length, 'MapelKelas keys=', Object.keys(data.mapel_kelas).length, 'Sesi=', data.sesi.length);

