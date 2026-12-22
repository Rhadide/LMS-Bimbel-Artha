// Migrasi data: tentor & materi dibagi per JENJANG (bukan per kelas).
// Semua tentor pada jenjang yang sama berbagi bab, sub-bab, dan modul yang sama.
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'database', 'db.json');
const STORAGE_DIR = path.join(__dirname, 'storage', 'moduls');
const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8').replace(/^\uFEFF/, ''));

// 1. Label jenjang tanpa kelas
const labels = { SMP: 'SMP', SMA: 'SMA', SNBT: 'SNBT' };
(db.jenjang || []).forEach(j => { j.label = labels[j.nama] || j.nama; });

// 2. Kelas tentor = jenjang yang diampu (tidak terkunci ke satu kelas)
db.users.forEach(u => {
  if (u.role === 'tentor' && u.jenjang && u.jenjang !== 'Semua') {
    u.kelas = `Tentor ${u.jenjang}`;
  }
});

// 3. Tambahkan tentor SMA kedua (contoh dua guru satu jenjang berbagi materi)
if (!db.users.find(u => u.username === 'tentor.sma2')) {
  const maxId = Math.max(...db.users.map(u => u.id));
  db.users.push({
    id: maxId + 1,
    username: 'tentor.sma2',
    password: 'password123',
    nama_lengkap: 'Bu Susi Handayani, S.Pd.',
    email: 'susi.handayani@bimbelartha.com',
    no_kontak: '0811 5566 7704',
    no_kontak_ortu: null,
    kelas: 'Tentor SMA',
    jenjang: 'SMA',
    nis: 'T-SMA-004',
    role: 'tentor',
    is_active: true
  });
}

// 4. Bersihkan data uji yatim (modul tanpa sub-bab terdaftar & sub-bab sampah)
const subbabSet = new Set((db.subbab || []).map(s => `${s.bab_judul}||${s.judul}`));
db.modul = (db.modul || []).filter(m => {
  const ok = subbabSet.has(`${m.bab}||${m.subbab}`);
  if (!ok && m.nama_hash) {
    const p = path.join(STORAGE_DIR, m.nama_hash);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  return ok;
});
db.subbab = (db.subbab || []).filter(s => s.judul.trim().length > 4);

db.riwayat_unduhan = (db.riwayat_unduhan || []).filter(r => db.modul.some(m => m.id === r.modul_id));

fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
console.log('Migrasi selesai. Modul:', db.modul.length, '| Subbab:', db.subbab.length, '| Users:', db.users.length);
