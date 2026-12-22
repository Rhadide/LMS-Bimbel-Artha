// ==============================================================================
// HELPER HAK AKSES & PENEMPATAN PER KELAS (backend/config/akses.js)
// Mendukung pohon penugasan tentor per kelas (mis. Kelas 10: Fisika & Kimia,
// Kelas 11: Matematika & Fisika) serta pemisahan murid binaan per kelas.
// ==============================================================================

const J = require('./jadwal');

function kelasDariLabel(label) {
  if (!label) return null;
  const s = String(label).trim();
  if (s.includes('·')) {
    return s.split('·').slice(1).join('·').trim() || null;
  }
  const m = /Kelas\s+(.+)$/i.exec(s);
  return m ? `Kelas ${m[1].trim()}` : null;
}

function kelasSiswa(user, data = null) {
  const j = data ? J.findJenjang(data, user.jenjang) : null;
  const noKelas = j ? !j.has_kelas : (user.jenjang === 'SNBT');
  return {
    jenjang: user.jenjang,
    kelas: noKelas ? null : (user.kelas_nama || kelasDariLabel(user.kelas))
  };
}

// Normalisasi pohon penugasan tentor: [{ jenjang, kelas, mapel: [...] }]
function penugasanTentor(user) {
  if (!user) return null;
  if (Array.isArray(user.penugasan) && user.penugasan.length) {
    return user.penugasan;
  }
  if (Array.isArray(user.kelas_ajar) && user.kelas_ajar.length) {
    const mapels = Array.isArray(user.mapel_ajar) ? user.mapel_ajar : [];
    return user.kelas_ajar.map(k => ({
      jenjang: k.jenjang,
      kelas: k.jenjang === 'SNBT' ? null : (k.kelas || null),
      mapel: mapels.slice()
    }));
  }
  return null;
}

function kelasAjar(user) {
  const p = penugasanTentor(user);
  if (!p) return null;
  return p.map(x => ({ jenjang: x.jenjang, kelas: x.kelas || null }));
}

function jenjangDiajar(user, data = null) {
  const all = J.getJenjangNames(data);
  const p = penugasanTentor(user);
  if (!p) {
    if (user && user.jenjang && user.jenjang !== 'Semua' && all.includes(user.jenjang)) return [user.jenjang];
    return all;
  }
  const found = all.filter(j => p.some(k => k.jenjang === j));
  // Sertakan jenjang baru yang mungkin tidak ada di urutan default
  p.forEach(k => { if (k.jenjang && !found.includes(k.jenjang)) found.push(k.jenjang); });
  return found;
}

function tentorCanJenjang(user, jenjang, data = null) {
  if (!user || user.role !== 'tentor') return false;
  return jenjangDiajar(user, data).includes(jenjang);
}

function tentorCanKelas(user, jenjang, kelas, data = null) {
  if (!user || user.role !== 'tentor') return false;
  const p = penugasanTentor(user);
  if (!p) return true;
  const jObj = data ? J.findJenjang(data, jenjang) : null;
  const noKelas = jObj ? !jObj.has_kelas : (jenjang === 'SNBT');
  if (noKelas) return p.some(k => k.jenjang === jenjang);
  if (!kelas) return p.some(k => k.jenjang === jenjang);
  return p.some(k => k.jenjang === jenjang && k.kelas === kelas);
}

function kelasDiajarPadaJenjang(user, jenjang, data = null) {
  const p = penugasanTentor(user);
  if (!p) return J.getKelasNames(data, jenjang);
  return p.filter(k => k.jenjang === jenjang && k.kelas).map(k => k.kelas);
}

// Daftar mata pelajaran yang diampu tentor pada (jenjang, kelas) tertentu
function mapelTentorPadaKelas(user, jenjang, kelas = null, data = null) {
  const p = penugasanTentor(user);
  if (!p) return J.getMapelNamesUntukKelas(data, jenjang, kelas);
  const jObj = data ? J.findJenjang(data, jenjang) : null;
  const noKelas = jObj ? !jObj.has_kelas : (jenjang === 'SNBT');
  if (noKelas) {
    const node = p.find(k => k.jenjang === jenjang);
    return (node && Array.isArray(node.mapel) && node.mapel.length)
      ? node.mapel.slice()
      : J.getMapelNamesUntukKelas(data, jenjang, null);
  }
  if (kelas && kelas !== 'Semua') {
    const node = p.find(k => k.jenjang === jenjang && k.kelas === kelas);
    return node ? (node.mapel || []).slice() : [];
  }
  const set = new Set();
  p.filter(k => k.jenjang === jenjang).forEach(k => (k.mapel || []).forEach(m => set.add(m)));
  return Array.from(set);
}

function tentorCanMapel(user, jenjang, mapels, kelas = null, data = null) {
  const jObj = data ? J.findJenjang(data, jenjang) : null;
  const noKelas = jObj ? !jObj.has_kelas : (jenjang === 'SNBT');
  if (noKelas) return true;
  const p = penugasanTentor(user);
  if (!p) return true;
  const arr = (Array.isArray(mapels) ? mapels : String(mapels || '').split(',')).map(s => String(s).trim()).filter(Boolean);
  if (!arr.length) return true;
  const allowed = mapelTentorPadaKelas(user, jenjang, kelas, data);
  return arr.every(m => allowed.includes(m));
}

function tentorPunyaMapel(user, jenjang, mapels, kelas = null, data = null) {
  const jObj = data ? J.findJenjang(data, jenjang) : null;
  const noKelas = jObj ? !jObj.has_kelas : (jenjang === 'SNBT');
  if (noKelas) return true;
  const p = penugasanTentor(user);
  if (!p) return true;
  const arr = (Array.isArray(mapels) ? mapels : String(mapels || '').split(',')).map(s => String(s).trim()).filter(Boolean);
  const allowed = mapelTentorPadaKelas(user, jenjang, kelas, data);
  return arr.some(m => allowed.includes(m));
}

function slotSiswa(u) {
  return Array.isArray(u && u.jadwal) ? u.jadwal : [];
}

function slotTentor(t) {
  return Array.isArray(t && t.jadwal_ajar) ? t.jadwal_ajar : [];
}

// Apakah jadwal siswa beririsan dengan sesi mengajar tentor (mematuhi pilihan tentor_id bila ada)
function jadwalBeririsan(siswa, tentor) {
  const sSlots = slotSiswa(siswa);
  const tSlots = slotTentor(tentor);
  const matchSlot = ss => {
    if (ss.tentor_id != null && Number(ss.tentor_id) !== Number(tentor.id)) return false;
    if (tSlots.length) {
      return tSlots.some(ts => ts.hari === ss.hari && Number(ts.sesi) === Number(ss.sesi));
    }
    if (Array.isArray(tentor.sesi_ajar) && tentor.sesi_ajar.length) {
      return tentor.sesi_ajar.map(Number).includes(Number(ss.sesi));
    }
    return true;
  };
  if (tSlots.length || (Array.isArray(tentor.sesi_ajar) && tentor.sesi_ajar.length)) {
    if (!sSlots.length) return false;
    return sSlots.some(matchSlot);
  }
  return true;
}

// Daftar murid binaan tentor, terpisah ketat per kelas bila kelasFilter diberikan
function siswaBimbingan(data, tentor, jenjang, kelasFilter = null) {
  const jObj = J.findJenjang(data, jenjang);
  const noKelas = jObj ? !jObj.has_kelas : (jenjang === 'SNBT');
  const allowedKelas = new Set(noKelas ? [] : kelasDiajarPadaJenjang(tentor, jenjang, data));

  return (data.users || []).filter(u => {
    if (u.role !== 'siswa' || u.is_active === false) return false;
    if (u.jenjang !== jenjang) return false;
    if (!noKelas) {
      const kl = u.kelas_nama || kelasDariLabel(u.kelas);
      if (penugasanTentor(tentor) && !allowedKelas.has(kl)) return false;
      if (kelasFilter && kelasFilter !== 'all' && kl !== kelasFilter) return false;
    }
    if (tentor.cabang_id != null && u.cabang_id !== tentor.cabang_id) return false;
    return jadwalBeririsan(u, tentor);
  });
}

function sesiBersama(siswa, tentor, data = null) {
  const tSlots = slotTentor(tentor);
  const ajar = Array.isArray(tentor.sesi_ajar) ? tentor.sesi_ajar.map(Number) : null;
  let matched = slotSiswa(siswa).filter(ss => ss.tentor_id == null || Number(ss.tentor_id) === Number(tentor.id));
  if (tSlots.length) {
    matched = matched.filter(ss => tSlots.some(ts => ts.hari === ss.hari && Number(ts.sesi) === Number(ss.sesi)));
  } else if (ajar && ajar.length) {
    matched = matched.filter(ss => ajar.includes(Number(ss.sesi)));
  }
  const ids = Array.from(new Set(matched.map(s => Number(s.sesi)))).sort((a, b) => a - b);
  return { ids, label: ids.map(id => J.namaSesi(id, data)).join(', ') };
}

module.exports = {
  kelasDariLabel, kelasSiswa, penugasanTentor, kelasAjar, jenjangDiajar,
  tentorCanJenjang, tentorCanKelas, kelasDiajarPadaJenjang,
  mapelTentorPadaKelas, tentorCanMapel, tentorPunyaMapel,
  slotSiswa, slotTentor, jadwalBeririsan, siswaBimbingan, sesiBersama
};
