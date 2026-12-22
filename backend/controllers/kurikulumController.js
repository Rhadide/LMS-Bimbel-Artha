// ==============================================================================
// KURIKULUM CONTROLLER (backend/controllers/kurikulumController.js)
// Menangani Master Data Jenjang, Mapel, Hierarki Bab & Sub-Bab (US-04 & US-05)
// Siswa: dikunci ke jenjang & kelasnya sendiri (lintas cabang Artha & lintas sesi).
// Tentor: hanya dapat melihat & mengelola jenjang, kelas, dan mapel yang diampu.
// ==============================================================================

const db = require('../config/database');
const A = require('../config/akses');
const J = require('../config/jadwal');

function cekAksesTentorBab(req, res, { jenjang, kelas, mapel }) {
  const u = req.user;
  if (!u || u.role !== 'tentor') return false;
  const data = db.read();
  const jObj = jenjang ? J.findJenjang(data, jenjang) : null;
  const hasKelas = jObj ? jObj.has_kelas : (jenjang !== 'SNBT');
  if (jenjang && !A.tentorCanJenjang(u, jenjang, data)) {
    res.status(403).json({ success: false, message: `Anda tidak mengampu jenjang ${jenjang}.` });
    return true;
  }
  if (jenjang && hasKelas && kelas && !A.tentorCanKelas(u, jenjang, kelas, data)) {
    res.status(403).json({ success: false, message: `Anda tidak mengampu ${kelas}.` });
    return true;
  }
  if (jenjang && mapel && !A.tentorCanMapel(u, jenjang, mapel, hasKelas ? kelas : null, data)) {
    res.status(403).json({ success: false, message: `Mata pelajaran '${mapel}' tidak termasuk penugasan Anda pada kelas tersebut.` });
    return true;
  }
  return false;
}

function findBab(babId) {
  return (db.read().bab || []).find(b => b.id === Number(babId)) || null;
}

function findBabBySubbab(subbabId) {
  const data = db.read();
  const sb = (data.subbab || []).find(s => s.id === Number(subbabId));
  if (!sb) return null;
  return (data.bab || []).find(b => b.id === sb.bab_id || b.judul === sb.bab_judul) || null;
}

const kurikulumController = {
  // GET /api/kurikulum/structure?jenjang=SMA&kelas=Kelas%2011
  getStructure: (req, res) => {
    try {
      const u = req.user;
      let jenjang = req.query.jenjang || (u ? u.jenjang : null);
      let kelas = req.query.kelas || null;

      const data = db.read();
      if (u && u.role === 'siswa') {
        const ks = A.kelasSiswa(u, data);
        jenjang = ks.jenjang;
        kelas = ks.kelas;
      } else if (u && u.role === 'tentor') {
        const allowedJenjangs = A.jenjangDiajar(u, data);
        if (!jenjang || jenjang === 'Semua' || !allowedJenjangs.includes(jenjang)) {
          jenjang = allowedJenjangs[0] || 'SMA';
        }
        const jObj = J.findJenjang(data, jenjang);
        if (jObj && jObj.has_kelas) {
          const allowedKelas = A.kelasDiajarPadaJenjang(u, jenjang, data);
          if (kelas && kelas !== 'Semua' && allowedKelas.length && !allowedKelas.includes(kelas)) {
            kelas = allowedKelas[0];
          }
        } else {
          kelas = null;
        }
      }

      const semester = req.query.semester ? Number(req.query.semester) : null;
      let structure = db.getKurikulumStructure(jenjang, kelas, semester);

      // Filter daftar kelas, bab, & mata pelajaran per kelas sesuai pohon penugasan tentor
      if (u && u.role === 'tentor') {
        structure = structure.map(j => {
          const jObj = J.findJenjang(data, j.nama);
          const hasKelas = jObj ? jObj.has_kelas : (j.nama !== 'SNBT');
          const allowedKelas = !hasKelas ? [] : A.kelasDiajarPadaJenjang(u, j.nama, data);
          let mapelItems = j.mata_pelajaran || [];

          if (hasKelas) {
            if (kelas && kelas !== 'Semua') {
              const allowedMapelKelas = A.mapelTentorPadaKelas(u, j.nama, kelas, data);
              mapelItems = mapelItems.filter(m => allowedMapelKelas.includes(m.nama));
            } else {
              const unionMapel = A.mapelTentorPadaKelas(u, j.nama, null, data);
              mapelItems = mapelItems
                .filter(m => unionMapel.includes(m.nama))
                .map(m => Object.assign({}, m, {
                  bab: (m.bab || []).filter(b =>
                    (!b.kelas || allowedKelas.includes(b.kelas)) &&
                    A.tentorCanMapel(u, j.nama, m.nama, b.kelas, data)
                  )
                }));
            }
          }

          return Object.assign({}, j, {
            kelas_list: allowedKelas.length ? allowedKelas : j.kelas_list,
            mata_pelajaran: mapelItems
          });
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Struktur kurikulum berhasil dimuat.',
        data: structure,
        activeJenjang: jenjang,
        activeKelas: kelas
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: err.message || 'Gagal memuat struktur kurikulum.'
      });
    }
  },

  // GET /api/kurikulum/jenjang
  getJenjang: (req, res) => {
    try {
      let list = db.getJenjangList();
      if (req.user && req.user.role === 'tentor') {
        const allowed = A.jenjangDiajar(req.user);
        list = list.filter(j => allowed.includes(j.nama));
      }
      return res.status(200).json({
        success: true,
        data: list
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: err.message || 'Gagal memuat data jenjang.'
      });
    }
  },

  // POST /api/kurikulum/mapel (Master Admin atau Tentor berwenang)
  addMapel: (req, res) => {
    try {
      const { jenjang, nama } = req.body;
      if (!jenjang || !nama) {
        return res.status(400).json({ success: false, message: 'Jenjang dan nama mata pelajaran wajib diisi.' });
      }
      if (req.user && req.user.role === 'tentor' && !A.tentorCanJenjang(req.user, jenjang)) {
        return res.status(403).json({ success: false, message: `Akses ditolak: Anda tidak mengampu jenjang ${jenjang}.` });
      }
      const updated = db.addMataPelajaran(jenjang, nama);
      return res.status(201).json({
        success: true,
        message: `Mata pelajaran '${nama}' berhasil ditambahkan ke jenjang ${jenjang}.`,
        data: updated
      });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  // PUT /api/kurikulum/mapel
  updateMapel: (req, res) => {
    try {
      const { jenjang, oldName, newName } = req.body;
      if (!jenjang || !oldName || !newName) {
        return res.status(400).json({ success: false, message: 'Jenjang, nama lama, dan nama baru mata pelajaran wajib diisi.' });
      }
      if (cekAksesTentorBab(req, res, { jenjang, mapel: oldName })) return;
      const updated = db.updateMataPelajaran(jenjang, oldName, newName);
      return res.status(200).json({
        success: true,
        message: `Mata pelajaran '${oldName}' berhasil diperbarui menjadi '${newName}'.`,
        data: updated
      });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  // DELETE /api/kurikulum/mapel
  deleteMapel: (req, res) => {
    try {
      const { jenjang, nama } = req.body;
      if (!jenjang || !nama) {
        return res.status(400).json({ success: false, message: 'Jenjang dan nama mata pelajaran wajib disertakan.' });
      }
      if (cekAksesTentorBab(req, res, { jenjang, mapel: nama })) return;
      db.deleteMataPelajaran(jenjang, nama);
      return res.status(200).json({ success: true, message: `Mata pelajaran '${nama}' berhasil dihapus.` });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  // POST /api/kurikulum/bab
  addBab: (req, res) => {
    try {
      const { jenjang, kelas, mapel, judul, deskripsi, semester } = req.body;
      if (!jenjang || !mapel || !judul) {
        return res.status(400).json({ success: false, message: 'Jenjang, mapel, dan judul bab wajib diisi.' });
      }
      if (cekAksesTentorBab(req, res, { jenjang, kelas, mapel })) return;
      const newBab = db.addBab({ jenjang, kelas, mapel, judul, deskripsi, semester });
      return res.status(201).json({
        success: true,
        message: `Bab '${judul}' berhasil dibuat.`,
        data: newBab
      });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  // PUT /api/kurikulum/bab/:id
  updateBab: (req, res) => {
    try {
      const id = req.params.id;
      const bab = findBab(id);
      if (bab && cekAksesTentorBab(req, res, bab)) return;
      const { judul, deskripsi } = req.body;
      if (!judul) {
        return res.status(400).json({ success: false, message: 'Judul bab wajib diisi.' });
      }
      const updated = db.updateBab(id, { judul, deskripsi });
      return res.status(200).json({ success: true, message: 'Bab berhasil diperbarui.', data: updated });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  // DELETE /api/kurikulum/bab/:id
  deleteBab: (req, res) => {
    try {
      const id = req.params.id;
      const bab = findBab(id);
      if (bab && cekAksesTentorBab(req, res, bab)) return;
      db.deleteBab(id);
      return res.status(200).json({ success: true, message: 'Bab berhasil dihapus.' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  // POST /api/kurikulum/subbab
  addSubbab: (req, res) => {
    try {
      const { bab_id, bab_judul, judul } = req.body;
      const bab = bab_id ? findBab(bab_id) : null;
      if (bab && cekAksesTentorBab(req, res, bab)) return;
      if ((!bab_id && !bab_judul) || !judul) {
        return res.status(400).json({ success: false, message: 'ID/Judul Bab dan judul sub-bab wajib diisi.' });
      }
      const newSubbab = db.addSubbab({ bab_id, bab_judul, judul });
      return res.status(201).json({
        success: true,
        message: `Sub-bab '${judul}' berhasil ditambahkan.`,
        data: newSubbab
      });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  // PUT /api/kurikulum/subbab/:id
  updateSubbab: (req, res) => {
    try {
      const id = req.params.id;
      const bab = findBabBySubbab(id);
      if (bab && cekAksesTentorBab(req, res, bab)) return;
      const { judul } = req.body;
      if (!judul) {
        return res.status(400).json({ success: false, message: 'Judul sub-bab wajib diisi.' });
      }
      const updated = db.updateSubbab(id, { judul });
      return res.status(200).json({ success: true, message: 'Sub-bab berhasil diperbarui.', data: updated });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  },

  // DELETE /api/kurikulum/subbab/:id
  deleteSubbab: (req, res) => {
    try {
      const id = req.params.id;
      const bab = findBabBySubbab(id);
      if (bab && cekAksesTentorBab(req, res, bab)) return;
      db.deleteSubbab(id);
      return res.status(200).json({ success: true, message: 'Sub-bab berhasil dihapus.' });
    } catch (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
  }
};

module.exports = kurikulumController;
