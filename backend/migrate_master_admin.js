// ==============================================================================
// MIGRASI: Master Admin, Cabang Artha 1-8, penempatan tentor & siswa
// Jalankan sekali:  node migrate_master_admin.js
// - Membuat cadangan db.json.bak-master-admin
// - Menambah koleksi `cabang` (Artha 1-8) dan akun Master Admin
// - Mengubah semua kata sandi polos menjadi hash
// - Memberi penempatan awal (cabang, kelas/mapel/sesi tentor, jadwal siswa)
//   pada data demo yang sudah ada. Aman dijalankan ulang (idempoten).
// ==============================================================================

const fs = require('fs');
const path = require('path');
const db = require('./config/database');

const DB_PATH = path.join(__dirname, 'database', 'db.json');
const BAK = DB_PATH + '.bak-master-admin';
if (!fs.existsSync(BAK)) fs.copyFileSync(DB_PATH, BAK);

const data = db.read();

// 1. Cabang Artha 1-8
if (!Array.isArray(data.cabang) || !data.cabang.length) {
  data.cabang = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, nama: `Artha ${i + 1}`, is_active: true }));
}

// 2. Master Admin
const ADMIN_PASSWORD = process.env.ARTHA_ADMIN_PASSWORD || 'AdminArtha2026';
let admin = data.users.find(u => u.role === 'admin');
let adminBaru = false;
if (!admin) {
  const id = Math.max(...data.users.map(u => u.id)) + 1;
  admin = {
    id, username: 'admin', password_hash: db.hashPassword(ADMIN_PASSWORD),
    nama_lengkap: 'Master Admin Bimbel Artha', email: 'admin@bimbelartha.com', no_kontak: '',
    no_kontak_ortu: null, kelas: 'Master Admin', jenjang: 'Semua', nis: 'ADM-001', role: 'admin', is_active: true
  };
  data.users.push(admin);
  adminBaru = true;
}

// 3. Hash semua kata sandi polos
let dihash = 0;
data.users.forEach(u => {
  if (u.password && !u.password_hash) { u.password_hash = db.hashPassword(u.password); delete u.password; dihash++; }
});

// 4. Penempatan tentor (data demo awal)
const SMP = ['Kelas 7', 'Kelas 8', 'Kelas 9'].map(k => ({ jenjang: 'SMP', kelas: k }));
const SMA = ['Kelas 10', 'Kelas 11', 'Kelas 12'].map(k => ({ jenjang: 'SMA', kelas: k }));
const SNBT = [{ jenjang: 'SNBT', kelas: null }];
const mapelSnbt = (data.mata_pelajaran || {}).SNBT || [];

const tentorPlan = {
  'tentor.smp':   { cabang_id: 1, kelas_ajar: SMP,  mapel_ajar: ['Matematika', 'IPA'],        sesi_ajar: [1, 2, 3] },
  'tentor.sma':   { cabang_id: 1, kelas_ajar: SMA,  mapel_ajar: ['Matematika', 'Fisika'],     sesi_ajar: [2, 4] },
  'tentor.sma2':  { cabang_id: 1, kelas_ajar: SMA,  mapel_ajar: ['Kimia'],                    sesi_ajar: [2, 3, 4] },
  'tentor.snbt':  { cabang_id: 1, kelas_ajar: SNBT, mapel_ajar: mapelSnbt,                    sesi_ajar: [3, 4] },
  'tentor.artha': { cabang_id: 2, kelas_ajar: SMP.concat(SMA, SNBT), mapel_ajar: Array.from(new Set([].concat((data.mata_pelajaran.SMP || []), (data.mata_pelajaran.SMA || []), mapelSnbt))), sesi_ajar: [1, 2, 3, 4, 5, 6] }
};
data.users.filter(u => u.role === 'tentor').forEach(u => {
  const p = tentorPlan[u.username];
  if (!p || u.kelas_ajar) return;
  const js = ['SMP', 'SMA', 'SNBT'].filter(j => p.kelas_ajar.some(k => k.jenjang === j));
  Object.assign(u, p, { jenjang: js.length === 1 ? js[0] : 'Semua', kelas: `Tentor ${js.join(' & ')}` });
});

// 5. Jadwal siswa demo (maks. 3 slot per minggu)
const jadwalPlan = {
  Awan:   { cabang_id: 1, jadwal: [['Senin', 2], ['Rabu', 4], ['Jumat', 2]] },
  nadia:  { cabang_id: 1, jadwal: [['Selasa', 4], ['Kamis', 2], ['Sabtu', 1]] },
  rizky:  { cabang_id: 1, jadwal: [['Senin', 4], ['Rabu', 3], ['Sabtu', 2]] },
  siti:   { cabang_id: 1, jadwal: [['Selasa', 2], ['Kamis', 3], ['Minggu', 5]] },
  Wawan:  { cabang_id: 1, jadwal: [['Senin', 1], ['Rabu', 1], ['Jumat', 2]] },
  bima:   { cabang_id: 1, jadwal: [['Selasa', 2], ['Kamis', 2], ['Sabtu', 3]] },
  citra:  { cabang_id: 1, jadwal: [['Senin', 3], ['Rabu', 2], ['Jumat', 3]] },
  fajar:  { cabang_id: 2, jadwal: [['Selasa', 1], ['Kamis', 1], ['Sabtu', 1]] },
  Dzakwan:{ cabang_id: 1, jadwal: [['Senin', 3], ['Rabu', 4], ['Jumat', 4]] },
  raka:   { cabang_id: 1, jadwal: [['Selasa', 3], ['Kamis', 4], ['Sabtu', 3]] },
  alya:   { cabang_id: 1, jadwal: [['Senin', 4], ['Rabu', 3], ['Minggu', 6]] },
  dimas:  { cabang_id: 2, jadwal: [['Selasa', 3], ['Kamis', 3], ['Minggu', 5]] }
};
data.users.filter(u => u.role === 'siswa').forEach(u => {
  const p = jadwalPlan[u.username];
  if (!p || u.cabang_id) return;
  u.cabang_id = p.cabang_id;
  u.jadwal = p.jadwal.map(([hari, sesi]) => ({ hari, sesi }));
});

db.write(data);
console.log('Migrasi selesai.');
console.log(`- Cabang: ${data.cabang.length} | Hash sandi baru: ${dihash} | Admin baru: ${adminBaru ? 'ya' : 'tidak (sudah ada)'}`);
if (adminBaru) console.log(`- Login Master Admin -> username: admin | kata sandi: ${ADMIN_PASSWORD}  (segera ganti lewat Profil)`);
console.log(`- Cadangan: ${BAK}`);

