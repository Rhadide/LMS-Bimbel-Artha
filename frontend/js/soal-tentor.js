// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - SOAL CONTROLLER TENTOR
// Tampilan asli Kuis Tentor yang diringkas kata-katanya (Tab "Soal" & "Hasil")
// serta mendukung penugasan mapel per kelas dari Master Admin.
// ==============================================================================

const SoalTentor = {
  currentView: 'list', // 'list' | 'workspace'
  kuisList: [],
  kurikulumStructure: [],

  activeWorkspaceId: null,
  activeWorkspaceTab: 'editor', // 'editor' | 'analisis'
  activeKuisDetail: null,
  expandedStudentId: null,
  analisisSubTab: 'rekap',
  builderSoalList: [],

  searchQuery: '',
  filterStatus: 'Semua',
  activeJenjangOverride: null,

  getTentorUser() {
    return typeof Auth !== 'undefined' ? (Auth.getUser() || {}) : {};
  },

  getTentorJenjangList() {
    const user = this.getTentorUser();
    if (Array.isArray(user.penugasan) && user.penugasan.length) {
      return Array.from(new Set(user.penugasan.map(p => p.jenjang).filter(Boolean)));
    }
    if (Array.isArray(user.kelas_ajar) && user.kelas_ajar.length) {
      return ['SMP', 'SMA', 'SNBT'].filter(j => user.kelas_ajar.some(k => k.jenjang === j));
    }
    return (user.jenjang && user.jenjang !== 'Semua') ? [user.jenjang] : ['SMP', 'SMA', 'SNBT'];
  },

  getTentorJenjang() {
    const list = this.getTentorJenjangList();
    if (this.activeJenjangOverride && list.includes(this.activeJenjangOverride)) {
      return this.activeJenjangOverride;
    }
    return list[0] || 'SMA';
  },

  getTentorKelasList(jenjang = null) {
    const j = jenjang || this.getTentorJenjang();
    if (j === 'SNBT') return [];
    const user = this.getTentorUser();
    if (Array.isArray(user.penugasan) && user.penugasan.length) {
      const kl = Array.from(new Set(user.penugasan.filter(p => p.jenjang === j && p.kelas).map(p => p.kelas)));
      if (kl.length) return kl;
    }
    if (Array.isArray(user.kelas_ajar) && user.kelas_ajar.length) {
      const kl = user.kelas_ajar.filter(k => k.jenjang === j && k.kelas).map(k => k.kelas);
      if (kl.length) return kl;
    }
    return j === 'SMA' ? ['Kelas 10', 'Kelas 11', 'Kelas 12'] : ['Kelas 7', 'Kelas 8', 'Kelas 9'];
  },

  getAllowedMapelList(jenjang = null, kelas = null) {
    const j = jenjang || this.getTentorJenjang();
    const user = this.getTentorUser();
    if (Array.isArray(user.penugasan) && user.penugasan.length) {
      const matched = user.penugasan.filter(p => p.jenjang === j && (!kelas || !p.kelas || p.kelas === kelas));
      const names = Array.from(new Set(matched.reduce((acc, p) => acc.concat(p.mapel || []), [])));
      if (names.length) return names;
    }
    if (this.kurikulumStructure && this.kurikulumStructure.length > 0) {
      return this.kurikulumStructure.map(m => m.nama);
    }
    if (j === 'SNBT') {
      return [
        'Penalaran Umum (PU)',
        'Pengetahuan dan Pemahaman Umum (PPU)',
        'Pemahaman Bacaan dan Menulis (PBM)',
        'Pengetahuan Kuantitatif (PK)',
        'Literasi dalam Bahasa Indonesia',
        'Literasi dalam Bahasa Inggris',
        'Penalaran Matematika'
      ];
    }
    if (j === 'SMP') return ['Matematika', 'IPA'];
    return ['Matematika', 'Fisika', 'Kimia'];
  },

  getBabsForMapel(mapelName) {
    if (!this.kurikulumStructure || this.kurikulumStructure.length === 0) return [];
    const m = this.kurikulumStructure.find(x => x.nama.toLowerCase() === (mapelName || '').toLowerCase());
    return m ? (m.bab || []) : [];
  },

  getSubbabsForBab(babId) {
    if (!babId || !this.kurikulumStructure) return [];
    for (const m of this.kurikulumStructure) {
      const b = (m.bab || []).find(x => x.id === Number(babId));
      if (b) return b.subbab || [];
    }
    return [];
  },

  esc(txt) {
    return (txt || '').toString().replace(/</g, '&lt;').replace(/>/g, '&gt;');
  },

  async init() {
    const page = document.getElementById('tentor-page-soal');
    if (!page) return;

    await this.loadStructure();

    if (this.currentView === 'workspace' && this.activeWorkspaceId) {
      await this.openQuizWorkspace(this.activeWorkspaceId, this.activeWorkspaceTab);
      return;
    }

    this.currentView = 'list';
    this.renderCatalogView();
    await this.loadKuisList();
  },

  async loadStructure(kelas = null) {
    try {
      const token = typeof Auth !== 'undefined' ? Auth.getToken() : null;
      const jenjang = this.getTentorJenjang();
      const res = await Api.getKurikulumStructure(token, jenjang, kelas, null);
      const j = (res && res.data) ? res.data[0] : null;
      this.kurikulumStructure = j ? (j.mata_pelajaran || []) : [];
    } catch (e) {
      console.warn('Gagal memuat struktur kurikulum:', e);
    }
  },

  // ============================================================================
  // VIEW 1: KATALOG KUIS (Tampilan Asli Kartu Grid, Teks Diringkas)
  // ============================================================================
  renderCatalogView() {
    const page = document.getElementById('tentor-page-soal');
    if (!page) return;

    const jenjangList = this.getTentorJenjangList();
    const activeJ = this.getTentorJenjang();

    page.innerHTML = `
      <div style="width: 100%; padding-bottom: 48px;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px; margin-bottom: 20px;">
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <h1 style="font-size: 24px; font-weight: 800; color: #0F172A; letter-spacing: -0.02em; margin: 0;">Kuis</h1>
            ${jenjangList.length > 1 ? `
              <div style="display:inline-flex;gap:4px;background:#F1F5F9;padding:3px;border-radius:8px;">
                ${jenjangList.map(j => `<button type="button" onclick="SoalTentor.activeJenjangOverride='${j}';SoalTentor.init()" style="padding:4px 10px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;border:none;background:${activeJ === j ? '#2563EB' : 'transparent'};color:${activeJ === j ? '#fff' : '#475569'};">${j}</button>`).join('')}
              </div>
            ` : ''}
          </div>
          <button type="button" class="btn-primary-action" onclick="SoalTentor.openCreateQuizModal()" style="padding: 10px 18px; font-size: 13.5px; font-weight: 700; display: inline-flex; align-items: center; gap: 8px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Buat Kuis
          </button>
        </div>

        <div style="display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; align-items: center; background: #ffffff; padding: 12px 16px; border-radius: 14px; border: 1px solid #e2e8f0;">
          <div style="flex: 1; min-width: 240px;">
            <input type="text" id="filter-quiz-search" placeholder="Cari kuis…" value="${this.esc(this.searchQuery)}" oninput="SoalTentor.onSearchInput(this.value)" style="width: 100%; padding: 9px 14px; border: 1px solid #e2e8f0; border-radius: 9px; font-size: 13.5px; color: #1e293b; outline: none;">
          </div>
          <select id="filter-quiz-status" onchange="SoalTentor.onStatusFilterChange(this.value)" style="padding: 9px 14px; border: 1px solid #e2e8f0; border-radius: 9px; font-size: 13px; font-weight: 600; color: #334155; background: #ffffff; outline: none;">
            <option value="Semua" ${this.filterStatus === 'Semua' ? 'selected' : ''}>Semua Status</option>
            <option value="ACTIVE" ${this.filterStatus === 'ACTIVE' ? 'selected' : ''}>Aktif</option>
            <option value="DRAFT" ${this.filterStatus === 'DRAFT' ? 'selected' : ''}>Draft</option>
            <option value="CLOSED" ${this.filterStatus === 'CLOSED' ? 'selected' : ''}>Ditutup</option>
          </select>
        </div>

        <div id="quiz-list-grid" class="i2-grid-2"></div>

        <div id="quiz-empty-state" class="empty-state" style="display: none; padding: 52px 20px; background: #ffffff; border-radius: 16px; border: 1px dashed #cbd5e1; margin-top: 16px; text-align: center;">
          <p style="color: #64748B; font-size: 14px; margin-bottom: 14px;">Belum ada paket kuis.</p>
          <button type="button" class="btn-primary-action" onclick="SoalTentor.openCreateQuizModal()">+ Buat Kuis</button>
        </div>
      </div>

      <div id="create-quiz-modal-container"></div>
    `;
  },

  async loadKuisList() {
    const token = Auth.getToken();
    try {
      const res = await Api.getKuisList(token);
      this.kuisList = (res && res.data) ? res.data : [];
      this.renderKuisCards();
    } catch (e) {
      App.showToast(e.message || 'Gagal memuat daftar kuis.', 'error');
    }
  },

  onSearchInput(val) {
    this.searchQuery = val.trim();
    this.renderKuisCards();
  },

  onStatusFilterChange(val) {
    this.filterStatus = val;
    this.renderKuisCards();
  },

  renderKuisCards() {
    const grid = document.getElementById('quiz-list-grid');
    const empty = document.getElementById('quiz-empty-state');
    if (!grid) return;

    const activeJ = this.getTentorJenjang();
    let list = this.kuisList.filter(k => !k.jenjang || k.jenjang === activeJ);
    if (this.filterStatus !== 'Semua') {
      list = list.filter(k => k.status === this.filterStatus);
    }
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(k => (k.judul || '').toLowerCase().includes(q) || (k.mapel || '').toLowerCase().includes(q) || (k.bab_judul || '').toLowerCase().includes(q));
    }

    if (list.length === 0) {
      grid.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    if (empty) empty.style.display = 'none';

    grid.innerHTML = list.map(k => {
      const statusBadge = k.status === 'ACTIVE'
        ? `<span class="i2-badge i2-badge-green"><span style="width:6px;height:6px;border-radius:9999px;background:#10B981;display:inline-block;margin-right:4px;"></span>Aktif</span>`
        : (k.status === 'CLOSED'
            ? `<span class="i2-badge i2-badge-red">Ditutup</span>`
            : `<span class="i2-badge i2-badge-amber">Draft</span>`);

      const jmlSoal = k.jumlah_soal || (k.soal_ids || []).length;
      const subMeta = [k.mapel, k.kelas && k.jenjang !== 'SNBT' ? k.kelas : null].filter(Boolean).join(' · ');

      return `
        <div class="kuis-card" style="display: flex; flex-direction: column; justify-content: space-between; padding: 20px; border-radius: 16px; border: 1px solid #e2e8f0; background: #ffffff; box-shadow: 0 1px 3px rgba(15,23,42,0.04);">
          <div class="kuis-card-top">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px;">
              <span style="font-size: 12.5px; font-weight: 700; color: #2563EB;">${this.esc(subMeta)}</span>
              ${statusBadge}
            </div>

            <div class="kuis-card-title" onclick="SoalTentor.openQuizWorkspace(${k.id})" style="font-size: 17px; font-weight: 800; color: #0F172A; cursor: pointer; margin-bottom: 12px; line-height: 1.35;">
              ${this.esc(k.judul)}
            </div>

            <div style="display: flex; align-items: center; gap: 16px; font-size: 13px; color: #475569; padding: 10px 14px; background: #f8fafc; border-radius: 10px; border: 1px solid #f1f5f9; margin-bottom: 14px; flex-wrap: wrap;">
              <span>${k.durasi_menit} Menit</span>
              <span style="font-weight: 700; color: #2563EB;">${jmlSoal} Soal</span>
              <span>${k.peserta || 0} Peserta</span>
            </div>
          </div>

          <div style="display: flex; gap: 8px; flex-wrap: wrap; padding-top: 12px; border-top: 1px solid #F1F5F9;">
            <button type="button" class="btn-primary-action" onclick="SoalTentor.openQuizWorkspace(${k.id})" style="flex: 1 1 140px; padding: 9px 14px; font-size: 13px; font-weight: 700;">
              Buka
            </button>
            ${k.status === 'ACTIVE' ? `
              <button type="button" class="btn-secondary" onclick="SoalTentor.toggleKuisStatus(${k.id}, 'CLOSED')" style="padding: 9px 12px; font-size: 12.5px; color: #DC2626; border-color: #FECACA;">
                Tutup
              </button>
            ` : `
              <button type="button" class="btn-secondary" onclick="SoalTentor.toggleKuisStatus(${k.id}, 'ACTIVE')" style="padding: 9px 12px; font-size: 12.5px; color: #16A34A; border-color: #BBF7D0;">
                Aktifkan
              </button>
            `}
            <button type="button" class="btn-secondary" onclick="SoalTentor.deleteKuis(${k.id})" title="Hapus" style="padding: 9px 12px; color: #DC2626; border-color: #FECACA; background: #FEF2F2;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');
  },

  async toggleKuisStatus(id, newStatus) {
    const token = Auth.getToken();
    try {
      await Api.setKuisStatus(token, id, newStatus);
      App.showToast(newStatus === 'ACTIVE' ? 'Kuis diaktifkan' : 'Kuis ditutup', 'success');
      await this.loadKuisList();
    } catch (e) {
      App.showToast(e.message || 'Gagal mengubah status kuis.', 'error');
    }
  },

  async deleteKuis(id) {
    const ok = await App.confirmDialog({
      title: 'Hapus Kuis?',
      message: 'Kuis beserta seluruh soalnya akan dihapus permanen.',
      confirmText: 'Hapus'
    });
    if (!ok) return;
    const token = Auth.getToken();
    try {
      await Api.hapusKuis(token, id);
      App.showToast('Kuis dihapus', 'success');
      await this.loadKuisList();
    } catch (e) {
      App.showToast(e.message || 'Gagal menghapus kuis.', 'error');
    }
  },

  // ============================================================================
  // MODAL BUAT KUIS BARU (Tampilan Asli, Teks Ringkas)
  // ============================================================================
  openCreateQuizModal() {
    const container = document.getElementById('create-quiz-modal-container');
    if (!container) return;

    const jenjang = this.getTentorJenjang();
    const kelasOptions = this.getTentorKelasList(jenjang);
    const defaultKelas = jenjang === 'SNBT' ? null : (kelasOptions[0] || null);
    const allowedMapels = this.getAllowedMapelList(jenjang, defaultKelas);
    const defaultMapel = allowedMapels[0] || 'Matematika';

    container.innerHTML = `
      <div class="clean-modal-backdrop" onclick="if(event.target === this) SoalTentor.closeCreateQuizModal()">
        <form id="form-create-quiz" onsubmit="SoalTentor.submitCreateQuiz(event)" class="clean-modal-card" style="width: 640px; max-width: 92vw; max-height: 90vh; overflow: hidden; display: flex; flex-direction: column;">
          <div class="clean-modal-header">
            <h2 class="clean-modal-title">Buat Kuis</h2>
            <button type="button" class="clean-modal-close" onclick="SoalTentor.closeCreateQuizModal()" aria-label="Tutup">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>

          <div class="clean-modal-body" style="overflow-y: auto; flex: 1; padding: 18px 24px; display: flex; flex-direction: column; gap: 14px;">
            <div>
              <label class="form-label" style="display: block; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 5px;">Judul Kuis</label>
              <input type="text" id="input-quiz-title" class="form-input" placeholder="Judul kuis" required style="width: 100%; padding: 9px 13px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 13.5px; color: #0f172a; outline: none;">
            </div>

            ${jenjang === 'SNBT' ? '' : `
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div>
                  <label class="form-label" style="display: block; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 5px;">Kelas</label>
                  <select id="input-quiz-kelas" required onchange="SoalTentor.onModalKelasChange()" style="width: 100%; padding: 9px 13px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 13.5px; font-weight: 600; color: #1e293b; background: #ffffff;">
                    ${kelasOptions.map(kl => `<option value="${kl}">${kl}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="form-label" style="display: block; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 5px;">Semester</label>
                  <select id="input-quiz-semester" required onchange="SoalTentor.onModalMapelCheckChange()" style="width: 100%; padding: 9px 13px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 13.5px; font-weight: 600; color: #1e293b; background: #ffffff;">
                    <option value="1">Semester 1</option>
                    <option value="2">Semester 2</option>
                  </select>
                </div>
              </div>
            `}

            <div>
              <label class="form-label" style="display: block; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 5px;">Mata Pelajaran</label>
              <div class="mapel-check-grid" id="modal-mapel-check-grid">
                ${allowedMapels.map((m, idx) => `
                  <label class="mapel-check-card ${idx === 0 ? 'checked' : ''}">
                    <input type="checkbox" name="popup_mapel" value="${this.esc(m)}" ${idx === 0 ? 'checked' : ''} onchange="SoalTentor.onModalMapelCheckChange()">
                    <span>${this.esc(m)}</span>
                  </label>
                `).join('')}
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
                <label class="form-label" style="font-size: 13px; font-weight: 700; color: #1e293b; margin: 0;">Bab</label>
                <label style="font-size: 12px; font-weight: 700; color: #2563eb; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;">
                  <input type="checkbox" id="check-all-modal-babs" onchange="SoalTentor.toggleAllModalBabs(this.checked)" style="accent-color: #2563eb;">
                  <span>Semua Bab</span>
                </label>
              </div>
              <div id="container-modal-babs-list" class="bab-checklist-panel" style="max-height: none; overflow-y: visible;"></div>
              <span id="modal-bab-counter" style="font-size: 11.5px; color: #64748B; font-weight: 600; margin-top: 4px; display: inline-block;"></span>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <div>
                <label class="form-label" style="display: block; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 5px;">Durasi (Menit)</label>
                <input type="number" id="input-quiz-durasi" min="5" max="300" value="30" required style="width: 100%; padding: 9px 13px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 13.5px; font-weight: 700; color: #0f172a;">
              </div>
              <div>
                <label class="form-label" style="display: block; font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 5px;">Status</label>
                <select id="input-quiz-status" style="width: 100%; padding: 9px 13px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 13.5px; font-weight: 600; color: #1e293b; background: #ffffff;">
                  <option value="ACTIVE" selected>Aktif</option>
                  <option value="DRAFT">Draft</option>
                </select>
              </div>
            </div>
          </div>

          <div class="clean-modal-footer" style="flex-shrink: 0;">
            <button type="button" class="btn-secondary" onclick="SoalTentor.closeCreateQuizModal()" style="padding: 9px 18px;">Batal</button>
            <button type="submit" class="btn-primary-action" style="padding: 9px 22px;">Buat Kuis</button>
          </div>
        </form>
      </div>
    `;

    this.renderModalBabsChecklist([defaultMapel]);
  },

  async onModalKelasChange() {
    const jenjang = this.getTentorJenjang();
    const kelas = document.getElementById('input-quiz-kelas')?.value || null;
    await this.loadStructure(kelas);
    const allowedMapels = this.getAllowedMapelList(jenjang, kelas);
    const grid = document.getElementById('modal-mapel-check-grid');
    if (grid) {
      grid.innerHTML = allowedMapels.map((m, idx) => `
        <label class="mapel-check-card ${idx === 0 ? 'checked' : ''}">
          <input type="checkbox" name="popup_mapel" value="${this.esc(m)}" ${idx === 0 ? 'checked' : ''} onchange="SoalTentor.onModalMapelCheckChange()">
          <span>${this.esc(m)}</span>
        </label>
      `).join('');
    }
    this.onModalMapelCheckChange();
  },

  onModalMapelCheckChange() {
    const checkboxes = Array.from(document.querySelectorAll('input[name="popup_mapel"]'));
    checkboxes.forEach(cb => {
      const parent = cb.closest('.mapel-check-card');
      if (parent) parent.classList.toggle('checked', cb.checked);
    });
    const checkedMapels = checkboxes.filter(cb => cb.checked).map(cb => cb.value);
    this.renderModalBabsChecklist(checkedMapels);
  },

  renderModalBabsChecklist(selectedMapels = []) {
    const container = document.getElementById('container-modal-babs-list');
    const counter = document.getElementById('modal-bab-counter');
    const checkAll = document.getElementById('check-all-modal-babs');
    if (!container) return;

    const kelasEl = document.getElementById('input-quiz-kelas');
    const semEl = document.getElementById('input-quiz-semester');
    const selectedKelas = kelasEl ? kelasEl.value : '';
    const selectedSem = semEl && semEl.value ? Number(semEl.value) : null;

    if (!selectedMapels.length) {
      container.innerHTML = `<div style="padding: 16px; text-align: center; color: #94A3B8; font-size: 13px;">Pilih mata pelajaran.</div>`;
      if (counter) counter.textContent = '';
      if (checkAll) { checkAll.checked = false; checkAll.disabled = true; }
      return;
    }

    if (checkAll) checkAll.disabled = false;
    let html = '';
    let totalBabCount = 0;

    selectedMapels.forEach(mapelName => {
      let babs = this.getBabsForMapel(mapelName);
      if (selectedKelas) babs = babs.filter(b => !b.kelas || b.kelas === selectedKelas);
      if (selectedSem && babs.some(b => b.semester)) babs = babs.filter(b => !b.semester || Number(b.semester) === selectedSem);

      if (selectedMapels.length > 1) html += `<div class="modal-mapel-subheading">${this.esc(mapelName)}</div>`;
      babs.forEach(b => {
        totalBabCount++;
        html += `
          <label class="bab-check-card checked">
            <input type="checkbox" class="popup-bab-item" value="${b.id}" data-mapel="${this.esc(mapelName)}" data-judul="${this.esc(b.judul)}" checked onchange="SoalTentor.onModalBabItemChange()">
            <span style="flex: 1;">${this.esc(b.judul)}</span>
          </label>`;
      });
    });

    container.innerHTML = html || `<div style="padding: 14px; color: #94a3b8; font-size: 12.5px;">Belum ada bab.</div>`;
    if (counter) counter.textContent = `${totalBabCount} bab dipilih`;
    if (checkAll) checkAll.checked = totalBabCount > 0;
  },

  toggleAllModalBabs(checked) {
    document.querySelectorAll('.popup-bab-item').forEach(cb => {
      cb.checked = checked;
      cb.closest('.bab-check-card')?.classList.toggle('checked', checked);
    });
    this.updateModalBabCounter();
  },

  onModalBabItemChange() {
    const items = Array.from(document.querySelectorAll('.popup-bab-item'));
    items.forEach(cb => cb.closest('.bab-check-card')?.classList.toggle('checked', cb.checked));
    const checkAll = document.getElementById('check-all-modal-babs');
    if (checkAll) checkAll.checked = items.length > 0 && items.every(cb => cb.checked);
    this.updateModalBabCounter();
  },

  updateModalBabCounter() {
    const counter = document.getElementById('modal-bab-counter');
    const items = Array.from(document.querySelectorAll('.popup-bab-item'));
    const n = items.filter(cb => cb.checked).length;
    if (counter) counter.textContent = `${n} bab dipilih`;
  },

  closeCreateQuizModal() {
    const container = document.getElementById('create-quiz-modal-container');
    if (container) container.innerHTML = '';
  },

  async submitCreateQuiz(e) {
    e.preventDefault();
    const token = Auth.getToken();
    const judul = document.getElementById('input-quiz-title').value.trim();
    const durasi = Number(document.getElementById('input-quiz-durasi').value) || 30;
    const status = document.getElementById('input-quiz-status').value;
    const checkedMapels = Array.from(document.querySelectorAll('input[name="popup_mapel"]:checked')).map(el => el.value);
    if (!checkedMapels.length) return App.showToast('Pilih minimal 1 mata pelajaran.', 'error');

    const checkedBabEls = Array.from(document.querySelectorAll('.popup-bab-item:checked'));
    const selectedBabIds = checkedBabEls.map(el => Number(el.value));
    const selectedBabJuduls = checkedBabEls.map(el => el.getAttribute('data-judul'));
    if (!judul) return App.showToast('Judul kuis wajib diisi.', 'error');

    const jenjang = this.getTentorJenjang();
    const selectedKelas = document.getElementById('input-quiz-kelas')?.value || '';
    const semester = Number(document.getElementById('input-quiz-semester')?.value) || 1;
    const defaultKelas = jenjang === 'SNBT' ? 'Persiapan SNBT' : selectedKelas;

    let babJudul = null;
    let babId = null;
    if (selectedBabIds.length === 1) {
      babId = selectedBabIds[0];
      babJudul = selectedBabJuduls[0];
    } else if (selectedBabIds.length > 1) {
      babId = selectedBabIds[0];
      babJudul = `${selectedBabIds.length} Bab`;
    }

    const payload = {
      judul,
      deskripsi: '',
      durasi_menit: durasi,
      jenjang,
      kelas: defaultKelas,
      semester,
      mapel: jenjang === 'SNBT' && checkedMapels.length > 1 ? 'Simulasi UTBK / SNBT' : checkedMapels.join(', '),
      mapels: jenjang === 'SNBT' && checkedMapels.length > 1 ? ['Simulasi UTBK / SNBT'] : checkedMapels,
      bab_id: babId,
      bab_judul: babJudul,
      bab_ids: selectedBabIds,
      status,
      soal_list: []
    };

    try {
      const res = await Api.tambahKuis(token, payload);
      this.closeCreateQuizModal();
      App.showToast('Kuis dibuat', 'success');
      const createdId = res && res.data ? res.data.id : null;
      if (createdId) await this.openQuizWorkspace(createdId, 'editor');
      else await this.loadKuisList();
    } catch (err) {
      App.showToast(err.message || 'Gagal membuat kuis.', 'error');
    }
  },

  // ============================================================================
  // VIEW 2: WORKSPACE KUIS (Tab "Soal" & "Hasil", Bersih tanpa label berulang)
  // ============================================================================
  async openQuizWorkspace(kuisId, initialTab = 'editor') {
    const token = Auth.getToken();
    this.activeWorkspaceId = kuisId;
    this.activeWorkspaceTab = initialTab;
    this.currentView = 'workspace';

    try {
      const res = await Api.getKuisDetail(token, kuisId);
      this.activeKuisDetail = res.data;
      const k = this.activeKuisDetail;
      await this.loadStructure(k.jenjang === 'SNBT' ? null : k.kelas);

      const selectedMapels = (k.mapels && k.mapels.length > 0)
        ? k.mapels
        : (k.mapel ? k.mapel.split(',').map(s => s.trim()).filter(Boolean) : ['Matematika']);
      const defaultMapel = selectedMapels[0] || 'Matematika';

      let babs = this.getBabsForMapel(defaultMapel);
      if (k.bab_ids && Array.isArray(k.bab_ids) && k.bab_ids.length > 0) {
        const filtered = babs.filter(b => k.bab_ids.includes(b.id));
        if (filtered.length > 0) babs = filtered;
      }

      const defaultBabId = k.bab_id || (babs.length > 0 ? babs[0].id : null);
      const defaultBabJudul = k.bab_judul || (babs.length > 0 ? babs[0].judul : null);
      const subbabs = defaultBabId ? this.getSubbabsForBab(defaultBabId) : [];
      const defaultSubbabId = subbabs.length > 0 ? subbabs[0].id : null;
      const defaultSubbabJudul = subbabs.length > 0 ? subbabs[0].judul : null;

      this.builderSoalList = (k.soal || []).map(q => {
        const qMapel = q.mapel || defaultMapel;
        let qBabs = this.getBabsForMapel(qMapel);
        if (k.bab_ids && Array.isArray(k.bab_ids) && k.bab_ids.length > 0) {
          const filtered = qBabs.filter(b => k.bab_ids.includes(b.id));
          if (filtered.length > 0) qBabs = filtered;
        }
        const qBabId = q.bab_id || (qBabs.length > 0 ? qBabs[0].id : defaultBabId);
        const qSubbabs = qBabId ? this.getSubbabsForBab(qBabId) : [];
        const qSubbabId = q.subbab_id || (qSubbabs.length > 0 ? qSubbabs[0].id : defaultSubbabId);

        return {
          id: q.id,
          teks: q.teks || '',
          gambar: q.gambar || null,
          mapel: qMapel,
          bab_id: qBabId,
          bab_judul: q.bab_judul || defaultBabJudul,
          subbab_id: qSubbabId,
          subbab_judul: q.subbab_judul || defaultSubbabJudul,
          opsi: {
            A: { teks: q.opsi?.A?.teks || '', gambar: q.opsi?.A?.gambar || null },
            B: { teks: q.opsi?.B?.teks || '', gambar: q.opsi?.B?.gambar || null },
            C: { teks: q.opsi?.C?.teks || '', gambar: q.opsi?.C?.gambar || null },
            D: { teks: q.opsi?.D?.teks || '', gambar: q.opsi?.D?.gambar || null },
            E: { teks: q.opsi?.E?.teks || '', gambar: q.opsi?.E?.gambar || null }
          },
          kunci: q.kunci || 'A',
          pembahasan: q.pembahasan || '',
          gambar_pembahasan: q.gambar_pembahasan || null
        };
      });

      if (this.builderSoalList.length === 0) {
        this.builderSoalList.push(this.createNewBlankQuestion(defaultMapel, defaultBabId, defaultBabJudul, defaultSubbabId, defaultSubbabJudul));
      }

      this.renderWorkspace();
    } catch (e) {
      App.showToast('Gagal membuka kuis: ' + e.message, 'error');
      this.backToCatalog();
    }
  },

  createNewBlankQuestion(defaultMapel = 'Matematika', defaultBabId = null, defaultBabJudul = null, defaultSubbabId = null, defaultSubbabJudul = null) {
    const babs = this.getBabsForMapel(defaultMapel);
    const bId = defaultBabId || (babs.length > 0 ? babs[0].id : 1);
    const bJudul = defaultBabJudul || (babs.length > 0 ? babs[0].judul : 'Bab 1');
    const subs = this.getSubbabsForBab(bId);
    const sId = defaultSubbabId || (subs.length > 0 ? subs[0].id : 1);
    const sJudul = defaultSubbabJudul || (subs.length > 0 ? subs[0].judul : 'Sub-bab 1.1');

    return {
      id: null,
      teks: '',
      gambar: null,
      mapel: defaultMapel,
      bab_id: bId,
      bab_judul: bJudul,
      subbab_id: sId,
      subbab_judul: sJudul,
      opsi: {
        A: { teks: '', gambar: null },
        B: { teks: '', gambar: null },
        C: { teks: '', gambar: null },
        D: { teks: '', gambar: null },
        E: { teks: '', gambar: null }
      },
      kunci: 'A',
      pembahasan: '',
      gambar_pembahasan: null
    };
  },

  switchWorkspaceTab(tab) {
    this.activeWorkspaceTab = tab;
    this.renderWorkspace();
  },

  backToCatalog() {
    this.currentView = 'list';
    this.activeWorkspaceId = null;
    this.activeKuisDetail = null;
    this.renderCatalogView();
    this.loadKuisList();
  },

  renderWorkspace() {
    const page = document.getElementById('tentor-page-soal');
    if (!page || !this.activeKuisDetail) return;

    const k = this.activeKuisDetail;
    const metaLine = [k.mapel, k.kelas && k.jenjang !== 'SNBT' ? k.kelas : null, `${k.durasi_menit} mnt`].filter(Boolean).join(' · ');

    page.innerHTML = `
      <div class="quiz-workspace-container" style="max-width: none;">
        <div class="workspace-top-bar">
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <button type="button" class="btn-secondary" onclick="SoalTentor.backToCatalog()" style="padding: 8px 14px; font-weight: 600;">
              ← Kembali
            </button>

            <div class="workspace-tabs">
              <button type="button" class="workspace-tab-btn ${this.activeWorkspaceTab === 'editor' ? 'active' : ''}" onclick="SoalTentor.switchWorkspaceTab('editor')">
                Soal
              </button>
              <button type="button" class="workspace-tab-btn ${this.activeWorkspaceTab === 'analisis' ? 'active' : ''}" onclick="SoalTentor.switchWorkspaceTab('analisis')">
                Hasil
              </button>
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 10px;">
            ${k.status === 'ACTIVE' ? `
              <button type="button" class="btn-secondary" onclick="SoalTentor.toggleWorkspaceStatus('CLOSED')" style="padding: 8px 14px; font-weight: 600; color: #DC2626; border-color: #FECACA;">
                Tutup Sesi
              </button>
            ` : `
              <button type="button" class="btn-secondary" onclick="SoalTentor.toggleWorkspaceStatus('ACTIVE')" style="padding: 8px 14px; font-weight: 600; color: #16A34A; border-color: #BBF7D0;">
                Buka Sesi
              </button>
            `}
            ${this.activeWorkspaceTab === 'editor' ? `
              <button type="button" class="btn-primary-action" onclick="SoalTentor.saveWorkspaceQuestions()" style="padding: 8px 18px; font-weight: 700;">
                Simpan
              </button>
            ` : ''}
          </div>
        </div>

        <div class="workspace-header-card" style="padding: 18px 22px;">
          <h1 style="font-size: 21px; font-weight: 800; color: #0F172A; margin: 0 0 4px 0;">${this.esc(k.judul)}</h1>
          <div style="font-size: 13px; color: #64748B;">${this.esc(metaLine)}</div>
        </div>

        ${this.activeWorkspaceTab === 'editor'
          ? this.renderEditorTabHtml()
          : this.renderAnalisisTabHtml()}
      </div>
    `;
  },

  async toggleWorkspaceStatus(newStatus) {
    try {
      await Api.setKuisStatus(Auth.getToken(), this.activeWorkspaceId, newStatus);
      this.activeKuisDetail.status = newStatus;
      App.showToast(newStatus === 'ACTIVE' ? 'Sesi dibuka' : 'Sesi ditutup', 'success');
      this.renderWorkspace();
    } catch (e) {
      App.showToast(e.message || 'Gagal mengubah status.', 'error');
    }
  },

  renderEditorTabHtml() {
    return `
      <div>
        <div id="gform-questions-stack" class="gform-stack">
          ${this.builderSoalList.map((q, idx) => this.renderSingleQuestionCard(q, idx)).join('')}
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; padding: 18px 22px; background: #ffffff; border-radius: 14px; border: 1px solid #e2e8f0; margin-top: 20px;">
          <button type="button" class="btn-secondary" onclick="SoalTentor.addQuestionCard()" style="padding: 9px 16px; font-weight: 700;">+ Tambah Soal</button>
          <button type="button" class="btn-primary-action" onclick="SoalTentor.saveWorkspaceQuestions()" style="padding: 9px 22px; font-weight: 700;">Simpan</button>
        </div>
      </div>
    `;
  },

  renderSingleQuestionCard(q, idx) {
    const qNum = idx + 1;
    const OPSI_KEYS = ['A', 'B', 'C', 'D', 'E'];
    const k = this.activeKuisDetail || {};

    const selectedMapels = (k.mapels && k.mapels.length > 0)
      ? k.mapels
      : (k.mapel ? k.mapel.split(',').map(s => s.trim()).filter(Boolean) : ['Matematika']);
    const hasMultipleMapels = selectedMapels.length > 1;
    if (!q.mapel || !selectedMapels.includes(q.mapel)) q.mapel = selectedMapels[0] || 'Matematika';

    let babs = this.getBabsForMapel(q.mapel);
    if (k.bab_ids && Array.isArray(k.bab_ids) && k.bab_ids.length > 0) {
      const filtered = babs.filter(b => k.bab_ids.includes(b.id));
      if (filtered.length > 0) babs = filtered;
    }
    const curBabId = q.bab_id || (babs.length > 0 ? babs[0].id : null);
    const subbabs = curBabId ? this.getSubbabsForBab(curBabId) : [];

    return `
      <div class="gform-question-card" id="q-card-${idx}">
        <div class="gform-card-head">
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span style="display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 8px; background: #eff6ff; color: #2563eb; font-weight: 800; font-size: 13px;">${qNum}</span>

            ${hasMultipleMapels ? `
              <select onchange="SoalTentor.onQuestionMapelChange(${idx}, this.value)" style="padding: 6px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12.5px; font-weight: 700; color: #1e293b; background: #ffffff;">
                ${selectedMapels.map(m => `<option value="${this.esc(m)}" ${q.mapel === m ? 'selected' : ''}>${this.esc(m)}</option>`).join('')}
              </select>
            ` : ''}

            ${babs.length ? `
              <select onchange="SoalTentor.onQuestionBabChange(${idx}, this.value)" style="padding: 6px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12.5px; font-weight: 600; color: #1e293b; background: #ffffff; max-width: 240px;">
                ${babs.map(b => `<option value="${b.id}" ${curBabId === b.id ? 'selected' : ''}>${this.esc(b.judul)}</option>`).join('')}
              </select>
            ` : ''}

            ${subbabs.length ? `
              <select onchange="SoalTentor.onQuestionSubbabChange(${idx}, this.value)" style="padding: 6px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 12.5px; font-weight: 600; color: #1e293b; background: #ffffff; max-width: 250px;">
                ${subbabs.map(s => `<option value="${s.id}" ${q.subbab_id === s.id ? 'selected' : ''}>${this.esc(s.judul)}</option>`).join('')}
              </select>
            ` : ''}
          </div>

          <button type="button" class="clean-modal-close" onclick="SoalTentor.removeQuestionCard(${idx})" title="Hapus" style="color: #ef4444;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>

        <div style="margin-bottom: 14px;">
          <textarea class="form-input" rows="2" placeholder="Pertanyaan…" oninput="SoalTentor.updateQuestionText(${idx}, this.value)" style="width: 100%; padding: 11px 14px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 14px; line-height: 1.5; outline: none;">${this.esc(q.teks)}</textarea>
          <div style="margin-top: 6px;">
            ${q.gambar ? `
              <div style="display: inline-flex; align-items: center; gap: 10px; padding: 6px 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <img src="${q.gambar}" alt="Soal" style="max-height: 76px; max-width: 160px; object-fit: contain; border-radius: 6px;">
                <button type="button" class="btn-secondary" onclick="SoalTentor.removeQuestionImage(${idx})" style="padding: 4px 10px; font-size: 12px; color: #dc2626;">Hapus</button>
              </div>
            ` : `
              <label style="display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 8px; border: 1px dashed #cbd5e1; background: #f8fafc; font-size: 12px; font-weight: 600; color: #475569; cursor: pointer;">
                <span>+ Gambar</span>
                <input type="file" accept="image/png,image/jpeg" style="display: none;" onchange="SoalTentor.handleQuestionImageUpload(${idx}, this)">
              </label>
            `}
          </div>
        </div>

        <div style="margin-bottom: 14px; display: flex; flex-direction: column; gap: 8px;">
          ${OPSI_KEYS.map(key => {
            const op = (q.opsi && q.opsi[key]) ? q.opsi[key] : { teks: '', gambar: null };
            const isKey = q.kunci === key;
            return `
              <div class="gform-option-row" style="align-items: center;">
                <button type="button" class="saas-opt-key ${isKey ? 'is-key' : ''}" title="Jadikan ${key} sebagai kunci" onclick="SoalTentor.updateQuestionKey(${idx}, '${key}')">${key}</button>
                <input type="text" class="gform-option-input" placeholder="Opsi ${key}" value="${this.esc(op.teks)}" oninput="SoalTentor.updateQuestionOptionText(${idx}, '${key}', this.value)">
                ${op.gambar ? `
                  <div style="display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;">
                    <img src="${op.gambar}" alt="${key}" style="max-height: 36px; max-width: 56px; object-fit: contain; border-radius: 6px; border: 1px solid #cbd5e1;">
                    <button type="button" onclick="SoalTentor.removeOptionImage(${idx}, '${key}')" style="color: #ef4444; padding: 2px 6px; font-size: 11px; font-weight: 700; cursor: pointer; border-radius: 4px; border: 1px solid #fecaca; background: #fff;">×</button>
                  </div>
                ` : `
                  <label title="Gambar opsi ${key}" style="display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; color: #475569; cursor: pointer; flex-shrink: 0;">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                    <input type="file" accept="image/png,image/jpeg" style="display: none;" onchange="SoalTentor.handleOptionImageUpload(${idx}, '${key}', this)">
                  </label>
                `}
              </div>
            `;
          }).join('')}
        </div>

        <div>
          <textarea class="form-input" rows="2" placeholder="Pembahasan (opsional)…" oninput="SoalTentor.updateQuestionPembahasan(${idx}, this.value)" style="width: 100%; padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; outline: none;">${this.esc(q.pembahasan)}</textarea>
          <div style="margin-top: 6px;">
            ${q.gambar_pembahasan ? `
              <div style="display: inline-flex; align-items: center; gap: 10px; padding: 5px 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px;">
                <img src="${q.gambar_pembahasan}" alt="Pembahasan" style="max-height: 56px; max-width: 120px; object-fit: contain; border-radius: 6px;">
                <button type="button" class="btn-secondary" onclick="SoalTentor.removePembahasanImage(${idx})" style="padding: 2px 8px; font-size: 11.5px; color: #dc2626;">Hapus</button>
              </div>
            ` : `
              <label style="display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 8px; border: 1px dashed #cbd5e1; background: #f8fafc; font-size: 12px; font-weight: 600; color: #475569; cursor: pointer;">
                <span>+ Gambar Pembahasan</span>
                <input type="file" accept="image/png,image/jpeg" style="display: none;" onchange="SoalTentor.handlePembahasanImageUpload(${idx}, this)">
              </label>
            `}
          </div>
        </div>
      </div>
    `;
  },

  onQuestionMapelChange(idx, newMapel) {
    if (!this.builderSoalList[idx]) return;
    this.builderSoalList[idx].mapel = newMapel;
    const k = this.activeKuisDetail || {};
    let babs = this.getBabsForMapel(newMapel);
    if (k.bab_ids && Array.isArray(k.bab_ids) && k.bab_ids.length > 0) {
      const filtered = babs.filter(b => k.bab_ids.includes(b.id));
      if (filtered.length > 0) babs = filtered;
    }
    if (babs.length > 0) {
      this.builderSoalList[idx].bab_id = babs[0].id;
      this.builderSoalList[idx].bab_judul = babs[0].judul;
      const subbabs = this.getSubbabsForBab(babs[0].id);
      this.builderSoalList[idx].subbab_id = subbabs.length > 0 ? subbabs[0].id : null;
      this.builderSoalList[idx].subbab_judul = subbabs.length > 0 ? subbabs[0].judul : '';
    } else {
      this.builderSoalList[idx].bab_id = null;
      this.builderSoalList[idx].bab_judul = '';
      this.builderSoalList[idx].subbab_id = null;
      this.builderSoalList[idx].subbab_judul = '';
    }
    this.renderWorkspace();
  },

  onQuestionBabChange(idx, babIdVal) {
    if (!this.builderSoalList[idx]) return;
    const bId = Number(babIdVal);
    const babs = this.getBabsForMapel(this.builderSoalList[idx].mapel);
    const foundBab = babs.find(x => x.id === bId);
    this.builderSoalList[idx].bab_id = bId;
    this.builderSoalList[idx].bab_judul = foundBab ? foundBab.judul : '';
    const subbabs = this.getSubbabsForBab(bId);
    this.builderSoalList[idx].subbab_id = subbabs.length > 0 ? subbabs[0].id : null;
    this.builderSoalList[idx].subbab_judul = subbabs.length > 0 ? subbabs[0].judul : '';
    this.renderWorkspace();
  },

  onQuestionSubbabChange(idx, subbabIdVal) {
    if (!this.builderSoalList[idx]) return;
    const sId = Number(subbabIdVal);
    const subbabs = this.getSubbabsForBab(this.builderSoalList[idx].bab_id);
    const foundSub = subbabs.find(x => x.id === sId);
    this.builderSoalList[idx].subbab_id = sId;
    this.builderSoalList[idx].subbab_judul = foundSub ? foundSub.judul : '';
  },

  addQuestionCard() {
    const k = this.activeKuisDetail || {};
    const selectedMapels = (k.mapels && k.mapels.length > 0)
      ? k.mapels
      : (k.mapel ? k.mapel.split(',').map(s => s.trim()).filter(Boolean) : ['Matematika']);
    const defaultMapel = selectedMapels[0] || 'Matematika';
    let babs = this.getBabsForMapel(defaultMapel);
    if (k.bab_ids && Array.isArray(k.bab_ids) && k.bab_ids.length > 0) {
      const filtered = babs.filter(b => k.bab_ids.includes(b.id));
      if (filtered.length > 0) babs = filtered;
    }
    const defaultBabId = babs.length > 0 ? babs[0].id : null;
    const defaultBabJudul = babs.length > 0 ? babs[0].judul : null;
    const subbabs = defaultBabId ? this.getSubbabsForBab(defaultBabId) : [];
    this.builderSoalList.push(this.createNewBlankQuestion(defaultMapel, defaultBabId, defaultBabJudul, subbabs[0]?.id || null, subbabs[0]?.judul || null));
    this.renderWorkspace();
  },

  removeQuestionCard(idx) {
    if (this.builderSoalList.length <= 1) return App.showToast('Minimal 1 soal dalam kuis.', 'error');
    this.builderSoalList.splice(idx, 1);
    this.renderWorkspace();
  },

  updateQuestionText(idx, val) { if (this.builderSoalList[idx]) this.builderSoalList[idx].teks = val; },
  updateQuestionKey(idx, key) { if (this.builderSoalList[idx]) { this.builderSoalList[idx].kunci = key; this.renderWorkspace(); } },
  updateQuestionOptionText(idx, key, val) {
    if (this.builderSoalList[idx]) {
      if (!this.builderSoalList[idx].opsi) this.builderSoalList[idx].opsi = {};
      if (!this.builderSoalList[idx].opsi[key]) this.builderSoalList[idx].opsi[key] = { teks: '', gambar: null };
      this.builderSoalList[idx].opsi[key].teks = val;
    }
  },
  updateQuestionPembahasan(idx, val) { if (this.builderSoalList[idx]) this.builderSoalList[idx].pembahasan = val; },
  removeQuestionImage(idx) { if (this.builderSoalList[idx]) { this.builderSoalList[idx].gambar = null; this.renderWorkspace(); } },
  removeOptionImage(idx, key) { if (this.builderSoalList[idx]?.opsi?.[key]) { this.builderSoalList[idx].opsi[key].gambar = null; this.renderWorkspace(); } },
  removePembahasanImage(idx) { if (this.builderSoalList[idx]) { this.builderSoalList[idx].gambar_pembahasan = null; this.renderWorkspace(); } },

  async handleQuestionImageUpload(idx, input) {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const res = await Api.uploadKuisImage(Auth.getToken(), file);
      if (res?.data?.url && this.builderSoalList[idx]) {
        this.builderSoalList[idx].gambar = res.data.url;
        this.renderWorkspace();
      }
    } catch (e) { App.showToast(e.message, 'error'); }
  },

  async handleOptionImageUpload(idx, key, input) {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const res = await Api.uploadKuisImage(Auth.getToken(), file);
      if (res?.data?.url && this.builderSoalList[idx]) {
        if (!this.builderSoalList[idx].opsi) this.builderSoalList[idx].opsi = {};
        if (!this.builderSoalList[idx].opsi[key]) this.builderSoalList[idx].opsi[key] = { teks: '', gambar: null };
        this.builderSoalList[idx].opsi[key].gambar = res.data.url;
        this.renderWorkspace();
      }
    } catch (e) { App.showToast(e.message, 'error'); }
  },

  async handlePembahasanImageUpload(idx, input) {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      const res = await Api.uploadKuisImage(Auth.getToken(), file);
      if (res?.data?.url && this.builderSoalList[idx]) {
        this.builderSoalList[idx].gambar_pembahasan = res.data.url;
        this.renderWorkspace();
      }
    } catch (e) { App.showToast(e.message, 'error'); }
  },

  async saveWorkspaceQuestions() {
    const token = Auth.getToken();
    const k = this.activeKuisDetail;
    if (!k) return;

    for (let i = 0; i < this.builderSoalList.length; i++) {
      const q = this.builderSoalList[i];
      if (!q.teks && !q.gambar) return App.showToast(`Soal nomor ${i + 1} belum diisi.`, 'error');
    }

    const payload = {
      judul: k.judul,
      deskripsi: k.deskripsi,
      durasi_menit: k.durasi_menit,
      jenjang: k.jenjang,
      kelas: k.kelas,
      semester: k.semester || 1,
      mapel: k.mapel,
      mapels: k.mapels || [k.mapel],
      bab_id: k.bab_id,
      bab_judul: k.bab_judul,
      bab_ids: k.bab_ids || [],
      status: k.status,
      soal_list: this.builderSoalList
    };

    try {
      await Api.updateKuis(token, k.id, payload);
      App.showToast('Soal disimpan', 'success');
      const refreshed = await Api.getKuisDetail(token, k.id);
      this.activeKuisDetail = refreshed.data;
      this.renderWorkspace();
    } catch (e) {
      App.showToast(e.message || 'Gagal menyimpan soal.', 'error');
    }
  },

  setAnalisisSubTab(tab) {
    this.analisisSubTab = tab === 'diagnostik' ? 'diagnostik' : 'rekap';
    this.renderWorkspace();
  },

  renderAnalisisTabHtml() {
    const k = this.activeKuisDetail;
    const stat = k.kuis_stat || {};
    const peserta = k.peserta || [];
    const soalList = k.soal || [];
    const subTab = this.analisisSubTab === 'diagnostik' ? 'diagnostik' : 'rekap';

    const rekapHtml = `
      <div class="student-rekap-panel">
        ${peserta.length === 0 ? `
          <div style="padding: 30px 14px; text-align: center; color: #94A3B8; font-size: 13px;">Belum ada siswa yang mengumpulkan pengerjaan.</div>
        ` : peserta.map(p => {
          const isExpanded = this.expandedStudentId === p.user_id;
          const attempts = Array.isArray(p.attempts) ? p.attempts : [];
          return `
            <div class="student-rekap-item">
              <div class="student-rekap-head" onclick="SoalTentor.toggleStudentAccordion(${p.user_id})">
                <div>
                  <div style="font-size: 13.5px; font-weight: 700; color: #0F172A;">${this.esc(p.nama_lengkap)}</div>
                  <div style="font-size: 11.5px; color: #64748B;">${this.esc(p.kelas)}</div>
                </div>
                <div style="text-align: right;">
                  <div style="font-size: 15px; font-weight: 800; color: ${p.skor_terbaik >= 70 ? '#059669' : '#DC2626'};">${p.skor_terbaik}</div>
                  <div style="font-size: 11px; color: #94A3B8;">${p.attempts_count}×</div>
                </div>
              </div>
              ${isExpanded ? `
                <div class="student-rekap-body" style="display: flex; flex-direction: column; gap: 8px;">
                  ${attempts.map((att, aIdx) => {
                    const wrongNumbers = att.soal_salah_nomor || [];
                    return `
                      <div style="padding: 9px 12px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; font-size: 12.5px;">
                        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                          <strong>Percobaan ${att.attempt || (aIdx + 1)}</strong>
                          <strong style="color: ${att.skor >= 70 ? '#059669' : '#DC2626'};">${att.skor}</strong>
                        </div>
                        <div style="color: #475569;">
                          Benar ${att.benar || 0} · Salah ${wrongNumbers.length || att.salah || 0}
                          ${wrongNumbers.length ? ` · Nomor salah: ${wrongNumbers.map(n => `#${n}`).join(', ')}` : ''}
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              ` : ''}
            </div>`;
        }).join('')}
      </div>`;

    const diagnostikHtml = soalList.length === 0 ? `
      <div style="padding: 40px; background: #ffffff; border-radius: 14px; border: 1px dashed #cbd5e1; text-align: center; color: #64748B;">Belum ada soal.</div>
    ` : `
      <div style="display: flex; flex-direction: column; gap: 12px;">
        ${soalList.map((q, idx) => {
          const diag = q.diagnostik || { benar: 0, salah: 0, sebaran: {} };
          const total = diag.total_pengerjaan != null ? diag.total_pengerjaan : ((diag.benar || 0) + (diag.salah || 0));
          const benarCount = diag.benar || 0;
          const persenBenar = total > 0 ? Math.round((benarCount / total) * 100) : 0;
          const sebaran = diag.sebaran || {};
          return `
            <div class="quizizz-diag-card">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                <strong style="font-size: 13.5px; color: #0F172A;">Soal #${idx + 1}</strong>
                <span style="font-size: 12px; font-weight: 700; color: #059669;">Kunci ${q.kunci} · ${persenBenar}% benar</span>
              </div>
              <div style="font-size: 13.5px; color: #334155; margin-bottom: 10px;">${this.esc(q.teks || '(Soal bergambar)')}</div>
              <div class="diag-bar-track">
                <div class="diag-bar-correct" style="width: ${persenBenar}%;"></div>
                <div class="diag-bar-wrong" style="width: ${total ? 100 - persenBenar : 0}%;"></div>
              </div>
              <div class="diag-options-pills" style="margin-top: 8px;">
                ${['A', 'B', 'C', 'D', 'E'].map(opKey => `
                  <span class="diag-option-pill ${opKey === q.kunci ? 'is-key' : ''}">${opKey}: <strong>${sebaran[opKey] || 0}</strong></span>
                `).join('')}
              </div>
            </div>`;
        }).join('')}
      </div>`;

    return `
      <div>
        <div class="metric-cards-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 16px;">
          <div class="metric-stat-card"><span class="metric-stat-label">Peserta</span><div class="metric-stat-value primary">${stat.total_peserta || 0}</div></div>
          <div class="metric-stat-card"><span class="metric-stat-label">Pengerjaan</span><div class="metric-stat-value primary">${stat.total_pengerjaan || 0}</div></div>
          <div class="metric-stat-card"><span class="metric-stat-label">Rata-rata</span><div class="metric-stat-value success">${stat.rata_rata !== null ? stat.rata_rata : '-'}</div></div>
          <div class="metric-stat-card"><span class="metric-stat-label">Tertinggi</span><div class="metric-stat-value amber">${stat.skor_tertinggi !== null ? stat.skor_tertinggi : '-'}</div></div>
        </div>

        <div style="display: inline-flex; align-items: center; gap: 4px; background: #E2E8F0; padding: 4px; border-radius: 10px; margin-bottom: 14px;">
          <button type="button" onclick="SoalTentor.setAnalisisSubTab('rekap')" style="padding: 7px 15px; border-radius: 7px; border: none; font-size: 12.5px; font-weight: 700; cursor: pointer; background: ${subTab === 'rekap' ? '#0F172A' : 'transparent'}; color: ${subTab === 'rekap' ? '#FFFFFF' : '#475569'};">Nilai Siswa</button>
          <button type="button" onclick="SoalTentor.setAnalisisSubTab('diagnostik')" style="padding: 7px 15px; border-radius: 7px; border: none; font-size: 12.5px; font-weight: 700; cursor: pointer; background: ${subTab === 'diagnostik' ? '#0F172A' : 'transparent'}; color: ${subTab === 'diagnostik' ? '#FFFFFF' : '#475569'};">Butir Soal</button>
        </div>

        ${subTab === 'rekap' ? rekapHtml : diagnostikHtml}
      </div>
    `;
  },

  toggleStudentAccordion(userId) {
    this.expandedStudentId = this.expandedStudentId === userId ? null : userId;
    this.renderWorkspace();
  }
};

if (typeof window !== 'undefined') {
  window.SoalTentor = SoalTentor;
}
