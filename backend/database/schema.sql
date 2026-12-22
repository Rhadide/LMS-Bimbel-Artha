-- ==============================================================================
-- DATABASE SCHEMA: LEARNING MANAGEMENT SYSTEM (LMS) BIMBEL ARTHA BALIKPAPAN
-- ITERASI 1 — Fondasi Sistem, Autentikasi Multi-Role, & Repositori Modul PDF
-- Sesuai Spesifikasi: trainaicapstone.md (Bab 5.1)
-- ==============================================================================

-- 1. TABEL PENGGUNA (USERS)
CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,       -- Digunakan juga sebagai NIS untuk Siswa
    password VARCHAR(255) NOT NULL,             -- Bcrypt hashed
    nama_lengkap VARCHAR(100) NOT NULL,
    email VARCHAR(100) NULL UNIQUE,
    no_kontak VARCHAR(20) NOT NULL,             -- No WhatsApp aktif
    no_kontak_ortu VARCHAR(20) NULL,            -- Kontak Orang Tua / Wali (khusus Siswa)
    kelas VARCHAR(50) NULL,                     -- Contoh: 'SMP · Kelas 8', 'SMA · Kelas 11', 'Persiapan SNBT 2027'
    role ENUM('tentor', 'siswa') NOT NULL DEFAULT 'siswa',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. TABEL MANAJEMEN SESI / TOKEN (SESSIONS)
CREATE TABLE IF NOT EXISTS sessions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    token VARCHAR(500) NOT NULL,                -- JWT JTI / Hash Token
    ip_address VARCHAR(45) NULL,
    user_agent TEXT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP NULL,                  -- Nilai terisi saat pengguna logout
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. TABEL JENJANG PENDIDIKAN (JENJANG)
CREATE TABLE IF NOT EXISTS jenjang (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(50) NOT NULL,                  -- 'SMP', 'SMA', 'SNBT'
    kode VARCHAR(20) NOT NULL UNIQUE,           -- 'smp', 'sma', 'snbt'
    urutan INT UNSIGNED NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 4. TABEL MATA PELAJARAN (MATA_PELAJARAN)
CREATE TABLE IF NOT EXISTS mata_pelajaran (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    jenjang_id INT UNSIGNED NOT NULL,
    nama VARCHAR(100) NOT NULL,                 -- 'Matematika', 'Fisika', 'Kimia', 'IPA'
    kode VARCHAR(50) NOT NULL,                  -- 'mtk-sma', 'fis-sma'
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (jenjang_id) REFERENCES jenjang(id) ON DELETE RESTRICT
);

-- 5. TABEL BAB MATERI (BAB)
CREATE TABLE IF NOT EXISTS bab (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    mata_pelajaran_id INT UNSIGNED NOT NULL,
    judul VARCHAR(150) NOT NULL,                -- Contoh: 'Bab 1 · Fungsi Komposisi & Invers'
    urutan INT UNSIGNED NOT NULL DEFAULT 1,
    deskripsi TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mata_pelajaran_id) REFERENCES mata_pelajaran(id) ON DELETE CASCADE
);

-- 6. TABEL SUB-BAB MATERI (SUB_BAB)
CREATE TABLE IF NOT EXISTS sub_bab (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    bab_id BIGINT UNSIGNED NOT NULL,
    judul VARCHAR(150) NOT NULL,                -- Contoh: '1.2 Sifat-sifat Fungsi Invers'
    urutan INT UNSIGNED NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (bab_id) REFERENCES bab(id) ON DELETE CASCADE
);

-- 7. TABEL DOKUMEN MODUL AJAR (MODUL)
CREATE TABLE IF NOT EXISTS modul (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    sub_bab_id BIGINT UNSIGNED NOT NULL,
    uploaded_by BIGINT UNSIGNED NOT NULL,       -- Relasi ke users(id) yang ber-role 'tentor'
    judul VARCHAR(200) NOT NULL,                -- Nama publik modul
    nama_asli VARCHAR(255) NOT NULL,            -- Nama file saat di-upload tentor
    nama_hash VARCHAR(255) NOT NULL UNIQUE,     -- Nama unik di disk server (e.g. uuid.pdf)
    file_path VARCHAR(500) NOT NULL,            -- Path penyimpanan: '/storage/modul/2026/09/uuid.pdf'
    mime_type VARCHAR(50) NOT NULL DEFAULT 'application/pdf',
    ukuran_byte BIGINT UNSIGNED NOT NULL,       -- Batas maks: 10485760 (10 MB)
    ukuran_label VARCHAR(20) NOT NULL,          -- Contoh: '2,4 MB'
    total_halaman INT UNSIGNED NULL DEFAULT 1,  -- Ekstrak jumlah halaman untuk viewer
    diperbarui_label VARCHAR(30) NULL,          -- Contoh: '28 Sep 2026'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (sub_bab_id) REFERENCES sub_bab(id) ON DELETE CASCADE,
    FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE RESTRICT
);

-- 8. TABEL LOG / RIWAYAT UNDUHAN (RIWAYAT_UNDUHAN - MENDUKUNG FITUR "UNDUHAN SAYA")
CREATE TABLE IF NOT EXISTS riwayat_unduhan (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    modul_id BIGINT UNSIGNED NOT NULL,
    downloaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (modul_id) REFERENCES modul(id) ON DELETE CASCADE
);
