// ==============================================================================
// MIGRASI ITERASI 2 (backend/migrate_iterasi2.js)
// Aman dijalankan berulang kali (idempotent):
//   1. Menambah field `semester` pada setiap bab (1/2, null untuk SNBT)
//   2. Membuat koleksi bank_soal, kuis, pengerjaan
//   3. Menanam data contoh (2 kuis siap pakai) bila belum ada soal sama sekali
// Jalankan: node migrate_iterasi2.js
// ==============================================================================

const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'database', 'db.json');
const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));

fs.mkdirSync(path.join(__dirname, 'storage', 'soal'), { recursive: true });

// 1. Semester pada bab: paruh pertama urutan = semester 1, sisanya semester 2
const groups = {};
db.bab.forEach(b => {
  if (b.jenjang === 'SNBT') { b.semester = null; return; }
  if (b.semester === 1 || b.semester === 2) return;
  const key = `${b.jenjang}|${b.kelas}|${b.mapel}`;
  (groups[key] = groups[key] || []).push(b);
});
Object.values(groups).forEach(list => {
  const half = Math.ceil(list.length / 2);
  list.forEach((b, i) => { b.semester = i < half ? 1 : 2; });
});

// 2. Koleksi baru
db.bank_soal = db.bank_soal || [];
db.kuis = db.kuis || [];
db.pengerjaan = db.pengerjaan || [];

// 3. Data contoh
if (db.bank_soal.length === 0) {
  const now = new Date().toISOString();
  const babOf = id => db.bab.find(b => b.id === id);
  const subOf = id => db.subbab.find(s => s.id === id);

  let sid = 1;
  const mk = (cfg, babId, subId, tingkat, teks, opsi, kunci, pembahasan, createdBy) => {
    const b = babOf(babId), s = subOf(subId);
    const o = {};
    ['A', 'B', 'C', 'D', 'E'].forEach((k, i) => { o[k] = { teks: opsi[i], gambar: null }; });
    const item = {
      id: sid++, jenjang: cfg.jenjang, kelas: cfg.kelas, semester: b.semester, mapel: cfg.mapel,
      bab_id: b.id, bab_judul: b.judul, subbab_id: s.id, subbab_judul: s.judul,
      tingkat, teks, gambar: null, opsi: o, kunci, pembahasan,
      created_by: createdBy, created_at: now
    };
    db.bank_soal.push(item);
    return item.id;
  };

  const SMA = { jenjang: 'SMA', kelas: 'Kelas 11', mapel: 'Matematika' };
  const sma = [
    mk(SMA, 1, 1, 'Mudah', 'Diketahui f(x) = 2x + 3 dan g(x) = x². Nilai (g ∘ f)(1) adalah ...',
      ['16', '25', '11', '49', '5'], 'B',
      '(g ∘ f)(1) = g(f(1)). f(1) = 2(1) + 3 = 5, sehingga g(5) = 5² = 25.', 5),
    mk(SMA, 1, 1, 'Mudah', 'Invers dari fungsi f(x) = 3x − 6 adalah f⁻¹(x) = ...',
      ['(x − 6)/3', '(x + 6)/3', '3x + 6', 'x/3 − 6', '6 − x/3'], 'B',
      'Misal y = 3x − 6 → 3x = y + 6 → x = (y + 6)/3. Jadi f⁻¹(x) = (x + 6)/3.', 5),
    mk(SMA, 1, 1, 'Sulit', 'Jika f(x) = (x + 1)/(x − 2), x ≠ 2, maka f⁻¹(x) = ...',
      ['(2x + 1)/(x − 1)', '(x + 2)/(x − 1)', '(2x − 1)/(x + 1)', '(x − 1)/(2x + 1)', '(x − 2)/(x + 1)'], 'A',
      'y(x − 2) = x + 1 → yx − 2y = x + 1 → x(y − 1) = 2y + 1 → x = (2y + 1)/(y − 1). Jadi f⁻¹(x) = (2x + 1)/(x − 1).', 5),
    mk(SMA, 2, 2, 'Mudah', 'Nilai dari lim x→2 (x² − 4)/(x − 2) adalah ...',
      ['0', '2', '4', '8', '∞'], 'C',
      'Faktorkan: (x² − 4)/(x − 2) = (x + 2)(x − 2)/(x − 2) = x + 2. Substitusi x = 2 → 4.', 5),
    mk(SMA, 2, 2, 'Sedang', 'Nilai dari lim x→∞ (3x² + 2x)/(x² − 5) adalah ...',
      ['0', '1', '2', '3', '∞'], 'D',
      'Pangkat tertinggi pembilang dan penyebut sama (x²), maka limit = perbandingan koefisien = 3/1 = 3.', 5),
    mk(SMA, 2, 2, 'Sedang', 'Nilai dari lim x→3 (x² − 9)/(x² − 2x − 3) adalah ...',
      ['1', '3/2', '2', '3', '6'], 'B',
      'Faktorkan: (x + 3)(x − 3)/((x − 3)(x + 1)) = (x + 3)/(x + 1). Substitusi x = 3 → 6/4 = 3/2.', 5)
  ];

  const SMP = { jenjang: 'SMP', kelas: 'Kelas 8', mapel: 'Matematika' };
  const smp = [
    mk(SMP, 12, 12, 'Mudah', 'Sebuah segitiga siku-siku memiliki sisi tegak 6 cm dan 8 cm. Panjang sisi miringnya adalah ...',
      ['9 cm', '10 cm', '12 cm', '14 cm', '7 cm'], 'B',
      'c² = 6² + 8² = 36 + 64 = 100, sehingga c = 10 cm.', 4),
    mk(SMP, 12, 12, 'Mudah', 'Manakah yang merupakan tripel Pythagoras?',
      ['3, 4, 6', '5, 12, 13', '6, 8, 11', '7, 24, 26', '8, 15, 18'], 'B',
      '5² + 12² = 25 + 144 = 169 = 13². Pilihan lain tidak memenuhi a² + b² = c².', 4),
    mk(SMP, 12, 12, 'Sedang', 'Tangga 13 m bersandar pada dinding. Jarak kaki tangga ke dinding 5 m. Tinggi dinding yang dicapai tangga adalah ...',
      ['8 m', '10 m', '12 m', '18 m', '144 m'], 'C',
      't² = 13² − 5² = 169 − 25 = 144, sehingga t = 12 m.', 4),
    mk(SMP, 81, 811, 'Sedang', 'Diketahui x + y = 10 dan x − y = 2. Nilai x · y adalah ...',
      ['20', '24', '16', '28', '12'], 'B',
      'Jumlahkan kedua persamaan: 2x = 12 → x = 6, maka y = 4. Jadi x · y = 24.', 4),
    mk(SMP, 81, 811, 'Mudah', 'Dari 2x + y = 7 dan x + y = 4, nilai x adalah ...',
      ['1', '2', '3', '4', '5'], 'C',
      'Kurangkan persamaan pertama dengan kedua: x = 3. Maka y = 1.', 4)
  ];

  const kuisBase = { mulai: null, selesai: null, status: 'ACTIVE', tampil_pembahasan: true, created_at: now };
  db.kuis.push(Object.assign({
    id: 1, judul: 'UTS Matematika Kelas 11 · Semester 1',
    deskripsi: 'Fungsi komposisi, invers, dan limit fungsi aljabar. Boleh dikerjakan berulang untuk latihan.',
    tipe: 'UTS', jenjang: 'SMA', kelas: 'Kelas 11', semester: 1, mapel: 'Matematika',
    bab_ids: [1, 2], subbab_ids: [1, 2], soal_ids: sma, durasi_menit: 20, created_by: 5
  }, kuisBase));
  db.kuis.push(Object.assign({
    id: 2, judul: 'Kuis Pythagoras & SPLDV · Kelas 8',
    deskripsi: 'Latihan Teorema Pythagoras dan Sistem Persamaan Linear Dua Variabel.',
    tipe: 'Kuis', jenjang: 'SMP', kelas: 'Kelas 8', semester: 1, mapel: 'Matematika',
    bab_ids: [12, 81], subbab_ids: [12, 811], soal_ids: smp, durasi_menit: 15, created_by: 4
  }, kuisBase));

  // Riwayat contoh: Awan (id 2) sudah mengerjakan UTS satu kali -> 3 benar dari 6
  const t0 = Date.now() - 2 * 24 * 3600 * 1000;
  const key = db.bank_soal.filter(q => sma.includes(q.id));
  const jaw = {};
  key.forEach((q, i) => { jaw[q.id] = i < 3 ? q.kunci : (i === 3 ? 'A' : null); if (jaw[q.id] === null) delete jaw[q.id]; });
  db.pengerjaan.push({
    id: 1, kuis_id: 1, user_id: 2, attempt: 1,
    started_at: new Date(t0).toISOString(), deadline_at: new Date(t0 + 20 * 60000).toISOString(),
    submitted_at: new Date(t0 + 14 * 60000).toISOString(), status: 'SUBMITTED',
    jawaban: jaw, benar: 3, salah: 1, kosong: 2, skor: 50
  });
}

fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
console.log('Migrasi Iterasi 2 selesai. bab:', db.bab.length, '| soal:', db.bank_soal.length, '| kuis:', db.kuis.length);
