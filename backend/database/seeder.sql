-- ==============================================================================
-- DATABASE SEEDER: LEARNING MANAGEMENT SYSTEM (LMS) BIMBEL ARTHA BALIKPAPAN
-- Data Awal: Pengguna (Dzakwan, Awan, Wawan, Tentor), Jenjang, Mapel, Bab, Modul
-- Sesuai Instruksi User & Figma Live Reference
-- ==============================================================================

-- 1. PENGGUNA AWAL
-- Password default: 'artha2026' (disimpan terenkripsi / standar bcrypt)
INSERT INTO users (id, username, password, nama_lengkap, email, no_kontak, no_kontak_ortu, kelas, role, is_active) VALUES
(1, 'Dzakwan', '$2a$10$7R6v7oUoG9gQ0w7mBvHkeeu0X18G3yZfL7Vz.N8XJz5tM6S0rBkeq', 'Muhammad Dzakwan', 'dzakwan@bimbelartha.com', '0812 3456 7891', '0813 9876 5431', 'Persiapan SNBT 2027', 'siswa', TRUE),
(2, 'Awan', '$2a$10$7R6v7oUoG9gQ0w7mBvHkeeu0X18G3yZfL7Vz.N8XJz5tM6S0rBkeq', 'Awan Pratama', 'awan@bimbelartha.com', '0812 3456 7890', '0813 9876 5432', 'SMA · Kelas 11', 'siswa', TRUE),
(3, 'Wawan', '$2a$10$7R6v7oUoG9gQ0w7mBvHkeeu0X18G3yZfL7Vz.N8XJz5tM6S0rBkeq', 'Wawan Setiawan', 'wawan@bimbelartha.com', '0812 3456 7892', '0813 9876 5433', 'SMP · Kelas 8', 'siswa', TRUE),
(4, 'tentor.smp', '$2a$10$7R6v7oUoG9gQ0w7mBvHkeeu0X18G3yZfL7Vz.N8XJz5tM6S0rBkeq', 'Bu Rina Kurniawati, S.Pd.', 'rina.kurniawati@bimbelartha.com', '0811 5566 7701', NULL, 'SMP · Kelas 8', 'tentor', TRUE),
(5, 'tentor.sma', '$2a$10$7R6v7oUoG9gQ0w7mBvHkeeu0X18G3yZfL7Vz.N8XJz5tM6S0rBkeq', 'Pak Budi Santoso, M.Pd.', 'budi.santoso@bimbelartha.com', '0811 5566 7702', NULL, 'SMA · Kelas 11', 'tentor', TRUE),
(6, 'tentor.snbt', '$2a$10$7R6v7oUoG9gQ0w7mBvHkeeu0X18G3yZfL7Vz.N8XJz5tM6S0rBkeq', 'Kak Dimas Prayoga, S.Si.', 'dimas.prayoga@bimbelartha.com', '0811 5566 7703', NULL, 'Persiapan SNBT 2027', 'tentor', TRUE),
(7, 'tentor.artha', '$2a$10$7R6v7oUoG9gQ0w7mBvHkeeu0X18G3yZfL7Vz.N8XJz5tM6S0rBkeq', 'Pak Budi Santoso, M.Pd.', 'budi.santoso@bimbelartha.com', '0811 5566 7788', NULL, 'Koordinator Kurikulum', 'tentor', TRUE);

-- 2. DATA JENJANG
INSERT INTO jenjang (id, nama, kode, urutan, is_active) VALUES
(1, 'SMP', 'smp', 1, TRUE),
(2, 'SMA', 'sma', 2, TRUE),
(3, 'SNBT', 'snbt', 3, TRUE);

-- 3. DATA MATA PELAJARAN
INSERT INTO mata_pelajaran (id, jenjang_id, nama, kode, is_active) VALUES
-- SMP (jenjang_id = 1)
(1, 1, 'Matematika', 'mtk-smp', TRUE),
(2, 1, 'IPA', 'ipa-smp', TRUE),
-- SMA (jenjang_id = 2)
(3, 2, 'Matematika', 'mtk-sma', TRUE),
(4, 2, 'Fisika', 'fis-sma', TRUE),
(5, 2, 'Kimia', 'kim-sma', TRUE),
-- SNBT (jenjang_id = 3)
(6, 3, 'Penalaran Umum (PU)', 'pu-snbt', TRUE),
(7, 3, 'Pengetahuan Kuantitatif (PK)', 'pk-snbt', TRUE),
(8, 3, 'Pemahaman Bacaan & Menulis (PBM)', 'pbm-snbt', TRUE),
(9, 3, 'Penalaran Matematika', 'pm-snbt', TRUE),
(10, 3, 'Literasi Bahasa Indonesia', 'lit-indo-snbt', TRUE),
(11, 3, 'Bahasa Inggris', 'bing-snbt', TRUE);

-- 4. DATA BAB MATERI
INSERT INTO bab (id, mata_pelajaran_id, judul, urutan, deskripsi) VALUES
-- SMA Matematika (mapel_id = 3)
(1, 3, 'Bab 1 · Fungsi Komposisi & Invers', 1, 'Materi aljabar fungsi, sifat komposisi, dan invers fungsi kuadrat & rasional'),
(2, 3, 'Bab 2 · Limit Fungsi', 2, 'Konsep limit aljabar, dalil L Hospital, serta limit tak hingga'),
(3, 3, 'Bab 3 · Turunan', 3, 'Aplikasi turunan fungsi aljabar, gradien garis singgung, dan titik stasioner'),
-- SMA Fisika (mapel_id = 4)
(4, 4, 'Bab 1 · Kinematika Gerak Lurus', 1, 'GLB, GLBB, gerak vertikal, dan analisis grafik gerak'),
(5, 4, 'Bab 2 · Hukum Newton', 2, 'Dinamika gerak partikel, hukum I II III Newton, dan gaya gesek'),
(6, 4, 'Bab 3 · Usaha dan Energi', 3, 'Teorema usaha-energi, kekekalan energi mekanik, dan daya'),
-- SMA Kimia (mapel_id = 5)
(7, 5, 'Bab 1 · Struktur Atom', 1, 'Perkembangan model atom, bilangan kuantum, dan konfigurasi elektron'),
(8, 5, 'Bab 2 · Ikatan Kimia', 2, 'Ikatan ionik, kovalen polar & nonpolar, gaya antarmolekul'),
(9, 5, 'Bab 3 · Stoikiometri', 3, 'Konsep mol, hukum dasar kimia, dan pereaksi pembatas'),
-- SMP Matematika (mapel_id = 1)
(10, 1, 'Bab 1 · Bilangan Bulat', 1, 'Operasi hitung campuran bilangan bulat dan penerapannya'),
(11, 1, 'Bab 2 · Persamaan Linear Satu Variabel', 2, 'Penyelesaian bentuk aljabar persamaan linear satu variabel'),
(12, 1, 'Bab 3 · Teorema Pythagoras', 3, 'Pengenalan segitiga siku-siku, tripel pythagoras, dan aplikasi geometri'),
-- SMP IPA (mapel_id = 2)
(13, 2, 'Bab 1 · Klasifikasi Makhluk Hidup', 1, 'Ciri makhluk hidup dan sistem pengelompokan taksonomi'),
(14, 2, 'Bab 2 · Zat dan Perubahannya', 2, 'Wujud zat, kerapatan, serta perubahan fisika dan kimia'),
(15, 2, 'Bab 3 · Gerak dan Gaya', 3, 'Konsep perpindahan, kecepatan, percepatan, dan gaya sederhana'),
-- SNBT Penalaran Umum (mapel_id = 6)
(16, 6, 'Bab 1 · Penalaran Induktif', 1, 'Analisis keteraturan pola barisan gambar dan generalisasi fakta'),
(17, 6, 'Bab 2 · Penalaran Deduktif', 2, 'Silogisme kategoris, modus ponens, dan inferensi logis proposisi'),
-- SNBT Pengetahuan Kuantitatif (mapel_id = 7)
(18, 7, 'Bab 1 · Aritmetika & Aljabar', 1, 'Operasi pecahan, perbandingan nilai, persentase, dan sistem persamaan'),
-- SNBT Pemahaman Bacaan & Menulis (mapel_id = 8)
(19, 8, 'Bab 1 · Struktur Paragraf', 1, 'Gagasan pokok, kohesi paragraf, dan pembentukan kalimat efektif baku'),
-- SNBT Penalaran Matematika (mapel_id = 9)
(20, 9, 'Bab 1 · Matematika Kontekstual', 1, 'Interpretasi data tabel/grafik dan pemodelan masalah nyata'),
-- SNBT Literasi Bahasa Indonesia (mapel_id = 10)
(21, 10, 'Bab 1 · Teks Informasi', 1, 'Menganalisis sudut pandang bacaan dan menyimpulkan argumen teks ilmiah'),
-- SNBT Bahasa Inggris (mapel_id = 11)
(22, 11, 'Bab 1 · Reading Comprehension', 1, 'Menentukan main idea, author attitude, and implied meanings');

-- 5. DATA SUB-BAB MATERI
INSERT INTO sub_bab (id, bab_id, judul, urutan) VALUES
(1, 1, '1.2 Sifat-sifat Fungsi Invers', 1),
(2, 2, '2.1 Limit Fungsi Aljabar', 1),
(3, 3, '3.3 Aplikasi Turunan: Nilai Ekstrem', 1),
(4, 4, '1.1 GLB dan GLBB', 1),
(5, 5, '2.2 Gaya Gesek & Bidang Miring', 1),
(6, 6, '3.1 Teorema Usaha–Energi', 1),
(7, 7, '1.3 Konfigurasi Elektron', 1),
(8, 8, '2.1 Ikatan Ion & Kovalen', 1),
(9, 9, '3.2 Konsep Mol', 1),
(10, 10, '1.2 Operasi Hitung Campuran', 1),
(11, 11, '2.1 Menyelesaikan PLSV', 1),
(12, 12, '3.1 Tripel Pythagoras', 1),
(13, 13, '1.1 Ciri-ciri Makhluk Hidup', 1),
(14, 14, '2.3 Perubahan Fisika & Kimia', 1),
(15, 15, '3.2 Hukum Newton Sederhana', 1),
(16, 16, '1.1 Pola dan Generalisasi', 1),
(17, 17, '2.2 Silogisme & Logika Proposisi', 1),
(18, 18, '1.3 Perbandingan dan Persentase', 1),
(19, 19, '1.2 Gagasan Utama & Kalimat Efektif', 1),
(20, 20, '1.1 Membaca Data & Grafik', 1),
(21, 21, '1.2 Menyimpulkan Isi Bacaan', 1),
(22, 22, '1.1 Main Idea & Inference', 1);

-- 6. DATA DOKUMEN MODUL AJAR (Katalog Figma Reference)
INSERT INTO modul (id, sub_bab_id, uploaded_by, judul, nama_asli, nama_hash, file_path, mime_type, ukuran_byte, ukuran_label, total_halaman, diperbarui_label) VALUES
-- SMA
(1, 1, 4, 'Modul Teori & Latihan Fungsi Invers', 'modul_fungsi_invers_sma11.pdf', 'modul_a1_89f02a.pdf', '/storage/modul/2026/09/modul_a1.pdf', 'application/pdf', 2516582, '2,4 MB', 24, '28 Sep 2026'),
(2, 2, 4, 'Panduan Cepat Limit Aljabar', 'limit_fungsi_sma11.pdf', 'modul_a2_771bc4.pdf', '/storage/modul/2026/09/modul_a2.pdf', 'application/pdf', 3250585, '3,1 MB', 32, '25 Sep 2026'),
(3, 3, 4, 'Aplikasi Turunan Fungsi & Nilai Ekstrem', 'aplikasi_turunan_sma11.pdf', 'modul_a3_992ef1.pdf', '/storage/modul/2026/09/modul_a3.pdf', 'application/pdf', 2936012, '2,8 MB', 28, '20 Sep 2026'),
(4, 4, 4, 'Fisika Dasar: Kinematika GLB & GLBB', 'kinematika_gerak_sma11.pdf', 'modul_a4_44bca1.pdf', '/storage/modul/2026/09/modul_a4.pdf', 'application/pdf', 1992294, '1,9 MB', 20, '30 Sep 2026'),
(5, 5, 4, 'Dinamika Gerak & Analisis Gaya Gesek', 'hukum_newton_sma11.pdf', 'modul_a5_8801ce.pdf', '/storage/modul/2026/09/modul_a5.pdf', 'application/pdf', 4404019, '4,2 MB', 26, '22 Sep 2026'),
(6, 6, 4, 'Konsep Kerja, Energi, & Daya', 'usaha_energi_sma11.pdf', 'modul_a6_2210ff.pdf', '/storage/modul/2026/09/modul_a6.pdf', 'application/pdf', 2306867, '2,2 MB', 18, '15 Sep 2026'),
(7, 7, 4, 'Struktur Atom & Mekanika Kuantum', 'struktur_atom_sma10.pdf', 'modul_a7_55aae3.pdf', '/storage/modul/2026/09/modul_a7.pdf', 'application/pdf', 2726297, '2,6 MB', 22, '27 Sep 2026'),
(8, 8, 4, 'Geometri Molekul & Ikatan Kimia', 'ikatan_kimia_sma10.pdf', 'modul_a8_6689d0.pdf', '/storage/modul/2026/09/modul_a8.pdf', 'application/pdf', 3670016, '3,5 MB', 30, '18 Sep 2026'),
(9, 9, 4, 'Perhitungan Stoikiometri & Larutan', 'stoikiometri_sma10.pdf', 'modul_a9_33d28b.pdf', '/storage/modul/2026/09/modul_a9.pdf', 'application/pdf', 2097152, '2,0 MB', 24, '12 Sep 2026'),
-- SMP
(10, 10, 4, 'Matematika SMP: Operasi Hitung Campuran', 'bilangan_bulat_smp8.pdf', 'modul_b1_99bb12.pdf', '/storage/modul/2026/09/modul_b1.pdf', 'application/pdf', 1468006, '1,4 MB', 16, '29 Sep 2026'),
(11, 11, 4, 'Aljabar: Persamaan Linear Satu Variabel', 'plsv_smp8.pdf', 'modul_b2_114f76.pdf', '/storage/modul/2026/09/modul_b2.pdf', 'application/pdf', 1887436, '1,8 MB', 20, '24 Sep 2026'),
(12, 12, 4, 'Teorema Pythagoras & Segitiga Istimewa', 'pythagoras_smp8.pdf', 'modul_b3_4499ff.pdf', '/storage/modul/2026/09/modul_b3.pdf', 'application/pdf', 1258291, '1,2 MB', 14, '19 Sep 2026'),
(13, 13, 4, 'IPA Terpadu: Klasifikasi Makhluk Hidup', 'klasifikasi_makhluk_hidup_smp7.pdf', 'modul_b4_7730ea.pdf', '/storage/modul/2026/09/modul_b4.pdf', 'application/pdf', 3984588, '3,8 MB', 22, '26 Sep 2026'),
(14, 14, 4, 'Zat, Wujud, dan Perubahannya', 'zat_perubahan_smp7.pdf', 'modul_b5_3366cc.pdf', '/storage/modul/2026/09/modul_b5.pdf', 'application/pdf', 2202009, '2,1 MB', 18, '21 Sep 2026'),
(15, 15, 4, 'Gerak Benda dan Hukum Newton Dasar', 'gerak_gaya_smp8.pdf', 'modul_b6_8844aa.pdf', '/storage/modul/2026/09/modul_b6.pdf', 'application/pdf', 2621440, '2,5 MB', 20, '14 Sep 2026'),
-- SNBT
(16, 16, 4, 'TPS: Pola & Penalaran Induktif', 'penalaran_induktif_snbt.pdf', 'modul_c1_aa2211.pdf', '/storage/modul/2026/10/modul_c1.pdf', 'application/pdf', 1677721, '1,6 MB', 18, '01 Okt 2026'),
(17, 17, 4, 'TPS: Logika Silogisme & Deduktif', 'penalaran_deduktif_snbt.pdf', 'modul_c2_bb3344.pdf', '/storage/modul/2026/09/modul_c2.pdf', 'application/pdf', 1992294, '1,9 MB', 22, '23 Sep 2026'),
(18, 18, 4, 'Pengetahuan Kuantitatif: Aritmetika Soal Cerita', 'kuantitatif_aljabar_snbt.pdf', 'modul_c3_cc5566.pdf', '/storage/modul/2026/09/modul_c3.pdf', 'application/pdf', 1782579, '1,7 MB', 20, '29 Sep 2026'),
(19, 19, 4, 'PBM: Analisis Paragraf & Kebahasaan', 'struktur_paragraf_pbm.pdf', 'modul_c4_dd7788.pdf', '/storage/modul/2026/09/modul_c4.pdf', 'application/pdf', 1363148, '1,3 MB', 16, '27 Sep 2026'),
(20, 20, 4, 'Penalaran Matematika Berbasis Data & Grafik', 'penalaran_matematika_snbt.pdf', 'modul_c5_ee9900.pdf', '/storage/modul/2026/09/modul_c5.pdf', 'application/pdf', 3040870, '2,9 MB', 24, '25 Sep 2026'),
(21, 21, 4, 'Literasi Bahasa Indonesia: Teks Informasi Esensial', 'literasi_indonesia_snbt.pdf', 'modul_c6_ff1122.pdf', '/storage/modul/2026/09/modul_c6.pdf', 'application/pdf', 1572864, '1,5 MB', 18, '20 Sep 2026'),
(22, 22, 4, 'Literasi Bahasa Inggris: Reading Comprehension', 'reading_comprehension_snbt.pdf', 'modul_c7_003344.pdf', '/storage/modul/2026/09/modul_c7.pdf', 'application/pdf', 1887436, '1,8 MB', 20, '17 Sep 2026');

-- 7. TABEL RIWAYAT UNDUHAN (Kosong pada kondisi awal sesuai instruksi User)
-- Siswa belum memiliki riwayat unduhan pada rilis awal Iterasi 1
TRUNCATE TABLE riwayat_unduhan;
