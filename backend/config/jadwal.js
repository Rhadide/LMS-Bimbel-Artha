// ==============================================================================
// MASTER DATA & JADWAL DINAMIS BIMBEL ARTHA (backend/config/jadwal.js)
// Seluruh data cabang, jenjang, kelas, mata pelajaran per kelas, dan sesi
// dibaca secara dinamis dari db.json (dapat ditambah/diubah dari Master Admin).
// ==============================================================================

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const MAKS_SLOT_SISWA = 3;
const LABEL_SNBT = 'Persiapan SNBT 2027';

const DEFAULT_SESI = [
  { id: 1, nama: 'Sesi 1', mulai: '14.00', selesai: '15.30', kuota: 12, keterangan: 'Siang', hari: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] },
  { id: 2, nama: 'Sesi 2', mulai: '15.30', selesai: '17.00', kuota: 12, keterangan: 'Sore Awal', hari: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] },
  { id: 3, nama: 'Sesi 3', mulai: '17.00', selesai: '18.30', kuota: 12, keterangan: 'Sore Akhir', hari: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] },
  { id: 4, nama: 'Sesi 4', mulai: '19.00', selesai: '20.30', kuota: 12, keterangan: 'Malam', hari: ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'] },
  { id: 5, nama: 'Minggu 1', mulai: '17.00', selesai: '18.15', kuota: 12, keterangan: 'Akhir Pekan', hari: ['Minggu'] },
  { id: 6, nama: 'Minggu 2', mulai: '18.15', selesai: '19.30', kuota: 12, keterangan: 'Akhir Pekan', hari: ['Minggu'] }
];

function sortCabang(list) {
  return (Array.isArray(list) ? list : []).slice().sort((a, b) =>
    String(a && a.nama || '').localeCompare(String(b && b.nama || ''), 'id', { numeric: true, sensitivity: 'base' })
  );
}

function allCabangIds(data) {
  return ((data && data.cabang) || []).map(c => Number(c.id)).filter(Boolean);
}

function itemAktifDiCabang(item, cabangId) {
  if (!cabangId) return true;
  if (!item || !Array.isArray(item.cabang_ids)) return true;
  return item.cabang_ids.map(Number).includes(Number(cabangId));
}

function getSesiList(data) {
  const raw = (data && Array.isArray(data.sesi) && data.sesi.length) ? data.sesi : DEFAULT_SESI;
  return raw.slice().sort((a, b) => String(a.mulai || '').localeCompare(String(b.mulai || '')) || (a.id - b.id));
}

function sesiById(id, data = null) {
  const list = getSesiList(data);
  return list.find(s => Number(s.id) === Number(id)) || null;
}

function namaSesi(id, data = null) {
  const s = sesiById(id, data);
  return s ? s.nama : `Sesi ${id}`;
}

function labelSesi(id, data = null) {
  const s = sesiById(id, data);
  return s ? `${s.nama} (${s.mulai}–${s.selesai})` : `Sesi ${id}`;
}

function sesiUntukHari(data, hari) {
  if (!HARI.includes(hari)) return [];
  return getSesiList(data).filter(s => s.is_active !== false && Array.isArray(s.hari) && s.hari.includes(hari));
}

function sesiPerHariMap(data) {
  const map = {};
  HARI.forEach(h => {
    map[h] = sesiUntukHari(data, h).map(s => s.id);
  });
  return map;
}

function slotValid(hari, sesi, data = null) {
  if (!HARI.includes(hari)) return false;
  const list = sesiUntukHari(data, hari);
  return list.some(s => Number(s.id) === Number(sesi));
}

// ----------------------------------------------------------------- Jenjang & Kelas Dinamis
function getJenjangObjects(data) {
  const list = (data && Array.isArray(data.jenjang) && data.jenjang.length) ? data.jenjang : [
    { id: 1, nama: 'SMP', kode: 'smp', label: 'SMP', has_kelas: true, kelas_items: [{ nama: 'Kelas 7', keterangan: 'SMP Reguler' }, { nama: 'Kelas 8', keterangan: 'SMP Reguler' }, { nama: 'Kelas 9', keterangan: 'Persiapan Kelulusan' }] },
    { id: 2, nama: 'SMA', kode: 'sma', label: 'SMA', has_kelas: true, kelas_items: [{ nama: 'Kelas 10', keterangan: 'SMA Fase E' }, { nama: 'Kelas 11', keterangan: 'SMA Fase F' }, { nama: 'Kelas 12', keterangan: 'SMA & Persiapan Kampus' }] },
    { id: 3, nama: 'SNBT', kode: 'snbt', label: 'SNBT', has_kelas: false, kelas_items: [] }
  ];
  return list.map(j => {
    const isSnbt = j.has_kelas === false || String(j.nama).toUpperCase() === 'SNBT';
    let items = Array.isArray(j.kelas_items) ? j.kelas_items : null;
    if (!items) {
      if (isSnbt) items = [];
      else if (String(j.nama).toUpperCase() === 'SMP') items = ['Kelas 7', 'Kelas 8', 'Kelas 9'].map(n => ({ nama: n, keterangan: '' }));
      else if (String(j.nama).toUpperCase() === 'SMA') items = ['Kelas 10', 'Kelas 11', 'Kelas 12'].map(n => ({ nama: n, keterangan: '' }));
      else items = [];
    }
    return Object.assign({}, j, {
      has_kelas: !isSnbt && (j.has_kelas !== false),
      kelas_items: items
    });
  });
}

function getJenjangNames(data) {
  return getJenjangObjects(data).map(j => j.nama);
}

function findJenjang(data, nama) {
  return getJenjangObjects(data).find(j => String(j.nama).toLowerCase() === String(nama || '').toLowerCase()) || null;
}

function getKelasNames(data, jenjangNama) {
  const j = findJenjang(data, jenjangNama);
  if (!j || !j.has_kelas) return [];
  return (j.kelas_items || []).map(k => (typeof k === 'string' ? k : k.nama)).filter(Boolean);
}

function labelKelas(jenjang, kelas, data = null) {
  const j = findJenjang(data, jenjang);
  if ((j && !j.has_kelas) || String(jenjang).toUpperCase() === 'SNBT' || !kelas) {
    return (j && j.program_label) ? j.program_label : (String(jenjang).toUpperCase() === 'SNBT' ? LABEL_SNBT : String(jenjang));
  }
  return `${jenjang} · ${kelas}`;
}

function kelasValid(jenjang, kelas, data = null) {
  const j = findJenjang(data, jenjang);
  if (!j) return false;
  if (!j.has_kelas) return true;
  return getKelasNames(data, j.nama).includes(kelas);
}

function daftarKelas(data = null) {
  const out = [];
  getJenjangObjects(data).forEach(j => {
    if (!j.has_kelas) {
      out.push({ jenjang: j.nama, kelas: null, label: labelKelas(j.nama, null, data) });
    } else {
      getKelasNames(data, j.nama).forEach(k => {
        out.push({ jenjang: j.nama, kelas: k, label: labelKelas(j.nama, k, data) });
      });
    }
  });
  return out;
}

// ----------------------------------------------------------------- Mata Pelajaran Per Kelas
function mapelKey(jenjang, kelas) {
  const isSnbt = String(jenjang || '').toUpperCase() === 'SNBT' || !kelas;
  return `${jenjang}|${isSnbt ? '*' : kelas}`;
}

function getMapelItemsUntukKelas(data, jenjang, kelas) {
  const mk = (data && data.mapel_kelas) || {};
  const key = mapelKey(jenjang, kelas);
  if (Array.isArray(mk[key])) {
    return mk[key].map(item => (typeof item === 'string' ? { nama: item, kode: '', kkm: 70, deskripsi: '' } : item));
  }
  const fallback = ((data && data.mata_pelajaran) || {})[jenjang] || [];
  return fallback.map(nama => ({ nama, kode: '', kkm: 70, deskripsi: '' }));
}

function getMapelNamesUntukKelas(data, jenjang, kelas) {
  if (kelas && kelas !== 'Semua') {
    return getMapelItemsUntukKelas(data, jenjang, kelas).map(x => x.nama);
  }
  // Gabungan seluruh kelas pada jenjang tersebut
  const j = findJenjang(data, jenjang);
  if (!j || !j.has_kelas) {
    return getMapelItemsUntukKelas(data, jenjang, null).map(x => x.nama);
  }
  const set = new Set();
  getKelasNames(data, jenjang).forEach(kl => {
    getMapelItemsUntukKelas(data, jenjang, kl).forEach(x => set.add(x.nama));
  });
  if (!set.size) {
    (((data && data.mata_pelajaran) || {})[jenjang] || []).forEach(m => set.add(m));
  }
  return Array.from(set);
}

// Sinkronkan objek legacy data.mata_pelajaran[jenjang] dari data.mapel_kelas agar modul siswa tetap konsisten
function syncLegacyMataPelajaran(data) {
  if (!data.mata_pelajaran) data.mata_pelajaran = {};
  getJenjangObjects(data).forEach(j => {
    data.mata_pelajaran[j.nama] = getMapelNamesUntukKelas(data, j.nama, null);
  });
}

module.exports = {
  HARI, MAKS_SLOT_SISWA, LABEL_SNBT, DEFAULT_SESI,
  sortCabang, allCabangIds, itemAktifDiCabang,
  getSesiList, sesiById, namaSesi, labelSesi, sesiUntukHari, sesiPerHariMap, slotValid,
  getJenjangObjects, getJenjangNames, findJenjang, getKelasNames, labelKelas, kelasValid, daftarKelas,
  mapelKey, getMapelItemsUntukKelas, getMapelNamesUntukKelas, syncLegacyMataPelajaran
};
