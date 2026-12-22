// ==============================================================================
// SEED ITERASI 3 (backend/seed_iterasi3.js)
// Menyiapkan data uji untuk Dashboard Perkembangan Siswa & Tentor:
//  1. SMP hanya 2 mapel: Matematika & IPA (tanpa Biologi).
//  2. SMA 3 mapel: Matematika, Fisika, Kimia.
//  3. SNBT: 1 kartu Tryout UTBK (7 subtes).
//  4. 4 siswa per jenjang (Dzakwan, Awan, Wawan + 3 teman sekelas per jenjang)
//     agar grafik Tentor memiliki Rata-rata, Nilai Tertinggi (batas atas),
//     Nilai Terendah (batas bawah), serta daftar nilai tiap anak.
//  5. Evaluasi Bab & Sub-bab menggunakan logika persentase kumulatif (benar/total).
// ==============================================================================

const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'database', 'db.json');
const BAK = DB_PATH + '.bak-iterasi3';
if (!fs.existsSync(BAK)) {
  fs.writeFileSync(BAK, fs.readFileSync(DB_PATH, 'utf8').replace(/^\uFEFF/, ''), 'utf8');
}
const d = JSON.parse(fs.readFileSync(BAK, 'utf8').replace(/^\uFEFF/, ''));

const TAG = 'iterasi3';
const OPSI = ['A', 'B', 'C', 'D', 'E'];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const nextId = list => (list.length ? Math.max(...list.map(x => x.id || 0)) + 1 : 1);
const topik = judul => judul.replace(/^\d+\.\d+\s*/, '').trim();

// 0. Bersihkan data percobaan lama & hapus Biologi dari SMP
d.mata_pelajaran.SMP = ['Matematika', 'IPA'];
d.bab = d.bab.filter(b => b.judul !== 'aaa' && !(b.jenjang === 'SMP' && b.mapel === 'Biologi'));
d.subbab = d.subbab.filter(s => !['1.1 kkkk', '2.1 jh'].includes(s.judul) && d.bab.some(b => b.id === s.bab_id));
d.kuis = [];
d.bank_soal = [];
d.pengerjaan = [];

// 1. Tambah siswa teman sekelas agar tampilan Tentor punya variasi nilai per anak (min, avg, max)
const EXTRA_SISWA = [
  { id: 101, username: 'nadia', nama_lengkap: 'Nadia Putri', kelas: 'SMA · Kelas 11', jenjang: 'SMA', nis: '2026-SMA-0418', semester: 1 },
  { id: 102, username: 'rizky', nama_lengkap: 'Rizky Ramadhan', kelas: 'SMA · Kelas 11', jenjang: 'SMA', nis: '2026-SMA-0419', semester: 1 },
  { id: 103, username: 'siti', nama_lengkap: 'Siti Rahma', kelas: 'SMA · Kelas 11', jenjang: 'SMA', nis: '2026-SMA-0420', semester: 1 },
  { id: 104, username: 'bima', nama_lengkap: 'Bima Arya', kelas: 'SMP · Kelas 8', jenjang: 'SMP', nis: '2026-SMP-0206', semester: 1 },
  { id: 105, username: 'citra', nama_lengkap: 'Citra Lestari', kelas: 'SMP · Kelas 8', jenjang: 'SMP', nis: '2026-SMP-0207', semester: 1 },
  { id: 106, username: 'fajar', nama_lengkap: 'Fajar Nugroho', kelas: 'SMP · Kelas 8', jenjang: 'SMP', nis: '2026-SMP-0208', semester: 1 },
  { id: 107, username: 'raka', nama_lengkap: 'Raka Aditya', kelas: 'Persiapan SNBT 2027', jenjang: 'SNBT', nis: '2026-SNBT-0102' },
  { id: 108, username: 'alya', nama_lengkap: 'Alya Maharani', kelas: 'Persiapan SNBT 2027', jenjang: 'SNBT', nis: '2026-SNBT-0103' },
  { id: 109, username: 'dimas', nama_lengkap: 'Dimas Saputra', kelas: 'Persiapan SNBT 2027', jenjang: 'SNBT', nis: '2026-SNBT-0104' }
];
EXTRA_SISWA.forEach(s => {
  if (!d.users.find(u => u.id === s.id)) {
    d.users.push(Object.assign({
      password: 'password123', email: `${s.username}@bimbelartha.com`,
      no_kontak: '0812 0000 0000', no_kontak_ortu: '0813 0000 0000',
      role: 'siswa', is_active: true
    }, s));
  }
});
d.users.forEach(u => {
  if (u.role === 'siswa' && u.jenjang !== 'SNBT') u.semester = 1;
});

// 2. Bab tambahan untuk SMP (tanpa Biologi)
const NEW_BABS = [
  { id: 304, jenjang: 'SMP', kelas: 'Kelas 8', mapel: 'IPA', semester: 1,
    judul: 'Bab 2 · Usaha, Energi & Pesawat Sederhana', deskripsi: 'Konsep usaha mekanik, daya, tuas, bidang miring, dan katrol',
    subs: ['2.1 Usaha dan Perubahan Energi', '2.2 Tuas dan Bidang Miring', '2.3 Sistem Katrol & Keuntungan Mekanis'] },
  { id: 305, jenjang: 'SMP', kelas: 'Kelas 8', mapel: 'Matematika', semester: 2,
    judul: 'Bab 3 · Lingkaran dan Bangun Ruang Sisi Datar', deskripsi: 'Unsur lingkaran, sudut pusat & keliling, kubus, balok, prisma, dan limas',
    subs: ['3.1 Unsur, Keliling & Luas Lingkaran', '3.2 Sudut Pusat dan Sudut Keliling', '3.3 Volume & Luas Permukaan Prisma Limas'] }
];
NEW_BABS.forEach(b => {
  if (!d.bab.find(x => x.id === b.id)) {
    d.bab.push({ id: b.id, jenjang: b.jenjang, kelas: b.kelas, mapel: b.mapel, judul: b.judul, deskripsi: b.deskripsi, semester: b.semester });
  }
});

// 3. Sub-bab tambahan (termasuk 2 sub-bab per subtes SNBT agar SNBT punya Bab & Sub-bab)
const EXTRA_SUB = NEW_BABS.flatMap(b => b.subs.map(s => [b.id, s])).concat([
  [1, '1.1 Pengertian & Komposisi Fungsi'], [1, '1.3 Invers dari Fungsi Komposisi'],
  [2, '2.2 Limit Fungsi Tak Hingga'], [2, '2.3 Limit Fungsi Trigonometri'],
  [3, '3.1 Turunan Fungsi Aljabar'], [3, '3.2 Aturan Rantai Turunan'],
  [4, '1.2 Gerak Vertikal ke Atas & Jatuh Bebas'], [4, '1.3 Gerak Parabola'],
  [5, '2.1 Hukum I, II, dan III Newton'], [5, '2.3 Dinamika Gerak Melingkar'],
  [6, '3.2 Usaha oleh Gaya Konstan'], [6, '3.3 Daya dan Efisiensi Energi'],
  [7, '1.1 Perkembangan Teori & Model Atom'], [7, '1.2 Partikel Dasar Penyusun Atom'],
  [8, '2.2 Ikatan Kovalen Koordinasi & Logam'], [8, '2.3 Gaya Antarmolekul & Kepolaran'],
  [9, '3.1 Konsep Mol & Massa Molar'], [9, '3.3 Rumus Empiris & Rumus Molekul'],
  [12, '1.2 Kebalikan Teorema Pythagoras'], [12, '1.3 Pythagoras pada Bangun Ruang'],
  [81, '2.2 Penyelesaian SPLDV Metode Grafik'], [81, '2.3 Penerapan SPLDV dalam Soal Cerita'],
  [15, '1.2 Gerak Lurus Beraturan (GLB & GLBB)'], [15, '1.3 Resultan Gaya dan Kesetimbangan'],
  [82, '2.2 Nutrisi dan Uji Kandungan Makanan'], [82, '2.3 Kelainan pada Sistem Pencernaan'],
  // Sub-bab kedua untuk tiap subtes SNBT
  [16, '1.2 Penalaran Analitis & Kuantitatif'],
  [201, '1.2 Gagasan Utama & Simpulan Bacaan'],
  [19, '1.1 Ejaan Baku (PUEBI) & Tanda Baca'],
  [18, '1.1 Himpunan, Fungsi & Geometri Dasar'],
  [21, '1.2 Evaluasi Bukti & Kebenaran Informasi'],
  [22, '1.2 Implied Meaning & Contextual Vocabulary'],
  [20, '1.2 Optimasi Biaya, Peluang & Kombinatorika']
]);
EXTRA_SUB.forEach(([babId, judul], i) => {
  const bab = d.bab.find(b => b.id === babId);
  if (!bab) return;
  if (d.subbab.find(s => s.bab_id === babId && s.judul === judul)) return;
  d.subbab.push({ id: 3000 + i + 1, bab_id: babId, bab_judul: bab.judul, judul });
});

// 4. Generator soal
function buatSoal(ctx, rand) {
  const t = topik(ctx.sub.judul);
  const stem = [
    `Pernyataan yang paling tepat mengenai ${t} adalah ...`,
    `Dalam konsep ${t}, manakah analisis yang benar di bawah ini?`,
    `Perhatikan kasus tentang ${t}. Kesimpulan yang sesuai dengan prinsip materi tersebut adalah ...`,
    `Manakah contoh penerapan ${t} yang paling tepat dalam penyelesaian soal?`,
    `Berdasarkan sifat-sifat ${t}, hubungan yang berlaku adalah ...`
  ][ctx.n % 5];
  const benar = `Sesuai dengan konsep dan sifat utama pada ${t}`;
  const salah = [
    `Bertentangan dengan rumus dasar ${t}`,
    `Hanya berlaku di luar cakupan ${t}`,
    `Mengabaikan variabel penentu pada ${t}`,
    `Merupakan kekeliruan konsep dalam ${t}`
  ];
  const teksOpsi = [benar].concat(salah).map(x => ({ x, r: rand() })).sort((a, b) => a.r - b.r).map(o => o.x);
  const opsi = {};
  OPSI.forEach((k, i) => { opsi[k] = { teks: teksOpsi[i], gambar: null }; });
  const kunci = OPSI[teksOpsi.indexOf(benar)];
  return {
    id: nextId(d.bank_soal), jenjang: ctx.jenjang, kelas: ctx.kelas, semester: ctx.semester, mapel: ctx.mapel,
    bab_id: ctx.bab.id, bab_judul: ctx.subtes || ctx.bab.judul, subbab_id: ctx.sub.id, subbab_judul: ctx.sub.judul,
    subtes: ctx.subtes || null, tingkat: ['Mudah', 'Sedang', 'Sulit'][ctx.n % 3],
    teks: stem, gambar: null, opsi, kunci,
    pembahasan: `Kunci Jawaban: ${kunci}. Konsep ${t} menuntut ketepatan identifikasi variabel utama.`,
    gambar_pembahasan: null, created_by: ctx.tentor, created_at: ctx.created_at, seed: TAG
  };
}

function simpanPengerjaan(kuis, userId, tglMulai, polaBenarFn, rand) {
  const soal = kuis.soal_ids.map(id => d.bank_soal.find(s => s.id === id));
  const jawaban = {};
  let benar = 0, salah = 0;
  soal.forEach((q, idx) => {
    if (polaBenarFn(q, idx)) {
      jawaban[q.id] = q.kunci;
      benar++;
    } else {
      const wrong = OPSI.filter(o => o !== q.kunci);
      jawaban[q.id] = wrong[Math.floor(rand() * wrong.length)];
      salah++;
    }
  });
  const mulai = new Date(tglMulai);
  const submit = new Date(mulai.getTime() + kuis.durasi_menit * 60000 * 0.75);
  d.pengerjaan.push({
    id: nextId(d.pengerjaan), kuis_id: kuis.id, user_id: userId, attempt: 1,
    started_at: mulai.toISOString(), deadline_at: new Date(mulai.getTime() + kuis.durasi_menit * 60000).toISOString(),
    submitted_at: submit.toISOString(), status: 'SUBMITTED', jawaban, benar, salah, kosong: 0,
    skor: Math.round((benar / soal.length) * 100), seed: TAG
  });
}

const JUMLAH_TES = 5;

// 5. SMA & SMP
// Urutan 6 sub-bab di tiap mapel: Sub 0,1,2 milik Bab 1; Sub 3,4,5 milik Bab 2
// Kita atur agar Bab 1 (<70%) dan Bab 2 (>=70%) atau sebaliknya, sehingga evaluasi Bab & Sub-bab keduanya tampil!
const PLAN = [
  {
    users: [2, 101, 102, 103], jenjang: 'SMA', kelas: 'Kelas 11', semester: 1, tentor: 5,
    mapels: [
      {
        nama: 'Matematika',
        // Bab 1 (Sub 0,1,2): 8 + 4 + 5 = 17/30 (57% < 70%)
        // Bab 2 (Sub 3,4,5): 9 + 6 + 8 = 23/30 (77% >= 70%)
        matriks: [
          [1, 2, 1, 2, 2], // Sub 0 (Bab 1): 8/10 = 80%
          [0, 1, 1, 1, 1], // Sub 1 (Bab 1): 4/10 = 40%
          [1, 1, 0, 1, 2], // Sub 2 (Bab 1): 5/10 = 50%
          [2, 1, 2, 2, 2], // Sub 3 (Bab 2): 9/10 = 90%
          [1, 1, 1, 1, 2], // Sub 4 (Bab 2): 6/10 = 60%
          [1, 1, 2, 2, 2]  // Sub 5 (Bab 2): 8/10 = 80%
        ]
      },
      {
        nama: 'Fisika',
        // Bab 1 (Sub 0,1,2): 9 + 8 + 8 = 25/30 (83% >= 70%)
        // Bab 2 (Sub 3,4,5): 4 + 5 + 8 = 17/30 (57% < 70%)
        matriks: [
          [2, 1, 2, 2, 2], // Sub 0 (Bab 1): 9/10 = 90%
          [1, 2, 1, 2, 2], // Sub 1 (Bab 1): 8/10 = 80%
          [2, 1, 2, 1, 2], // Sub 2 (Bab 1): 8/10 = 80%
          [1, 0, 1, 1, 1], // Sub 3 (Bab 2): 4/10 = 40%
          [0, 1, 1, 1, 2], // Sub 4 (Bab 2): 5/10 = 50%
          [2, 1, 1, 2, 2]  // Sub 5 (Bab 2): 8/10 = 80%
        ]
      },
      {
        nama: 'Kimia',
        // Bab 1 (Sub 0,1,2): 4 + 5 + 8 = 17/30 (57% < 70%)
        // Bab 2 (Sub 3,4,5): 9 + 9 + 6 = 24/30 (80% >= 70%)
        matriks: [
          [0, 1, 1, 1, 1], // Sub 0 (Bab 1): 4/10 = 40%
          [1, 1, 1, 1, 1], // Sub 1 (Bab 1): 5/10 = 50%
          [1, 2, 1, 2, 2], // Sub 2 (Bab 1): 8/10 = 80%
          [2, 2, 1, 2, 2], // Sub 3 (Bab 2): 9/10 = 90%
          [2, 2, 2, 1, 2], // Sub 4 (Bab 2): 9/10 = 90%
          [1, 1, 1, 2, 1]  // Sub 5 (Bab 2): 6/10 = 60%
        ]
      }
    ]
  },
  {
    users: [3, 104, 105, 106], jenjang: 'SMP', kelas: 'Kelas 8', semester: 1, tentor: 4,
    mapels: [
      {
        nama: 'Matematika',
        // Bab 1 (Sub 0,1,2): 8 + 3 + 5 = 16/30 (53% < 70%)
        // Bab 2 (Sub 3,4,5): 9 + 8 + 6 = 23/30 (77% >= 70%)
        matriks: [
          [1, 2, 2, 1, 2], // Sub 0 (Bab 1): 8/10 = 80%
          [0, 0, 1, 1, 1], // Sub 1 (Bab 1): 3/10 = 30%
          [1, 1, 1, 0, 2], // Sub 2 (Bab 1): 5/10 = 50%
          [2, 2, 2, 1, 2], // Sub 3 (Bab 2): 9/10 = 90%
          [1, 1, 2, 2, 2], // Sub 4 (Bab 2): 8/10 = 80%
          [1, 1, 1, 1, 2]  // Sub 5 (Bab 2): 6/10 = 60%
        ]
      },
      {
        nama: 'IPA',
        // Bab 1 (Sub 0,1,2): 9 + 5 + 9 = 23/30 (77% >= 70%)
        // Bab 2 (Sub 3,4,5): 4 + 8 + 5 = 17/30 (57% < 70%)
        matriks: [
          [2, 2, 1, 2, 2], // Sub 0 (Bab 1): 9/10 = 90%
          [1, 1, 1, 1, 1], // Sub 1 (Bab 1): 5/10 = 50%
          [2, 2, 2, 1, 2], // Sub 2 (Bab 1): 9/10 = 90%
          [0, 1, 1, 1, 1], // Sub 3 (Bab 2): 4/10 = 40%
          [1, 2, 1, 2, 2], // Sub 4 (Bab 2): 8/10 = 80%
          [1, 1, 0, 1, 2]  // Sub 5 (Bab 2): 5/10 = 50%
        ]
      }
    ]
  }
];

let ringkasan = [];

PLAN.forEach(pl => {
  pl.mapels.forEach((mp, mi) => {
    const mapel = mp.nama;
    const babs = d.bab.filter(b => b.jenjang === pl.jenjang && b.kelas === pl.kelas && b.mapel === mapel && b.semester === pl.semester).sort((a, b) => a.id - b.id);
    const subs = babs.flatMap(b => d.subbab.filter(s => s.bab_id === b.id).sort((a, c) => a.judul.localeCompare(c.judul)));
    const rand = rng(hash(pl.jenjang + mapel));

    for (let t = 0; t < JUMLAH_TES; t++) {
      const tgl = new Date(Date.UTC(2026, 8, 5 + t * 14 + mi * 2, 7, 30));
      const created = new Date(tgl.getTime() - 3 * 86400000).toISOString();
      const soalIds = [];

      subs.forEach((sub, sIdx) => {
        const bab = babs.find(b => b.id === sub.bab_id);
        for (let q = 0; q < 2; q++) {
          const s = buatSoal({
            jenjang: pl.jenjang, kelas: pl.kelas, semester: pl.semester, mapel,
            bab, sub, n: t * 12 + sIdx * 2 + q, tentor: pl.tentor, created_at: created
          }, rand);
          d.bank_soal.push(s);
          soalIds.push(s.id);
        }
      });

      const kuis = {
        id: nextId(d.kuis),
        judul: `Evaluasi ${t + 1} · ${mapel}`,
        deskripsi: `Evaluasi berkala ${mapel} ${pl.kelas} Semester ${pl.semester}`,
        tipe: t === 2 ? 'UTS' : (t === 4 ? 'UAS' : 'Kuis'),
        jenjang: pl.jenjang, kelas: pl.kelas, semester: pl.semester,
        mapel, mapels: [mapel],
        bab_ids: babs.map(b => b.id), subbab_ids: subs.map(s => s.id), soal_ids: soalIds,
        durasi_menit: 25, created_by: pl.tentor, mulai: null, selesai: null, status: 'ACTIVE',
        tampil_pembahasan: true, created_at: created, seed: TAG
      };
      d.kuis.push(kuis);

      // Simpan pengerjaan untuk ke-4 siswa di kelas ini
      pl.users.forEach((uid, uIdx) => {
        const perSubCount = {};
        simpanPengerjaan(kuis, uid, new Date(tgl.getTime() + uIdx * 600000), (q) => {
          const sIdx = subs.findIndex(s => s.id === q.subbab_id);
          perSubCount[sIdx] = (perSubCount[sIdx] || 0) + 1;
          let target = (mp.matriks[sIdx] && mp.matriks[sIdx][t] != null) ? mp.matriks[sIdx][t] : 1;
          // Variasi nilai antar siswa di kelas:
          // uIdx 0 = siswa utama (Awan/Wawan), uIdx 1 = lebih tinggi (+1 di beberapa sub), uIdx 2 = sedikit di bawah, uIdx 3 = terendah
          if (uIdx === 1 && target < 2 && (sIdx + t) % 2 === 0) target += 1;
          if (uIdx === 2 && target > 0 && (sIdx + t) % 3 === 0) target -= 1;
          if (uIdx === 3 && target > 0 && (sIdx + t) % 2 === 1) target -= 1;
          return perSubCount[sIdx] <= target;
        }, rand);
      });
    }
    ringkasan.push(`${pl.jenjang} ${pl.kelas} ${mapel}: ${subs.length} sub-bab, ${JUMLAH_TES} tes x ${pl.users.length} siswa`);
  });
});

// 6. SNBT (Dzakwan + 3 siswa SNBT: 5 Tryout UTBK x 7 Subtes x 2 Sub-bab = 14 soal/tryout)
const SNBT_BABS = d.bab.filter(b => b.jenjang === 'SNBT');
const SNBT_USERS = [1, 107, 108, 109];
// Setiap subtes punya 2 sub-bab (masing-masing 1 soal per tryout = 5 soal per sub-bab, 10 soal per subtes di 5 tryout)
const SNBT_MATRIKS = {
  'Penalaran Umum (PU)':                  [[0, 1, 0, 1, 0], [0, 0, 1, 0, 1]], // 2/5 (40%) & 2/5 (40%) -> Subtes 4/10 = 40% (⚠️)
  'Penalaran Matematika':                 [[1, 0, 0, 1, 1], [0, 1, 0, 0, 1]], // 3/5 (60%) & 2/5 (40%) -> Subtes 5/10 = 50% (⚠️)
  'Pengetahuan Kuantitatif (PK)':         [[1, 1, 0, 1, 0], [0, 0, 1, 1, 1]], // 3/5 (60%) & 3/5 (60%) -> Subtes 6/10 = 60% (⚠️)
  'Literasi dalam Bahasa Inggris':        [[1, 1, 1, 1, 0], [0, 1, 0, 1, 2 > 1 ? 1 : 1]], // kita atur 4/5 (80%) & 4/5 (80%) -> 8/10 = 80% (✅)
  'Pengetahuan dan Pemahaman Umum (PPU)': [[1, 1, 1, 0, 1], [1, 0, 1, 1, 1]], // 4/5 (80%) & 4/5 (80%) -> 8/10 = 80% (✅)
  'Pemahaman Bacaan dan Menulis (PBM)':   [[1, 1, 1, 1, 1], [1, 1, 0, 1, 1]], // 5/5 (100%) & 4/5 (80%) -> 9/10 = 90% (✅)
  'Literasi dalam Bahasa Indonesia':      [[1, 1, 1, 1, 1], [0, 1, 1, 1, 1]]  // 5/5 (100%) & 4/5 (80%) -> 9/10 = 90% (✅)
};
SNBT_MATRIKS['Literasi dalam Bahasa Inggris'] = [[1, 1, 1, 1, 0], [0, 1, 1, 1, 1]]; // 4/5 (80%) & 4/5 (80%) -> 8/10 (80%)

{
  const rand = rng(hash('SNBT-Dzakwan'));
  const tentor = 6;
  const tglList = [[8, 12], [8, 26], [9, 10], [9, 24], [10, 7]];

  for (let t = 0; t < JUMLAH_TES; t++) {
    const tgl = new Date(Date.UTC(2026, tglList[t][0], tglList[t][1], 2, 0));
    const created = new Date(tgl.getTime() - 3 * 86400000).toISOString();
    const soalIds = [];

    SNBT_BABS.forEach(bab => {
      const subs = d.subbab.filter(s => s.bab_id === bab.id).sort((a, b) => a.judul.localeCompare(b.judul));
      subs.forEach((sub, sIdx) => {
        const s = buatSoal({
          jenjang: 'SNBT', kelas: 'Persiapan SNBT', semester: 1, mapel: 'Simulasi UTBK / SNBT',
          bab, sub, subtes: bab.mapel, n: t * 14 + sIdx, tentor, created_at: created
        }, rand);
        d.bank_soal.push(s);
        soalIds.push(s.id);
      });
    });

    const kuis = {
      id: nextId(d.kuis),
      judul: `Tryout UTBK ${t + 1}`,
      deskripsi: 'Simulasi UTBK-SNBT 7 Subtes Terpadu.',
      tipe: 'Tryout',
      jenjang: 'SNBT', kelas: 'Persiapan SNBT', semester: 1,
      mapel: 'Simulasi UTBK / SNBT', mapels: ['Simulasi UTBK / SNBT'],
      bab_ids: SNBT_BABS.map(b => b.id), subbab_ids: d.subbab.filter(s => SNBT_BABS.some(b => b.id === s.bab_id)).map(s => s.id),
      soal_ids: soalIds,
      durasi_menit: 90, created_by: tentor, mulai: null, selesai: null, status: 'ACTIVE',
      tampil_pembahasan: true, created_at: created, seed: TAG
    };
    d.kuis.push(kuis);

    SNBT_USERS.forEach((uid, uIdx) => {
      const perSubtesIdx = {};
      simpanPengerjaan(kuis, uid, new Date(tgl.getTime() + uIdx * 600000), (q) => {
        const k = q.subtes;
        const idx = perSubtesIdx[k] || 0;
        perSubtesIdx[k] = idx + 1;
        const jadwal = (SNBT_MATRIKS[k] && SNBT_MATRIKS[k][idx]) ? SNBT_MATRIKS[k][idx] : [1, 1, 1, 1, 1];
        let benar = jadwal[t];
        if (uIdx === 1 && benar === 0 && (idx + t) % 2 === 0) benar = 1;
        if (uIdx === 2 && benar === 1 && (idx + t) % 3 === 0) benar = 0;
        if (uIdx === 3 && benar === 1 && (idx + t) % 2 === 1) benar = 0;
        return benar === 1;
      }, rand);
    });
  }
  ringkasan.push(`SNBT: ${JUMLAH_TES} tryout x 7 subtes x ${SNBT_USERS.length} siswa`);
}

fs.writeFileSync(DB_PATH, JSON.stringify(d, null, 2), 'utf8');
console.log('Seed Iterasi 3 selesai:');
ringkasan.forEach(r => console.log(' - ' + r));
console.log(`Total: kuis=${d.kuis.length}, bank_soal=${d.bank_soal.length}, pengerjaan=${d.pengerjaan.length}, bab=${d.bab.length}, subbab=${d.subbab.length}`);
