# 📚 Learning Management System (LMS) Bimbel Artha Balikpapan
## Pembaruan Rilis Iterasi 2 — Bank Soal Screenshot Rumus, Paket Kuis Berwaktu, Ujian Real-Time, Multi-Attempt & Analitik Performa

Proyek ini dibangun berdasarkan dokumen spesifikasi sistem [`PROPOSAL CAPSTONE.MD`](file:///c:/Users/Lenovo/Downloads/TA&Magang/SMT%207/IS%20Capstone/PROPOSAL%20CAPSTONE.MD), mencakup implementasi lengkap **Iterasi 1 (Fondasi & Repositori Modul)** dan **Iterasi 2 (Evaluasi Pembelajaran Digital & Bank Soal)**.

---

## 🚀 Ringkasan Pembaruan Iterasi 2 (Evaluasi Digital & Bank Soal)

1. **Sidebar Navigasi Modern (Kiri)**:
   * Menghadirkan navigasi terpusat pada sisi kiri layar dengan 4 menu utama:
     * **Materi (Materials)**: Katalog modul ajar, hierarki kurikulum, dan berkas tersimpan.
     * **Soal (Questions & Quizzes)**: Bank soal mata pelajaran eksak & paket kuis evaluasi.
     * **Performance (Analytics)**: Statistik kemajuan belajar, grafik tren skor, penguasaan materi per bab, dan analitik tentor.
     * **Profile (User Account)**: Kartu identitas pengguna (NIS/NIP, jenjang, kontak ortu, kontak pribadi) dan akses pengaturan akun.
2. **Toggle Semester (Semester 1 & Semester 2)**:
   * **Role Tentor**: Memiliki **Toggle Kelas** (misal Kelas 10, 11, 12 atau 7, 8, 9) dan **Toggle Semester** (Semester 1, Semester 2, Semua) tepat di bawahnya untuk memfilter kurikulum dan bank soal.
   * **Role Siswa**: Hanya memiliki **Toggle Semester** (Semester 1 & Semester 2). Siswa tidak memerlukan toggle kelas karena kelas siswa terkunci otomatis dari profil pendaftaran.
3. **Penyusunan Paket Kuis Terpadu (*Google Forms Style* - US-08 & US-09)**:
   * Tentor tidak perlu membuat repositori bank soal secara terpisah terlebih dahulu. Pembuatan kuis dilakukan langsung dalam satu alur terpadu: mengisi parameter sesi (judul, semester 1/2, kelas, mapel, durasi, dan pohon bab/sub-bab) kemudian menyusun butir-butir soal bertingkat ke bawah (*vertical stack*) persis seperti Google Forms.
   * Mendukung penyimpanan draf (*Draft*) yang dapat dilanjutkan kapan saja, pengaturan urutan soal, serta tombol aktivasi instan (*Simpan & Jadikan Aktif*).
4. **Dukungan Screenshot Rumus & Opsi Bergambar (US-08)**:
   * Input butir soal mendukung unggah berkas gambar atau **Paste langsung dari clipboard (Ctrl+V)** tangkapan layar rumus sains/eksak (JPG/PNG maks 2 MB) baik pada stimulus soal maupun pada masing-masing opsi pilihan ganda A–E (untuk pecahan, akar, integral, maupun struktur senyawa kimia).
5. **Ruang Ujian Berwaktu (Exam Engine) & Auto-Save (US-10/11/12/13)**:
   * Timer mundur yang dijangkarkan pada server (`deadline_at`). Indikator warna dinamis (oranye saat < 5 menit, merah berkedip saat < 1 menit).
   * Penyimpanan jawaban otomatis (*auto-save*) secara instan ke server setiap kali siswa mengklik opsi A–E tanpa memuat ulang halaman, dengan tombol keluar aman (*Keluar - Draft Tersimpan*).
   * Auto-submit otomatis saat waktu habis (00:00) dengan penguncian formulir.
6. **Multi-Attempt History & Pembahasan Langkah demi Langkah (US-14)**:
   * Siswa dapat mengulang pengerjaan kuis untuk latihan. Tampilan kartu siswa bersih dengan ringkasan (*Sudah dikerjakan: X kali · Skor Terbaik: Y/100*).
   * Halaman ulasan hasil menampilkan kunci jawaban dan pembahasan langkah demi langkah secara mendalam setelah sesi kuis ditutup.
7. **Tinjauan Diagnostik Real-Time Gaya Quizizz & Rekapitulasi Nilai Siswa (US-15)**:
   * Mengklik kartu kuis langsung membuka lembar detail komprehensif gaya Quizizz tanpa perlu membuka halaman terpisah:
     * **4 Kartu Metrik Ringkasan**: Status Sesi, Total Pengerjaan Siswa, Rata-rata Skor Keseluruhan, dan Skor Tertinggi.
     * **Kolom Kiri (Butir Soal & Diagnostik Respon)**: Butir-butir soal lengkap dengan kunci jawaban, pembahasan, dan bilah diagnostik respon siswa gaya Quizizz (`✓ X Siswa Benar (P%) · ✕ Y Siswa Salah (Q%)` beserta rincian sebaran opsi jawaban A–E).
     * **Panel Samping Kanan (Rekapitulasi Nilai Siswa)**: Tabel daftar siswa per paket kuis (nama siswa, kelas, jumlah percobaan, nilai terbaik, nilai terakhir, serta tombol *expand* rincian nomor soal yang dijawab salah).

---

## 👥 Kredensial Akun Pengujian (Iterasi 1)

Pada halaman login telah disediakan tombol akses instan (**Quick Login Pills**) untuk mempermudah pengujian seluruh akun:

### 1. Akun Tentor (Pengajar per Jenjang)
| Username | Nama Tentor & Gelar | Jenjang Binaan / Hak Akses | Kata Sandi |
| :--- | :--- | :--- | :--- |
| **`tentor.smp`** | **Bu Rina Kurniawati, S.Pd.** | **SMP** (SMP · Kelas 8) | `password123` *(atau `artha2026`)* |
| **`tentor.sma`** | **Pak Budi Santoso, M.Pd.** | **SMA** (SMA · Kelas 11) | `password123` *(atau `artha2026`)* |
| **`tentor.snbt`** | **Kak Dimas Prayoga, S.Si.** | **SNBT** (Persiapan SNBT 2027) | `password123` *(atau `artha2026`)* |
| **`tentor.artha`** | Pak Budi Santoso, M.Pd. | Koordinator Kurikulum (Semua Jenjang) | `password123` *(atau `artha2026`)* |

### 2. Akun Siswa (Pelajar per Jenjang)
| Username | Nama Siswa | Jenjang / Kelas Siswa | Kata Sandi | Cakupan Materi |
| :--- | :--- | :--- | :--- | :--- |
| **`Wawan`** | Wawan Setiawan | **SMP** (SMP · Kelas 8) | `password123` *(atau `artha2026`)* | Terisolasi: Modul SMP Saja (Matematika, IPA) |
| **`Awan`** | Awan Pratama | **SMA** (SMA · Kelas 11) | `password123` *(atau `artha2026`)* | Terisolasi: Modul SMA Saja (Matematika, Fisika, Kimia) |
| **`Dzakwan`** | Muhammad Dzakwan | **SNBT** (Persiapan SNBT 2027) | `password123` *(atau `artha2026`)* | Terisolasi: Modul SNBT Saja (PU, PK, PBM, PPU, Literasi, Bing) |

---

## 📁 Struktur Berkas & Modul Aplikasi

Arsitektur aplikasi dirancang modular, bersih (*clean code*), dan memisahkan tanggung jawab antara *backend* dan *frontend*:

```text
IS Capstone/
├── backend/
│   ├── config/
│   │   └── database.js              # Data Access Layer (DAL) dengan proteksi relasi FK & validasi berkas
│   ├── controllers/
│   │   ├── authController.js        # Autentikasi multi-role (Siswa & Tentor), login, verifikasi sesi
│   │   ├── kurikulumController.js   # API hirarki kurikulum (Mapel, Bab, Sub-bab) dengan proteksi FK
│   │   ├── modulController.js       # API modul PDF (validasi ekstensi .pdf, limit 10MB, hapus berkas)
│   │   ├── unduhanController.js     # API pelacakan dan riwayat unduhan siswa
│   │   └── userController.js        # API profil pengguna & ganti kata sandi dengan auto-logout
│   ├── database/
│   │   ├── db.json                  # Basis data JSON terstruktur untuk persistensi data
│   │   ├── schema.sql               # DDL SQL Relasional lengkap (Bab 5.1 spesifikasi sistem)
│   │   └── seeder.sql               # Seeder data SQL (Akun Tentor per kelas, Siswa, Mapel, Bab, Sub-bab, Modul)
│   ├── middleware/
│   │   └── authMiddleware.js        # Middleware verifikasi token otorisasi & role-check
│   ├── routes/
│   │   ├── authRoutes.js            # Rute /api/auth
│   │   ├── kurikulumRoutes.js       # Rute /api/kurikulum (Mapel, Bab, Sub-bab)
│   │   ├── modulRoutes.js           # Rute /api/modul
│   │   ├── unduhanRoutes.js         # Rute /api/unduhan
│   │   └── userRoutes.js            # Rute /api/user
│   ├── test_api.ps1                 # Skrip pengujian otomatis REST API (Otentikasi, CRUD, Validasi)
│   ├── package.json                 # Konfigurasi dependensi Node.js / Express
│   └── server.js                    # Server Node.js Express REST API
├── frontend/
│   ├── css/
│   │   └── style.css                # Desain sistem Vanilla CSS (Plus Jakarta Sans, palet Figma Bimbel Artha)
│   ├── js/
│   │   ├── api.js                   # Klien API terpusat dengan fallback penyimpanan lokal otomatis
│   │   ├── app.js                   # Pengarah utama aplikasi, inisialisasi sesi, & form login
│   │   ├── auth.js                  # Pengelola status sesi autentikasi & JWT token
│   │   ├── dashboard.js             # Katalog modul siswa, isolasi kelas, pencarian & filter bab
│   │   ├── pdfViewer.js             # Komponen In-Browser PDF Viewer interaktif
│   │   ├── settings.js              # Modal profil pengguna (Siswa/Tentor) & ganti password auto-logout
│   │   ├── tentor.js                # Pengelola dashboard Tentor (Tree View kurikulum, CRUD, Unggah PDF)
│   │   └── unduhan.js               # Pengelola halaman "Unduhan Saya" & pelacakan unduhan
│   └── index.html                   # Berkas Single Page Application (SPA) utama
├── server.ps1                       # Server HTTP & REST API Windows PowerShell (Zero-Dependency)
├── start.bat                        # Skrip 1-klik untuk menjalankan server dan membuka peramban web
├── trainaicapstone.md               # Spesifikasi arsitektur sistem acuan
├── PROPOSAL (1).md                  # Dokumen proposal acuan kebutuhan sistem
└── README.md                        # Panduan dokumentasi teknis ini
```

---

## 🛠️ Rincian Fitur & Pemenuhan Kebutuhan Iterasi 1

### 1. Panel Kerja Tentor (`tentor.js` & `#tentor-view`)
* **Isolasi Kelas Binaan**: Saat Tentor SMP masuk, panel secara eksklusif hanya menampilkan materi SMP. Hal yang sama berlaku bagi Tentor SMA dan Tentor SNBT.
* **Ringkasan Statistik Kelas**: Kartu ringkasan interaktif menampilkan jumlah Mata Pelajaran, Total Bab & Sub-bab, serta Total Modul PDF yang aktif diampu.
* **Manajemen Mata Pelajaran**: Tambah mata pelajaran baru dengan validasi penamaan.
* **Manajemen Bab & Sub-bab**: Tambah bab beserta sub-bab materi di bawah mata pelajaran terkait.
* **Proteksi Foreign Key**: Sistem mencegah penghapusan mata pelajaran atau bab jika masih memiliki sub-bab atau modul aktif di dalamnya, dengan pesan peringatan yang informatif.

### 2. Pengunggahan Modul Ajar PDF (`modulController.js`)
* **Validasi Ekstensi Berkas**: Hanya menerima berkas dengan ekstensi `.pdf` (tipe MIME `application/pdf`). Berkas jenis lain (`.exe`, `.docx`, dll.) otomatis ditolak.
* **Batas Maksimal Ukuran Berkas**: Sistem membatasi ukuran maksimal berkas sebesar 10 MB (10.485.760 bytes). Berkas yang melebihi batas langsung ditolak dengan pesan kesalahan yang jelas.
* **Integrasi Hirarki**: Setiap modul terikat langsung pada Jenjang, Mata Pelajaran, Bab, dan Sub-bab yang bersesuaian.

### 3. In-Browser PDF Viewer (`pdfViewer.js`)
* Menampilkan dokumen PDF dalam antarmuka interaktif yang elegan.
* Fitur kontrol: Zoom In (`+`), Zoom Out (`-`), Reset Zoom (100%), Navigasi Halaman Sebelumnya/Berikutnya, Lembar Dokumen Responsif, dan tombol "Unduh PDF Sekarang".
* Sidebar Outline dengan thumbnail visual per halaman.

### 4. Pelacakan Unduhan Siswa (`unduhanController.js` & `unduhan.js`)
* Tombol "Unduh PDF" pada katalog siswa menginisiasi proses unduhan berkas nyata ke perangkat siswa dan secara otomatis mencatat riwayat ke basis data.
* Counter pada bilah navigasi header menampilkan jumlah unduhan secara *real-time*.
* Tab "Unduhan Saya" menyajikan daftar riwayat modul yang telah diunduh lengkap dengan waktu unduhan dan tombol akses cepat.

### 5. Pengaturan Akun & Profil (`settings.js`)
* Disesuaikan untuk dua jenis peran:
  * **Siswa**: Menampilkan kolom data siswa beserta Kontak Orang Tua / Wali.
  * **Tentor**: Menyesuaikan tampilan tanpa kolom kontak orang tua dan menampilkan nomor identitas pendidik (NIP/ID Tentor).
* **Ganti Kata Sandi dengan Auto-Logout**: Validasi kekuatan sandi secara *real-time*. Setelah kata sandi diperbarui, sesi langsung diakhiri secara otomatis dan pengguna dialihkan ke halaman login.

---

## 🚀 Cara Menjalankan Aplikasi

Aplikasi dirancang agar dapat berjalan secara **Zero-Dependency** di lingkungan Windows (tanpa mewajibkan instalasi Node.js):

### Cara 1: Menggunakan Skrip 1-Klik (`start.bat` — Sangat Direkomendasikan)
Cukup klik dua kali berkas **`start.bat`**. Skrip ini akan menyalakan server lokal melalui PowerShell dan secara otomatis membuka peramban web pada alamat:
👉 **`http://localhost:5000`**

### Cara 2: Menjalankan Server PowerShell secara Manual
Buka PowerShell pada direktori proyek dan jalankan:
```powershell
powershell -ExecutionPolicy Bypass -File .\server.ps1
```

### Cara 3: Menggunakan Node.js / Express (Jika Node.js Terpasang)
```bash
cd backend
npm install
npm start
```
Buka peramban pada alamat `http://localhost:5000`.

### Cara 4: Membuka Berkas HTML Langsung (Preview Mandiri)
Buka berkas [`frontend/index.html`](file:///d:/Awannn/Documents/Kuliah/Semester%207/IS%20Capstone/frontend/index.html) langsung dengan peramban Google Chrome atau Microsoft Edge. Sistem fallback penyimpanan lokal (*Offline Mock Database*) otomatis aktif sehingga seluruh alur dapat diuji langsung tanpa server.

---

## 🧪 Pengujian Otomatis REST API

Untuk memverifikasi keandalan REST API, telah disediakan skrip uji otomatis [`backend/test_api.ps1`](file:///d:/Awannn/Documents/Kuliah/Semester%207/IS%20Capstone/backend/test_api.ps1). Skrip ini menguji:
1. Autentikasi multi-role (Siswa SMA, Tentor SMP, Tentor SMA, Tentor SNBT).
2. Pengambilan struktur kurikulum berjenjang.
3. Operasi CRUD Mata Pelajaran & verifikasi penolakan penghapusan berkas aktif (*FK Protection*).
4. Penolakan unggahan berkas non-PDF dan berkas > 10 MB.
5. Keberhasilan unggahan modul valid dan pencatatan riwayat unduhan siswa.

Jalankan pengujian kapan saja dengan perintah:
```powershell
powershell -ExecutionPolicy Bypass -File .\backend\test_api.ps1
```
