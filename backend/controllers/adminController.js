// ==============================================================================
// ADMIN CONTROLLER V4 (backend/controllers/adminController.js)
// Master Admin Pusat Bimbel Artha:
// - Ringkasan bersih
// - CRUD Pengaturan Data: Cabang (+ alamat, telp, PIC), Jenjang & Kelas,
//   Mata Pelajaran per Kelas, serta Sesi dinamis berbasis Hari -> Sesi
// - CRUD Pengaturan Tentor (Pohon Penugasan Jenjang -> Kelas -> Mapel per Kelas + Hari -> Sesi)
// - CRUD Pengaturan Siswa (Cabang -> Jenjang -> Kelas -> Hari -> Sesi)
// ==============================================================================

const crypto = require('crypto');
const db = require('../config/database');
const J = require('../config/jadwal');
const A = require('../config/akses');

const ok = (res, data, message = 'OK', code = 200) => res.status(code).json({ success: true, message, data });
const fail = (res, message, code = 400) => res.status(code).json({ success: false, message });

const USERNAME_RE = /^[A-Za-z0-9._-]{3,30}$/;

function nextId(list) {
  return list.length ? Math.max(...list.map(x => Number(x.id) || 0)) + 1 : 1;
}

function generatePassword() {
  const huruf = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const angka = '23456789';
  const all = huruf + angka;
  const pick = set => set[crypto.randomInt(set.length)];
  const chars = [pick(huruf), pick(angka)];
  while (chars.length < 10) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function passwordKuat(pw) {
  return typeof pw === 'string' && pw.length >= 8 && /[a-zA-Z]/.test(pw) && /\d/.test(pw);
}

function cabangAktif(data, id) {
  return (data.cabang || []).find(c => Number(c.id) === Number(id) && c.is_active !== false);
}

function cekAkun(data, b, existingId) {
  const e = [];
  const username = String(b.username || '').trim();
  if (!USERNAME_RE.test(username)) e.push('Username 3–30 karakter (huruf, angka, titik, garis bawah, atau strip).');
  else if (data.users.some(u => u.id !== existingId && String(u.username).toLowerCase() === username.toLowerCase())) e.push('Username sudah digunakan.');
  const nama = String(b.nama_lengkap || '').trim();
  if (nama.length < 2) e.push('Nama lengkap wajib diisi.');
  return { e, username, nama };
}

// ----------------------------------------------------------------- Serialisasi
function tentorUntukSiswa(data, siswa) {
  const kelasS = A.kelasSiswa(siswa, data);
  return (data.users || []).filter(t =>
    t.role === 'tentor' &&
    t.is_active !== false &&
    t.cabang_id === siswa.cabang_id &&
    A.tentorCanKelas(t, kelasS.jenjang, kelasS.kelas, data) &&
    A.jadwalBeririsan(siswa, t)
  );
}

function cleanupInvalidSlots(data) {
  const validSesiIds = new Set(J.getSesiList(data).map(s => Number(s.id)));
  (data.users || []).forEach(u => {
    if (u.role === 'siswa' && Array.isArray(u.jadwal)) {
      u.jadwal = u.jadwal.filter(s => J.slotValid(s.hari, s.sesi, data));
    }
    if (u.role === 'tentor') {
      if (Array.isArray(u.jadwal_ajar)) {
        u.jadwal_ajar = u.jadwal_ajar.filter(s => J.slotValid(s.hari, s.sesi, data));
        u.sesi_ajar = Array.from(new Set(u.jadwal_ajar.map(s => Number(s.sesi)))).sort((a, b) => a - b);
      } else if (Array.isArray(u.sesi_ajar)) {
        u.sesi_ajar = u.sesi_ajar.map(Number).filter(id => validSesiIds.has(id));
      }
    }
  });
}

function serialSiswa(data, u) {
  const cab = (data.cabang || []).find(c => c.id === u.cabang_id);
  const ks = A.kelasSiswa(u, data);
  const pengampu = tentorUntukSiswa(data, u).map(t => ({
    id: t.id,
    nama: t.nama_lengkap,
    mapel: A.mapelTentorPadaKelas(t, ks.jenjang, ks.kelas, data)
  }));
  const slots = A.slotSiswa(u).filter(s => J.slotValid(s.hari, s.sesi, data));
  return Object.assign(db.sanitizeUser(u), {
    cabang_nama: cab ? cab.nama : null,
    kelas_clean: ks.kelas,
    jadwal: slots,
    jadwal_label: slots.map(s => {
      const so = J.sesiById(s.sesi, data);
      const tObj = s.tentor_id ? (data.users || []).find(x => x.id === Number(s.tentor_id) && x.role === 'tentor') : null;
      return {
        hari: s.hari,
        sesi: Number(s.sesi),
        tentor_id: s.tentor_id ? Number(s.tentor_id) : null,
        tentor_nama: tObj ? tObj.nama_lengkap : null,
        nama: so ? so.nama : `Sesi ${s.sesi}`,
        waktu: so ? `${so.mulai}–${so.selesai}` : '',
        label: `${s.hari} · ${J.labelSesi(s.sesi, data)}`
      };
    }),
    tentor_pengampu: pengampu
  });
}

function serialTentor(data, u) {
  const cab = (data.cabang || []).find(c => c.id === u.cabang_id);
  const penugasan = A.penugasanTentor(u) || [];
  const binaanIds = new Set();
  J.getJenjangNames(data).forEach(j => {
    if (A.tentorCanJenjang(u, j, data)) {
      A.siswaBimbingan(data, u, j, null).forEach(s => binaanIds.add(s.id));
    }
  });
  const validSesiIds = new Set(J.getSesiList(data).map(s => Number(s.id)));
  const jadwalAjar = A.slotTentor(u).filter(s => J.slotValid(s.hari, s.sesi, data));
  const sesiIds = jadwalAjar.length
    ? Array.from(new Set(jadwalAjar.map(x => Number(x.sesi)))).sort((a, b) => a - b)
    : (Array.isArray(u.sesi_ajar) ? u.sesi_ajar.map(Number).filter(id => validSesiIds.has(id)) : []);

  return Object.assign(db.sanitizeUser(u), {
    cabang_nama: cab ? cab.nama : null,
    penugasan,
    kelas_ajar: penugasan.map(p => ({ jenjang: p.jenjang, kelas: p.kelas || null })),
    mapel_ajar: Array.from(new Set(penugasan.reduce((acc, p) => acc.concat(p.mapel || []), []))),
    jadwal_ajar: jadwalAjar,
    sesi_ajar: sesiIds,
    sesi_ajar_nama: sesiIds.map(id => J.namaSesi(id, data)),
    sesi_ajar_label: sesiIds.map(id => J.labelSesi(id, data)),
    jumlah_siswa: binaanIds.size
  });
}

// ----------------------------------------------------------------- Validasi Tentor & Siswa
function validasiTentor(data, b) {
  const e = [];
  const cab = cabangAktif(data, b.cabang_id);
  if (!cab) e.push('Pilih cabang penugasan.');

  const penugasan = [];
  const hasExplicitPenugasan = Array.isArray(b.penugasan);
  if (hasExplicitPenugasan) {
    b.penugasan.forEach(item => {
      const jenjang = String(item.jenjang || '');
      const jObj = J.findJenjang(data, jenjang);
      if (!jObj) return;
      const kelas = !jObj.has_kelas ? null : String(item.kelas || '');
      if (jObj.has_kelas && !J.kelasValid(jenjang, kelas, data)) return;
      const allowedMapels = J.getMapelNamesUntukKelas(data, jenjang, kelas);
      let mapels = Array.from(new Set((Array.isArray(item.mapel) ? item.mapel : []).map(m => String(m).trim()).filter(Boolean)));
      if (!jObj.has_kelas && !mapels.length) mapels = allowedMapels.slice();
      mapels = mapels.filter(m => allowedMapels.includes(m));
      if (!mapels.length) return;
      const dup = penugasan.find(p => p.jenjang === jenjang && p.kelas === kelas);
      if (dup) {
        mapels.forEach(m => { if (!dup.mapel.includes(m)) dup.mapel.push(m); });
      } else {
        penugasan.push({ jenjang, kelas, mapel: mapels });
      }
    });
  } else if (!hasExplicitPenugasan && Array.isArray(b.kelas_ajar) && b.kelas_ajar.length) {
    // Fallback format lama hanya jika payload penugasan tidak dikirim eksplisit
    const rawMapels = Array.isArray(b.mapel_ajar) ? b.mapel_ajar : [];
    b.kelas_ajar.forEach(k => {
      const jenjang = String(k.jenjang || '');
      const jObj = J.findJenjang(data, jenjang);
      if (!jObj) return;
      const kelas = !jObj.has_kelas ? null : String(k.kelas || '');
      if (!J.kelasValid(jenjang, kelas, data)) return;
      const allowed = J.getMapelNamesUntukKelas(data, jenjang, kelas);
      const picked = rawMapels.filter(m => allowed.includes(m));
      if (picked.length || !jObj.has_kelas) {
        penugasan.push({ jenjang, kelas, mapel: picked.length ? picked : allowed });
      }
    });
  }
  if (!penugasan.length) e.push('Pilih minimal satu kelas dan mata pelajaran yang diampu.');

  // Jadwal mengajar: mendukung jadwal_ajar [{ hari, sesi }] maupun sesi_ajar [id]
  const jadwalAjar = [];
  const hasExplicitJadwal = Array.isArray(b.jadwal_ajar);
  if (hasExplicitJadwal) {
    b.jadwal_ajar.forEach(s => {
      const hari = String(s.hari || '');
      const sesi = Number(s.sesi);
      if (!J.slotValid(hari, sesi, data)) return;
      if (!jadwalAjar.some(x => x.hari === hari && x.sesi === sesi)) {
        jadwalAjar.push({ hari, sesi });
      }
    });
  } else if (Array.isArray(b.sesi_ajar) && b.sesi_ajar.length) {
    b.sesi_ajar.forEach(id => {
      const so = J.sesiById(id, data);
      if (!so) return;
      (so.hari || []).forEach(hari => {
        if (!jadwalAjar.some(x => x.hari === hari && x.sesi === Number(so.id))) {
          jadwalAjar.push({ hari, sesi: Number(so.id) });
        }
      });
    });
  }
  if (!jadwalAjar.length) e.push('Pilih minimal satu sesi mengajar.');

  const sesiAjar = Array.from(new Set(jadwalAjar.map(x => Number(x.sesi)))).sort((a, c) => a - c);
  return { e, cab, penugasan, jadwalAjar, sesiAjar };
}

function validasiSiswa(data, b) {
  const e = [];
  const cab = cabangAktif(data, b.cabang_id);
  if (!cab) e.push('Pilih cabang siswa.');

  const jenjang = String(b.jenjang || '');
  const jObj = J.findJenjang(data, jenjang);
  if (!jObj) e.push('Jenjang tidak valid.');
  const kelas = (jObj && !jObj.has_kelas) ? null : String(b.kelas || '');
  if (jObj && jObj.has_kelas && !J.kelasValid(jenjang, kelas, data)) e.push('Kelas tidak valid.');

  const jadwal = [];
  (Array.isArray(b.jadwal) ? b.jadwal : []).forEach(s => {
    const hari = String(s.hari || '');
    const sesi = Number(s.sesi);
    if (!J.slotValid(hari, sesi, data)) {
      e.push(`Slot ${hari || '-'} sesi ${s.sesi} tidak tersedia.`);
      return;
    }
    if (!jadwal.some(x => x.hari === hari && x.sesi === sesi)) {
      const entry = { hari, sesi };
      if (s.tentor_id != null && Number(s.tentor_id) > 0) {
        entry.tentor_id = Number(s.tentor_id);
      }
      jadwal.push(entry);
    }
  });
  if (jadwal.length > J.MAKS_SLOT_SISWA) {
    e.push(`Maksimal ${J.MAKS_SLOT_SISWA} slot belajar setiap minggu.`);
  }

  return { e, cab, jenjang, jObj, kelas, jadwal };
}

function buildMetaPayload(data) {
  const jenjangObjs = J.getJenjangObjects(data);
  const mapelPerKelas = {};
  jenjangObjs.forEach(j => {
    if (!j.has_kelas) {
      mapelPerKelas[J.mapelKey(j.nama, null)] = J.getMapelItemsUntukKelas(data, j.nama, null);
    } else {
      J.getKelasNames(data, j.nama).forEach(kl => {
        mapelPerKelas[J.mapelKey(j.nama, kl)] = J.getMapelItemsUntukKelas(data, j.nama, kl);
      });
    }
  });

  return {
    cabang: J.sortCabang(data.cabang || []).map(c => ({
      id: c.id,
      nama: c.nama,
      alamat: c.alamat || '',
      telepon: c.telepon || '',
      is_active: c.is_active !== false
    })),
    jenjang: jenjangObjs,
    kelas: J.daftarKelas(data),
    mapel: data.mata_pelajaran || {},
    mapel_kelas: mapelPerKelas,
    hari: J.HARI,
    sesi: J.getSesiList(data).map(s => Object.assign({}, s, { label: `${s.nama} (${s.mulai}–${s.selesai})` })),
    sesi_per_hari: J.sesiPerHariMap(data),
    maks_slot_siswa: J.MAKS_SLOT_SISWA
  };
}

// ----------------------------------------------------------------- Controller
const admin = {
  meta: (req, res) => {
    const data = db.read();
    return ok(res, buildMetaPayload(data));
  },

  overview: (req, res) => {
    const data = db.read();
    const siswa = (data.users || []).filter(u => u.role === 'siswa' && u.is_active !== false);
    const tentor = (data.users || []).filter(u => u.role === 'tentor' && u.is_active !== false);
    const perCabang = J.sortCabang(data.cabang || []).map(c => {
      const s = siswa.filter(u => u.cabang_id === c.id);
      const t = tentor.filter(u => u.cabang_id === c.id);
      return {
        id: c.id,
        nama: c.nama,
        alamat: c.alamat || '',
        telepon: c.telepon || '',
        is_active: c.is_active !== false,
        tentor: t.length,
        siswa: s.length
      };
    });
    return ok(res, {
      total_cabang: perCabang.filter(c => c.is_active).length,
      total_tentor: tentor.length,
      total_siswa: siswa.length,
      total_sesi: J.getSesiList(data).length,
      per_cabang: perCabang
    });
  },

  // =========================================================================
  // PENGATURAN DATA 1: CABANG
  // =========================================================================
  cabangTambah: (req, res) => {
    const data = db.read();
    const b = req.body || {};
    const nama = String(b.nama || '').trim();
    if (nama.length < 2) return fail(res, 'Nama cabang wajib diisi.');
    if ((data.cabang || []).some(c => c.nama.toLowerCase() === nama.toLowerCase())) return fail(res, 'Nama cabang sudah terdaftar.');
    data.cabang = data.cabang || [];
    const prevAllIds = data.cabang.map(c => Number(c.id));
    const item = {
      id: nextId(data.cabang),
      nama,
      alamat: String(b.alamat || '').trim(),
      telepon: String(b.telepon || '').trim(),
      is_active: true
    };
    data.cabang.push(item);
    data.cabang = J.sortCabang(data.cabang);
    // Wariskan jenjang/kelas/mapel yang sebelumnya aktif di semua cabang ke cabang baru
    const isAllPrev = ids => Array.isArray(ids) && prevAllIds.length > 0 && prevAllIds.every(pid => ids.map(Number).includes(pid));
    (data.jenjang || []).forEach(j => {
      if (isAllPrev(j.cabang_ids)) j.cabang_ids.push(item.id);
      (j.kelas_items || []).forEach(k => { if (isAllPrev(k.cabang_ids)) k.cabang_ids.push(item.id); });
    });
    Object.values(data.mapel_kelas || {}).forEach(arr => {
      (arr || []).forEach(m => { if (isAllPrev(m.cabang_ids)) m.cabang_ids.push(item.id); });
    });
    db.write(data);
    return ok(res, item, 'Cabang ditambahkan.', 201);
  },

  cabangUbah: (req, res) => {
    const data = db.read();
    const c = (data.cabang || []).find(x => x.id === Number(req.params.id));
    if (!c) return fail(res, 'Cabang tidak ditemukan.', 404);
    const b = req.body || {};
    if (b.nama !== undefined) {
      const nama = String(b.nama).trim();
      if (nama.length < 2) return fail(res, 'Nama cabang wajib diisi.');
      if (data.cabang.some(x => x.id !== c.id && x.nama.toLowerCase() === nama.toLowerCase())) return fail(res, 'Nama cabang sudah digunakan.');
      c.nama = nama;
    }
    if (b.alamat !== undefined) c.alamat = String(b.alamat).trim();
    if (b.telepon !== undefined) c.telepon = String(b.telepon).trim();
    if (b.is_active !== undefined) {
      const aktif = b.is_active === true || b.is_active === 'true';
      if (!aktif && data.users.some(u => u.role !== 'admin' && u.is_active !== false && u.cabang_id === c.id)) {
        return fail(res, 'Pindahkan siswa dan tentor aktif di cabang ini sebelum menonaktifkan.');
      }
      c.is_active = aktif;
    }
    data.cabang = J.sortCabang(data.cabang);
    db.write(data);
    return ok(res, c, 'Cabang diperbarui.');
  },

  cabangHapus: (req, res) => {
    const data = db.read();
    const id = Number(req.params.id);
    const idx = (data.cabang || []).findIndex(c => c.id === id);
    if (idx < 0) return fail(res, 'Cabang tidak ditemukan.', 404);
    const dipakai = (data.users || []).some(u => u.role !== 'admin' && u.cabang_id === id);
    if (dipakai) return fail(res, 'Cabang masih memiliki tentor atau siswa. Pindahkan terlebih dahulu.');
    const removed = data.cabang.splice(idx, 1)[0];
    // Bersihkan id cabang yang dihapus dari cabang_ids kurikulum
    (data.jenjang || []).forEach(j => {
      if (Array.isArray(j.cabang_ids)) j.cabang_ids = j.cabang_ids.filter(cid => Number(cid) !== id);
      (j.kelas_items || []).forEach(k => {
        if (Array.isArray(k.cabang_ids)) k.cabang_ids = k.cabang_ids.filter(cid => Number(cid) !== id);
      });
    });
    Object.values(data.mapel_kelas || {}).forEach(arr => {
      (arr || []).forEach(m => {
        if (Array.isArray(m.cabang_ids)) m.cabang_ids = m.cabang_ids.filter(cid => Number(cid) !== id);
      });
    });
    db.write(data);
    return ok(res, { id }, `${removed.nama} dihapus.`);
  },

  // =========================================================================
  // PENGATURAN DATA 2: JENJANG & KELAS (Mendukung Scope Per-Cabang cabang_id)
  // =========================================================================
  jenjangTambah: (req, res) => {
    const data = db.read();
    const b = req.body || {};
    const nama = String(b.nama || '').trim();
    const cabangId = b.cabang_id ? Number(b.cabang_id) : null;
    if (!nama) return fail(res, 'Nama jenjang wajib diisi.');
    data.jenjang = data.jenjang || [];
    const existing = data.jenjang.find(j => j.nama.toLowerCase() === nama.toLowerCase());
    if (existing) {
      if (cabangId) {
        const curIds = Array.isArray(existing.cabang_ids) ? existing.cabang_ids.map(Number) : J.allCabangIds(data);
        if (curIds.includes(cabangId)) return fail(res, 'Jenjang sudah ada pada cabang ini.');
        curIds.push(cabangId);
        existing.cabang_ids = curIds;
        db.write(data);
        return ok(res, existing, 'Jenjang diaktifkan pada cabang ini.', 201);
      }
      // Jika tambah di Semua Cabang dan sebelumnya hanya ada di sebagian cabang, aktifkan ke semua cabang
      const allIds = J.allCabangIds(data);
      const curIds = Array.isArray(existing.cabang_ids) ? existing.cabang_ids.map(Number) : allIds;
      if (allIds.every(id => curIds.includes(id))) return fail(res, 'Jenjang sudah ada.');
      existing.cabang_ids = allIds;
      db.write(data);
      return ok(res, existing, 'Jenjang diaktifkan di semua cabang.', 201);
    }
    const hasKelas = b.has_kelas !== false && b.has_kelas !== 'false';
    const item = {
      id: nextId(data.jenjang),
      nama,
      kode: nama.toLowerCase().replace(/[^a-z0-9]+/g, ''),
      label: nama,
      has_kelas: hasKelas,
      program_label: String(b.program_label || nama).trim(),
      cabang_ids: cabangId ? [cabangId] : J.allCabangIds(data),
      kelas_items: []
    };
    data.jenjang.push(item);
    data.mapel_kelas = data.mapel_kelas || {};
    if (!hasKelas) data.mapel_kelas[J.mapelKey(nama, null)] = [];
    J.syncLegacyMataPelajaran(data);
    db.write(data);
    return ok(res, item, 'Jenjang ditambahkan.', 201);
  },

  jenjangUbah: (req, res) => {
    const data = db.read();
    const j = (data.jenjang || []).find(x => x.id === Number(req.params.id));
    if (!j) return fail(res, 'Jenjang tidak ditemukan.', 404);
    const b = req.body || {};
    const oldNama = j.nama;
    if (b.nama !== undefined) {
      const nama = String(b.nama).trim();
      if (!nama) return fail(res, 'Nama jenjang wajib diisi.');
      if (data.jenjang.some(x => x.id !== j.id && x.nama.toLowerCase() === nama.toLowerCase())) return fail(res, 'Nama jenjang sudah ada.');
      j.nama = nama;
      j.label = nama;
    }
    if (b.program_label !== undefined) j.program_label = String(b.program_label).trim();

    if (oldNama !== j.nama) {
      const nextMk = {};
      Object.keys(data.mapel_kelas || {}).forEach(k => {
        const [jen, kl] = k.split('|');
        nextMk[`${jen === oldNama ? j.nama : jen}|${kl}`] = data.mapel_kelas[k];
      });
      data.mapel_kelas = nextMk;
      ['bab', 'modul', 'bank_soal', 'kuis'].forEach(col => {
        (data[col] || []).forEach(r => { if (r.jenjang === oldNama) r.jenjang = j.nama; });
      });
      (data.users || []).forEach(u => {
        if (u.jenjang === oldNama) u.jenjang = j.nama;
        if (Array.isArray(u.penugasan)) u.penugasan.forEach(p => { if (p.jenjang === oldNama) p.jenjang = j.nama; });
        if (Array.isArray(u.kelas_ajar)) u.kelas_ajar.forEach(p => { if (p.jenjang === oldNama) p.jenjang = j.nama; });
      });
    }
    J.syncLegacyMataPelajaran(data);
    db.write(data);
    return ok(res, j, 'Jenjang diperbarui.');
  },

  jenjangHapus: (req, res) => {
    const data = db.read();
    const j = (data.jenjang || []).find(x => x.id === Number(req.params.id));
    if (!j) return fail(res, 'Jenjang tidak ditemukan.', 404);
    const cabangId = req.query.cabang_id ? Number(req.query.cabang_id) : (req.body && req.body.cabang_id ? Number(req.body.cabang_id) : null);

    // Jika menghapus pada 1 cabang spesifik: hanya lepas cabang tersebut (cabang lain tetap aman!)
    if (cabangId) {
      const dipakaiDiCabang = (data.users || []).some(u =>
        Number(u.cabang_id) === cabangId &&
        (u.jenjang === j.nama || (Array.isArray(u.penugasan) && u.penugasan.some(p => p.jenjang === j.nama)))
      );
      if (dipakaiDiCabang) return fail(res, `Jenjang ${j.nama} masih digunakan oleh tentor atau siswa pada cabang ini.`);

      const curIds = Array.isArray(j.cabang_ids) ? j.cabang_ids.map(Number) : J.allCabangIds(data);
      const nextIds = curIds.filter(cid => cid !== cabangId);
      if (nextIds.length > 0) {
        j.cabang_ids = nextIds;
        db.write(data);
        return ok(res, j, `Jenjang ${j.nama} dihapus dari cabang ini.`);
      }
      // Jika tidak ada lagi cabang yang memakai, lanjut hapus global
    }

    const dipakai = (data.users || []).some(u => u.jenjang === j.nama || (Array.isArray(u.penugasan) && u.penugasan.some(p => p.jenjang === j.nama)))
      || (data.bab || []).some(b => b.jenjang === j.nama)
      || (data.kuis || []).some(k => k.jenjang === j.nama);
    if (dipakai) return fail(res, `Jenjang ${j.nama} masih terkait dengan akun, bab, atau kuis aktif.`);
    data.jenjang = data.jenjang.filter(x => x.id !== j.id);
    Object.keys(data.mapel_kelas || {}).forEach(k => {
      if (k.startsWith(`${j.nama}|`)) delete data.mapel_kelas[k];
    });
    delete (data.mata_pelajaran || {})[j.nama];
    db.write(data);
    return ok(res, { id: j.id }, `Jenjang ${j.nama} dihapus.`);
  },

  kelasTambah: (req, res) => {
    const data = db.read();
    const j = (data.jenjang || []).find(x => x.id === Number(req.params.id));
    if (!j) return fail(res, 'Jenjang tidak ditemukan.', 404);
    if (j.has_kelas === false) return fail(res, `Jenjang ${j.nama} tidak menggunakan pembagian kelas.`);
    const b = req.body || {};
    const nama = String(b.nama || '').trim();
    const cabangId = b.cabang_id ? Number(b.cabang_id) : null;
    if (!nama) return fail(res, 'Nama kelas wajib diisi.');
    j.kelas_items = Array.isArray(j.kelas_items) ? j.kelas_items : [];
    const existing = j.kelas_items.find(k => k.nama.toLowerCase() === nama.toLowerCase());
    if (existing) {
      if (cabangId) {
        const curIds = Array.isArray(existing.cabang_ids) ? existing.cabang_ids.map(Number) : J.allCabangIds(data);
        if (curIds.includes(cabangId)) return fail(res, 'Kelas sudah ada pada cabang ini.');
        curIds.push(cabangId);
        existing.cabang_ids = curIds;
        db.write(data);
        return ok(res, existing, 'Kelas diaktifkan pada cabang ini.', 201);
      }
      const allIds = J.allCabangIds(data);
      const curIds = Array.isArray(existing.cabang_ids) ? existing.cabang_ids.map(Number) : allIds;
      if (allIds.every(id => curIds.includes(id))) return fail(res, 'Kelas sudah ada pada jenjang ini.');
      existing.cabang_ids = allIds;
      db.write(data);
      return ok(res, existing, 'Kelas diaktifkan di semua cabang.', 201);
    }
    const item = { nama, cabang_ids: cabangId ? [cabangId] : J.allCabangIds(data) };
    j.kelas_items.push(item);
    data.mapel_kelas = data.mapel_kelas || {};
    const key = J.mapelKey(j.nama, nama);
    if (!data.mapel_kelas[key]) data.mapel_kelas[key] = [];
    db.write(data);
    return ok(res, item, 'Kelas ditambahkan.', 201);
  },

  kelasUbah: (req, res) => {
    const data = db.read();
    const j = (data.jenjang || []).find(x => x.id === Number(req.params.id));
    if (!j) return fail(res, 'Jenjang tidak ditemukan.', 404);
    const b = req.body || {};
    const oldNama = String(b.old_nama || '').trim();
    const nama = String(b.nama || oldNama).trim();
    if (!nama) return fail(res, 'Nama kelas wajib diisi.');
    const idx = (j.kelas_items || []).findIndex(k => k.nama === oldNama);
    if (idx < 0) return fail(res, 'Kelas tidak ditemukan.', 404);
    if (nama !== oldNama && j.kelas_items.some(k => k.nama.toLowerCase() === nama.toLowerCase())) return fail(res, 'Nama kelas sudah ada.');
    j.kelas_items[idx].nama = nama;

    if (nama !== oldNama) {
      const oldKey = J.mapelKey(j.nama, oldNama);
      const newKey = J.mapelKey(j.nama, nama);
      if (data.mapel_kelas && data.mapel_kelas[oldKey]) {
        data.mapel_kelas[newKey] = data.mapel_kelas[oldKey];
        delete data.mapel_kelas[oldKey];
      }
      ['bab', 'modul', 'bank_soal', 'kuis'].forEach(col => {
        (data[col] || []).forEach(r => { if (r.jenjang === j.nama && r.kelas === oldNama) r.kelas = nama; });
      });
      (data.users || []).forEach(u => {
        if (u.role === 'siswa' && u.jenjang === j.nama && A.kelasSiswa(u, data).kelas === oldNama) {
          u.kelas = J.labelKelas(j.nama, nama, data);
          u.kelas_nama = nama;
        }
        if (Array.isArray(u.penugasan)) u.penugasan.forEach(p => { if (p.jenjang === j.nama && p.kelas === oldNama) p.kelas = nama; });
        if (Array.isArray(u.kelas_ajar)) u.kelas_ajar.forEach(p => { if (p.jenjang === j.nama && p.kelas === oldNama) p.kelas = nama; });
      });
    }
    db.write(data);
    return ok(res, j.kelas_items[idx], 'Kelas diperbarui.');
  },

  kelasHapus: (req, res) => {
    const data = db.read();
    const j = (data.jenjang || []).find(x => x.id === Number(req.params.id));
    if (!j) return fail(res, 'Jenjang tidak ditemukan.', 404);
    const nama = String((req.body && req.body.nama) || req.query.nama || '').trim();
    const cabangId = req.query.cabang_id ? Number(req.query.cabang_id) : (req.body && req.body.cabang_id ? Number(req.body.cabang_id) : null);
    const kItem = (j.kelas_items || []).find(k => k.nama === nama);
    if (!kItem) return fail(res, 'Kelas tidak ditemukan.', 404);

    if (cabangId) {
      const dipakaiDiCabang = (data.users || []).some(u =>
        Number(u.cabang_id) === cabangId &&
        ((u.role === 'siswa' && u.jenjang === j.nama && A.kelasSiswa(u, data).kelas === nama)
          || (Array.isArray(u.penugasan) && u.penugasan.some(p => p.jenjang === j.nama && p.kelas === nama)))
      );
      if (dipakaiDiCabang) return fail(res, `${nama} masih digunakan oleh tentor atau siswa pada cabang ini.`);

      const curIds = Array.isArray(kItem.cabang_ids) ? kItem.cabang_ids.map(Number) : J.allCabangIds(data);
      const nextIds = curIds.filter(cid => cid !== cabangId);
      if (nextIds.length > 0) {
        kItem.cabang_ids = nextIds;
        db.write(data);
        return ok(res, { nama }, `${nama} dihapus dari cabang ini.`);
      }
    }

    const dipakai = (data.users || []).some(u => (u.role === 'siswa' && u.jenjang === j.nama && A.kelasSiswa(u, data).kelas === nama)
      || (Array.isArray(u.penugasan) && u.penugasan.some(p => p.jenjang === j.nama && p.kelas === nama)))
      || (data.bab || []).some(b => b.jenjang === j.nama && b.kelas === nama)
      || (data.kuis || []).some(k => k.jenjang === j.nama && k.kelas === nama);
    if (dipakai) return fail(res, `${nama} masih digunakan oleh siswa, tentor, bab, atau kuis.`);
    j.kelas_items = (j.kelas_items || []).filter(k => k.nama !== nama);
    if (data.mapel_kelas) delete data.mapel_kelas[J.mapelKey(j.nama, nama)];
    J.syncLegacyMataPelajaran(data);
    db.write(data);
    return ok(res, { nama }, `${nama} dihapus.`);
  },

  // =========================================================================
  // PENGATURAN DATA 3: MATA PELAJARAN PER KELAS (Mendukung Scope Per-Cabang)
  // =========================================================================
  mapelTambah: (req, res) => {
    const data = db.read();
    const b = req.body || {};
    const jenjang = String(b.jenjang || '').trim();
    const cabangId = b.cabang_id ? Number(b.cabang_id) : null;
    const jObj = J.findJenjang(data, jenjang);
    if (!jObj) return fail(res, 'Jenjang tidak ditemukan.');
    const kelas = jObj.has_kelas ? String(b.kelas || '').trim() : null;
    if (jObj.has_kelas && !J.kelasValid(jenjang, kelas, data)) return fail(res, 'Pilih kelas yang valid.');
    const nama = String(b.nama || '').trim();
    if (!nama) return fail(res, 'Nama mata pelajaran wajib diisi.');

    data.mapel_kelas = data.mapel_kelas || {};
    const key = J.mapelKey(jenjang, kelas);
    const current = J.getMapelItemsUntukKelas(data, jenjang, kelas);
    const existing = current.find(m => m.nama.toLowerCase() === nama.toLowerCase());
    if (existing) {
      if (cabangId) {
        const curIds = Array.isArray(existing.cabang_ids) ? existing.cabang_ids.map(Number) : J.allCabangIds(data);
        if (curIds.includes(cabangId)) return fail(res, `Mata pelajaran '${nama}' sudah ada pada cabang ini.`);
        curIds.push(cabangId);
        existing.cabang_ids = curIds;
        data.mapel_kelas[key] = current;
        db.write(data);
        return ok(res, current, 'Mata pelajaran diaktifkan pada cabang ini.', 201);
      }
      const allIds = J.allCabangIds(data);
      const curIds = Array.isArray(existing.cabang_ids) ? existing.cabang_ids.map(Number) : allIds;
      if (allIds.every(id => curIds.includes(id))) return fail(res, `Mata pelajaran '${nama}' sudah ada pada ${kelas || jenjang}.`);
      existing.cabang_ids = allIds;
      data.mapel_kelas[key] = current;
      db.write(data);
      return ok(res, current, 'Mata pelajaran diaktifkan di semua cabang.', 201);
    }
    const item = {
      nama,
      kode: String(b.kode || '').trim() || nama.slice(0, 4).toUpperCase(),
      kkm: Number(b.kkm) > 0 && Number(b.kkm) <= 100 ? Number(b.kkm) : 70,
      cabang_ids: cabangId ? [cabangId] : J.allCabangIds(data)
    };
    current.push(item);
    data.mapel_kelas[key] = current;
    J.syncLegacyMataPelajaran(data);
    db.write(data);
    return ok(res, current, 'Mata pelajaran ditambahkan.', 201);
  },

  mapelUbah: (req, res) => {
    const data = db.read();
    const b = req.body || {};
    const jenjang = String(b.jenjang || '').trim();
    const jObj = J.findJenjang(data, jenjang);
    if (!jObj) return fail(res, 'Jenjang tidak ditemukan.');
    const kelas = jObj.has_kelas ? String(b.kelas || '').trim() : null;
    const oldNama = String(b.old_nama || '').trim();
    const nama = String(b.nama || oldNama).trim();
    if (!nama) return fail(res, 'Nama mata pelajaran wajib diisi.');

    data.mapel_kelas = data.mapel_kelas || {};
    const key = J.mapelKey(jenjang, kelas);
    const current = J.getMapelItemsUntukKelas(data, jenjang, kelas);
    const idx = current.findIndex(m => m.nama === oldNama);
    if (idx < 0) return fail(res, 'Mata pelajaran tidak ditemukan.', 404);
    if (nama !== oldNama && current.some(m => m.nama.toLowerCase() === nama.toLowerCase())) {
      return fail(res, `Mata pelajaran '${nama}' sudah ada pada ${kelas || jenjang}.`);
    }

    current[idx] = Object.assign({}, current[idx], {
      nama,
      kode: b.kode !== undefined ? String(b.kode).trim() : current[idx].kode,
      kkm: b.kkm !== undefined && Number(b.kkm) > 0 ? Number(b.kkm) : (current[idx].kkm || 70)
    });
    data.mapel_kelas[key] = current;

    if (nama !== oldNama) {
      const matchScope = r => r.jenjang === jenjang && (!jObj.has_kelas || !r.kelas || r.kelas === kelas);
      ['bab', 'modul', 'bank_soal'].forEach(col => {
        (data[col] || []).forEach(r => { if (matchScope(r) && r.mapel === oldNama) r.mapel = nama; });
      });
      (data.kuis || []).forEach(k => {
        if (!matchScope(k)) return;
        if (Array.isArray(k.mapels)) k.mapels = k.mapels.map(m => (m === oldNama ? nama : m));
        if (k.mapel === oldNama) k.mapel = nama;
      });
      (data.users || []).forEach(u => {
        if (Array.isArray(u.penugasan)) {
          u.penugasan.forEach(p => {
            if (p.jenjang === jenjang && (!jObj.has_kelas || p.kelas === kelas)) {
              p.mapel = (p.mapel || []).map(m => (m === oldNama ? nama : m));
            }
          });
        }
      });
    }
    J.syncLegacyMataPelajaran(data);
    db.write(data);
    return ok(res, current, 'Mata pelajaran diperbarui.');
  },

  mapelHapus: (req, res) => {
    const data = db.read();
    const b = Object.assign({}, req.query, req.body || {});
    const jenjang = String(b.jenjang || '').trim();
    const cabangId = b.cabang_id ? Number(b.cabang_id) : null;
    const jObj = J.findJenjang(data, jenjang);
    if (!jObj) return fail(res, 'Jenjang tidak ditemukan.');
    const kelas = jObj.has_kelas ? String(b.kelas || '').trim() : null;
    const nama = String(b.nama || '').trim();

    data.mapel_kelas = data.mapel_kelas || {};
    const key = J.mapelKey(jenjang, kelas);
    const current = J.getMapelItemsUntukKelas(data, jenjang, kelas);
    const mItem = current.find(m => m.nama === nama);
    if (!mItem) return fail(res, 'Mata pelajaran tidak ditemukan.', 404);

    if (cabangId) {
      const curIds = Array.isArray(mItem.cabang_ids) ? mItem.cabang_ids.map(Number) : J.allCabangIds(data);
      const nextIds = curIds.filter(cid => cid !== cabangId);
      // Lepas mapel hanya dari tentor pada cabang tersebut
      (data.users || []).forEach(u => {
        if (Number(u.cabang_id) === cabangId && Array.isArray(u.penugasan)) {
          u.penugasan.forEach(p => {
            if (p.jenjang === jenjang && (!jObj.has_kelas || p.kelas === kelas)) {
              p.mapel = (p.mapel || []).filter(m => m !== nama);
            }
          });
        }
      });
      if (nextIds.length > 0) {
        mItem.cabang_ids = nextIds;
        data.mapel_kelas[key] = current;
        db.write(data);
        return ok(res, current, `Mata pelajaran '${nama}' dihapus dari cabang ini.`);
      }
    }

    const matchScope = r => r.jenjang === jenjang && (!jObj.has_kelas || !r.kelas || r.kelas === kelas);
    const dipakai = (data.bab || []).some(r => matchScope(r) && r.mapel === nama)
      || (data.modul || []).some(r => matchScope(r) && r.mapel === nama)
      || (data.kuis || []).some(k => matchScope(k) && (k.mapel === nama || (Array.isArray(k.mapels) && k.mapels.includes(nama))));
    if (dipakai) return fail(res, `'${nama}' masih memiliki bab, modul, atau kuis aktif pada ${kelas || jenjang}.`);

    data.mapel_kelas[key] = current.filter(m => m.nama !== nama);
    (data.users || []).forEach(u => {
      if (Array.isArray(u.penugasan)) {
        u.penugasan.forEach(p => {
          if (p.jenjang === jenjang && (!jObj.has_kelas || p.kelas === kelas)) {
            p.mapel = (p.mapel || []).filter(m => m !== nama);
          }
        });
      }
    });
    J.syncLegacyMataPelajaran(data);
    db.write(data);
    return ok(res, data.mapel_kelas[key], 'Mata pelajaran dihapus.');
  },

  // =========================================================================
  // PENGATURAN DATA 4: MASTER SESI DINAMIS (HARI -> SESI + Cleanup Slot Orphan)
  // =========================================================================
  sesiTambah: (req, res) => {
    const data = db.read();
    const b = req.body || {};
    const nama = String(b.nama || '').trim();
    const mulai = String(b.mulai || '').trim().replace(':', '.');
    const selesai = String(b.selesai || '').trim().replace(':', '.');
    const hari = Array.from(new Set((Array.isArray(b.hari) ? b.hari : []).filter(h => J.HARI.includes(h))));
    if (!nama) return fail(res, 'Nama sesi wajib diisi.');
    if (!mulai || !selesai) return fail(res, 'Waktu mulai dan selesai wajib diisi.');
    if (!hari.length) return fail(res, 'Pilih minimal satu hari aktif untuk sesi ini.');

    data.sesi = Array.isArray(data.sesi) && data.sesi.length ? data.sesi : J.DEFAULT_SESI.slice();
    const item = {
      id: nextId(data.sesi),
      nama,
      mulai,
      selesai,
      hari,
      is_active: true
    };
    data.sesi.push(item);
    db.write(data);
    return ok(res, item, 'Sesi ditambahkan.', 201);
  },

  sesiUbah: (req, res) => {
    const data = db.read();
    data.sesi = Array.isArray(data.sesi) && data.sesi.length ? data.sesi : J.DEFAULT_SESI.slice();
    const s = data.sesi.find(x => Number(x.id) === Number(req.params.id));
    if (!s) return fail(res, 'Sesi tidak ditemukan.', 404);
    const b = req.body || {};
    if (b.nama !== undefined) {
      const nama = String(b.nama).trim();
      if (!nama) return fail(res, 'Nama sesi wajib diisi.');
      s.nama = nama;
    }
    if (b.mulai !== undefined) s.mulai = String(b.mulai).trim().replace(':', '.');
    if (b.selesai !== undefined) s.selesai = String(b.selesai).trim().replace(':', '.');
    if (Array.isArray(b.hari)) {
      const hari = Array.from(new Set(b.hari.filter(h => J.HARI.includes(h))));
      if (!hari.length) return fail(res, 'Sesi wajib aktif minimal pada satu hari.');
      s.hari = hari;
    }
    // Bersihkan slot tentor/siswa yang tidak lagi valid setelah hari diubah
    cleanupInvalidSlots(data);
    db.write(data);
    return ok(res, s, 'Sesi diperbarui.');
  },

  sesiHapus: (req, res) => {
    const data = db.read();
    data.sesi = Array.isArray(data.sesi) && data.sesi.length ? data.sesi : J.DEFAULT_SESI.slice();
    const id = Number(req.params.id);
    const hariOnly = req.query.hari ? String(req.query.hari) : null;
    const s = data.sesi.find(x => Number(x.id) === id);
    if (!s) return fail(res, 'Sesi tidak ditemukan.', 404);

    if (hariOnly && Array.isArray(s.hari) && s.hari.includes(hariOnly) && s.hari.length > 1) {
      s.hari = s.hari.filter(h => h !== hariOnly);
      cleanupInvalidSlots(data);
      db.write(data);
      return ok(res, s, `Sesi dilepas dari hari ${hariOnly}.`);
    }

    data.sesi = data.sesi.filter(x => Number(x.id) !== id);
    cleanupInvalidSlots(data);
    db.write(data);
    return ok(res, { id }, 'Sesi dihapus.');
  },

  // =========================================================================
  // PENGATURAN TENTOR
  // =========================================================================
  tentorList: (req, res) => {
    const data = db.read();
    const q = String(req.query.q || '').toLowerCase();
    let rows = (data.users || []).filter(u => u.role === 'tentor');
    if (req.query.cabang_id) rows = rows.filter(u => u.cabang_id === Number(req.query.cabang_id));
    if (q) rows = rows.filter(u => `${u.nama_lengkap} ${u.username}`.toLowerCase().includes(q));
    return ok(res, rows.map(u => serialTentor(data, u)));
  },

  tentorTambah: (req, res) => {
    const data = db.read();
    const b = req.body || {};
    const akun = cekAkun(data, b);
    const v = validasiTentor(data, b);
    const errors = akun.e.concat(v.e);
    let password = b.password ? String(b.password) : '';
    if (password && !passwordKuat(password)) errors.push('Kata sandi minimal 8 karakter alfanumerik.');
    if (errors.length) return fail(res, errors.join(' '));

    const generated = !password;
    if (generated) password = generatePassword();
    const js = Array.from(new Set(v.penugasan.map(p => p.jenjang)));
    const seq = data.users.filter(u => u.role === 'tentor').length + 1;
    const user = {
      id: nextId(data.users),
      username: akun.username,
      password_hash: db.hashPassword(password),
      nama_lengkap: akun.nama,
      email: String(b.email || '').trim(),
      no_kontak: String(b.no_kontak || '').trim(),
      no_kontak_ortu: null,
      kelas: `Tentor ${js.join(' & ')}`,
      jenjang: js.length === 1 ? js[0] : 'Semua',
      nis: `T-${String(seq).padStart(3, '0')}`,
      role: 'tentor',
      is_active: true,
      cabang_id: v.cab.id,
      penugasan: v.penugasan,
      kelas_ajar: v.penugasan.map(p => ({ jenjang: p.jenjang, kelas: p.kelas })),
      mapel_ajar: Array.from(new Set(v.penugasan.reduce((acc, p) => acc.concat(p.mapel), []))),
      jadwal_ajar: v.jadwalAjar,
      sesi_ajar: v.sesiAjar
    };
    data.users.push(user);
    db.write(data);
    return ok(res, { tentor: serialTentor(data, user), password_awal: generated ? password : null }, 'Tentor ditambahkan.', 201);
  },

  tentorUbah: (req, res) => {
    const data = db.read();
    const u = (data.users || []).find(x => x.id === Number(req.params.id) && x.role === 'tentor');
    if (!u) return fail(res, 'Tentor tidak ditemukan.', 404);

    // Quick toggle is_active saja
    if (req.body && Object.keys(req.body).length === 1 && req.body.is_active !== undefined) {
      u.is_active = req.body.is_active === true || req.body.is_active === 'true';
      db.write(data);
      return ok(res, serialTentor(data, u), 'Status tentor diperbarui.');
    }

    const cur = serialTentor(data, u);
    const b = Object.assign({}, cur, req.body || {});
    const akun = cekAkun(data, b, u.id);
    const v = validasiTentor(data, b);
    const errors = akun.e.concat(v.e);
    if (errors.length) return fail(res, errors.join(' '));

    const js = Array.from(new Set(v.penugasan.map(p => p.jenjang)));
    Object.assign(u, {
      username: akun.username,
      nama_lengkap: akun.nama,
      email: String(b.email || '').trim(),
      no_kontak: String(b.no_kontak || '').trim(),
      kelas: `Tentor ${js.join(' & ')}`,
      jenjang: js.length === 1 ? js[0] : 'Semua',
      cabang_id: v.cab.id,
      penugasan: v.penugasan,
      kelas_ajar: v.penugasan.map(p => ({ jenjang: p.jenjang, kelas: p.kelas })),
      mapel_ajar: Array.from(new Set(v.penugasan.reduce((acc, p) => acc.concat(p.mapel), []))),
      jadwal_ajar: v.jadwalAjar,
      sesi_ajar: v.sesiAjar
    });
    if (req.body && req.body.is_active !== undefined) {
      u.is_active = req.body.is_active === true || req.body.is_active === 'true';
    }
    if (req.body && req.body.password && String(req.body.password).trim()) {
      const pw = String(req.body.password).trim();
      if (!passwordKuat(pw)) return fail(res, 'Kata sandi baru minimal 8 karakter alfanumerik.');
      u.password_hash = db.hashPassword(pw);
      delete u.password;
    }
    db.write(data);
    return ok(res, serialTentor(data, u), 'Data tentor disimpan.');
  },

  // =========================================================================
  // PENGATURAN SISWA
  // =========================================================================
  siswaList: (req, res) => {
    const data = db.read();
    const q = String(req.query.q || '').toLowerCase();
    let rows = (data.users || []).filter(u => u.role === 'siswa');
    if (req.query.cabang_id) rows = rows.filter(u => u.cabang_id === Number(req.query.cabang_id));
    if (req.query.jenjang) rows = rows.filter(u => u.jenjang === req.query.jenjang);
    if (q) rows = rows.filter(u => `${u.nama_lengkap} ${u.username} ${u.nis || ''}`.toLowerCase().includes(q));
    return ok(res, rows.map(u => serialSiswa(data, u)));
  },

  siswaTambah: (req, res) => {
    const data = db.read();
    const b = req.body || {};
    const akun = cekAkun(data, b);
    const v = validasiSiswa(data, b);
    const errors = akun.e.concat(v.e);
    let password = b.password ? String(b.password) : '';
    if (password && !passwordKuat(password)) errors.push('Kata sandi minimal 8 karakter alfanumerik.');
    if (errors.length) return fail(res, errors.join(' '));

    const generated = !password;
    if (generated) password = generatePassword();
    const seq = data.users.filter(u => u.role === 'siswa' && u.jenjang === v.jenjang).length + 1;
    const user = {
      id: nextId(data.users),
      username: akun.username,
      password_hash: db.hashPassword(password),
      nama_lengkap: akun.nama,
      email: String(b.email || '').trim(),
      no_kontak: String(b.no_kontak || '').trim(),
      no_kontak_ortu: String(b.no_kontak_ortu || '').trim() || null,
      kelas: J.labelKelas(v.jenjang, v.kelas, data),
      kelas_nama: v.kelas || null,
      jenjang: v.jenjang,
      nis: `${new Date().getFullYear()}-${v.jenjang.toUpperCase()}-${String(seq).padStart(4, '0')}`,
      role: 'siswa',
      is_active: true,
      cabang_id: v.cab.id,
      jadwal: v.jadwal
    };
    if (v.jObj && v.jObj.has_kelas) user.semester = Number(b.semester) === 2 ? 2 : 1;
    data.users.push(user);
    db.write(data);
    return ok(res, { siswa: serialSiswa(data, user), password_awal: generated ? password : null }, 'Siswa ditambahkan.', 201);
  },

  siswaUbah: (req, res) => {
    const data = db.read();
    const u = (data.users || []).find(x => x.id === Number(req.params.id) && x.role === 'siswa');
    if (!u) return fail(res, 'Siswa tidak ditemukan.', 404);
    const ks = A.kelasSiswa(u, data);
    const b = Object.assign({}, u, req.body || {});
    b.jenjang = (req.body && req.body.jenjang !== undefined) ? req.body.jenjang : ks.jenjang;
    b.kelas = (req.body && req.body.kelas !== undefined) ? req.body.kelas : ks.kelas;

    const akun = cekAkun(data, b, u.id);
    const v = validasiSiswa(data, b);
    const errors = akun.e.concat(v.e);
    if (errors.length) return fail(res, errors.join(' '));

    Object.assign(u, {
      username: akun.username,
      nama_lengkap: akun.nama,
      email: String(b.email || '').trim(),
      no_kontak: String(b.no_kontak || '').trim(),
      no_kontak_ortu: String(b.no_kontak_ortu || '').trim() || null,
      kelas: J.labelKelas(v.jenjang, v.kelas, data),
      kelas_nama: v.kelas || null,
      jenjang: v.jenjang,
      cabang_id: v.cab.id,
      jadwal: v.jadwal
    });
    if (!v.jObj || !v.jObj.has_kelas) delete u.semester;
    else u.semester = Number(b.semester) === 2 ? 2 : 1;
    if (req.body && req.body.is_active !== undefined) {
      u.is_active = req.body.is_active === true || req.body.is_active === 'true';
    }
    if (req.body && req.body.password && String(req.body.password).trim()) {
      const pw = String(req.body.password).trim();
      if (!passwordKuat(pw)) return fail(res, 'Kata sandi baru minimal 8 karakter alfanumerik.');
      u.password_hash = db.hashPassword(pw);
      delete u.password;
    }
    db.write(data);
    return ok(res, serialSiswa(data, u), 'Data siswa disimpan.');
  },

  resetPassword: (req, res) => {
    const data = db.read();
    const u = (data.users || []).find(x => x.id === Number(req.params.id) && (x.role === 'tentor' || x.role === 'siswa'));
    if (!u) return fail(res, 'Akun tidak ditemukan.', 404);
    let password = (req.body && req.body.password) ? String(req.body.password) : '';
    if (password && !passwordKuat(password)) return fail(res, 'Kata sandi minimal 8 karakter alfanumerik.');
    const generated = !password;
    if (generated) password = generatePassword();
    db.setPassword(u.id, password);
    return ok(res, { username: u.username, password_baru: generated ? password : null }, 'Kata sandi direset.');
  },

  hapusAkun: (req, res) => {
    const data = db.read();
    const id = Number(req.params.id);
    const idx = (data.users || []).findIndex(x => x.id === id && (x.role === 'tentor' || x.role === 'siswa'));
    if (idx < 0) return fail(res, 'Akun tidak ditemukan.', 404);
    const removed = data.users.splice(idx, 1)[0];
    if (removed.role === 'siswa') {
      data.pengerjaan = (data.pengerjaan || []).filter(p => p.user_id !== id);
    }
    db.write(data);
    return ok(res, { id }, `${removed.nama_lengkap || removed.username} dihapus.`);
  }
};

module.exports = admin;
