// ==============================================================================
// MIGRASI STRUKTUR KELAS & 7 SUBTES SNBT (backend/migrate_kelas_hierarchy.js)
// 1. Membagi kurikulum SMA (Kelas 10, 11, 12) & SMP (Kelas 7, 8, 9)
// 2. SNBT tanpa kelas: persis 7 Subtes resmi sesuai instruksi
// 3. Menghasilkan berkas PDF fisik berstempel resmi untuk semua modul
// ==============================================================================

const fs = require('fs');
const path = require('path');
const { generateFullModulPdf } = require('./services/pdfService');

const DB_PATH = path.join(__dirname, 'database', 'db.json');
const STORAGE_DIR = path.join(__dirname, 'storage', 'moduls');
if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });

const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8').replace(/^\uFEFF/, ''));

// 1. Perbarui Mata Pelajaran
db.mata_pelajaran = {
  SMP: ["Matematika", "IPA"],
  SMA: ["Matematika", "Fisika", "Kimia"],
  SNBT: [
    "Penalaran Umum (PU)",
    "Pengetahuan dan Pemahaman Umum (PPU)",
    "Pemahaman Bacaan dan Menulis (PBM)",
    "Pengetahuan Kuantitatif (PK)",
    "Literasi dalam Bahasa Indonesia",
    "Literasi dalam Bahasa Inggris",
    "Penalaran Matematika"
  ]
};

// 2. Data Bab Lengkap dengan Kelas
const babs = [
  // --- SMA KELAS 10 ---
  { id: 101, jenjang: "SMA", kelas: "Kelas 10", mapel: "Matematika", judul: "Bab 1 · Eksponen & Logaritma", deskripsi: "Sifat-sifat eksponen bilangan real dan persamaan logaritma dasar" },
  { id: 102, jenjang: "SMA", kelas: "Kelas 10", mapel: "Fisika", judul: "Bab 1 · Pengukuran & Besaran Fisika", deskripsi: "Ketelitian alat ukur, angka penting, dan analisis dimensi besaran" },
  { id: 103, jenjang: "SMA", kelas: "Kelas 10", mapel: "Kimia", judul: "Bab 1 · Kimia Hijau & Struktur Atom", deskripsi: "Prinsip kimia ramah lingkungan dan partikel dasar penyusun atom" },

  // --- SMA KELAS 11 (Materi Aktif Siswa Awan) ---
  { id: 1, jenjang: "SMA", kelas: "Kelas 11", mapel: "Matematika", judul: "Bab 1 · Fungsi Komposisi & Invers", deskripsi: "Materi aljabar fungsi, sifat komposisi, dan invers fungsi kuadrat & rasional" },
  { id: 2, jenjang: "SMA", kelas: "Kelas 11", mapel: "Matematika", judul: "Bab 2 · Limit Fungsi", deskripsi: "Konsep limit aljabar, dalil L Hospital, serta limit tak hingga" },
  { id: 3, jenjang: "SMA", kelas: "Kelas 11", mapel: "Matematika", judul: "Bab 3 · Turunan", deskripsi: "Aplikasi turunan fungsi aljabar, gradien garis singgung, dan titik stasioner" },
  { id: 4, jenjang: "SMA", kelas: "Kelas 11", mapel: "Fisika", judul: "Bab 1 · Kinematika Gerak Lurus", deskripsi: "GLB, GLBB, gerak vertikal, dan analisis grafik gerak" },
  { id: 5, jenjang: "SMA", kelas: "Kelas 11", mapel: "Fisika", judul: "Bab 2 · Hukum Newton", deskripsi: "Dinamika gerak partikel, hukum I II III Newton, dan gaya gesek" },
  { id: 6, jenjang: "SMA", kelas: "Kelas 11", mapel: "Fisika", judul: "Bab 3 · Usaha dan Energi", deskripsi: "Teorema usaha-energi, kekekalan energi mekanik, dan daya" },
  { id: 7, jenjang: "SMA", kelas: "Kelas 11", mapel: "Kimia", judul: "Bab 1 · Struktur Atom", deskripsi: "Perkembangan model atom, bilangan kuantum, dan konfigurasi elektron" },
  { id: 8, jenjang: "SMA", kelas: "Kelas 11", mapel: "Kimia", judul: "Bab 2 · Ikatan Kimia", deskripsi: "Ikatan ionik, kovalen polar & nonpolar, gaya antarmolekul" },
  { id: 9, jenjang: "SMA", kelas: "Kelas 11", mapel: "Kimia", judul: "Bab 3 · Stoikiometri", deskripsi: "Konsep mol, hukum dasar kimia, dan pereaksi pembatas" },

  // --- SMA KELAS 12 ---
  { id: 121, jenjang: "SMA", kelas: "Kelas 12", mapel: "Matematika", judul: "Bab 1 · Integral Tentu & Luas Daerah", deskripsi: "Metode antiturunan, integral substitusi, dan perhitungan luas di bawah kurva" },
  { id: 122, jenjang: "SMA", kelas: "Kelas 12", mapel: "Fisika", judul: "Bab 1 · Rangkaian Arus Bolak-Balik", deskripsi: "Impedansi rangkaian RLC seri, fasor, dan daya rata-rata AC" },
  { id: 123, jenjang: "SMA", kelas: "Kelas 12", mapel: "Kimia", judul: "Bab 1 · Sifat Koligatif Larutan", deskripsi: "Penurunan tekanan uap, kenaikan titik didih, dan tekanan osmotik" },

  // --- SMP KELAS 7 ---
  { id: 71, jenjang: "SMP", kelas: "Kelas 7", mapel: "Matematika", judul: "Bab 1 · Bilangan Bulat & Pecahan", deskripsi: "Operasi hitung campuran bilangan bulat dan pecahan kontekstual" },
  { id: 72, jenjang: "SMP", kelas: "Kelas 7", mapel: "IPA", judul: "Bab 1 · Klasifikasi Makhluk Hidup", deskripsi: "Ciri makhluk hidup dan sistem pengelompokan taksonomi binomial" },

  // --- SMP KELAS 8 (Materi Aktif Siswa Wawan) ---
  { id: 12, jenjang: "SMP", kelas: "Kelas 8", mapel: "Matematika", judul: "Bab 1 · Teorema Pythagoras", deskripsi: "Pengenalan segitiga siku-siku, tripel pythagoras, dan aplikasi geometri" },
  { id: 81, jenjang: "SMP", kelas: "Kelas 8", mapel: "Matematika", judul: "Bab 2 · Sistem Persamaan Linear Dua Variabel", deskripsi: "Metode eliminasi-substitusi dan pemodelan harga belanjaan" },
  { id: 15, jenjang: "SMP", kelas: "Kelas 8", mapel: "IPA", judul: "Bab 1 · Gerak dan Gaya", deskripsi: "Konsep perpindahan, kecepatan, percepatan, dan hukum newton sederhana" },
  { id: 82, jenjang: "SMP", kelas: "Kelas 8", mapel: "IPA", judul: "Bab 2 · Sistem Pencernaan Manusia", deskripsi: "Organ pencernaan mekanik dan kimiawi serta uji kandungan nutrisi" },

  // --- SMP KELAS 9 ---
  { id: 91, jenjang: "SMP", kelas: "Kelas 9", mapel: "Matematika", judul: "Bab 1 · Transformasi Geometri", deskripsi: "Translasi, refleksi terhadap sumbu, rotasi, dan dilatasi bidang" },
  { id: 92, jenjang: "SMP", kelas: "Kelas 9", mapel: "IPA", judul: "Bab 1 · Listrik Dinamis & Hambatan", deskripsi: "Hukum Ohm, rangkaian seri-paralel, dan pemakaian energi listrik rumah" },

  // --- SNBT (7 SUBTES - TANPA KELAS) ---
  { id: 16, jenjang: "SNBT", kelas: null, mapel: "Penalaran Umum (PU)", judul: "Bab 1 · Penalaran Induktif & Deduktif", deskripsi: "Silogisme kategoris, pola deret angka barisan, dan inferensi logis proposisi" },
  { id: 201, jenjang: "SNBT", kelas: null, mapel: "Pengetahuan dan Pemahaman Umum (PPU)", judul: "Bab 1 · Makna Kata & Hubungan Antarkalimat", deskripsi: "Sinonim kontekstual, frasa idiomatik, dan hubungan logis kalimat sebab-akibat" },
  { id: 19, jenjang: "SNBT", kelas: null, mapel: "Pemahaman Bacaan dan Menulis (PBM)", judul: "Bab 1 · Struktur Paragraf & Kalimat Efektif", deskripsi: "Gagasan pokok, kepaduan wacana, PUEBI ejaan baku, dan tanda baca" },
  { id: 18, jenjang: "SNBT", kelas: null, mapel: "Pengetahuan Kuantitatif (PK)", judul: "Bab 1 · Aritmetika & Aljabar Dasar", deskripsi: "Operasi pecahan, perbandingan nilai, aljabar linear, dan statistika dasar" },
  { id: 21, jenjang: "SNBT", kelas: null, mapel: "Literasi dalam Bahasa Indonesia", judul: "Bab 1 · Teks Informasi & Analisis Argumen", deskripsi: "Menganalisis sudut pandang bacaan, tujuan penulis, dan simpulan argumen ilmiah" },
  { id: 22, jenjang: "SNBT", kelas: null, mapel: "Literasi dalam Bahasa Inggris", judul: "Bab 1 · Reading Comprehension & Inference", deskripsi: "Main idea, author attitude, implied meanings, and contextual vocabulary" },
  { id: 20, jenjang: "SNBT", kelas: null, mapel: "Penalaran Matematika", judul: "Bab 1 · Matematika Kontekstual & Pemodelan Data", deskripsi: "Interpretasi data tabel/grafik real, optimasi biaya, dan pemodelan masalah nyata" }
];

db.bab = babs;

// 3. Data Sub-Bab
const subbabs = [
  // SMA 10
  { id: 1011, bab_id: 101, bab_judul: "Bab 1 · Eksponen & Logaritma", judul: "1.1 Sifat Eksponen & Persamaan Logaritma" },
  { id: 1021, bab_id: 102, bab_judul: "Bab 1 · Pengukuran & Besaran Fisika", judul: "1.1 Angka Penting & Dimensi Besaran" },
  { id: 1031, bab_id: 103, bab_judul: "Bab 1 · Kimia Hijau & Struktur Atom", judul: "1.1 Partikel Penyusun Atom & Kimia Hijau" },

  // SMA 11
  { id: 1, bab_id: 1, bab_judul: "Bab 1 · Fungsi Komposisi & Invers", judul: "1.2 Sifat-sifat Fungsi Invers" },
  { id: 2, bab_id: 2, bab_judul: "Bab 2 · Limit Fungsi", judul: "2.1 Limit Fungsi Aljabar" },
  { id: 3, bab_id: 3, bab_judul: "Bab 3 · Turunan", judul: "3.3 Aplikasi Turunan: Nilai Ekstrem" },
  { id: 4, bab_id: 4, bab_judul: "Bab 1 · Kinematika Gerak Lurus", judul: "1.1 GLB dan GLBB" },
  { id: 5, bab_id: 5, bab_judul: "Bab 2 · Hukum Newton", judul: "2.2 Gaya Gesek & Bidang Miring" },
  { id: 6, bab_id: 6, bab_judul: "Bab 3 · Usaha dan Energi", judul: "3.1 Hukum Kekekalan Energi Mekanik" },
  { id: 7, bab_id: 7, bab_judul: "Bab 1 · Struktur Atom", judul: "1.3 Bilangan Kuantum & Konfigurasi Elektron" },
  { id: 8, bab_id: 8, bab_judul: "Bab 2 · Ikatan Kimia", judul: "2.1 Ikatan Ion & Kovalen" },
  { id: 9, bab_id: 9, bab_judul: "Bab 3 · Stoikiometri", judul: "3.2 Pereaksi Pembatas & Mol" },

  // SMA 12
  { id: 1211, bab_id: 121, bab_judul: "Bab 1 · Integral Tentu & Luas Daerah", judul: "1.1 Teknik Substitusi & Luas Daerah" },
  { id: 1221, bab_id: 122, bab_judul: "Bab 1 · Rangkaian Arus Bolak-Balik", judul: "1.1 Rangkaian RLC & Resonansi" },
  { id: 1231, bab_id: 123, bab_judul: "Bab 1 · Sifat Koligatif Larutan", judul: "1.1 Kenaikan Titik Didih & Tekanan Osmotik" },

  // SMP 7
  { id: 711, bab_id: 71, bab_judul: "Bab 1 · Bilangan Bulat & Pecahan", judul: "1.1 Operasi Hitung Campuran Bilangan" },
  { id: 721, bab_id: 72, bab_judul: "Bab 1 · Klasifikasi Makhluk Hidup", judul: "1.1 Ciri Hidup & Sistem 5 Kingdom" },

  // SMP 8
  { id: 12, bab_id: 12, bab_judul: "Bab 1 · Teorema Pythagoras", judul: "1.1 Tripel Pythagoras & Penerapan" },
  { id: 811, bab_id: 81, bab_judul: "Bab 2 · Sistem Persamaan Linear Dua Variabel", judul: "2.1 Metode Gabungan Eliminasi Substitusi" },
  { id: 15, bab_id: 15, bab_judul: "Bab 1 · Gerak dan Gaya", judul: "1.1 Hukum Newton Sederhana" },
  { id: 821, bab_id: 82, bab_judul: "Bab 2 · Sistem Pencernaan Manusia", judul: "2.1 Enzim & Organ Pencernaan" },

  // SMP 9
  { id: 911, bab_id: 91, bab_judul: "Bab 1 · Transformasi Geometri", judul: "1.1 Translasi & Refleksi Geometri" },
  { id: 921, bab_id: 92, bab_judul: "Bab 1 · Listrik Dinamis & Hambatan", judul: "1.1 Rangkaian Seri Paralel & Hukum Ohm" },

  // SNBT
  { id: 16, bab_id: 16, bab_judul: "Bab 1 · Penalaran Induktif & Deduktif", judul: "1.1 Pola Bilangan & Silogisme" },
  { id: 2011, bab_id: 201, bab_judul: "Bab 1 · Makna Kata & Hubungan Antarkalimat", judul: "1.1 Kepaduan Wacana & Sinonim Kontekstual" },
  { id: 19, bab_id: 19, bab_judul: "Bab 1 · Struktur Paragraf & Kalimat Efektif", judul: "1.2 Gagasan Pokok & Kalimat Efektif PUEBI" },
  { id: 18, bab_id: 18, bab_judul: "Bab 1 · Aritmetika & Aljabar Dasar", judul: "1.3 Rasio, Persentase & Aljabar Cepat" },
  { id: 21, bab_id: 21, bab_judul: "Bab 1 · Teks Informasi & Analisis Argumen", judul: "1.1 Menemukan Inti Gagasan & Opini Penulis" },
  { id: 22, bab_id: 22, bab_judul: "Bab 1 · Reading Comprehension & Inference", judul: "1.1 Main Idea & Attitude of the Author" },
  { id: 20, bab_id: 20, bab_judul: "Bab 1 · Matematika Kontekstual & Pemodelan Data", judul: "1.1 Analisis Tabel Grafik & Masalah Nyata" }
];

db.subbab = subbabs;

// 4. Data Modul Fisik Berstempel
const rawModuls = [
  // SMA 10
  { id: "sma10_m1", jenjang: "SMA", kelas: "Kelas 10", mapel: "Matematika", bab: "Bab 1 · Eksponen & Logaritma", subbab: "1.1 Sifat Eksponen & Persamaan Logaritma", nama_asli: "modul_eksponen_sma10.pdf" },
  { id: "sma10_f1", jenjang: "SMA", kelas: "Kelas 10", mapel: "Fisika", bab: "Bab 1 · Pengukuran & Besaran Fisika", subbab: "1.1 Angka Penting & Dimensi Besaran", nama_asli: "modul_pengukuran_sma10.pdf" },
  { id: "sma10_k1", jenjang: "SMA", kelas: "Kelas 10", mapel: "Kimia", bab: "Bab 1 · Kimia Hijau & Struktur Atom", subbab: "1.1 Partikel Penyusun Atom & Kimia Hijau", nama_asli: "modul_kimiahijau_sma10.pdf" },

  // SMA 11 (Aktif Siswa Awan)
  { id: "a1", jenjang: "SMA", kelas: "Kelas 11", mapel: "Matematika", bab: "Bab 1 · Fungsi Komposisi & Invers", subbab: "1.2 Sifat-sifat Fungsi Invers", nama_asli: "modul_fungsi_invers_sma11.pdf" },
  { id: "a2", jenjang: "SMA", kelas: "Kelas 11", mapel: "Matematika", bab: "Bab 2 · Limit Fungsi", subbab: "2.1 Limit Fungsi Aljabar", nama_asli: "limit_fungsi_sma11.pdf" },
  { id: "a3", jenjang: "SMA", kelas: "Kelas 11", mapel: "Matematika", bab: "Bab 3 · Turunan", subbab: "3.3 Aplikasi Turunan: Nilai Ekstrem", nama_asli: "aplikasi_turunan_sma11.pdf" },
  { id: "a4", jenjang: "SMA", kelas: "Kelas 11", mapel: "Fisika", bab: "Bab 1 · Kinematika Gerak Lurus", subbab: "1.1 GLB dan GLBB", nama_asli: "kinematika_gerak_sma11.pdf" },
  { id: "a5", jenjang: "SMA", kelas: "Kelas 11", mapel: "Fisika", bab: "Bab 2 · Hukum Newton", subbab: "2.2 Gaya Gesek & Bidang Miring", nama_asli: "hukum_newton_sma11.pdf" },
  { id: "a6", jenjang: "SMA", kelas: "Kelas 11", mapel: "Fisika", bab: "Bab 3 · Usaha dan Energi", subbab: "3.1 Hukum Kekekalan Energi Mekanik", nama_asli: "usaha_dan_energi_sma11.pdf" },
  { id: "a7", jenjang: "SMA", kelas: "Kelas 11", mapel: "Kimia", bab: "Bab 1 · Struktur Atom", subbab: "1.3 Bilangan Kuantum & Konfigurasi Elektron", nama_asli: "struktur_atom_sma11.pdf" },
  { id: "a8", jenjang: "SMA", kelas: "Kelas 11", mapel: "Kimia", bab: "Bab 2 · Ikatan Kimia", subbab: "2.1 Ikatan Ion & Kovalen", nama_asli: "ikatan_kimia_sma11.pdf" },
  { id: "a9", jenjang: "SMA", kelas: "Kelas 11", mapel: "Kimia", bab: "Bab 3 · Stoikiometri", subbab: "3.2 Pereaksi Pembatas & Mol", nama_asli: "stoikiometri_sma11.pdf" },

  // SMA 12
  { id: "sma12_m1", jenjang: "SMA", kelas: "Kelas 12", mapel: "Matematika", bab: "Bab 1 · Integral Tentu & Luas Daerah", subbab: "1.1 Teknik Substitusi & Luas Daerah", nama_asli: "modul_integral_sma12.pdf" },
  { id: "sma12_f1", jenjang: "SMA", kelas: "Kelas 12", mapel: "Fisika", bab: "Bab 1 · Rangkaian Arus Bolak-Balik", subbab: "1.1 Rangkaian RLC & Resonansi", nama_asli: "modul_arus_ac_sma12.pdf" },
  { id: "sma12_k1", jenjang: "SMA", kelas: "Kelas 12", mapel: "Kimia", bab: "Bab 1 · Sifat Koligatif Larutan", subbab: "1.1 Kenaikan Titik Didih & Tekanan Osmotik", nama_asli: "modul_sifat_koligatif_sma12.pdf" },

  // SMP 7
  { id: "smp7_m1", jenjang: "SMP", kelas: "Kelas 7", mapel: "Matematika", bab: "Bab 1 · Bilangan Bulat & Pecahan", subbab: "1.1 Operasi Hitung Campuran Bilangan", nama_asli: "modul_bilangan_smp7.pdf" },
  { id: "smp7_i1", jenjang: "SMP", kelas: "Kelas 7", mapel: "IPA", bab: "Bab 1 · Klasifikasi Makhluk Hidup", subbab: "1.1 Ciri Hidup & Sistem 5 Kingdom", nama_asli: "modul_klasifikasi_smp7.pdf" },

  // SMP 8 (Aktif Siswa Wawan)
  { id: "a12", jenjang: "SMP", kelas: "Kelas 8", mapel: "Matematika", bab: "Bab 1 · Teorema Pythagoras", subbab: "1.1 Tripel Pythagoras & Penerapan", nama_asli: "teorema_pythagoras_smp8.pdf" },
  { id: "smp8_m2", jenjang: "SMP", kelas: "Kelas 8", mapel: "Matematika", bab: "Bab 2 · Sistem Persamaan Linear Dua Variabel", subbab: "2.1 Metode Gabungan Eliminasi Substitusi", nama_asli: "modul_spldv_smp8.pdf" },
  { id: "a15", jenjang: "SMP", kelas: "Kelas 8", mapel: "IPA", bab: "Bab 1 · Gerak dan Gaya", subbab: "1.1 Hukum Newton Sederhana", nama_asli: "gerak_dan_gaya_smp8.pdf" },
  { id: "smp8_i2", jenjang: "SMP", kelas: "Kelas 8", mapel: "IPA", bab: "Bab 2 · Sistem Pencernaan Manusia", subbab: "2.1 Enzim & Organ Pencernaan", nama_asli: "modul_pencernaan_smp8.pdf" },

  // SMP 9
  { id: "smp9_m1", jenjang: "SMP", kelas: "Kelas 9", mapel: "Matematika", bab: "Bab 1 · Transformasi Geometri", subbab: "1.1 Translasi & Refleksi Geometri", nama_asli: "modul_transformasi_smp9.pdf" },
  { id: "smp9_i1", jenjang: "SMP", kelas: "Kelas 9", mapel: "IPA", bab: "Bab 1 · Listrik Dinamis & Hambatan", subbab: "1.1 Rangkaian Seri Paralel & Hukum Ohm", nama_asli: "modul_listrik_smp9.pdf" },

  // SNBT (7 Subtes - Siswa Dzakwan)
  { id: "a16", jenjang: "SNBT", kelas: null, mapel: "Penalaran Umum (PU)", bab: "Bab 1 · Penalaran Induktif & Deduktif", subbab: "1.1 Pola Bilangan & Silogisme", nama_asli: "penalaran_umum_snbt.pdf" },
  { id: "snbt_ppu", jenjang: "SNBT", kelas: null, mapel: "Pengetahuan dan Pemahaman Umum (PPU)", bab: "Bab 1 · Makna Kata & Hubungan Antarkalimat", subbab: "1.1 Kepaduan Wacana & Sinonim Kontekstual", nama_asli: "modul_ppu_snbt.pdf" },
  { id: "a19", jenjang: "SNBT", kelas: null, mapel: "Pemahaman Bacaan dan Menulis (PBM)", bab: "Bab 1 · Struktur Paragraf & Kalimat Efektif", subbab: "1.2 Gagasan Pokok & Kalimat Efektif PUEBI", nama_asli: "pemahaman_bacaan_snbt.pdf" },
  { id: "a18", jenjang: "SNBT", kelas: null, mapel: "Pengetahuan Kuantitatif (PK)", bab: "Bab 1 · Aritmetika & Aljabar Dasar", subbab: "1.3 Rasio, Persentase & Aljabar Cepat", nama_asli: "pengetahuan_kuantitatif_snbt.pdf" },
  { id: "a21", jenjang: "SNBT", kelas: null, mapel: "Literasi dalam Bahasa Indonesia", bab: "Bab 1 · Teks Informasi & Analisis Argumen", subbab: "1.1 Menemukan Inti Gagasan & Opini Penulis", nama_asli: "literasi_bahasa_indonesia_snbt.pdf" },
  { id: "a22", jenjang: "SNBT", kelas: null, mapel: "Literasi dalam Bahasa Inggris", bab: "Bab 1 · Reading Comprehension & Inference", subbab: "1.1 Main Idea & Attitude of the Author", nama_asli: "literasi_bahasa_inggris_snbt.pdf" },
  { id: "a20", jenjang: "SNBT", kelas: null, mapel: "Penalaran Matematika", bab: "Bab 1 · Matematika Kontekstual & Pemodelan Data", subbab: "1.1 Analisis Tabel Grafik & Masalah Nyata", nama_asli: "penalaran_matematika_snbt.pdf" }
];

async function runMigration() {
  console.log(`Menghasilkan berkas PDF fisik resmi berstempel untuk ${rawModuls.length} modul...`);
  const moduls = [];

  for (let i = 0; i < rawModuls.length; i++) {
    const raw = rawModuls[i];
    const hashName = `modul_${raw.id}_stamped.pdf`;
    const diskPath = path.join(STORAGE_DIR, hashName);

    const modulData = {
      ...raw,
      halaman: 5,
      uploaded_by: raw.jenjang === 'SMA' ? 5 : (raw.jenjang === 'SMP' ? 4 : 6),
      uploaded_by_name: raw.jenjang === 'SMA' ? 'Pak Budi Santoso, M.Pd.' : (raw.jenjang === 'SMP' ? 'Bu Rina Kurniawati, S.Pd.' : 'Kak Dimas Prayoga, S.Si.'),
      nama_hash: hashName,
      file_path: `/storage/moduls/${hashName}`,
      diperbarui: '18 Okt 2026'
    };

    const stampedResult = await generateFullModulPdf(modulData);
    fs.writeFileSync(diskPath, stampedResult.buffer);

    modulData.halaman = stampedResult.pageCount;
    modulData.ukuran_byte = stampedResult.buffer.length;
    modulData.ukuran = (stampedResult.buffer.length / 1024).toFixed(1).replace('.', ',') + ' KB';

    moduls.push(modulData);
    console.log(`[${i + 1}/${rawModuls.length}] ${raw.jenjang} ${raw.kelas || ''} - ${raw.mapel}: ${hashName} (${modulData.ukuran})`);
  }

  db.modul = moduls;
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  console.log(`\n✅ Migrasi struktur kelas & 7 subtes SNBT sukses disinkronkan ke ${DB_PATH}!`);
}

runMigration().catch(err => {
  console.error('Gagal migrasi:', err);
  process.exit(1);
});
