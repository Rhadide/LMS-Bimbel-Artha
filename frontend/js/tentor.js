// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - TENTOR PANEL CONTROLLER (Iterasi 1)
// Menangani Manajemen Kurikulum, Data Induk Mapel, Hierarki Bab/Sub-bab,
// serta Pengunggahan Modul Ajar PDF (US-01, US-04, US-05, US-06)
// ==============================================================================

const Tentor = {
  currentUser: null,
  assignedJenjang: 'SMA',
  activeJenjang: 'SMA',
  activeKelas: 'Kelas 11',
  activeSemester: 1, // Iterasi 2: Default Semester 1
  kurikulumData: [],
  inlineBabMapelIdx: null,
  inlineSubBabId: null,
  selectedMapelForUpload: '',
  selectedBabForUpload: '',
  selectedSubbabForUpload: '',

  shortKelas(kl) {
    return String(kl || '').replace(/^Kelas\s+/i, '').trim() || String(kl || '');
  },

  getAllowedJenjangs(user) {
    const u = user || this.currentUser || {};
    if (Array.isArray(u.penugasan) && u.penugasan.length) {
      return Array.from(new Set(u.penugasan.map(p => p.jenjang).filter(Boolean)));
    }
    if (Array.isArray(u.kelas_ajar) && u.kelas_ajar.length) {
      return Array.from(new Set(u.kelas_ajar.map(k => k.jenjang).filter(Boolean)));
    }
    if (u.jenjang && u.jenjang !== 'Semua') return [u.jenjang];
    return ['SMP', 'SMA', 'SNBT'];
  },

  getAllowedKelas(jenjang, user) {
    const u = user || this.currentUser || {};
    if (jenjang === 'SNBT') return [];
    if (Array.isArray(u.penugasan) && u.penugasan.length) {
      const list = Array.from(new Set(u.penugasan.filter(p => p.jenjang === jenjang && p.kelas).map(p => p.kelas)));
      if (list.length) return list;
    }
    if (Array.isArray(u.kelas_ajar) && u.kelas_ajar.length) {
      const list = Array.from(new Set(u.kelas_ajar.filter(k => k.jenjang === jenjang && k.kelas).map(k => k.kelas)));
      if (list.length) return list;
    }
    return jenjang === 'SMA' ? ['Kelas 10', 'Kelas 11', 'Kelas 12'] : ['Kelas 7', 'Kelas 8', 'Kelas 9'];
  },

  async init(user) {
    this.currentUser = user;
    const allowedJ = this.getAllowedJenjangs(user);
    this.assignedJenjang = allowedJ.length === 1 ? allowedJ[0] : 'Semua';
    this.activeJenjang = allowedJ[0] || 'SMA';
    
    // Inisialisasi tingkat kelas aktif sesuai penugasan tentor
    const allowedK = this.getAllowedKelas(this.activeJenjang, user);
    if (this.activeJenjang === 'SNBT') {
      this.activeKelas = null;
    } else if (allowedK.includes('Kelas 11')) {
      this.activeKelas = 'Kelas 11';
    } else if (allowedK.includes('Kelas 8')) {
      this.activeKelas = 'Kelas 8';
    } else {
      this.activeKelas = allowedK[0] || null;
    }

    // Update Header Profil Tentor
    this.updateHeader(user);

    // Update Hero Card Tentor
    this.updateHeroCard(user);

    // Muat data kurikulum
    await this.loadKurikulum();

    // Setup event listener
    this.bindEvents();
  },

  updateHeader(user) {
    const initials = Dashboard.getInitials ? Dashboard.getInitials(user.nama_lengkap) : 'TR';
    const avatarEl = document.getElementById('tentor-header-avatar');
    const nameEl = document.getElementById('tentor-header-name');
    const roleEl = document.getElementById('tentor-header-role');
    const jenjangBadgeEl = document.getElementById('tentor-header-jenjang-label');

    const cabTxt = user.cabang_nama ? `${user.cabang_nama} · ` : '';
    const mapelShort = Array.isArray(user.mapel_ajar) && user.mapel_ajar.length
      ? (user.mapel_ajar.length > 2 ? `${user.mapel_ajar.slice(0, 2).join(', ')} +${user.mapel_ajar.length - 2}` : user.mapel_ajar.join(' & '))
      : user.kelas;
    if (avatarEl) avatarEl.textContent = initials;
    if (nameEl) nameEl.textContent = user.nama_lengkap || user.username || 'Tentor';
    if (roleEl) roleEl.textContent = `${cabTxt}${mapelShort}`;
    if (jenjangBadgeEl) jenjangBadgeEl.textContent = `${cabTxt}${mapelShort}`;
    if (typeof Settings !== 'undefined' && Settings.applyAvatar) Settings.applyAvatar(user);
  },

  updateHeroCard(user) {
    const greetingEl = document.getElementById('tentor-hero-greeting');
    const classBadgeEl = document.getElementById('tentor-hero-active-class');
    const u = user || this.currentUser || {};
    const fullName = u.nama_lengkap || u.username || 'Tentor';

    if (greetingEl) greetingEl.textContent = `Selamat bertugas, ${fullName}.`;
    if (classBadgeEl) {
      const parts = [
        u.cabang_nama || null,
        this.activeJenjang,
        this.activeKelas && this.activeJenjang !== 'SNBT' ? this.activeKelas : null
      ].filter(Boolean);
      classBadgeEl.textContent = parts.join(' · ');
    }
  },

  async _refreshPreviewIfVisible() {
    const prev = document.getElementById('tentor-katalog-preview');
    if (prev && prev.style.display !== 'none' && typeof App !== 'undefined' && App.loadTentorKatalogPreview) {
      await App.loadTentorKatalogPreview();
    }
  },

  async loadKurikulum() {
    const token = Auth.getToken();
    const res = await Api.getKurikulumStructure(token, this.activeJenjang, this.activeKelas, this.activeSemester);
    this.kurikulumData = res.data || [];

    this.updateHeroCard(this.currentUser);
    this.updateStats();
    this.renderKurikulumTree();
  },

  async switchJenjang(jen) {
    const allowedJ = this.getAllowedJenjangs();
    if (!allowedJ.includes(jen)) {
      App.showToast('Akses dibatasi pada jenjang penugasan Anda.', 'error');
      return;
    }
    this.activeJenjang = jen;
    const allowedK = this.getAllowedKelas(jen);
    this.activeKelas = jen === 'SNBT' ? null : (allowedK[0] || null);
    this.inlineBabMapelIdx = null;
    this.inlineSubBabId = null;

    this.updateHeroCard(this.currentUser);
    await this.loadKurikulum();
    await this._refreshPreviewIfVisible();
  },

  async switchKelas(encKelas) {
    let kelas = encKelas;
    try { kelas = decodeURIComponent(encKelas); } catch (e) {}
    this.activeKelas = kelas;
    this.inlineBabMapelIdx = null;
    this.inlineSubBabId = null;
    this.updateHeroCard(this.currentUser);
    await this.loadKurikulum();
    await this._refreshPreviewIfVisible();
  },

  async switchSemester(sem) {
    this.activeSemester = sem !== null ? Number(sem) : null;
    this.inlineBabMapelIdx = null;
    this.inlineSubBabId = null;
    this.updateHeroCard(this.currentUser);
    await this.loadKurikulum();
    await this._refreshPreviewIfVisible();
  },

  updateStats() {
    let totalMapel = 0;
    let totalBab = 0;
    let totalSubbab = 0;
    let totalModul = 0;

    this.kurikulumData.forEach(j => {
      (j.mata_pelajaran || []).forEach(m => {
        totalMapel++;
        (m.bab || []).forEach(b => {
          totalBab++;
          (b.subbab || []).forEach(sb => {
            totalSubbab++;
            totalModul += (sb.modul || []).length;
          });
        });
      });
    });

    const statMapelEl = document.getElementById('tentor-stat-mapel');
    const statBabEl = document.getElementById('tentor-stat-bab');
    const statModulEl = document.getElementById('tentor-stat-modul');

    if (statMapelEl) statMapelEl.textContent = totalMapel;
    if (statBabEl) statBabEl.textContent = totalBab;
    if (statModulEl) statModulEl.textContent = totalModul;
  },

  renderKurikulumTree() {
    const container = document.getElementById('tentor-kurikulum-container');
    if (!container) return;
    const esc = (s) => Katalog.esc(s);

    this.lookup = { mapels: [], babs: {}, subs: {}, moduls: {} };

    if (this.kurikulumData.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 60px 20px; background: #fff; border-radius: 16px; border: 1px dashed #cbd5e1;">
          <p style="color: #64748B;">Belum ada data kurikulum untuk jenjang ${esc(this.activeJenjang)}.</p>
          <button type="button" class="btn-primary-action" onclick="Tentor.openModalTambahMapel()" style="margin-top: 16px;">
            + Tambah Mata Pelajaran Pertama
          </button>
        </div>
      `;
      return;
    }

    const j = this.kurikulumData[0];
    const mapels = j.mata_pelajaran || [];
    const plus = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
    const trash = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;
    const chevron = `<svg class="acc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>`;

    let html = `
      <div class="kurikulum-toolbar" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; background: #ffffff; padding: 14px 20px; border-radius: 14px; border: 1px solid #e2e8f0; margin-bottom: 20px;">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          ${this.getAllowedJenjangs().length <= 1 ? `
            <div class="kurikulum-class-lock-badge">
              <span class="lock-text"><strong>${esc(this.activeJenjang)}</strong></span>
            </div>
          ` : `
            <div class="kurikulum-tabs-jenjang">
              ${this.getAllowedJenjangs().map(jen => `
                <button type="button" class="kurikulum-jenjang-tab ${this.activeJenjang === jen ? 'active' : ''}" onclick="Tentor.switchJenjang('${esc(jen)}')">${esc(jen)}</button>
              `).join('')}
            </div>
          `}

          ${this.activeJenjang === 'SNBT' ? '' : `
            <div class="kurikulum-kelas-tabs">
              ${this.getAllowedKelas(this.activeJenjang).map(k => `
                <button type="button" class="kurikulum-kelas-tab ${this.activeKelas === k ? 'active' : ''}" onclick="Tentor.switchKelas('${encodeURIComponent(k)}')">${esc(k)}</button>
              `).join('')}
            </div>
          `}
        </div>

        ${this.activeJenjang !== 'SNBT' ? `
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 11.5px; font-weight: 700; color: #64748b;">Semester</span>
            <div class="kurikulum-kelas-tabs" style="background: #f1f5f9;">
              <button type="button" class="kurikulum-kelas-tab ${this.activeSemester === 1 ? 'active' : ''}" onclick="Tentor.switchSemester(1)">1</button>
              <button type="button" class="kurikulum-kelas-tab ${this.activeSemester === 2 ? 'active' : ''}" onclick="Tentor.switchSemester(2)">2</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    if (mapels.length === 0) {
      html += `
        <div class="empty-state" style="padding: 48px 20px; background: #fff; border-radius: 14px; border: 1px dashed #cbd5e1;">
          <p style="color: #64748B;">Belum ada mata pelajaran pada kelas ini.</p>
        </div>
      `;
      container.innerHTML = html;
      return;
    }

    html += `<div class="acc-root">`;

    mapels.forEach((m, mi) => {
      this.lookup.mapels[mi] = m.nama;
      const badge = Dashboard.getBadgeClass ? Dashboard.getBadgeClass(m.nama) : 'badge-matematika';
      const babs = m.bab || [];

      html += `
        <section class="mapel-group">
          <div class="mapel-group-head">
            <span class="mapel-pill ${badge}">${esc(m.nama)}</span>
            <div class="acc-tools">
              <button type="button" class="btn-mini primary" onclick="Tentor.addBabFor(${mi})">${plus} Bab</button>
            </div>
          </div>
      `;

      if (babs.length === 0) {
        html += `<div class="acc-empty">Belum ada bab.</div>`;
      }

      babs.forEach(b => {
        this.lookup.babs[b.id] = { mapel: m.nama, judul: b.judul };
        const key = `t-${mi}-${b.id}`;
        const open = Katalog.openKeys.has(key);
        const subs = b.subbab || [];

        html += `
          <div class="acc-bab ${open ? 'open' : ''}">
            <div class="acc-bab-row">
              <button type="button" class="acc-bab-head" onclick="Katalog.toggle(this, '${key}')">
                ${chevron}
                <span class="acc-bab-title">${esc(b.judul)}</span>
              </button>
              <div class="acc-tools">
                <button type="button" class="btn-mini" onclick="Tentor.addSubbabFor(${b.id})">${plus} Sub-Bab</button>
                <button type="button" class="btn-mini danger icon" onclick="Tentor.delBab(${b.id})" title="Hapus bab">${trash}</button>
              </div>
            </div>
            <div class="acc-bab-body">
        `;

        if (subs.length === 0) {
          html += `<div class="acc-empty">Belum ada sub-bab.</div>`;
        }

        subs.forEach(sb => {
          this.lookup.subs[sb.id] = { mapel: m.nama, bab: b.judul, judul: sb.judul };
          const files = sb.modul || [];
          html += `
            <div class="acc-sub">
              <div class="acc-sub-row">
                <div class="acc-sub-title">${esc(sb.judul)}</div>
                <div class="acc-tools">
                  <button type="button" class="btn-mini primary" onclick="Tentor.uploadFor(${sb.id})">${plus} File</button>
                  <button type="button" class="btn-mini danger icon" onclick="Tentor.delSub(${sb.id})" title="Hapus sub-bab">${trash}</button>
                </div>
              </div>
              ${files.map(mod => {
                this.lookup.moduls[mod.id] = mod;
                Katalog.registry[mod.id] = mod;
                const tipe = (mod.tipe || (String(mod.nama_asli || '').toLowerCase().match(/\.(mp4|webm|mov|mkv)$/) ? 'VIDEO' : (String(mod.nama_asli || '').toLowerCase().match(/\.(doc|docx)$/) ? 'WORD' : (String(mod.nama_asli || '').toLowerCase().match(/\.(ppt|pptx)$/) ? 'PPT' : 'PDF')))).toUpperCase();
                const tagColors = { PDF: 'background:#FEE2E2;color:#DC2626;', WORD: 'background:#DBEAFE;color:#1D4ED8;', VIDEO: 'background:#F3E8FF;color:#7C3AED;', PPT: 'background:#FFEDD5;color:#C2410C;' };
                const openBtn = tipe === 'PDF'
                  ? `<button type="button" class="btn-mini primary" onclick="PdfViewer.openById('${esc(mod.id)}')">Buka</button>`
                  : (tipe === 'VIDEO'
                      ? `<button type="button" class="btn-mini primary" onclick="window.open('${Api.getFileUrl(mod.id)}', '_blank')">Putar</button>`
                      : `<button type="button" class="btn-mini primary" onclick="Unduhan.downloadById('${esc(mod.id)}')">Unduh</button>`);
                return `
                <div class="acc-file" id="file-row-${esc(mod.id)}">
                  <span class="acc-file-tag" style="${tagColors[tipe] || ''}">${tipe}</span>
                  <div style="flex: 1; min-width: 0;">
                    <div class="acc-file-name" title="${esc(mod.nama_asli)}">${esc(mod.nama_asli)}</div>
                    ${mod.deskripsi ? `<div style="font-size: 11.5px; color: #64748B; margin-top: 2px;">${esc(mod.deskripsi)}</div>` : ''}
                  </div>
                  <div class="acc-file-actions">
                    ${openBtn}
                    <button type="button" class="btn-mini danger icon" onclick="Tentor.delModul('${esc(mod.id)}')" title="Hapus berkas">${trash}</button>
                  </div>
                </div>`;
              }).join('')}
            </div>
          `;
        });

        html += `</div></div>`;
      });

      html += `</section>`;
    });

    html += `</div>`;
    container.innerHTML = html;
  },

  toggleInlineBab(mapelIdx) {
    this.inlineBabMapelIdx = this.inlineBabMapelIdx === mapelIdx ? null : mapelIdx;
    this.renderKurikulumTree();
    if (this.inlineBabMapelIdx !== null) {
      setTimeout(() => document.getElementById(`inline-bab-judul-${mapelIdx}`)?.focus(), 40);
    }
  },

  async submitInlineBab(e, mapelIdx) {
    e.preventDefault();
    const mapel = this.lookup.mapels[mapelIdx];
    const judul = document.getElementById(`inline-bab-judul-${mapelIdx}`)?.value.trim();
    const deskripsi = document.getElementById(`inline-bab-desc-${mapelIdx}`)?.value.trim() || '';
    if (!judul) return;
    try {
      const kelas = this.activeJenjang === 'SNBT' ? null : this.activeKelas;
      const semester = this.activeJenjang === 'SNBT' ? null : (this.activeSemester || 1);
      await Api.addBab(Auth.getToken(), { jenjang: this.activeJenjang, kelas, mapel, judul, deskripsi, semester });
      this.inlineBabMapelIdx = null;
      App.showToast('Bab ditambahkan', 'success');
      await this.loadKurikulum();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  toggleInlineSubbab(babId, key) {
    if (babId && key && typeof Katalog !== 'undefined') {
      Katalog.openKeys.add(key);
    }
    this.inlineSubBabId = this.inlineSubBabId === babId ? null : babId;
    this.renderKurikulumTree();
    if (this.inlineSubBabId !== null) {
      setTimeout(() => document.getElementById(`inline-subbab-judul-${babId}`)?.focus(), 40);
    }
  },

  async submitInlineSubbab(e, babId) {
    e.preventDefault();
    const b = this.lookup.babs[babId];
    const judul = document.getElementById(`inline-subbab-judul-${babId}`)?.value.trim();
    if (!b || !judul) return;
    try {
      await Api.addSubbab(Auth.getToken(), { bab_id: babId, bab_judul: b.judul, judul });
      this.inlineSubBabId = null;
      App.showToast('Sub-bab ditambahkan', 'success');
      await this.loadKurikulum();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  // ---- Aksi berbasis ID (menghindari masalah tanda kutip pada judul) ----
  addBabFor(mapelIdx) {
    this.openModalTambahBab(this.lookup.mapels[mapelIdx]);
  },
  addSubbabFor(babId) {
    const b = this.lookup.babs[babId];
    if (b) this.openModalTambahSubbab(babId, b.judul);
  },
  uploadFor(subId) {
    const s = this.lookup.subs[subId];
    if (s) this.openModalUploadDirect(s.mapel, s.bab, s.judul);
  },
  delMapel(mapelIdx) {
    const name = (this.lookup && this.lookup.mapels && this.lookup.mapels[mapelIdx]) || mapelIdx;
    if (name) this.confirmDeleteMapel(name);
  },
  delBab(babId) {
    const b = (this.lookup && this.lookup.babs && this.lookup.babs[babId]) || { judul: 'Bab' };
    this.confirmDeleteBab(babId, b.judul);
  },
  delSub(subId) {
    const s = (this.lookup && this.lookup.subs && this.lookup.subs[subId]) || { judul: 'Sub-bab' };
    this.confirmDeleteSubbab(subId, s.judul);
  },
  delModul(modulId) {
    const mod = (this.lookup && this.lookup.moduls && this.lookup.moduls[modulId])
      || (typeof Katalog !== 'undefined' && Katalog.registry && Katalog.registry[modulId])
      || { id: modulId, nama_asli: 'Modul PDF' };
    this.confirmDeleteModul(modulId, mod.nama_asli || mod.subbab || 'Modul PDF');
  },

  // ============================================================================
  // MODAL TAMBAH MAPEL
  // ============================================================================
  openModalTambahMapel() {
    const modal = document.getElementById('modal-tambah-mapel');
    const displayJenjang = document.getElementById('input-mapel-jenjang-display');
    const hiddenJenjang = document.getElementById('input-mapel-jenjang');
    const inputNama = document.getElementById('input-mapel-nama');

    if (displayJenjang) displayJenjang.value = `${this.activeJenjang} · ${this.currentUser ? this.currentUser.kelas : ''}`;
    if (hiddenJenjang) hiddenJenjang.value = this.activeJenjang;
    if (inputNama) inputNama.value = '';
    if (modal) modal.style.display = 'flex';
  },

  closeModalTambahMapel() {
    const modal = document.getElementById('modal-tambah-mapel');
    if (modal) modal.style.display = 'none';
  },

  async submitTambahMapel(e) {
    e.preventDefault();
    const token = Auth.getToken();
    const jenjang = document.getElementById('input-mapel-jenjang').value;
    const nama = document.getElementById('input-mapel-nama').value.trim();

    if (!nama) {
      App.showToast('Nama mata pelajaran wajib diisi.', 'error');
      return;
    }

    try {
      await Api.addMataPelajaran(token, { jenjang, nama });
      this.closeModalTambahMapel();
      App.showToast(`Mata pelajaran "${nama}" berhasil ditambahkan ke jenjang ${jenjang}.`, 'success');
      await this.loadKurikulum();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async confirmDeleteMapel(mapelNama) {
    const ok = await App.confirmDialog({
      title: 'Hapus Mata Pelajaran',
      message: `Apakah Anda yakin ingin menghapus mata pelajaran "${mapelNama}" dari jenjang ${this.activeJenjang}?`,
      confirmText: 'Ya, Hapus Mapel',
      isDanger: true
    });
    if (!ok) return;

    const token = Auth.getToken();
    try {
      await Api.deleteMataPelajaran(token, { jenjang: this.activeJenjang, nama: mapelNama });
      App.showToast(`Mata pelajaran "${mapelNama}" berhasil dihapus.`, 'success');
      await this.loadKurikulum();
      if (typeof App !== 'undefined' && App.loadTentorPreview) {
        await App.loadTentorPreview();
      }
    } catch (err) {
      await App.alertDialog({
        title: 'Gagal Menghapus Mata Pelajaran',
        message: err.message
      });
    }
  },

  // ============================================================================
  // MODAL TAMBAH BAB
  // ============================================================================
  openModalTambahBab(mapelNama) {
    const modal = document.getElementById('modal-tambah-bab');
    const jenjangEl = document.getElementById('input-bab-jenjang');
    const mapelEl = document.getElementById('input-bab-mapel');
    const judulEl = document.getElementById('input-bab-judul');
    const descEl = document.getElementById('input-bab-desc');

    if (jenjangEl) jenjangEl.value = this.activeJenjang;
    if (mapelEl) mapelEl.value = mapelNama;
    if (judulEl) judulEl.value = '';
    if (descEl) descEl.value = '';
    if (modal) modal.style.display = 'flex';
  },

  closeModalTambahBab() {
    const modal = document.getElementById('modal-tambah-bab');
    if (modal) modal.style.display = 'none';
  },

  async submitTambahBab(e) {
    e.preventDefault();
    const token = Auth.getToken();
    const jenjang = document.getElementById('input-bab-jenjang').value;
    const mapel = document.getElementById('input-bab-mapel').value;
    const judul = document.getElementById('input-bab-judul').value.trim();
    const deskripsi = document.getElementById('input-bab-desc').value.trim();

    if (!judul) {
      App.showToast('Judul bab wajib diisi.', 'error');
      return;
    }

    try {
      const kelas = this.activeJenjang === 'SNBT' ? null : this.activeKelas;
      const semester = this.activeJenjang === 'SNBT' ? null : (this.activeSemester || 1);
      await Api.addBab(token, { jenjang, kelas, mapel, judul, deskripsi, semester });
      this.closeModalTambahBab();
      App.showToast(`Bab "${judul}" berhasil ditambahkan ke ${mapel}.`, 'success');
      await this.loadKurikulum();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async confirmDeleteBab(babId, babJudul) {
    const ok = await App.confirmDialog({
      title: 'Hapus Bab Materi',
      message: `Apakah Anda yakin ingin menghapus "${babJudul}"?`,
      confirmText: 'Ya, Hapus Bab',
      isDanger: true
    });
    if (!ok) return;

    const token = Auth.getToken();
    try {
      await Api.deleteBab(token, babId);
      App.showToast(`Bab "${babJudul}" berhasil dihapus.`, 'success');
      await this.loadKurikulum();
      if (typeof App !== 'undefined' && App.loadTentorPreview) {
        await App.loadTentorPreview();
      }
    } catch (err) {
      await App.alertDialog({
        title: 'Gagal Menghapus Bab',
        message: err.message
      });
    }
  },

  // ============================================================================
  // MODAL TAMBAH SUB-BAB
  // ============================================================================
  openModalTambahSubbab(babId, babJudul) {
    const modal = document.getElementById('modal-tambah-subbab');
    const babIdEl = document.getElementById('input-subbab-bab-id');
    const babJudulEl = document.getElementById('input-subbab-bab-judul');
    const judulEl = document.getElementById('input-subbab-judul');

    if (babIdEl) babIdEl.value = babId;
    if (babJudulEl) babJudulEl.value = babJudul;
    if (judulEl) judulEl.value = '';
    if (modal) modal.style.display = 'flex';
  },

  closeModalTambahSubbab() {
    const modal = document.getElementById('modal-tambah-subbab');
    if (modal) modal.style.display = 'none';
  },

  async submitTambahSubbab(e) {
    e.preventDefault();
    const token = Auth.getToken();
    const bab_id = document.getElementById('input-subbab-bab-id').value;
    const bab_judul = document.getElementById('input-subbab-bab-judul').value;
    const judul = document.getElementById('input-subbab-judul').value.trim();

    if (!judul) {
      App.showToast('Judul sub-bab wajib diisi.', 'error');
      return;
    }

    try {
      await Api.addSubbab(token, { bab_id, bab_judul, judul });
      this.closeModalTambahSubbab();
      App.showToast(`Sub-bab "${judul}" berhasil ditambahkan.`, 'success');
      await this.loadKurikulum();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async confirmDeleteSubbab(subbabId, subbabJudul) {
    const ok = await App.confirmDialog({
      title: 'Hapus Sub-Bab',
      message: `Apakah Anda yakin ingin menghapus sub-bab "${subbabJudul}"?`,
      confirmText: 'Ya, Hapus Sub-Bab',
      isDanger: true
    });
    if (!ok) return;

    const token = Auth.getToken();
    try {
      await Api.deleteSubbab(token, subbabId);
      App.showToast(`Sub-bab "${subbabJudul}" berhasil dihapus.`, 'success');
      await this.loadKurikulum();
      if (typeof App !== 'undefined' && App.loadTentorPreview) {
        await App.loadTentorPreview();
      }
    } catch (err) {
      await App.alertDialog({
        title: 'Gagal Menghapus Sub-Bab',
        message: err.message
      });
    }
  },

  // ============================================================================
  // MODAL UNGGAH MODUL PDF (US-06)
  // ============================================================================
  openModalUpload() {
    this.selectedFile = null;
    const modal = document.getElementById('modal-upload-modul');
    this.populateUploadSelects();
    this.resetUploadForm();
    if (modal) modal.style.display = 'flex';
  },

  openModalUploadDirect(mapel, bab, subbab) {
    this.selectedFile = null;
    const modal = document.getElementById('modal-upload-modul');
    this.populateUploadSelects(mapel, bab, subbab);
    this.resetUploadForm();
    if (modal) modal.style.display = 'flex';
  },

  closeModalUpload() {
    const modal = document.getElementById('modal-upload-modul');
    if (modal) modal.style.display = 'none';
  },

  resetUploadForm() {
    const fileInput = document.getElementById('upload-pdf-file');
    const filePreview = document.getElementById('upload-file-preview');
    const dropzone = document.getElementById('upload-dropzone');
    const errorEl = document.getElementById('upload-error-msg');
    const submitBtn = document.getElementById('btn-submit-upload');

    if (fileInput) fileInput.value = '';
    if (filePreview) filePreview.style.display = 'none';
    if (dropzone) dropzone.style.display = 'block';
    if (errorEl) errorEl.textContent = '';
    if (submitBtn) submitBtn.disabled = true;
  },

  populateUploadSelects(presetMapel, presetBab, presetSubbab) {
    const displayJenjang = document.getElementById('upload-jenjang-display');
    const hiddenJenjang = document.getElementById('upload-select-jenjang');
    const selectMapel = document.getElementById('upload-select-mapel');
    const selectBab = document.getElementById('upload-select-bab');
    const selectSubbab = document.getElementById('upload-select-subbab');

    if (displayJenjang) displayJenjang.value = `${this.activeJenjang} · ${this.currentUser ? this.currentUser.kelas : ''}`;
    if (hiddenJenjang) hiddenJenjang.value = this.activeJenjang;

    const jData = this.kurikulumData.find(j => j.nama.toLowerCase() === this.activeJenjang.toLowerCase()) || this.kurikulumData[0];
    const mapels = jData ? (jData.mata_pelajaran || []) : [];

    // Mapel
    if (selectMapel) {
      selectMapel.innerHTML = '<option value="">-- Pilih Mata Pelajaran --</option>';
      mapels.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.nama;
        opt.textContent = m.nama;
        if (presetMapel && m.nama === presetMapel) opt.selected = true;
        selectMapel.appendChild(opt);
      });
    }

    const currentMapelName = presetMapel || (selectMapel ? selectMapel.value : '');
    const currentMapel = mapels.find(m => m.nama === currentMapelName);
    const babs = currentMapel ? (currentMapel.bab || []) : [];

    // Bab
    if (selectBab) {
      selectBab.innerHTML = '<option value="">-- Pilih Bab Materi --</option>';
      babs.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b.judul;
        opt.textContent = b.judul;
        if (presetBab && b.judul === presetBab) opt.selected = true;
        selectBab.appendChild(opt);
      });
    }

    const currentBabTitle = presetBab || (selectBab ? selectBab.value : '');
    const currentBab = babs.find(b => b.judul === currentBabTitle);
    const subbabs = currentBab ? (currentBab.subbab || []) : [];

    // Sub-bab
    if (selectSubbab) {
      selectSubbab.innerHTML = '<option value="">-- Pilih Sub-Bab --</option>';
      subbabs.forEach(sb => {
        const opt = document.createElement('option');
        opt.value = sb.judul;
        opt.textContent = sb.judul;
        if (presetSubbab && sb.judul === presetSubbab) opt.selected = true;
        selectSubbab.appendChild(opt);
      });
    }
  },

  handleFileSelect(file) {
    const errorEl = document.getElementById('upload-error-msg');
    const submitBtn = document.getElementById('btn-submit-upload');
    const dropzone = document.getElementById('upload-dropzone');
    const filePreview = document.getElementById('upload-file-preview');
    const fileNameEl = document.getElementById('preview-file-name');
    const fileSizeEl = document.getElementById('preview-file-size');
    const fileTagEl = document.getElementById('preview-file-tag');

    if (!file) return;

    const lower = file.name.toLowerCase();
    let detectedType = null;
    if (lower.endsWith('.pdf')) detectedType = 'PDF';
    else if (lower.endsWith('.doc') || lower.endsWith('.docx')) detectedType = 'WORD';
    else if (lower.endsWith('.ppt') || lower.endsWith('.pptx')) detectedType = 'PPT';
    else if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov') || lower.endsWith('.mkv')) detectedType = 'VIDEO';

    if (!detectedType) {
      if (errorEl) errorEl.textContent = 'Format tidak didukung. Gunakan PDF, Word (.doc/.docx), PPT, atau Video (.mp4/.webm/.mov).';
      if (submitBtn) submitBtn.disabled = true;
      return;
    }

    const MAX_SIZE = 50 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      if (errorEl) errorEl.textContent = `Ukuran berkas (${sizeMb} MB) melebihi batas maksimum 50 MB.`;
      if (submitBtn) submitBtn.disabled = true;
      return;
    }

    // Lolos validasi
    if (errorEl) errorEl.textContent = '';
    this.selectedFile = file;

    const sizeFormatted = (file.size / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
    if (fileNameEl) fileNameEl.textContent = file.name;
    if (fileSizeEl) fileSizeEl.textContent = sizeFormatted;
    if (fileTagEl) fileTagEl.textContent = detectedType;

    if (dropzone) dropzone.style.display = 'none';
    if (filePreview) filePreview.style.display = 'flex';
    if (submitBtn) submitBtn.disabled = false;
  },

  async submitUploadModul(e) {
    e.preventDefault();
    const token = Auth.getToken();
    const jenjang = document.getElementById('upload-select-jenjang') ? document.getElementById('upload-select-jenjang').value : this.activeJenjang;
    const mapel = document.getElementById('upload-select-mapel') ? document.getElementById('upload-select-mapel').value : '';
    const bab = document.getElementById('upload-select-bab') ? document.getElementById('upload-select-bab').value : '';
    const subbab = document.getElementById('upload-select-subbab') ? document.getElementById('upload-select-subbab').value : '';
    const deskripsiEl = document.getElementById('upload-deskripsi-input');
    const deskripsi = deskripsiEl ? deskripsiEl.value.trim() : '';
    const halamanEl = document.getElementById('upload-input-halaman');
    const halaman = (halamanEl && halamanEl.value) ? Number(halamanEl.value) : 20;
    const errorEl = document.getElementById('upload-error-msg');

    if (!jenjang || !mapel || !bab || !subbab) {
      if (errorEl) errorEl.textContent = 'Harap lengkapi pilihan jenjang, mata pelajaran, bab, dan sub-bab.';
      return;
    }

    if (!this.selectedFile) {
      if (errorEl) errorEl.textContent = 'Pilih berkas bahan ajar terlebih dahulu.';
      return;
    }

    try {
      const formData = new FormData();
      formData.append('jenjang', jenjang);
      formData.append('kelas', this.activeJenjang === 'SNBT' ? '' : (this.activeKelas || ''));
      formData.append('mapel', mapel);
      formData.append('bab', bab);
      formData.append('subbab', subbab);
      formData.append('deskripsi', deskripsi);
      formData.append('halaman', halaman);
      formData.append('file', this.selectedFile);
      formData.append('nama_asli', this.selectedFile.name);
      formData.append('file_size_bytes', this.selectedFile.size);
      formData.append('uploaded_by_name', this.currentUser ? this.currentUser.nama_lengkap : 'Tentor');

      await Api.uploadModul(token, formData);
      if (deskripsiEl) deskripsiEl.value = '';
      this.closeModalUpload();
      App.showToast(`Bahan ajar "${this.selectedFile.name}" berhasil diunggah dan terdistribusi ke siswa!`, 'success');
      await this.loadKurikulum();
      if (typeof App !== 'undefined' && App.loadTentorPreview) {
        await App.loadTentorPreview();
      }
    } catch (err) {
      if (errorEl) errorEl.textContent = err.message || 'Gagal mengunggah modul.';
      else App.showToast(err.message || 'Gagal mengunggah modul.', 'error');
    }
  },

  async confirmDeleteModul(modulId, modulNama) {
    const ok = await App.confirmDialog({
      title: 'Hapus Modul PDF',
      message: `Hapus modul "${modulNama}" dari repositori sistem? Modul yang dihapus tidak dapat diakses kembali oleh siswa.`,
      confirmText: 'Ya, Hapus Modul',
      isDanger: true
    });
    if (!ok) return;

    // Optimistic UI update: langsung hapus elemen baris dari tampilan tanpa harus tunggu reload
    const rowEl = document.getElementById(`file-row-${modulId}`);
    if (rowEl) rowEl.remove();

    const token = Auth.getToken();
    try {
      await Api.deleteModul(token, modulId);
      App.showToast('Modul berhasil dihapus dari repositori.', 'success');
      await this.loadKurikulum();
      if (typeof App !== 'undefined' && App.loadTentorPreview) {
        await App.loadTentorPreview();
      }
    } catch (err) {
      App.showToast(err.message || 'Gagal menghapus modul.', 'error');
      // Pulihkan tampilan jika terjadi kegagalan jaringan
      await this.loadKurikulum();
    }
  },

  bindEvents() {
    // Dynamic change listeners on upload selects
    const selectMapel = document.getElementById('upload-select-mapel');
    const selectBab = document.getElementById('upload-select-bab');
    const fileInput = document.getElementById('upload-pdf-file');
    const dropzone = document.getElementById('upload-dropzone');
    const btnRemoveFile = document.getElementById('btn-remove-upload-file');

    if (selectMapel) {
      selectMapel.onchange = () => {
        this.populateUploadSelects(selectMapel.value, '', '');
      };
    }

    if (selectBab) {
      selectBab.onchange = () => {
        this.populateUploadSelects(selectMapel ? selectMapel.value : '', selectBab.value, '');
      };
    }

    if (fileInput) {
      fileInput.onchange = (e) => {
        if (e.target.files && e.target.files[0]) {
          this.handleFileSelect(e.target.files[0]);
        }
      };
    }

    if (dropzone) {
      dropzone.ondragover = (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      };
      dropzone.ondragleave = () => {
        dropzone.classList.remove('drag-over');
      };
      dropzone.ondrop = (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          this.handleFileSelect(e.dataTransfer.files[0]);
        }
      };
    }

    if (btnRemoveFile) {
      btnRemoveFile.onclick = () => this.resetUploadForm();
    }

    // Forms
    const formMapel = document.getElementById('form-tambah-mapel');
    if (formMapel) formMapel.onsubmit = (e) => this.submitTambahMapel(e);

    const formBab = document.getElementById('form-tambah-bab');
    if (formBab) formBab.onsubmit = (e) => this.submitTambahBab(e);

    const formSubbab = document.getElementById('form-tambah-subbab');
    if (formSubbab) formSubbab.onsubmit = (e) => this.submitTambahSubbab(e);

    const formUpload = document.getElementById('form-upload-modul');
    if (formUpload) formUpload.onsubmit = (e) => this.submitUploadModul(e);
  }
};

if (typeof window !== 'undefined') {
  window.Tentor = Tentor;
}

