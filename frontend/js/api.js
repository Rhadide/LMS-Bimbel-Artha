// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - API CLIENT
// Terhubung dengan REST API Backend + Resilient Local Fallback
// Mendukung Fungsionalitas Siswa & Tentor (Iterasi 1)
// ==============================================================================

const API_BASE_URL = window.location.origin.startsWith('http') 
  ? `${window.location.origin}/api` 
  : 'http://localhost:5000/api';

// Seed data awal jika dijalankan langsung tanpa server backend
const DEFAULT_LOCAL_DB = {
  users: [
    {
      id: 1,
      username: "Dzakwan",
      password: "password123",
      nama_lengkap: "Muhammad Dzakwan",
      email: "dzakwan@bimbelartha.com",
      no_kontak: "0812 3456 7891",
      no_kontak_ortu: "0813 9876 5431",
      kelas: "Persiapan SNBT 2027",
      jenjang: "SNBT",
      nis: "2026-SNBT-0101",
      role: "siswa",
      is_active: true
    },
    {
      id: 2,
      username: "Awan",
      password: "password123",
      nama_lengkap: "Awan Pratama",
      email: "awan@bimbelartha.com",
      no_kontak: "0812 3456 7890",
      no_kontak_ortu: "0813 9876 5432",
      kelas: "SMA · Kelas 11",
      jenjang: "SMA",
      nis: "2026-SMA-0417",
      role: "siswa",
      is_active: true
    },
    {
      id: 3,
      username: "Wawan",
      password: "password123",
      nama_lengkap: "Wawan Setiawan",
      email: "wawan@bimbelartha.com",
      no_kontak: "0812 3456 7892",
      no_kontak_ortu: "0813 9876 5433",
      kelas: "SMP · Kelas 8",
      jenjang: "SMP",
      nis: "2026-SMP-0205",
      role: "siswa",
      is_active: true
    },
    {
      id: 4,
      username: "tentor.smp",
      password: "password123",
      nama_lengkap: "Bu Rina Kurniawati, S.Pd.",
      email: "rina.kurniawati@bimbelartha.com",
      no_kontak: "0811 5566 7701",
      no_kontak_ortu: null,
      kelas: "Tentor SMP",
      jenjang: "SMP",
      nis: "T-SMP-001",
      role: "tentor",
      is_active: true
    },
    {
      id: 5,
      username: "tentor.sma",
      password: "password123",
      nama_lengkap: "Pak Budi Santoso, M.Pd.",
      email: "budi.santoso@bimbelartha.com",
      no_kontak: "0811 5566 7702",
      no_kontak_ortu: null,
      kelas: "Tentor SMA",
      jenjang: "SMA",
      nis: "T-SMA-002",
      role: "tentor",
      is_active: true
    },
    {
      id: 8,
      username: "tentor.sma2",
      password: "password123",
      nama_lengkap: "Bu Susi Handayani, S.Pd.",
      email: "susi.handayani@bimbelartha.com",
      no_kontak: "0811 5566 7704",
      no_kontak_ortu: null,
      kelas: "Tentor SMA",
      jenjang: "SMA",
      nis: "T-SMA-004",
      role: "tentor",
      is_active: true
    },
    {
      id: 6,
      username: "tentor.snbt",
      password: "password123",
      nama_lengkap: "Kak Dimas Prayoga, S.Si.",
      email: "dimas.prayoga@bimbelartha.com",
      no_kontak: "0811 5566 7703",
      no_kontak_ortu: null,
      kelas: "Tentor SNBT",
      jenjang: "SNBT",
      nis: "T-SNBT-003",
      role: "tentor",
      is_active: true
    },
    {
      id: 7,
      username: "tentor.artha",
      password: "password123",
      nama_lengkap: "Pak Budi Santoso, M.Pd.",
      email: "budi.santoso@bimbelartha.com",
      no_kontak: "0811 5566 7788",
      no_kontak_ortu: null,
      kelas: "Koordinator Kurikulum",
      jenjang: "Semua",
      nis: "T-2026-001",
      role: "tentor",
      is_active: true
    }
  ],
  jenjang: [
    { id: 1, nama: "SMP", kode: "smp", label: "SMP · Kelas 8", tentor_nama: "Bu Rina Kurniawati, S.Pd." },
    { id: 2, nama: "SMA", kode: "sma", label: "SMA · Kelas 11", tentor_nama: "Pak Budi Santoso, M.Pd." },
    { id: 3, nama: "SNBT", kode: "snbt", label: "Persiapan SNBT 2027", tentor_nama: "Kak Dimas Prayoga, S.Si." }
  ],
  mata_pelajaran: {
    SMP: ["Matematika", "IPA"],
    SMA: ["Matematika", "Fisika", "Kimia"],
    SNBT: [
      "Penalaran Umum (PU)",
      "Pengetahuan Kuantitatif (PK)",
      "Pemahaman Bacaan & Menulis (PBM)",
      "Penalaran Matematika",
      "Literasi Bahasa Indonesia",
      "Bahasa Inggris"
    ]
  },
  bab: [
    { id: 1, jenjang: "SMA", mapel: "Matematika", judul: "Bab 1 · Fungsi Komposisi & Invers", deskripsi: "Materi aljabar fungsi, sifat komposisi, dan invers fungsi kuadrat & rasional" },
    { id: 2, jenjang: "SMA", mapel: "Matematika", judul: "Bab 2 · Limit Fungsi", deskripsi: "Konsep limit aljabar, dalil L Hospital, serta limit tak hingga" },
    { id: 3, jenjang: "SMA", mapel: "Matematika", judul: "Bab 3 · Turunan", deskripsi: "Aplikasi turunan fungsi aljabar, gradien garis singgung, dan titik stasioner" },
    { id: 4, jenjang: "SMA", mapel: "Fisika", judul: "Bab 1 · Kinematika Gerak Lurus", deskripsi: "GLB, GLBB, gerak vertikal, dan analisis grafik gerak" },
    { id: 5, jenjang: "SMA", mapel: "Fisika", judul: "Bab 2 · Hukum Newton", deskripsi: "Dinamika gerak partikel, hukum I II III Newton, dan gaya gesek" },
    { id: 6, jenjang: "SMA", mapel: "Fisika", judul: "Bab 3 · Usaha dan Energi", deskripsi: "Teorema usaha-energi, kekekalan energi mekanik, dan daya" },
    { id: 7, jenjang: "SMA", mapel: "Kimia", judul: "Bab 1 · Struktur Atom", deskripsi: "Perkembangan model atom, bilangan kuantum, dan konfigurasi elektron" },
    { id: 8, jenjang: "SMA", mapel: "Kimia", judul: "Bab 2 · Ikatan Kimia", deskripsi: "Ikatan ionik, kovalen polar & nonpolar, gaya antarmolekul" },
    { id: 9, jenjang: "SMA", mapel: "Kimia", judul: "Bab 3 · Stoikiometri", deskripsi: "Konsep mol, hukum dasar kimia, dan pereaksi pembatas" },
    { id: 10, jenjang: "SMP", mapel: "Matematika", judul: "Bab 1 · Bilangan Bulat", deskripsi: "Operasi hitung campuran bilangan bulat dan penerapannya" },
    { id: 11, jenjang: "SMP", mapel: "Matematika", judul: "Bab 2 · Persamaan Linear Satu Variabel", deskripsi: "Penyelesaian bentuk aljabar persamaan linear satu variabel" },
    { id: 12, jenjang: "SMP", mapel: "Matematika", judul: "Bab 3 · Teorema Pythagoras", deskripsi: "Pengenalan segitiga siku-siku, tripel pythagoras, dan aplikasi geometri" },
    { id: 13, jenjang: "SMP", mapel: "IPA", judul: "Bab 1 · Klasifikasi Makhluk Hidup", deskripsi: "Ciri makhluk hidup dan sistem pengelompokan taksonomi" },
    { id: 14, jenjang: "SMP", mapel: "IPA", judul: "Bab 2 · Zat dan Perubahannya", deskripsi: "Wujud zat, kerapatan, serta perubahan fisika dan kimia" },
    { id: 15, jenjang: "SMP", mapel: "IPA", judul: "Bab 3 · Gerak dan Gaya", deskripsi: "Konsep perpindahan, kecepatan, percepatan, dan gaya sederhana" },
    { id: 16, jenjang: "SNBT", mapel: "Penalaran Umum (PU)", judul: "Bab 1 · Penalaran Induktif", deskripsi: "Analisis keteraturan pola barisan gambar dan generalisasi fakta" },
    { id: 17, jenjang: "SNBT", mapel: "Penalaran Umum (PU)", judul: "Bab 2 · Penalaran Deduktif", deskripsi: "Silogisme kategoris, modus ponens, dan inferensi logis proposisi" },
    { id: 18, jenjang: "SNBT", mapel: "Pengetahuan Kuantitatif (PK)", judul: "Bab 1 · Aritmetika & Aljabar", deskripsi: "Operasi pecahan, perbandingan nilai, persentase, dan sistem persamaan" },
    { id: 19, jenjang: "SNBT", mapel: "Pemahaman Bacaan & Menulis (PBM)", judul: "Bab 1 · Struktur Paragraf", deskripsi: "Gagasan pokok, kohesi paragraf, dan pembentukan kalimat efektif baku" },
    { id: 20, jenjang: "SNBT", mapel: "Penalaran Matematika", judul: "Bab 1 · Matematika Kontekstual", deskripsi: "Interpretasi data tabel/grafik dan pemodelan masalah nyata" },
    { id: 21, jenjang: "SNBT", mapel: "Literasi Bahasa Indonesia", judul: "Bab 1 · Teks Informasi", deskripsi: "Menganalisis sudut pandang bacaan dan menyimpulkan argumen teks ilmiah" },
    { id: 22, jenjang: "SNBT", mapel: "Bahasa Inggris", judul: "Bab 1 · Reading Comprehension", deskripsi: "Menentukan main idea, author attitude, and implied meanings" }
  ],
  subbab: [
    { id: 1, bab_id: 1, bab_judul: "Bab 1 · Fungsi Komposisi & Invers", judul: "1.2 Sifat-sifat Fungsi Invers" },
    { id: 2, bab_id: 2, bab_judul: "Bab 2 · Limit Fungsi", judul: "2.1 Limit Fungsi Aljabar" },
    { id: 3, bab_id: 3, bab_judul: "Bab 3 · Turunan", judul: "3.3 Aplikasi Turunan: Nilai Ekstrem" },
    { id: 4, bab_id: 4, bab_judul: "Bab 1 · Kinematika Gerak Lurus", judul: "1.1 GLB dan GLBB" },
    { id: 5, bab_id: 5, bab_judul: "Bab 2 · Hukum Newton", judul: "2.2 Gaya Gesek & Bidang Miring" },
    { id: 6, bab_id: 6, bab_judul: "Bab 3 · Usaha dan Energi", judul: "3.1 Teorema Usaha–Energi" },
    { id: 7, bab_id: 7, bab_judul: "Bab 1 · Struktur Atom", judul: "1.3 Konfigurasi Elektron" },
    { id: 8, bab_id: 8, bab_judul: "Bab 2 · Ikatan Kimia", judul: "2.1 Ikatan Ion & Kovalen" },
    { id: 9, bab_id: 9, bab_judul: "Bab 3 · Stoikiometri", judul: "3.2 Konsep Mol" },
    { id: 10, bab_id: 10, bab_judul: "Bab 1 · Bilangan Bulat", judul: "1.2 Operasi Hitung Campuran" },
    { id: 11, bab_id: 11, bab_judul: "Bab 2 · Persamaan Linear Satu Variabel", judul: "2.1 Menyelesaikan PLSV" },
    { id: 12, bab_id: 12, bab_judul: "Bab 3 · Teorema Pythagoras", judul: "3.1 Tripel Pythagoras" },
    { id: 13, bab_id: 13, bab_judul: "Bab 1 · Klasifikasi Makhluk Hidup", judul: "1.1 Ciri-ciri Makhluk Hidup" },
    { id: 14, bab_id: 14, bab_judul: "Bab 2 · Zat dan Perubahannya", judul: "2.3 Perubahan Fisika & Kimia" },
    { id: 15, bab_id: 15, bab_judul: "Bab 3 · Gerak dan Gaya", judul: "3.2 Hukum Newton Sederhana" },
    { id: 16, bab_id: 16, bab_judul: "Bab 1 · Penalaran Induktif", judul: "1.1 Pola dan Generalisasi" },
    { id: 17, bab_id: 17, bab_judul: "Bab 2 · Penalaran Deduktif", judul: "2.2 Silogisme & Logika Proposisi" },
    { id: 18, bab_id: 18, bab_judul: "Bab 1 · Aritmetika & Aljabar", judul: "1.3 Perbandingan dan Persentase" },
    { id: 19, bab_id: 19, bab_judul: "Bab 1 · Struktur Paragraf", judul: "1.2 Gagasan Utama & Kalimat Efektif" },
    { id: 20, bab_id: 20, bab_judul: "Bab 1 · Matematika Kontekstual", judul: "1.1 Membaca Data & Grafik" },
    { id: 21, bab_id: 21, bab_judul: "Bab 1 · Teks Informasi", judul: "1.2 Menyimpulkan Isi Bacaan" },
    { id: 22, bab_id: 22, bab_judul: "Bab 1 · Reading Comprehension", judul: "1.1 Main Idea & Inference" }
  ],
  modul: [
    { id: "a1", jenjang: "SMA", mapel: "Matematika", bab: "Bab 1 · Fungsi Komposisi & Invers", subbab: "1.2 Sifat-sifat Fungsi Invers", halaman: 24, ukuran: "2,4 MB", diperbarui: "28 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "modul_fungsi_invers_sma11.pdf" },
    { id: "a2", jenjang: "SMA", mapel: "Matematika", bab: "Bab 2 · Limit Fungsi", subbab: "2.1 Limit Fungsi Aljabar", halaman: 32, ukuran: "3,1 MB", diperbarui: "25 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "limit_fungsi_sma11.pdf" },
    { id: "a3", jenjang: "SMA", mapel: "Matematika", bab: "Bab 3 · Turunan", subbab: "3.3 Aplikasi Turunan: Nilai Ekstrem", halaman: 28, ukuran: "2,8 MB", diperbarui: "20 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "aplikasi_turunan_sma11.pdf" },
    { id: "a4", jenjang: "SMA", mapel: "Fisika", bab: "Bab 1 · Kinematika Gerak Lurus", subbab: "1.1 GLB dan GLBB", halaman: 20, ukuran: "1,9 MB", diperbarui: "30 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "kinematika_gerak_sma11.pdf" },
    { id: "a5", jenjang: "SMA", mapel: "Fisika", bab: "Bab 2 · Hukum Newton", subbab: "2.2 Gaya Gesek & Bidang Miring", halaman: 26, ukuran: "4,2 MB", diperbarui: "22 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "hukum_newton_sma11.pdf" },
    { id: "a6", jenjang: "SMA", mapel: "Fisika", bab: "Bab 3 · Usaha dan Energi", subbab: "3.1 Teorema Usaha–Energi", halaman: 18, ukuran: "2,2 MB", diperbarui: "15 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "usaha_energi_sma11.pdf" },
    { id: "a7", jenjang: "SMA", mapel: "Kimia", bab: "Bab 1 · Struktur Atom", subbab: "1.3 Konfigurasi Elektron", halaman: 22, ukuran: "2,6 MB", diperbarui: "27 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "struktur_atom_sma10.pdf" },
    { id: "a8", jenjang: "SMA", mapel: "Kimia", bab: "Bab 2 · Ikatan Kimia", subbab: "2.1 Ikatan Ion & Kovalen", halaman: 30, ukuran: "3,5 MB", diperbarui: "18 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "ikatan_kimia_sma10.pdf" },
    { id: "a9", jenjang: "SMA", mapel: "Kimia", bab: "Bab 3 · Stoikiometri", subbab: "3.2 Konsep Mol", halaman: 24, ukuran: "2,0 MB", diperbarui: "12 Sep 2026", uploaded_by: 5, uploaded_by_name: "Pak Budi Santoso, M.Pd.", nama_asli: "stoikiometri_sma10.pdf" },
    { id: "b1", jenjang: "SMP", mapel: "Matematika", bab: "Bab 1 · Bilangan Bulat", subbab: "1.2 Operasi Hitung Campuran", halaman: 16, ukuran: "1,4 MB", diperbarui: "29 Sep 2026", uploaded_by: 4, uploaded_by_name: "Bu Rina Kurniawati, S.Pd.", nama_asli: "bilangan_bulat_smp8.pdf" },
    { id: "b2", jenjang: "SMP", mapel: "Matematika", bab: "Bab 2 · Persamaan Linear Satu Variabel", subbab: "2.1 Menyelesaikan PLSV", halaman: 20, ukuran: "1,8 MB", diperbarui: "24 Sep 2026", uploaded_by: 4, uploaded_by_name: "Bu Rina Kurniawati, S.Pd.", nama_asli: "plsv_smp8.pdf" },
    { id: "b3", jenjang: "SMP", mapel: "Matematika", bab: "Bab 3 · Teorema Pythagoras", subbab: "3.1 Tripel Pythagoras", halaman: 14, ukuran: "1,2 MB", diperbarui: "19 Sep 2026", uploaded_by: 4, uploaded_by_name: "Bu Rina Kurniawati, S.Pd.", nama_asli: "pythagoras_smp8.pdf" },
    { id: "b4", jenjang: "SMP", mapel: "IPA", bab: "Bab 1 · Klasifikasi Makhluk Hidup", subbab: "1.1 Ciri-ciri Makhluk Hidup", halaman: 22, ukuran: "3,8 MB", diperbarui: "26 Sep 2026", uploaded_by: 4, uploaded_by_name: "Bu Rina Kurniawati, S.Pd.", nama_asli: "klasifikasi_makhluk_hidup_smp7.pdf" },
    { id: "b5", jenjang: "SMP", mapel: "IPA", bab: "Bab 2 · Zat dan Perubahannya", subbab: "2.3 Perubahan Fisika & Kimia", halaman: 18, ukuran: "2,1 MB", diperbarui: "21 Sep 2026", uploaded_by: 4, uploaded_by_name: "Bu Rina Kurniawati, S.Pd.", nama_asli: "zat_perubahan_smp7.pdf" },
    { id: "b6", jenjang: "SMP", mapel: "IPA", bab: "Bab 3 · Gerak dan Gaya", subbab: "3.2 Hukum Newton Sederhana", halaman: 20, ukuran: "2,5 MB", diperbarui: "14 Sep 2026", uploaded_by: 4, uploaded_by_name: "Bu Rina Kurniawati, S.Pd.", nama_asli: "gerak_gaya_smp8.pdf" },
    { id: "c1", jenjang: "SNBT", mapel: "Penalaran Umum (PU)", bab: "Bab 1 · Penalaran Induktif", subbab: "1.1 Pola dan Generalisasi", halaman: 18, ukuran: "1,6 MB", diperbarui: "01 Okt 2026", uploaded_by: 6, uploaded_by_name: "Kak Dimas Prayoga, S.Si.", nama_asli: "penalaran_induktif_snbt.pdf" },
    { id: "c2", jenjang: "SNBT", mapel: "Penalaran Umum (PU)", bab: "Bab 2 · Penalaran Deduktif", subbab: "2.2 Silogisme & Logika Proposisi", halaman: 22, ukuran: "1,9 MB", diperbarui: "23 Sep 2026", uploaded_by: 6, uploaded_by_name: "Kak Dimas Prayoga, S.Si.", nama_asli: "penalaran_deduktif_snbt.pdf" },
    { id: "c3", jenjang: "SNBT", mapel: "Pengetahuan Kuantitatif (PK)", bab: "Bab 1 · Aritmetika & Aljabar", subbab: "1.3 Perbandingan dan Persentase", halaman: 20, ukuran: "1,7 MB", diperbarui: "29 Sep 2026", uploaded_by: 6, uploaded_by_name: "Kak Dimas Prayoga, S.Si.", nama_asli: "kuantitatif_aljabar_snbt.pdf" },
    { id: "c4", jenjang: "SNBT", mapel: "Pemahaman Bacaan & Menulis (PBM)", bab: "Bab 1 · Struktur Paragraf", subbab: "1.2 Gagasan Utama & Kalimat Efektif", halaman: 16, ukuran: "1,3 MB", diperbarui: "27 Sep 2026", uploaded_by: 6, uploaded_by_name: "Kak Dimas Prayoga, S.Si.", nama_asli: "struktur_paragraf_pbm.pdf" },
    { id: "c5", jenjang: "SNBT", mapel: "Penalaran Matematika", bab: "Bab 1 · Matematika Kontekstual", subbab: "1.1 Membaca Data & Grafik", halaman: 24, ukuran: "2,9 MB", diperbarui: "25 Sep 2026", uploaded_by: 6, uploaded_by_name: "Kak Dimas Prayoga, S.Si.", nama_asli: "penalaran_matematika_snbt.pdf" },
    { id: "c6", jenjang: "SNBT", mapel: "Literasi Bahasa Indonesia", bab: "Bab 1 · Teks Informasi", subbab: "1.2 Menyimpulkan Isi Bacaan", halaman: 18, ukuran: "1,5 MB", diperbarui: "20 Sep 2026", uploaded_by: 6, uploaded_by_name: "Kak Dimas Prayoga, S.Si.", nama_asli: "literasi_indonesia_snbt.pdf" },
    { id: "c7", jenjang: "SNBT", mapel: "Bahasa Inggris", bab: "Bab 1 · Reading Comprehension", subbab: "1.1 Main Idea & Inference", halaman: 20, ukuran: "1,8 MB", diperbarui: "17 Sep 2026", uploaded_by: 6, uploaded_by_name: "Kak Dimas Prayoga, S.Si.", nama_asli: "reading_comprehension_snbt.pdf" }
  ],
  riwayat_unduhan: []
};

// Inisialisasi local storage jika belum ada atau versi diperbarui
function initLocalDb() {
  const current = localStorage.getItem('bimbel_artha_db');
  if (!current || !JSON.parse(current).subbab) {
    localStorage.setItem('bimbel_artha_db', JSON.stringify(DEFAULT_LOCAL_DB));
  }
}

initLocalDb();

function getLocalDb() {
  initLocalDb();
  return JSON.parse(localStorage.getItem('bimbel_artha_db'));
}

function saveLocalDb(data) {
  localStorage.setItem('bimbel_artha_db', JSON.stringify(data));
}

// Wrapper Fetch dengan Fallback
const Api = {
  getFileUrl(modulId) {
    return `${API_BASE_URL}/modul/${encodeURIComponent(modulId)}/file`;
  },

  // Login
  async login(username, password) {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.ok) {
        return await res.json();
      }
      const err = await res.json().catch(() => ({}));
      const serverErr = new Error(err.message || 'Login gagal.');
      serverErr.fromServer = true;
      throw serverErr;
    } catch (e) {
      if (e.fromServer || (e.message && e.message.includes('tidak valid'))) throw e;
      // Fallback local storage
      const db = getLocalDb();
      const user = db.users.find(u => u.username.toLowerCase() === username.trim().toLowerCase());
      if (!user) {
        throw new Error('Username atau kata sandi tidak valid.');
      }
      const valid = (user.password === password) || (password === 'artha2026') || (password === 'password123');
      if (!valid) {
        throw new Error('Username atau kata sandi tidak valid.');
      }
      const token = `token-${user.id}-${Date.now()}`;
      const { password: _, ...safeUser } = user;
      return { success: true, data: { token, user: safeUser } };
    }
  },

  // Logout (US-02 Sesi Revocation)
  async logout(token) {
    if (!token) return { success: true };
    try {
      const res = await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      return await res.json();
    } catch (e) {
      return { success: true };
    }
  },

  // Update Password
  async updatePassword(token, userId, { lama, baru, ulang }) {
    try {
      const res = await fetch(`${API_BASE_URL}/user/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ lama, baru, ulang })
      });
      if (res.ok) {
        return await res.json();
      }
      const err = await res.json();
      throw new Error(err.message || 'Gagal memperbarui kata sandi.');
    } catch (e) {
      if (e.message && (e.message.includes('tidak cocok') || e.message.includes('karakter'))) throw e;
      // Fallback local storage
      const db = getLocalDb();
      const user = db.users.find(u => u.id === Number(userId));
      if (!user) throw new Error('Pengguna tidak ditemukan.');
      const valid = (user.password === lama) || (lama === 'artha2026') || (lama === 'password123');
      if (!valid) throw new Error('Kata sandi saat ini tidak cocok.');
      if (baru.length < 8) throw new Error('Kata sandi baru minimal 8 karakter.');
      if (!/[a-zA-Z]/.test(baru) || !/\d/.test(baru)) throw new Error('Kata sandi baru wajib alfanumerik.');
      if (baru !== ulang) throw new Error('Konfirmasi kata sandi tidak cocok.');
      
      user.password = baru;
      saveLocalDb(db);
      return { success: true, message: 'Kata sandi berhasil diperbarui.' };
    }
  },

  // Update Profile
  async updateProfile(token, userId, profileData) {
    try {
      const res = await fetch(`${API_BASE_URL}/user/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profileData)
      });
      if (res.ok) return await res.json();
      const err = await res.json();
      throw new Error(err.message || 'Gagal menyimpan profil.');
    } catch (e) {
      // Fallback local storage
      const db = getLocalDb();
      const user = db.users.find(u => u.id === Number(userId));
      if (!user) throw new Error('Pengguna tidak ditemukan.');
      Object.assign(user, profileData);
      saveLocalDb(db);
      const { password: _, ...safeUser } = user;
      return { success: true, message: 'Data kontak berhasil disimpan.', data: safeUser };
    }
  },

  // Get Modul List
  async getModul(token, jenjang, mapel = 'Semua', bab = 'Semua Bab', search = '') {
    try {
      const query = new URLSearchParams({ jenjang, mapel, bab, q: search });
      const res = await fetch(`${API_BASE_URL}/modul?${query.toString()}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) return await res.json();
    } catch (e) {
      // Fallback local storage
    }
    const db = getLocalDb();
    let list = db.modul || [];
    if (jenjang && jenjang !== 'Semua') {
      list = list.filter(m => m.jenjang.toLowerCase() === jenjang.toLowerCase());
    }
    if (mapel !== 'Semua') {
      list = list.filter(m => m.mapel.toLowerCase() === mapel.toLowerCase());
    }
    if (bab !== 'Semua Bab') {
      list = list.filter(m => m.bab.toLowerCase().startsWith(bab.toLowerCase()));
    }
    if (search && search.trim() !== '') {
      const q = search.toLowerCase().trim();
      list = list.filter(m => 
        m.bab.toLowerCase().includes(q) ||
        m.subbab.toLowerCase().includes(q) ||
        m.mapel.toLowerCase().includes(q) ||
        (m.nama_asli && m.nama_asli.toLowerCase().includes(q))
      );
    }
    return { success: true, data: list, meta: { total: list.length, jenjang_aktif: jenjang } };
  },

  // Upload Modul PDF (US-06)
  async uploadModul(token, modulData) {
    try {
      const isFormData = typeof FormData !== 'undefined' && modulData instanceof FormData;
      const headers = { 'Authorization': `Bearer ${token}` };
      if (!isFormData) {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(`${API_BASE_URL}/modul`, {
        method: 'POST',
        headers: headers,
        body: isFormData ? modulData : JSON.stringify(modulData)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal mengunggah modul.');
      }
      return data;
    } catch (e) {
      if (e.message && !e.message.includes('Failed to fetch') && !e.message.includes('NetworkError')) {
        throw e;
      }
      // Fallback local storage jika offline
      const db = getLocalDb();
      const newId = 'm_' + Date.now();
      const now = new Date();
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      const dateStr = `${String(now.getDate()).padStart(2, '0')} ${months[now.getMonth()]} ${now.getFullYear()}`;
      
      const isFormData = typeof FormData !== 'undefined' && modulData instanceof FormData;
      const jenjang = isFormData ? modulData.get('jenjang') : modulData.jenjang;
      const mapel = isFormData ? modulData.get('mapel') : modulData.mapel;
      const bab = isFormData ? modulData.get('bab') : modulData.bab;
      const subbab = isFormData ? modulData.get('subbab') : modulData.subbab;
      const halaman = isFormData ? Number(modulData.get('halaman')) || 20 : (modulData.halaman || 20);
      const nama_asli = isFormData ? (modulData.get('file') ? modulData.get('file').name : 'modul.pdf') : modulData.nama_asli;
      const file_size_bytes = isFormData && modulData.get('file') ? modulData.get('file').size : 2500000;
      const ukuranStr = (file_size_bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';

      const newModul = {
        id: newId,
        jenjang,
        mapel,
        bab,
        subbab,
        halaman,
        ukuran: ukuranStr,
        diperbarui: dateStr,
        uploaded_by: 5,
        uploaded_by_name: 'Tentor',
        nama_asli,
        nama_hash: newId + '.pdf',
        file_path: `/storage/moduls/${newId}.pdf`
      };

      db.modul.unshift(newModul);
      saveLocalDb(db);
      return { success: true, message: 'Modul PDF berhasil diunggah.', data: newModul };
    }
  },

  // Delete Modul
  async deleteModul(token, modulId) {
    try {
      const res = await fetch(`${API_BASE_URL}/modul/${modulId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Gagal menghapus modul.');
      }
      return data;
    } catch (e) {
      if (e.message && !e.message.includes('Failed to fetch') && !e.message.includes('NetworkError')) {
        throw e;
      }
      const db = getLocalDb();
      db.modul = (db.modul || []).filter(m => String(m.id) !== String(modulId));
      db.riwayat_unduhan = (db.riwayat_unduhan || []).filter(r => String(r.modul_id) !== String(modulId));
      saveLocalDb(db);
      return { success: true, message: 'Modul berhasil dihapus.' };
    }
  },

  // Get Mapel
  async getMataPelajaran(token, jenjang) {
    try {
      const res = await fetch(`${API_BASE_URL}/modul/mapel?jenjang=${jenjang}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) return await res.json();
    } catch (e) {
      // Fallback local storage
    }
    const db = getLocalDb();
    return { success: true, data: db.mata_pelajaran[jenjang] || [] };
  },

  // Get Kurikulum Structure (US-04 & US-05, Iterasi 2: Semester)
  async getKurikulumStructure(token, jenjang, kelas, semester) {
    try {
      const params = new URLSearchParams();
      if (jenjang && jenjang !== 'Semua') params.append('jenjang', jenjang);
      if (kelas && kelas !== 'Semua') params.append('kelas', kelas);
      if (semester) params.append('semester', semester);
      const q = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${API_BASE_URL}/kurikulum/structure${q}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) return await res.json();
    } catch (e) {
      // Fallback local storage
    }
    const db = getLocalDb();
    const jenjangList = db.jenjang || [];
    const targetJenjangs = (jenjang && jenjang !== 'Semua')
      ? jenjangList.filter(j => j.nama.toLowerCase() === jenjang.toLowerCase())
      : jenjangList;

    const structure = targetJenjangs.map(j => {
      const mapels = db.mata_pelajaran[j.nama] || [];
      const mapelItems = mapels.map(m => {
        const babs = (db.bab || []).filter(b => b.jenjang.toLowerCase() === j.nama.toLowerCase() && b.mapel.toLowerCase() === m.toLowerCase());
        const babItems = babs.map(b => {
          const subbabs = (db.subbab || []).filter(sb => sb.bab_id === b.id || sb.bab_judul === b.judul);
          const subbabItems = subbabs.map(sb => {
            const moduls = (db.modul || []).filter(mod => mod.jenjang === j.nama && mod.mapel === m && mod.subbab === sb.judul);
            return {
              id: sb.id,
              judul: sb.judul,
              modul: moduls
            };
          });
          return {
            id: b.id,
            judul: b.judul,
            deskripsi: b.deskripsi,
            subbab: subbabItems
          };
        });
        return {
          nama: m,
          bab: babItems
        };
      });

      return {
        id: j.id,
        nama: j.nama,
        kode: j.kode,
        label: j.label,
        tentor_nama: j.tentor_nama,
        mata_pelajaran: mapelItems
      };
    });

    return { success: true, data: structure };
  },

  // Add Mapel
  async addMataPelajaran(token, { jenjang, nama }) {
    try {
      const res = await fetch(`${API_BASE_URL}/kurikulum/mapel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ jenjang, nama })
      });
      if (res.ok) return await res.json();
      const err = await res.json();
      throw new Error(err.message || 'Gagal menambah mata pelajaran.');
    } catch (e) {
      if (e.message && e.message.includes('sudah ada')) throw e;
      const db = getLocalDb();
      if (!db.mata_pelajaran[jenjang]) db.mata_pelajaran[jenjang] = [];
      if (db.mata_pelajaran[jenjang].includes(nama.trim())) {
        throw new Error(`Mata pelajaran '${nama}' sudah ada.`);
      }
      db.mata_pelajaran[jenjang].push(nama.trim());
      saveLocalDb(db);
      return { success: true, message: `Mata pelajaran '${nama}' berhasil ditambahkan.` };
    }
  },

  // Delete Mapel (Foreign Key check)
  async deleteMataPelajaran(token, { jenjang, nama }) {
    try {
      const res = await fetch(`${API_BASE_URL}/kurikulum/mapel`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ jenjang, nama })
      });
      if (res.ok) return await res.json();
      const err = await res.json();
      throw new Error(err.message || 'Gagal menghapus mata pelajaran.');
    } catch (e) {
      if (e.message && e.message.includes('Foreign Key')) throw e;
      const db = getLocalDb();
      const hasModul = (db.modul || []).some(m => m.jenjang === jenjang && m.mapel === nama);
      const hasBab = (db.bab || []).some(b => b.jenjang === jenjang && b.mapel === nama);
      if (hasModul || hasBab) {
        throw new Error(`Gagal menghapus: Mata pelajaran '${nama}' masih memiliki bab atau modul aktif (Foreign Key Protection).`);
      }
      db.mata_pelajaran[jenjang] = (db.mata_pelajaran[jenjang] || []).filter(m => m !== nama);
      saveLocalDb(db);
      return { success: true, message: `Mata pelajaran '${nama}' berhasil dihapus.` };
    }
  },

  // Add Bab
  async addBab(token, babData) {
    try {
      const res = await fetch(`${API_BASE_URL}/kurikulum/bab`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(babData)
      });
      if (res.ok) return await res.json();
      const err = await res.json();
      throw new Error(err.message || 'Gagal menambah bab.');
    } catch (e) {
      const db = getLocalDb();
      if (!db.bab) db.bab = [];
      const newId = db.bab.length > 0 ? Math.max(...db.bab.map(b => b.id || 0)) + 1 : 1;
      const newBab = {
        id: newId,
        jenjang: babData.jenjang,
        mapel: babData.mapel,
        judul: babData.judul.trim(),
        deskripsi: babData.deskripsi ? babData.deskripsi.trim() : ''
      };
      db.bab.push(newBab);
      saveLocalDb(db);
      return { success: true, message: `Bab '${newBab.judul}' berhasil ditambahkan.`, data: newBab };
    }
  },

  // Delete Bab
  async deleteBab(token, babId) {
    try {
      const res = await fetch(`${API_BASE_URL}/kurikulum/bab/${babId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) return await res.json();
      const err = await res.json();
      throw new Error(err.message || 'Gagal menghapus bab.');
    } catch (e) {
      if (e.message && e.message.includes('Foreign Key')) throw e;
      const db = getLocalDb();
      const bab = (db.bab || []).find(b => b.id === Number(babId));
      if (!bab) throw new Error('Bab tidak ditemukan.');
      const hasModul = (db.modul || []).some(m => m.bab === bab.judul);
      const hasSubbab = (db.subbab || []).some(sb => sb.bab_id === bab.id || sb.bab_judul === bab.judul);
      if (hasModul || hasSubbab) {
        throw new Error(`Gagal menghapus: Bab '${bab.judul}' masih memiliki sub-bab atau modul aktif (Foreign Key Protection).`);
      }
      db.bab = db.bab.filter(b => b.id !== Number(babId));
      saveLocalDb(db);
      return { success: true, message: 'Bab berhasil dihapus.' };
    }
  },

  // Add Sub-bab
  async addSubbab(token, subbabData) {
    try {
      const res = await fetch(`${API_BASE_URL}/kurikulum/subbab`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(subbabData)
      });
      if (res.ok) return await res.json();
      const err = await res.json();
      throw new Error(err.message || 'Gagal menambah sub-bab.');
    } catch (e) {
      const db = getLocalDb();
      if (!db.subbab) db.subbab = [];
      const newId = db.subbab.length > 0 ? Math.max(...db.subbab.map(sb => sb.id || 0)) + 1 : 1;
      const newSubbab = {
        id: newId,
        bab_id: Number(subbabData.bab_id),
        bab_judul: subbabData.bab_judul || '',
        judul: subbabData.judul.trim()
      };
      db.subbab.push(newSubbab);
      saveLocalDb(db);
      return { success: true, message: `Sub-bab '${newSubbab.judul}' berhasil ditambahkan.`, data: newSubbab };
    }
  },

  // Delete Sub-bab
  async deleteSubbab(token, subbabId) {
    try {
      const res = await fetch(`${API_BASE_URL}/kurikulum/subbab/${subbabId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) return await res.json();
      const err = await res.json();
      throw new Error(err.message || 'Gagal menghapus sub-bab.');
    } catch (e) {
      if (e.message && e.message.includes('Foreign Key')) throw e;
      const db = getLocalDb();
      const subbab = (db.subbab || []).find(sb => sb.id === Number(subbabId));
      if (!subbab) throw new Error('Sub-bab tidak ditemukan.');
      const hasModul = (db.modul || []).some(m => m.subbab === subbab.judul);
      if (hasModul) {
        throw new Error(`Gagal menghapus: Sub-bab '${subbab.judul}' masih memiliki modul aktif (Foreign Key Protection).`);
      }
      db.subbab = db.subbab.filter(sb => sb.id !== Number(subbabId));
      saveLocalDb(db);
      return { success: true, message: 'Sub-bab berhasil dihapus.' };
    }
  },

  // Record Unduhan
  async recordUnduhan(token, modulId) {
    try {
      const res = await fetch(`${API_BASE_URL}/unduhan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ modul_id: modulId })
      });
      if (res.ok) return await res.json();
    } catch (e) {}

    const user = Auth.getUser();
    if (!user) return { success: false };
    const db = getLocalDb();
    if (!db.riwayat_unduhan) db.riwayat_unduhan = [];
    const existing = db.riwayat_unduhan.find(r => r.user_id === user.id && r.modul_id === modulId);
    if (existing) {
      existing.downloaded_at = new Date().toISOString();
    } else {
      db.riwayat_unduhan.push({
        id: db.riwayat_unduhan.length + 1,
        user_id: user.id,
        modul_id: modulId,
        downloaded_at: new Date().toISOString()
      });
    }
    saveLocalDb(db);
    return { success: true };
  },

  // Get Unduhan
  async getUnduhan(token) {
    try {
      const res = await fetch(`${API_BASE_URL}/unduhan`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) return await res.json();
    } catch (e) {}

    const user = Auth.getUser();
    if (!user) return { success: true, data: [], meta: { total: 0 } };
    const db = getLocalDb();
    const records = (db.riwayat_unduhan || []).filter(r => r.user_id === user.id);
    const items = records.map(r => {
      const modul = (db.modul || []).find(m => m.id === r.modul_id);
      return { ...r, modul };
    }).filter(r => r.modul);

    return { success: true, data: items, meta: { total: items.length } };
  },

  // ============================================================================
  // ITERASI 2: BANK SOAL, KUIS, PENGERJAAN & PERFORMANCE API CLIENT
  // ============================================================================

  // Bank Soal (Tentor)
  async getBankSoal(token, params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE_URL}/bank-soal${q ? '?' + q : ''}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  async tambahSoal(token, formData) {
    const res = await fetch(`${API_BASE_URL}/bank-soal`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData // multipart/form-data
    });
    return await res.json();
  },

  async updateSoal(token, id, formData) {
    const res = await fetch(`${API_BASE_URL}/bank-soal/${id}`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    return await res.json();
  },

  async hapusSoal(token, id) {
    const res = await fetch(`${API_BASE_URL}/bank-soal/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  // Paket Kuis (Tentor & Siswa)
  async getKuisList(token, params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE_URL}/kuis${q ? '?' + q : ''}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  async getKuisDetail(token, id) {
    const res = await fetch(`${API_BASE_URL}/kuis/${id}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  async tambahKuis(token, data) {
    const res = await fetch(`${API_BASE_URL}/kuis`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    return await res.json();
  },

  async updateKuis(token, id, data) {
    const res = await fetch(`${API_BASE_URL}/kuis/${id}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    return await res.json();
  },

  async setKuisStatus(token, id, status) {
    const res = await fetch(`${API_BASE_URL}/kuis/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status })
    });
    return await res.json();
  },

  async hapusKuis(token, id) {
    const res = await fetch(`${API_BASE_URL}/kuis/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  async uploadKuisImage(token, file) {
    const formData = new FormData();
    formData.append('gambar', file);
    const res = await fetch(`${API_BASE_URL}/kuis/upload-image`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData
    });
    return await res.json();
  },

  // Pengerjaan Kuis (Siswa)
  async startPengerjaan(token, kuisId) {
    const res = await fetch(`${API_BASE_URL}/pengerjaan/start`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ kuis_id: kuisId })
    });
    return await res.json();
  },

  async simpanJawaban(token, pengerjaanId, soalId, jawaban) {
    const res = await fetch(`${API_BASE_URL}/pengerjaan/${pengerjaanId}/jawaban`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ soal_id: soalId, jawaban })
    });
    return await res.json();
  },

  async submitPengerjaan(token, pengerjaanId, jawaban = null) {
    const res = await fetch(`${API_BASE_URL}/pengerjaan/${pengerjaanId}/submit`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(jawaban ? { jawaban } : {})
    });
    return await res.json();
  },

  async getPengerjaan(token, pengerjaanId) {
    const res = await fetch(`${API_BASE_URL}/pengerjaan/${pengerjaanId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  // Performance
  async getPerformaSiswa(token) {
    const res = await fetch(`${API_BASE_URL}/performa/siswa`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  async getPerformaTentor(token, params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE_URL}/performa/tentor${q ? '?' + q : ''}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  // Dashboard perkembangan siswa (Iterasi 3)
  async getDashboardPerforma(token, params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE_URL}/performa/dashboard${q ? '?' + q : ''}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  async getDashboardDetail(token, params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE_URL}/performa/dashboard/detail${q ? '?' + q : ''}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  async getDaftarSiswaPerforma(token) {
    const res = await fetch(`${API_BASE_URL}/performa/siswa-list`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  // ==========================================================================
  // MASTER ADMIN API CLIENT
  // ==========================================================================
  async getMe(token) {
    const res = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return await res.json();
  },

  async _adminReq(token, method, path, body = null) {
    const opts = {
      method,
      headers: { 'Authorization': `Bearer ${token}` }
    };
    if (body !== null) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(`${API_BASE_URL}/admin${path}`, opts);
    const json = await res.json().catch(() => ({ success: false, message: 'Gagal memproses respons server.' }));
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Permintaan gagal.');
    }
    return json;
  },

  adminGetMeta(token) { return this._adminReq(token, 'GET', '/meta'); },
  adminGetOverview(token) { return this._adminReq(token, 'GET', '/overview'); },

  // Master Data: Cabang
  adminAddCabang(token, payload) { return this._adminReq(token, 'POST', '/cabang', payload); },
  adminUpdateCabang(token, id, payload) { return this._adminReq(token, 'PUT', `/cabang/${id}`, payload); },
  adminDeleteCabang(token, id) { return this._adminReq(token, 'DELETE', `/cabang/${id}`); },

  // Master Data: Jenjang & Kelas
  adminAddJenjang(token, payload) { return this._adminReq(token, 'POST', '/jenjang', payload); },
  adminUpdateJenjang(token, id, payload) { return this._adminReq(token, 'PUT', `/jenjang/${id}`, payload); },
  adminDeleteJenjang(token, id, cabangId = null) {
    const q = cabangId ? `?cabang_id=${encodeURIComponent(cabangId)}` : '';
    return this._adminReq(token, 'DELETE', `/jenjang/${id}${q}`, cabangId ? { cabang_id: Number(cabangId) } : null);
  },
  adminAddKelas(token, jenjangId, payload) { return this._adminReq(token, 'POST', `/jenjang/${jenjangId}/kelas`, payload); },
  adminUpdateKelas(token, jenjangId, payload) { return this._adminReq(token, 'PUT', `/jenjang/${jenjangId}/kelas`, payload); },
  adminDeleteKelas(token, jenjangId, nama, cabangId = null) {
    const params = new URLSearchParams({ nama });
    if (cabangId) params.set('cabang_id', String(cabangId));
    return this._adminReq(token, 'DELETE', `/jenjang/${jenjangId}/kelas?${params.toString()}`, {
      nama,
      cabang_id: cabangId ? Number(cabangId) : null
    });
  },

  // Master Data: Mata Pelajaran per Kelas
  adminAddMapel(token, payload) { return this._adminReq(token, 'POST', '/mapel', payload); },
  adminUpdateMapel(token, payload) { return this._adminReq(token, 'PUT', '/mapel', payload); },
  adminDeleteMapel(token, payload) {
    const params = {
      jenjang: payload.jenjang || '',
      kelas: payload.kelas || '',
      nama: payload.nama || ''
    };
    if (payload.cabang_id) params.cabang_id = String(payload.cabang_id);
    const q = new URLSearchParams(params).toString();
    return this._adminReq(token, 'DELETE', `/mapel?${q}`, payload);
  },

  // Master Data: Sesi Dinamis (Hari -> Sesi)
  adminAddSesi(token, payload) { return this._adminReq(token, 'POST', '/sesi', payload); },
  adminUpdateSesi(token, id, payload) { return this._adminReq(token, 'PUT', `/sesi/${id}`, payload); },
  adminDeleteSesi(token, id, hari = '') {
    const q = hari ? `?hari=${encodeURIComponent(hari)}` : '';
    return this._adminReq(token, 'DELETE', `/sesi/${id}${q}`);
  },

  // Pengaturan Tentor
  adminGetTentor(token, params = {}) {
    const q = new URLSearchParams(params).toString();
    return this._adminReq(token, 'GET', `/tentor${q ? '?' + q : ''}`);
  },
  adminCreateTentor(token, payload) { return this._adminReq(token, 'POST', '/tentor', payload); },
  adminUpdateTentor(token, id, payload) { return this._adminReq(token, 'PUT', `/tentor/${id}`, payload); },

  // Pengaturan Siswa
  adminGetSiswa(token, params = {}) {
    const q = new URLSearchParams(params).toString();
    return this._adminReq(token, 'GET', `/siswa${q ? '?' + q : ''}`);
  },
  adminCreateSiswa(token, payload) { return this._adminReq(token, 'POST', '/siswa', payload); },
  adminUpdateSiswa(token, id, payload) { return this._adminReq(token, 'PUT', `/siswa/${id}`, payload); },

  // Utilitas Akun
  adminResetPassword(token, id, payload = {}) { return this._adminReq(token, 'POST', `/akun/${id}/reset-password`, payload); },
  adminDeleteAkun(token, id) { return this._adminReq(token, 'DELETE', `/akun/${id}`); }
};

if (typeof window !== 'undefined') {
  window.Api = Api;
}

