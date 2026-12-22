// ==============================================================================
// DATABASE ACCESS LAYER (backend/config/database.js)
// Mengelola persistensi data JSON yang merefleksikan DDL SQL trainaicapstone.md
// Mendukung operasi multi-role Siswa & Tentor (Iterasi 1)
// ==============================================================================

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const J = require('./jadwal');

const SEED_DB_PATH = path.join(__dirname, '..', 'database', 'db.json');
const DB_PATH = process.env.VERCEL ? path.join('/tmp', 'artha-db.json') : SEED_DB_PATH;

class Database {
  constructor() {
    this.dbPath = DB_PATH;
  }

  ensureDbFile() {
    if (process.env.VERCEL && !fs.existsSync(this.dbPath)) {
      fs.copyFileSync(SEED_DB_PATH, this.dbPath);
    }
  }

  read() {
    try {
      this.ensureDbFile();
      if (!fs.existsSync(this.dbPath)) {
        throw new Error(`Database file not found at ${this.dbPath}`);
      }
      const raw = fs.readFileSync(this.dbPath, 'utf8').replace(/^\uFEFF/, '');
      return JSON.parse(raw);
    } catch (err) {
      console.error('Error reading database:', err);
      throw err;
    }
  }

  write(data) {
    try {
      this.ensureDbFile();
      fs.writeFileSync(this.dbPath, JSON.stringify(data, null, 2), 'utf8');
      return true;
    } catch (err) {
      console.error('Error writing database:', err);
      throw err;
    }
  }

  // ============================================================================
  // USERS & AUTENTIKASI
  // ============================================================================
  findUserByUsername(username) {
    const db = this.read();
    return db.users.find(u => u.username.toLowerCase() === username.trim().toLowerCase());
  }

  findUserById(id) {
    const db = this.read();
    return db.users.find(u => u.id === Number(id));
  }

  updateUser(id, updates) {
    const db = this.read();
    const index = db.users.findIndex(u => u.id === Number(id));
    if (index === -1) return null;
    db.users[index] = { ...db.users[index], ...updates };
    this.write(db);
    return db.users[index];
  }

  // ----------------------------------------------------------------------------
  // KEAMANAN: hash kata sandi (scrypt) & token sesi bertanda tangan (HMAC)
  // ----------------------------------------------------------------------------
  sanitizeUser(user) {
    if (!user) return user;
    const { password, password_hash, ...safe } = user;
    return safe;
  }

  hashPassword(plain) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(String(plain), salt, 64).toString('hex');
    return `scrypt$${salt}$${hash}`;
  }

  verifyPassword(user, plain) {
    if (!user || plain == null) return false;
    if (user.password_hash) {
      const [algo, salt, hash] = String(user.password_hash).split('$');
      if (algo !== 'scrypt' || !salt || !hash) return false;
      const calc = crypto.scryptSync(String(plain), salt, 64);
      const stored = Buffer.from(hash, 'hex');
      return stored.length === calc.length && crypto.timingSafeEqual(stored, calc);
    }
    // Kompatibilitas akun lama yang masih menyimpan kata sandi polos
    return typeof user.password === 'string' && user.password === String(plain);
  }

  setPassword(id, plain) {
    const db = this.read();
    const idx = db.users.findIndex(u => u.id === Number(id));
    if (idx === -1) return null;
    db.users[idx].password_hash = this.hashPassword(plain);
    delete db.users[idx].password;
    this.write(db);
    return db.users[idx];
  }

  getSecret() {
    if (this._secret) return this._secret;
    if (process.env.ARTHA_SECRET) return (this._secret = process.env.ARTHA_SECRET);
    if (process.env.VERCEL) return (this._secret = 'artha-lms-balikpapan-vercel-secret-v4');
    const secretPath = path.join(path.dirname(this.dbPath), '.secret');
    if (!fs.existsSync(secretPath)) {
      fs.writeFileSync(secretPath, crypto.randomBytes(48).toString('hex'), 'utf8');
    }
    this._secret = fs.readFileSync(secretPath, 'utf8').trim();
    return this._secret;
  }

  signToken(userId, ttlMs = 12 * 60 * 60 * 1000) {
    const exp = Date.now() + ttlMs;
    const sig = crypto.createHmac('sha256', this.getSecret()).update(`${userId}.${exp}`).digest('hex').slice(0, 32);
    return `token-${userId}-${exp}-${sig}`;
  }

  // Mengembalikan id pengguna bila token sah & belum kedaluwarsa, selain itu null.
  verifyToken(token) {
    const parts = String(token || '').split('-');
    if (parts.length !== 4 || parts[0] !== 'token') return null;
    const [, id, exp, sig] = parts;
    if (!/^\d+$/.test(id) || !/^\d+$/.test(exp)) return null;
    if (Date.now() > Number(exp)) return null;
    const calc = crypto.createHmac('sha256', this.getSecret()).update(`${id}.${exp}`).digest('hex').slice(0, 32);
    const a = Buffer.from(calc);
    const b = Buffer.from(sig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return Number(id);
  }

  revokeToken(token) {
    if (!token) return;
    const db = this.read();
    if (!db.revoked_tokens) db.revoked_tokens = [];
    if (!db.revoked_tokens.includes(token)) {
      db.revoked_tokens.push(token);
      this.write(db);
    }
  }

  isTokenRevoked(token) {
    if (!token) return false;
    const db = this.read();
    return !!(db.revoked_tokens && db.revoked_tokens.includes(token));
  }

  // ============================================================================
  // JENJANG & MATA PELAJARAN (US-04: Master Data)
  // ============================================================================
  getJenjangList() {
    const db = this.read();
    return db.jenjang || [];
  }

  getMataPelajaranByJenjang(jenjang) {
    const db = this.read();
    return db.mata_pelajaran[jenjang] || [];
  }

  addMataPelajaran(jenjang, nama) {
    const db = this.read();
    if (!db.mata_pelajaran[jenjang]) {
      db.mata_pelajaran[jenjang] = [];
    }
    const cleanName = nama.trim();
    if (db.mata_pelajaran[jenjang].includes(cleanName)) {
      throw new Error(`Mata pelajaran '${cleanName}' sudah ada pada jenjang ${jenjang}.`);
    }
    db.mata_pelajaran[jenjang].push(cleanName);
    this.write(db);
    return db.mata_pelajaran[jenjang];
  }

  updateMataPelajaran(jenjang, oldName, newName) {
    const db = this.read();
    if (!db.mata_pelajaran[jenjang]) throw new Error(`Jenjang ${jenjang} tidak ditemukan.`);
    const idx = db.mata_pelajaran[jenjang].indexOf(oldName);
    if (idx === -1) throw new Error(`Mata pelajaran '${oldName}' tidak ditemukan.`);

    const cleanNewName = newName.trim();
    db.mata_pelajaran[jenjang][idx] = cleanNewName;

    // Perbarui relasi di bab dan modul
    (db.bab || []).forEach(b => {
      if (b.jenjang === jenjang && b.mapel === oldName) {
        b.mapel = cleanNewName;
      }
    });
    (db.modul || []).forEach(m => {
      if (m.jenjang === jenjang && m.mapel === oldName) {
        m.mapel = cleanNewName;
      }
    });

    this.write(db);
    return db.mata_pelajaran[jenjang];
  }

  deleteMataPelajaran(jenjang, name) {
    const db = this.read();
    // Foreign Key Protection (US-04 Kriteria 3)
    const hasModul = (db.modul || []).some(m => m.jenjang === jenjang && m.mapel === name);
    const hasBab = (db.bab || []).some(b => b.jenjang === jenjang && b.mapel === name);
    if (hasModul || hasBab) {
      throw new Error(`Gagal menghapus: Mata pelajaran '${name}' masih terikat dengan ${hasModul ? 'modul' : 'bab'} aktif (Foreign Key Protection).`);
    }

    db.mata_pelajaran[jenjang] = (db.mata_pelajaran[jenjang] || []).filter(m => m !== name);
    this.write(db);
    return true;
  }

  // ============================================================================
  // STRUKTUR HIERARKI BAB & SUB-BAB (US-05)
  // ============================================================================
  getBabList(jenjang, mapel) {
    const db = this.read();
    let babs = db.bab || [];
    if (jenjang && jenjang !== 'Semua') {
      babs = babs.filter(b => b.jenjang.toLowerCase() === jenjang.toLowerCase());
    }
    if (mapel && mapel !== 'Semua') {
      babs = babs.filter(b => b.mapel.toLowerCase() === mapel.toLowerCase());
    }
    return babs;
  }

  addBab({ jenjang, kelas, mapel, judul, deskripsi, semester }) {
    const db = this.read();
    if (!db.bab) db.bab = [];
    const newId = db.bab.length > 0 ? Math.max(...db.bab.map(b => b.id || 0)) + 1 : 1;
    let babKelas = kelas;
    if (!babKelas && jenjang !== 'SNBT') {
      babKelas = jenjang === 'SMP' ? 'Kelas 8' : 'Kelas 11';
    }
    const newBab = {
      id: newId,
      jenjang,
      kelas: babKelas || null,
      semester: jenjang === 'SNBT' ? null : (Number(semester) === 2 ? 2 : 1),
      mapel,
      judul: judul.trim(),
      deskripsi: deskripsi ? deskripsi.trim() : ''
    };
    db.bab.push(newBab);
    this.write(db);
    return newBab;
  }

  updateBab(id, { judul, deskripsi }) {
    const db = this.read();
    const bab = (db.bab || []).find(b => b.id === Number(id));
    if (!bab) throw new Error('Data bab tidak ditemukan.');

    const oldJudul = bab.judul;
    if (judul) bab.judul = judul.trim();
    if (deskripsi !== undefined) bab.deskripsi = deskripsi.trim();

    // Perbarui referensi di subbab & modul jika judul berubah
    if (judul && oldJudul !== bab.judul) {
      (db.subbab || []).forEach(sb => {
        if (sb.bab_id === bab.id || sb.bab_judul === oldJudul) {
          sb.bab_judul = bab.judul;
        }
      });
      (db.modul || []).forEach(m => {
        if (m.bab === oldJudul) {
          m.bab = bab.judul;
        }
      });
    }

    this.write(db);
    return bab;
  }

  deleteBab(id) {
    const db = this.read();
    const bab = (db.bab || []).find(b => b.id === Number(id));
    if (!bab) throw new Error('Data bab tidak ditemukan.');

    // Foreign Key Protection (US-05 Kriteria 2)
    const hasModul = (db.modul || []).some(m => m.bab === bab.judul);
    const hasSubbab = (db.subbab || []).some(sb => sb.bab_id === bab.id || sb.bab_judul === bab.judul);
    if (hasModul || hasSubbab) {
      throw new Error(`Gagal menghapus: '${bab.judul}' masih memiliki sub-bab atau modul aktif (Foreign Key Protection).`);
    }

    db.bab = db.bab.filter(b => b.id !== Number(id));
    this.write(db);
    return true;
  }

  getSubbabList(babId, babJudul) {
    const db = this.read();
    let subbabs = db.subbab || [];
    if (babId) {
      subbabs = subbabs.filter(sb => sb.bab_id === Number(babId));
    } else if (babJudul) {
      subbabs = subbabs.filter(sb => sb.bab_judul === babJudul);
    }
    return subbabs;
  }

  addSubbab({ bab_id, bab_judul, judul }) {
    const db = this.read();
    if (!db.subbab) db.subbab = [];
    const newId = db.subbab.length > 0 ? Math.max(...db.subbab.map(sb => sb.id || 0)) + 1 : 1;
    const newSubbab = {
      id: newId,
      bab_id: Number(bab_id),
      bab_judul: bab_judul || '',
      judul: judul.trim()
    };
    db.subbab.push(newSubbab);
    this.write(db);
    return newSubbab;
  }

  updateSubbab(id, { judul }) {
    const db = this.read();
    const subbab = (db.subbab || []).find(sb => sb.id === Number(id));
    if (!subbab) throw new Error('Data sub-bab tidak ditemukan.');

    const oldJudul = subbab.judul;
    subbab.judul = judul.trim();

    // Perbarui relasi pada modul
    (db.modul || []).forEach(m => {
      if (m.subbab === oldJudul) {
        m.subbab = subbab.judul;
      }
    });

    this.write(db);
    return subbab;
  }

  deleteSubbab(id) {
    const db = this.read();
    const subbab = (db.subbab || []).find(sb => sb.id === Number(id));
    if (!subbab) throw new Error('Data sub-bab tidak ditemukan.');

    // Foreign Key Protection
    const hasModul = (db.modul || []).some(m => m.subbab === subbab.judul);
    if (hasModul) {
      throw new Error(`Gagal menghapus: Sub-bab '${subbab.judul}' masih memiliki modul ajar aktif (Foreign Key Protection).`);
    }

    db.subbab = db.subbab.filter(sb => sb.id !== Number(id));
    this.write(db);
    return true;
  }

  // ============================================================================
  // KURIKULUM TREE HIERARCHY (Struktur Pohon Terpadu untuk Panel Tentor)
  // ============================================================================
  getKurikulumStructure(jenjangFilter = null, kelasFilter = null, semesterFilter = null) {
    const db = this.read();
    const jenjangList = J.getJenjangObjects(db);
    const targetJenjangs = (jenjangFilter && jenjangFilter !== 'Semua')
      ? jenjangList.filter(j => j.nama.toLowerCase() === jenjangFilter.toLowerCase())
      : jenjangList;

    return targetJenjangs.map(j => {
      const isSnbt = !j.has_kelas;
      const availableKelas = isSnbt ? [] : J.getKelasNames(db, j.nama);
      const mapels = J.getMapelNamesUntukKelas(db, j.nama, (!isSnbt && kelasFilter && kelasFilter !== 'Semua') ? kelasFilter : null);
      const mapelItems = mapels.map(m => {
        let babs = (db.bab || []).filter(b => b.jenjang.toLowerCase() === j.nama.toLowerCase() && b.mapel.toLowerCase() === m.toLowerCase());
        
        // Filter kelas jika jenjang bukan SNBT dan kelasFilter diberikan
        if (!isSnbt && kelasFilter && kelasFilter !== 'Semua') {
          babs = babs.filter(b => {
            if (!b.kelas) return false;
            return b.kelas.toLowerCase() === kelasFilter.toLowerCase();
          });
        }

        if (!isSnbt && semesterFilter) {
          babs = babs.filter(b => Number(b.semester || 1) === Number(semesterFilter));
        }

        const babItems = babs.map(b => {
          const subbabs = (db.subbab || []).filter(sb => sb.bab_id === b.id || sb.bab_judul === b.judul);
          const subbabItems = subbabs.map(sb => {
            const moduls = (db.modul || []).filter(mod => {
              if (mod.jenjang !== j.nama || mod.mapel !== m || mod.subbab !== sb.judul) return false;
              if (!isSnbt && kelasFilter && kelasFilter !== 'Semua') {
                return mod.kelas ? mod.kelas.toLowerCase() === kelasFilter.toLowerCase() : true;
              }
              return true;
            });
            return {
              id: sb.id,
              judul: sb.judul,
              modul: moduls
            };
          });
          return {
            id: b.id,
            kelas: b.kelas || null,
            semester: b.semester || null,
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
        kelas_list: availableKelas,
        mata_pelajaran: mapelItems
      };
    });
  }

  // ============================================================================
  // REPOSITORI MODUL PDF (US-06 & US-07)
  // ============================================================================
  getModul(jenjang = null, mapel = null, bab = null, search = '', kelas = null) {
    const db = this.read();
    let result = db.modul || [];

    if (jenjang && jenjang !== 'Semua') {
      result = result.filter(m => m.jenjang.toLowerCase() === jenjang.toLowerCase());
    }

    if (kelas && kelas !== 'Semua' && (!jenjang || jenjang.toUpperCase() !== 'SNBT')) {
      result = result.filter(m => !m.kelas || m.kelas.toLowerCase() === kelas.toLowerCase());
    }

    if (mapel && mapel !== 'Semua') {
      result = result.filter(m => m.mapel.toLowerCase() === mapel.toLowerCase());
    }

    if (bab && bab !== 'Semua Bab') {
      result = result.filter(m => m.bab.toLowerCase().startsWith(bab.toLowerCase()));
    }

    if (search && search.trim() !== '') {
      const q = search.toLowerCase().trim();
      result = result.filter(m => 
        m.bab.toLowerCase().includes(q) ||
        m.subbab.toLowerCase().includes(q) ||
        m.mapel.toLowerCase().includes(q) ||
        (m.nama_asli && m.nama_asli.toLowerCase().includes(q))
      );
    }

    return result;
  }

  findModulById(id) {
    const db = this.read();
    return (db.modul || []).find(m => String(m.id) === String(id));
  }

  addModul({ jenjang, kelas, mapel, bab, subbab, halaman, ukuran, ukuran_byte, file_path, uploaded_by, uploaded_by_name, nama_asli, nama_hash }) {
    const db = this.read();
    if (!db.modul) db.modul = [];

    const now = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const formattedDate = `${String(now.getDate()).padStart(2, '0')} ${months[now.getMonth()]} ${now.getFullYear()}`;

    const newId = 'm_' + Date.now();
    const finalHash = nama_hash || `${newId}.pdf`;
    const finalPath = file_path || `/storage/moduls/${finalHash}`;

    let modulKelas = kelas;
    if (!modulKelas && jenjang !== 'SNBT') {
      const parentBab = (db.bab || []).find(b => b.judul === bab && b.jenjang === jenjang);
      if (parentBab && parentBab.kelas) modulKelas = parentBab.kelas;
      else modulKelas = jenjang === 'SMP' ? 'Kelas 8' : 'Kelas 11';
    }

    const newModul = {
      id: newId,
      jenjang,
      kelas: modulKelas || null,
      mapel,
      bab,
      subbab,
      halaman: Number(halaman) || 20,
      ukuran: ukuran || '2,5 MB',
      ukuran_byte: Number(ukuran_byte) || 0,
      file_path: finalPath,
      diperbarui: formattedDate,
      uploaded_by: Number(uploaded_by) || null,
      uploaded_by_name: uploaded_by_name || 'Tentor',
      nama_asli: nama_asli || 'modul_materi.pdf',
      nama_hash: finalHash
    };

    db.modul.unshift(newModul);
    this.write(db);
    return newModul;
  }

  deleteModul(id) {
    const db = this.read();
    const beforeCount = (db.modul || []).length;
    const target = (db.modul || []).find(m => String(m.id) === String(id));
    if (!target) {
      throw new Error('Modul tidak ditemukan.');
    }

    // Hapus berkas fisik jika ada di disk
    if (target.nama_hash) {
      const diskPath = path.join(__dirname, '..', 'storage', 'moduls', target.nama_hash);
      if (fs.existsSync(diskPath)) {
        try { fs.unlinkSync(diskPath); } catch (e) { console.warn('Could not unlink file:', e); }
      }
    }

    db.modul = (db.modul || []).filter(m => String(m.id) !== String(id));
    // Hapus juga dari riwayat unduhan
    db.riwayat_unduhan = (db.riwayat_unduhan || []).filter(r => String(r.modul_id) !== String(id));
    this.write(db);
    return true;
  }

  // ============================================================================
  // RIWAYAT UNDUHAN SAYA (US-07 & Ketentuan No. 7)
  // ============================================================================
  recordUnduhan(userId, modulId) {
    const db = this.read();
    if (!db.riwayat_unduhan) db.riwayat_unduhan = [];

    const existing = db.riwayat_unduhan.find(r => r.user_id === Number(userId) && r.modul_id === modulId);
    if (existing) {
      existing.downloaded_at = new Date().toISOString();
    } else {
      db.riwayat_unduhan.push({
        id: db.riwayat_unduhan.length + 1,
        user_id: Number(userId),
        modul_id: modulId,
        downloaded_at: new Date().toISOString()
      });
    }

    this.write(db);
    return true;
  }

  getUnduhanByUserId(userId) {
    const db = this.read();
    const records = (db.riwayat_unduhan || []).filter(r => r.user_id === Number(userId));
    return records.map(r => {
      const modul = (db.modul || []).find(m => m.id === r.modul_id);
      return { ...r, modul };
    }).filter(r => r.modul);
  }
}

module.exports = new Database();
