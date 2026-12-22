// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN — MASTER ADMIN WORKSPACE V4.1 (frontend/js/admin.js)
// - Full-width layout, tanpa animasi bounce/flash saat klik
// - Ringkasan menggunakan Hero Card biru/navy serasi dengan tampilan Siswa & Tentor
// - Pengaturan Data:
//   1. Cabang (fokus CRUD data cabang dengan kartu lebar)
//   2. Jenjang, Kelas & Mapel (1 halaman pohon vertikal slide ke bawah)
//   3. Sesi (Hari -> Sesi dinamis)
// - Pengaturan Tentor & Pengaturan Siswa: tabel ringkas + tombol Edit (biru) & Hapus (merah)
// ==============================================================================

const Admin = {
  user: null,
  meta: null,
  overview: null,
  tentorRows: [],
  siswaRows: [],
  activePage: 'overview',
  lastCredential: null,

  // State Cabang (fokus data cabang)
  cabangState: {
    formMode: null, // null | 'add' | 'edit'
    editId: null
  },

  // State Kurikulum (1 halaman vertical tree: Artha filter opsional -> Jenjang -> Kelas -> Mapel)
  kurState: {
    cabangId: null,     // null = Semua Cabang, atau ID cabang Artha tertentu
    openJenjangId: null,
    openKelasKey: null, // "SMA|Kelas 10"
    jenjangForm: null,  // null | 'add' | 'edit'
    editJenjangId: null,
    kelasFormJenjangId: null,
    editKelasOld: null,
    mapelFormKey: null, // "SMA|Kelas 10" atau "SNBT|*"
    editMapelOld: null
  },

  // State Sesi (Hari -> Sesi)
  sesiState: {
    hari: 'Senin',
    formMode: null,
    editId: null,
    draftHari: ['Senin']
  },

  // State Pengaturan Tentor
  tentorFilter: { cabang_id: '', q: '' },
  tentorWs: {
    open: false,
    editId: null,
    step: 1,
    focusJenjang: null,
    focusKelas: null,
    focusHari: 'Senin',
    form: {
      nama_lengkap: '',
      username: '',
      email: '',
      no_kontak: '',
      password: '',
      is_active: true,
      cabang_id: null,
      penugasan: [],
      jadwal_ajar: []
    }
  },

  // State Pengaturan Siswa
  siswaFilter: { cabang_id: '', jenjang: '', q: '' },
  siswaWs: {
    open: false,
    editId: null,
    step: 1,
    focusHari: 'Senin',
    focusSesi: null,
    form: {
      nama_lengkap: '',
      username: '',
      email: '',
      no_kontak: '',
      no_kontak_ortu: '',
      password: '',
      is_active: true,
      cabang_id: null,
      jenjang: null,
      kelas: null,
      semester: 1,
      jadwal: []
    }
  },

  esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  },

  enc(s) {
    return encodeURIComponent(String(s == null ? '' : s));
  },

  dec(s) {
    try { return decodeURIComponent(String(s == null ? '' : s)); } catch (e) { return String(s || ''); }
  },

  async init(user) {
    this.user = user;
    this.updateSidebarHeader(user);
    await this.refreshAll();
  },

  updateSidebarHeader(user) {
    const nameEl = document.getElementById('admin-header-name');
    const subEl = document.getElementById('admin-header-sub');
    if (nameEl) nameEl.textContent = user.nama_lengkap || 'Master Admin';
    if (subEl) subEl.textContent = 'Pusat';
    if (typeof Settings !== 'undefined') Settings.applyAvatar(user);
  },

  async refreshAll() {
    const token = Auth.getToken();
    const [metaRes, ovRes, tRes, sRes] = await Promise.all([
      Api.adminGetMeta(token),
      Api.adminGetOverview(token),
      Api.adminGetTentor(token),
      Api.adminGetSiswa(token)
    ]);
    this.meta = metaRes.data;
    this.overview = ovRes.data;
    this.tentorRows = tRes.data || [];
    this.siswaRows = sRes.data || [];
  },

  async openPage(page) {
    this.activePage = page || 'overview';
    if (!this.meta) await this.refreshAll();
    if (page === 'overview') return this.renderOverview();
    if (page === 'data-cabang') return this.renderDataCabang();
    if (page === 'data-kurikulum') return this.renderDataKurikulum();
    if (page === 'data-sesi') return this.renderDataSesi();
    if (page === 'tentor') return this.renderTentorPage();
    if (page === 'siswa') return this.renderSiswaPage();
  },

  sortedCabang() {
    return (this.meta?.cabang || []).slice().sort((a, b) =>
      String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { numeric: true, sensitivity: 'base' })
    );
  },

  isActiveInCabang(item, cabangId) {
    if (!cabangId) return true;
    if (!item || !Array.isArray(item.cabang_ids)) return true;
    return item.cabang_ids.map(Number).includes(Number(cabangId));
  },

  isSlotValid(hari, sesiId) {
    const s = (this.meta?.sesi || []).find(x => Number(x.id) === Number(sesiId));
    return Boolean(s && Array.isArray(s.hari) && s.hari.includes(hari));
  },

  mapelKey(jenjang, kelas) {
    const jObj = (this.meta?.jenjang || []).find(j => j.nama === jenjang);
    if (jObj && !jObj.has_kelas) return `${jenjang}|*`;
    return `${jenjang}|${kelas || '*'}`;
  },

  getMapelItems(jenjang, kelas, cabangId = null) {
    if (!this.meta || !jenjang) return [];
    const key = this.mapelKey(jenjang, kelas);
    const list = this.meta.mapel_kelas[key] || [];
    return cabangId ? list.filter(m => this.isActiveInCabang(m, cabangId)) : list;
  },

  renderCredentialBanner(targetRole) {
    if (!this.lastCredential || (targetRole && this.lastCredential.role !== targetRole)) return '';
    const c = this.lastCredential;
    return `
      <div class="saas-cred-banner">
        <div>
          <strong>${this.esc(c.nama)}</strong> · Username: <code>${this.esc(c.username)}</code>
          ${c.password ? ` · Sandi awal: <strong style="font-family:var(--font-mono);">${this.esc(c.password)}</strong>` : ''}
        </div>
        <div style="display:flex;gap:8px;">
          ${c.password ? `<button type="button" class="saas-btn sm edit" onclick="Admin.copyCredential()">Salin</button>` : ''}
          <button type="button" class="saas-btn sm" onclick="Admin.dismissCredential()">Tutup</button>
        </div>
      </div>`;
  },

  copyCredential() {
    if (!this.lastCredential) return;
    const text = `Username: ${this.lastCredential.username}\nKata Sandi: ${this.lastCredential.password || '-'}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => App.showToast('Kredensial disalin', 'success'));
    }
  },

  dismissCredential() {
    this.lastCredential = null;
    this.openPage(this.activePage);
  },

  // ============================================================================
  // 1. RINGKASAN (Hero Card Navy/Biru serasi dengan Siswa & Tentor)
  // ============================================================================
  renderOverview() {
    const el = document.getElementById('admin-page-overview');
    if (!el || !this.overview) return;
    const ov = this.overview;

    const rowsHtml = (ov.per_cabang || []).slice().sort((a, b) =>
      String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { numeric: true, sensitivity: 'base' })
    ).map(c => `
      <tr>
        <td>
          <div class="saas-row-primary">
            <span class="status-dot ${c.is_active ? 'on' : 'off'}"></span>${this.esc(c.nama)}
          </div>
        </td>
        <td>
          <div style="color:#334155;">${this.esc(c.alamat || '—')}</div>
          ${c.telepon ? `<div class="saas-row-sub">${this.esc(c.telepon)}</div>` : ''}
        </td>
        <td style="font-weight:700;">${c.tentor}</td>
        <td style="font-weight:700;">${c.siswa}</td>
        <td style="text-align:right;">
          <button type="button" class="saas-btn edit" onclick="Admin.jumpEditCabang(${c.id})">Edit</button>
        </td>
      </tr>
    `).join('');

    el.innerHTML = `
      <div>
        <!-- Hero Card Navy/Biru Besar (Serasi dengan Tampilan Awal Siswa & Tentor) -->
        <section class="hero-card" style="padding: 22px 26px; margin-bottom: 20px;">
          <svg class="hero-grid-bg" aria-hidden="true">
            <defs>
              <pattern id="dg-admin" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M40 0H0V40" fill="none" stroke="#fff"></path>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#dg-admin)"></rect>
          </svg>
          <div class="hero-glow-1"></div>
          <div class="hero-circle-1"></div>
          <div class="hero-circle-2"></div>

          <div class="hero-content" style="align-items: center;">
            <div>
              <p class="hero-tag" style="margin-bottom: 6px; font-size: 11px;">Master Admin Pusat</p>
              <h1 class="hero-title" style="font-size: 22px; margin-bottom: 5px;">Bimbel Artha Balikpapan</h1>
              <p class="hero-desc" style="font-size: 13.5px; margin-bottom: 0;">
                Pusat pengelolaan cabang, kurikulum, akun tentor, dan jadwal siswa.
              </p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;position:relative;z-index:2;">
              <button type="button" class="saas-btn primary" onclick="Admin.startNewTentor()">+ Tambah Tentor</button>
              <button type="button" class="saas-btn emerald" onclick="Admin.startNewSiswa()">+ Tambah Siswa</button>
            </div>
          </div>
        </section>

        <div class="saas-metric-strip">
          <div class="saas-metric-cell">
            <div class="saas-metric-val">${ov.total_cabang}</div>
            <div class="saas-metric-lbl">Cabang Aktif</div>
          </div>
          <div class="saas-metric-cell">
            <div class="saas-metric-val">${ov.total_tentor}</div>
            <div class="saas-metric-lbl">Tentor</div>
          </div>
          <div class="saas-metric-cell">
            <div class="saas-metric-val">${ov.total_siswa}</div>
            <div class="saas-metric-lbl">Siswa</div>
          </div>
          <div class="saas-metric-cell">
            <div class="saas-metric-val">${ov.total_sesi}</div>
            <div class="saas-metric-lbl">Sesi</div>
          </div>
        </div>

        <div class="saas-surface">
          <div class="saas-toolbar">
            <span style="font-size:14px;font-weight:800;color:#0f172a;">Daftar Cabang</span>
            <button type="button" class="saas-btn edit" onclick="Nav.goTo('admin', 'data-cabang')">Kelola Cabang</button>
          </div>
          <div style="overflow-x:auto;">
            <table class="saas-table">
              <thead>
                <tr>
                  <th>Cabang</th>
                  <th>Alamat &amp; Telepon</th>
                  <th>Tentor</th>
                  <th>Siswa</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  jumpEditCabang(id) {
    this.cabangState.formMode = 'edit';
    this.cabangState.editId = Number(id);
    Nav.goTo('admin', 'data-cabang');
  },

  startNewTentor() {
    Nav.goTo('admin', 'tentor');
    this.openTentorWorkspace(null);
  },

  startNewSiswa() {
    Nav.goTo('admin', 'siswa');
    this.openSiswaWorkspace(null);
  },

  // ============================================================================
  // 2. PENGATURAN DATA -> CABANG (Fokus Data Cabang saja, Kartu Lebar)
  // ============================================================================
  renderDataCabang() {
    const el = document.getElementById('admin-page-data-cabang');
    if (!el || !this.meta) return;
    const st = this.cabangState;
    const cabangs = this.sortedCabang();
    const editCab = st.formMode === 'edit' ? cabangs.find(c => c.id === Number(st.editId)) : null;

    const formHtml = st.formMode ? `
      <form class="inline-panel" onsubmit="Admin.submitCabangForm(event)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <strong style="font-size:14.5px;color:#0f172a;">${st.formMode === 'edit' ? `Edit ${this.esc(editCab?.nama || 'Cabang')}` : 'Tambah Cabang'}</strong>
          <button type="button" class="saas-btn sm" onclick="Admin.closeCabangForm()">Batal</button>
        </div>
        <div class="saas-form-grid">
          <div>
            <label class="saas-field-label">Nama Cabang</label>
            <input type="text" id="cab-input-nama" class="saas-input" placeholder="Artha 9" required value="${this.esc(editCab ? editCab.nama : '')}" />
          </div>
          <div>
            <label class="saas-field-label">No. Telepon</label>
            <input type="text" id="cab-input-telp" class="saas-input" placeholder="0542-770009" value="${this.esc(editCab ? editCab.telepon : '')}" />
          </div>
          <div class="span-2">
            <label class="saas-field-label">Alamat Lengkap</label>
            <input type="text" id="cab-input-alamat" class="saas-input" placeholder="Jl. Jenderal Sudirman No. 88, Balikpapan" value="${this.esc(editCab ? editCab.alamat : '')}" />
          </div>
          <div class="span-2" style="display:flex;align-items:flex-end;justify-content:flex-end;gap:8px;">
            <button type="submit" class="saas-btn primary">Simpan</button>
          </div>
        </div>
      </form>
    ` : '';

    const cardsHtml = cabangs.map(c => {
      const cntTentor = this.tentorRows.filter(t => t.cabang_id === c.id && t.is_active !== false).length;
      const cntSiswa = this.siswaRows.filter(s => s.cabang_id === c.id && s.is_active !== false).length;
      return `
        <div class="cabang-card-item">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;">
              <div style="font-size:16px;font-weight:800;color:#0f172a;">
                <span class="status-dot ${c.is_active !== false ? 'on' : 'off'}"></span>${this.esc(c.nama)}
              </div>
              <span style="font-size:12px;font-weight:600;color:#64748b;">${cntTentor} tentor · ${cntSiswa} siswa</span>
            </div>
            <div style="font-size:13px;color:#334155;line-height:1.5;">${this.esc(c.alamat || 'Alamat belum diisi')}</div>
            <div style="font-size:12.5px;color:#64748b;margin-top:6px;">
              ${this.esc(c.telepon || '—')}
            </div>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;padding-top:12px;border-top:1px solid #f1f5f9;">
            <button type="button" class="saas-btn edit" onclick="Admin.openEditCabang(${c.id})">Edit</button>
            <button type="button" class="saas-btn danger" onclick="Admin.deleteCabang(${c.id})">Hapus</button>
          </div>
        </div>
      `;
    }).join('');

    el.innerHTML = `
      <div>
        <div class="saas-topbar">
          <div>
            <h1 class="saas-title">Cabang</h1>
            <div class="saas-meta">${cabangs.length} cabang terdaftar</div>
          </div>
          <button type="button" class="saas-btn primary" onclick="Admin.openAddCabang()">+ Tambah Cabang</button>
        </div>

        ${formHtml}
        <div class="cabang-cards-wide">${cardsHtml}</div>
      </div>
    `;
  },

  openAddCabang() {
    this.cabangState.formMode = 'add';
    this.cabangState.editId = null;
    this.renderDataCabang();
  },

  openEditCabang(id) {
    this.cabangState.formMode = 'edit';
    this.cabangState.editId = Number(id);
    this.renderDataCabang();
  },

  closeCabangForm() {
    this.cabangState.formMode = null;
    this.cabangState.editId = null;
    this.renderDataCabang();
  },

  async submitCabangForm(e) {
    e.preventDefault();
    const payload = {
      nama: document.getElementById('cab-input-nama').value.trim(),
      telepon: document.getElementById('cab-input-telp').value.trim(),
      alamat: document.getElementById('cab-input-alamat').value.trim()
    };
    try {
      const token = Auth.getToken();
      if (this.cabangState.formMode === 'edit' && this.cabangState.editId) {
        await Api.adminUpdateCabang(token, this.cabangState.editId, payload);
        App.showToast('Cabang diperbarui', 'success');
      } else {
        await Api.adminAddCabang(token, payload);
        App.showToast('Cabang ditambahkan', 'success');
      }
      this.cabangState.formMode = null;
      this.cabangState.editId = null;
      await this.refreshAll();
      this.renderDataCabang();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async deleteCabang(id) {
    const cab = (this.meta?.cabang || []).find(c => c.id === Number(id));
    const ok = await App.confirmDialog({
      title: `Hapus ${cab ? cab.nama : 'Cabang'}?`,
      message: 'Cabang yang tidak memiliki tentor atau siswa aktif akan dihapus.',
      confirmText: 'Hapus'
    });
    if (!ok) return;
    try {
      await Api.adminDeleteCabang(Auth.getToken(), id);
      this.cabangState.formMode = null;
      await this.refreshAll();
      this.renderDataCabang();
      App.showToast('Cabang dihapus', 'success');
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  // ============================================================================
  // 3. PENGATURAN DATA -> JENJANG, KELAS & MAPEL (1 Halaman Vertical Tree ke Bawah)
  // ============================================================================
  renderDataKurikulum() {
    const el = document.getElementById('admin-page-data-kurikulum');
    if (!el || !this.meta) return;
    const st = this.kurState;
    const cabangs = this.sortedCabang();
    const activeCab = st.cabangId ? cabangs.find(c => c.id === Number(st.cabangId)) : null;
    const jenjangs = (this.meta.jenjang || []).filter(j => this.isActiveInCabang(j, st.cabangId));

    const chevronSvg = `<svg class="vtree-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polyline points="9 18 15 12 9 6"/></svg>`;

    const addJenjangFormHtml = st.jenjangForm === 'add' ? `
      <form class="inline-panel" onsubmit="Admin.submitJenjangForm(event)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <strong style="font-size:14px;">Tambah Jenjang${activeCab ? ` · ${this.esc(activeCab.nama)}` : ' · Semua Cabang'}</strong>
          <button type="button" class="saas-btn sm" onclick="Admin.closeKurForms()">Batal</button>
        </div>
        <div class="saas-form-grid">
          <div>
            <label class="saas-field-label">Nama Jenjang</label>
            <input type="text" id="jen-input-nama" class="saas-input" placeholder="Olimpiade" required value="" />
          </div>
          <div>
            <label class="saas-field-label">Pembagian Kelas</label>
            <select id="jen-input-haskelas" class="saas-input">
              <option value="true">Memiliki Kelas (SMP / SMA)</option>
              <option value="false">Tanpa Sub-Kelas (SNBT)</option>
            </select>
          </div>
          <div class="span-2" style="display:flex;justify-content:flex-end;">
            <button type="submit" class="saas-btn primary">Simpan</button>
          </div>
        </div>
      </form>
    ` : '';

    const countSiswaScope = (jenjang, kelas) => {
      return this.siswaRows.filter(s => {
        if (s.is_active === false) return false;
        if (activeCab && s.cabang_id !== activeCab.id) return false;
        if (s.jenjang !== jenjang) return false;
        if (kelas && s.kelas_clean !== kelas) return false;
        return true;
      }).length;
    };

    const renderMapelBlock = (jObj, kelasNama) => {
      const mKey = this.mapelKey(jObj.nama, kelasNama);
      const mapels = this.getMapelItems(jObj.nama, kelasNama, st.cabangId);
      const showMapelForm = st.mapelFormKey === mKey;
      const editM = (showMapelForm && st.editMapelOld) ? mapels.find(m => m.nama === st.editMapelOld) : null;

      return `
        <div class="vtree-leaf-wrap">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:10px;flex-wrap:wrap;">
            <span style="font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.03em;">
              Mata Pelajaran (${mapels.length})
            </span>
            <button type="button" class="saas-btn sm primary" onclick="Admin.openAddMapel('${this.enc(mKey)}')">+ Tambah Mapel</button>
          </div>

          ${showMapelForm ? `
            <form class="inline-panel" style="margin-bottom:12px;" onsubmit="Admin.submitMapelForm(event, '${this.enc(jObj.nama)}', '${this.enc(kelasNama || '')}')">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <strong style="font-size:13px;">${editM ? `Edit ${this.esc(editM.nama)}` : 'Tambah Mata Pelajaran'}</strong>
                <button type="button" class="saas-btn sm" onclick="Admin.closeKurForms()">Batal</button>
              </div>
              <div class="saas-form-grid">
                <div>
                  <label class="saas-field-label">Nama Mata Pelajaran</label>
                  <input type="text" id="mp-input-nama" class="saas-input" placeholder="Biologi" required value="${this.esc(editM ? editM.nama : '')}" />
                </div>
                <div>
                  <label class="saas-field-label">Kode</label>
                  <input type="text" id="mp-input-kode" class="saas-input" placeholder="BIO" value="${this.esc(editM ? editM.kode : '')}" />
                </div>
                <div>
                  <label class="saas-field-label">KKM</label>
                  <input type="number" id="mp-input-kkm" class="saas-input" min="1" max="100" value="${editM ? (editM.kkm || 70) : 70}" />
                </div>
                <div style="display:flex;align-items:flex-end;justify-content:flex-end;">
                  <button type="submit" class="saas-btn primary">Simpan</button>
                </div>
              </div>
            </form>
          ` : ''}

          <div class="vtree-leaf-list">
            ${mapels.length ? mapels.map(m => `
              <div class="vtree-leaf">
                <div>
                  <div style="font-size:13.5px;font-weight:700;color:#0f172a;">${this.esc(m.nama)}</div>
                  <div style="font-size:12px;color:#64748b;">${this.esc(m.kode || '—')} · KKM ${m.kkm || 70}</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button type="button" class="saas-btn sm edit" onclick="Admin.openEditMapel('${this.enc(mKey)}', '${this.enc(m.nama)}')">Edit</button>
                  <button type="button" class="saas-btn sm danger" onclick="Admin.deleteMapel('${this.enc(jObj.nama)}', '${this.enc(kelasNama || '')}', '${this.enc(m.nama)}')">Hapus</button>
                </div>
              </div>
            `).join('') : `<div style="font-size:12.5px;color:#94a3b8;padding:4px 0;">Belum ada mata pelajaran.</div>`}
          </div>
        </div>
      `;
    };

    const treeHtml = jenjangs.map(j => {
      const isJOpen = Number(st.openJenjangId) === j.id;
      const isEditingThisJ = st.jenjangForm === 'edit' && Number(st.editJenjangId) === j.id;
      const siswaCountJ = countSiswaScope(j.nama, null);
      const visibleKelas = (j.kelas_items || []).filter(k => this.isActiveInCabang(k, st.cabangId));
      const showKelasForm = Number(st.kelasFormJenjangId) === j.id;
      const editKelasObj = (showKelasForm && st.editKelasOld)
        ? visibleKelas.find(k => k.nama === st.editKelasOld)
        : null;

      return `
        <div class="vtree-item ${isJOpen ? 'is-open' : ''}">
          <!-- Level 1: Jenjang (Tanpa garis cabang di kiri) -->
          <div class="vtree-head" onclick="Admin.toggleKurJenjang(${j.id})">
            <div style="display:flex;align-items:center;gap:12px;">
              ${chevronSvg}
              <div>
                <div style="font-size:15.5px;font-weight:800;color:#0f172a;">${this.esc(j.nama)}</div>
                <div style="font-size:12.5px;color:#64748b;">
                  ${j.has_kelas ? `${visibleKelas.length} kelas` : this.esc(j.program_label || 'Program langsung')}
                  · ${siswaCountJ} siswa${activeCab ? ` di ${this.esc(activeCab.nama)}` : ''}
                </div>
              </div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;" onclick="event.stopPropagation()">
              <button type="button" class="saas-btn sm edit" onclick="Admin.openEditJenjang(${j.id})">Edit</button>
              <button type="button" class="saas-btn sm danger" onclick="Admin.deleteJenjang(${j.id})">Hapus</button>
            </div>
          </div>

          ${isEditingThisJ ? `
            <div style="padding:14px 18px;border-top:1px solid #f1f5f9;background:#f8fafc;">
              <form class="inline-panel" style="margin-bottom:0;" onsubmit="Admin.submitJenjangForm(event)">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                  <strong style="font-size:13.5px;">Edit Jenjang ${this.esc(j.nama)}</strong>
                  <button type="button" class="saas-btn sm" onclick="Admin.closeKurForms()">Batal</button>
                </div>
                <div class="saas-form-grid">
                  <div>
                    <label class="saas-field-label">Nama Jenjang</label>
                    <input type="text" id="jen-input-nama" class="saas-input" placeholder="Nama jenjang" required value="${this.esc(j.nama)}" />
                  </div>
                  <div style="display:flex;align-items:flex-end;justify-content:flex-end;">
                    <button type="submit" class="saas-btn primary">Simpan</button>
                  </div>
                </div>
              </form>
            </div>
          ` : ''}

          <!-- Level 2: Cabang Kelas / Mapel (Slide ke bawah) -->
          <div class="vtree-body">
            <div class="vtree-body-inner">
              ${j.has_kelas ? `
                <div class="vtree-branch-wrap">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                    <span style="font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.03em;">
                      Kelas · ${this.esc(j.nama)}
                    </span>
                    <button type="button" class="saas-btn sm primary" onclick="Admin.openAddKelas(${j.id})">+ Tambah Kelas</button>
                  </div>

                  ${showKelasForm ? `
                    <form class="inline-panel" onsubmit="Admin.submitKelasForm(event, ${j.id})">
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                        <strong style="font-size:13px;">${editKelasObj ? `Edit ${this.esc(editKelasObj.nama)}` : `Tambah Kelas · ${this.esc(j.nama)}`}</strong>
                        <button type="button" class="saas-btn sm" onclick="Admin.closeKurForms()">Batal</button>
                      </div>
                      <div class="saas-form-grid">
                        <div>
                          <label class="saas-field-label">Nama Kelas</label>
                          <input type="text" id="kel-input-nama" class="saas-input" placeholder="Contoh: 10 atau Kelas 10" required value="${this.esc(editKelasObj ? editKelasObj.nama : '')}" />
                        </div>
                        <div style="display:flex;align-items:flex-end;justify-content:flex-end;">
                          <button type="submit" class="saas-btn primary">Simpan</button>
                        </div>
                      </div>
                    </form>
                  ` : ''}

                  <div class="vtree-branch-list">
                    ${visibleKelas.map(k => {
                      const kKey = `${j.nama}|${k.nama}`;
                      const isKOpen = st.openKelasKey === kKey;
                      const mCount = this.getMapelItems(j.nama, k.nama, st.cabangId).length;
                      const sCount = countSiswaScope(j.nama, k.nama);
                      return `
                        <div class="vtree-sub ${isKOpen ? 'is-open' : ''}">
                          <div class="vtree-sub-head" onclick="Admin.toggleKurKelas('${this.enc(kKey)}')">
                            <div style="display:flex;align-items:center;gap:10px;">
                              ${chevronSvg}
                              <div>
                                <div style="font-size:14px;font-weight:700;color:#0f172a;">${this.esc(k.nama)}</div>
                                <div style="font-size:12px;color:#64748b;">${mCount} mata pelajaran · ${sCount} siswa</div>
                              </div>
                            </div>
                            <div style="display:flex;gap:6px;" onclick="event.stopPropagation()">
                              <button type="button" class="saas-btn sm edit" onclick="Admin.openEditKelas(${j.id}, '${this.enc(k.nama)}')">Edit</button>
                              <button type="button" class="saas-btn sm danger" onclick="Admin.deleteKelas(${j.id}, '${this.enc(k.nama)}')">Hapus</button>
                            </div>
                          </div>
                          <div class="vtree-body">
                            <div class="vtree-body-inner">
                              ${isKOpen ? renderMapelBlock(j, k.nama) : ''}
                            </div>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              ` : `
                <div class="vtree-branch-wrap">
                  ${isJOpen ? renderMapelBlock(j, null) : ''}
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    }).join('');

    el.innerHTML = `
      <div>
        <div class="saas-topbar">
          <div>
            <h1 class="saas-title">Jenjang, Kelas &amp; Mata Pelajaran</h1>
            <div class="saas-meta">Klik jenjang untuk membuka kelas dan mata pelajaran ke bawah</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <select class="saas-input" style="width:auto;min-width:170px;padding:8px 12px;" onchange="Admin.selectKurCabang(this.value || null)">
              <option value="" ${!st.cabangId ? 'selected' : ''}>Semua Cabang</option>
              ${cabangs.map(c => `<option value="${c.id}" ${Number(st.cabangId) === c.id ? 'selected' : ''}>${this.esc(c.nama)}</option>`).join('')}
            </select>
            <button type="button" class="saas-btn primary" onclick="Admin.openAddJenjang()">+ Tambah Jenjang</button>
          </div>
        </div>

        ${addJenjangFormHtml}
        <div class="vtree-root">${treeHtml || '<div class="saas-surface" style="padding:28px;text-align:center;color:#64748b;">Belum ada jenjang pada cabang ini.</div>'}</div>
      </div>
    `;
  },

  selectKurCabang(id) {
    this.kurState.cabangId = id ? Number(id) : null;
    this.renderDataKurikulum();
  },

  toggleKurJenjang(id) {
    this.kurState.openJenjangId = Number(this.kurState.openJenjangId) === Number(id) ? null : Number(id);
    this.renderDataKurikulum();
  },

  toggleKurKelas(encKey) {
    const key = this.dec(encKey);
    this.kurState.openKelasKey = this.kurState.openKelasKey === key ? null : key;
    this.renderDataKurikulum();
  },

  closeKurForms() {
    this.kurState.jenjangForm = null;
    this.kurState.editJenjangId = null;
    this.kurState.kelasFormJenjangId = null;
    this.kurState.editKelasOld = null;
    this.kurState.mapelFormKey = null;
    this.kurState.editMapelOld = null;
    this.renderDataKurikulum();
  },

  openAddJenjang() {
    this.closeKurForms();
    this.kurState.jenjangForm = 'add';
    this.renderDataKurikulum();
  },

  openEditJenjang(id) {
    this.closeKurForms();
    this.kurState.jenjangForm = 'edit';
    this.kurState.editJenjangId = Number(id);
    this.renderDataKurikulum();
  },

  async submitJenjangForm(e) {
    e.preventDefault();
    const nama = document.getElementById('jen-input-nama').value.trim();
    const token = Auth.getToken();
    const cabang_id = this.kurState.cabangId || null;
    try {
      if (this.kurState.jenjangForm === 'edit') {
        await Api.adminUpdateJenjang(token, this.kurState.editJenjangId, { nama });
        App.showToast('Jenjang diperbarui', 'success');
      } else {
        const has_kelas = document.getElementById('jen-input-haskelas').value === 'true';
        const res = await Api.adminAddJenjang(token, { nama, has_kelas, cabang_id });
        this.kurState.openJenjangId = res.data.id;
        App.showToast('Jenjang ditambahkan', 'success');
      }
      await this.refreshAll();
      this.closeKurForms();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async deleteJenjang(id) {
    const cab = this.kurState.cabangId ? this.sortedCabang().find(c => c.id === Number(this.kurState.cabangId)) : null;
    const ok = await App.confirmDialog({
      title: cab ? `Hapus Jenjang di ${cab.nama}?` : 'Hapus Jenjang?',
      message: cab
        ? `Jenjang hanya akan dihapus dari cabang ${cab.nama}. Cabang lain tidak terpengaruh.`
        : 'Jenjang hanya dapat dihapus bila belum digunakan oleh siswa, tentor, bab, atau kuis.',
      confirmText: 'Hapus'
    });
    if (!ok) return;
    try {
      await Api.adminDeleteJenjang(Auth.getToken(), id, this.kurState.cabangId || null);
      if (Number(this.kurState.openJenjangId) === Number(id)) this.kurState.openJenjangId = null;
      await this.refreshAll();
      this.renderDataKurikulum();
      App.showToast(cab ? `Jenjang dihapus dari ${cab.nama}` : 'Jenjang dihapus', 'success');
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  openAddKelas(jenjangId) {
    this.closeKurForms();
    this.kurState.openJenjangId = Number(jenjangId);
    this.kurState.kelasFormJenjangId = Number(jenjangId);
    this.kurState.editKelasOld = null;
    this.renderDataKurikulum();
  },

  openEditKelas(jenjangId, encNama) {
    this.closeKurForms();
    this.kurState.openJenjangId = Number(jenjangId);
    this.kurState.kelasFormJenjangId = Number(jenjangId);
    this.kurState.editKelasOld = this.dec(encNama);
    this.renderDataKurikulum();
  },

  async submitKelasForm(e, jenjangId) {
    e.preventDefault();
    const nama = document.getElementById('kel-input-nama').value.trim();
    const token = Auth.getToken();
    const cabang_id = this.kurState.cabangId || null;
    try {
      if (this.kurState.editKelasOld) {
        await Api.adminUpdateKelas(token, jenjangId, { old_nama: this.kurState.editKelasOld, nama });
        App.showToast('Kelas diperbarui', 'success');
      } else {
        await Api.adminAddKelas(token, jenjangId, { nama, cabang_id });
        App.showToast('Kelas ditambahkan', 'success');
      }
      await this.refreshAll();
      this.closeKurForms();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async deleteKelas(jenjangId, encNama) {
    const nama = this.dec(encNama);
    const cab = this.kurState.cabangId ? this.sortedCabang().find(c => c.id === Number(this.kurState.cabangId)) : null;
    const ok = await App.confirmDialog({
      title: cab ? `Hapus ${nama} di ${cab.nama}?` : `Hapus ${nama}?`,
      message: cab
        ? `Kelas ${nama} hanya akan dihapus dari cabang ${cab.nama}. Cabang lain tetap menyimpannya.`
        : 'Kelas hanya dapat dihapus bila belum digunakan.',
      confirmText: 'Hapus'
    });
    if (!ok) return;
    try {
      await Api.adminDeleteKelas(Auth.getToken(), jenjangId, nama, this.kurState.cabangId || null);
      await this.refreshAll();
      this.renderDataKurikulum();
      App.showToast(cab ? `Kelas dihapus dari ${cab.nama}` : 'Kelas dihapus', 'success');
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  openAddMapel(encKey) {
    this.closeKurForms();
    this.kurState.mapelFormKey = this.dec(encKey);
    this.kurState.editMapelOld = null;
    this.renderDataKurikulum();
  },

  openEditMapel(encKey, encNama) {
    this.closeKurForms();
    this.kurState.mapelFormKey = this.dec(encKey);
    this.kurState.editMapelOld = this.dec(encNama);
    this.renderDataKurikulum();
  },

  async submitMapelForm(e, encJenjang, encKelas) {
    e.preventDefault();
    const jenjang = this.dec(encJenjang);
    const kelas = this.dec(encKelas) || null;
    const payload = {
      jenjang,
      kelas,
      nama: document.getElementById('mp-input-nama').value.trim(),
      kode: document.getElementById('mp-input-kode').value.trim(),
      kkm: Number(document.getElementById('mp-input-kkm').value) || 70,
      cabang_id: this.kurState.cabangId || null
    };
    const token = Auth.getToken();
    try {
      if (this.kurState.editMapelOld) {
        payload.old_nama = this.kurState.editMapelOld;
        await Api.adminUpdateMapel(token, payload);
        App.showToast('Mata pelajaran diperbarui', 'success');
      } else {
        await Api.adminAddMapel(token, payload);
        App.showToast('Mata pelajaran ditambahkan', 'success');
      }
      await this.refreshAll();
      this.closeKurForms();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async deleteMapel(encJenjang, encKelas, encNama) {
    const jenjang = this.dec(encJenjang);
    const kelas = this.dec(encKelas) || '';
    const nama = this.dec(encNama);
    const cab = this.kurState.cabangId ? this.sortedCabang().find(c => c.id === Number(this.kurState.cabangId)) : null;
    const ok = await App.confirmDialog({
      title: cab ? `Hapus ${nama} di ${cab.nama}?` : `Hapus ${nama}?`,
      message: cab
        ? `Mata pelajaran ${nama} hanya akan dihapus dari cabang ${cab.nama}. Cabang lain tidak terpengaruh.`
        : `Hapus mata pelajaran ${nama} dari ${kelas || jenjang}?`,
      confirmText: 'Hapus'
    });
    if (!ok) return;
    try {
      await Api.adminDeleteMapel(Auth.getToken(), { jenjang, kelas, nama, cabang_id: this.kurState.cabangId || null });
      await this.refreshAll();
      this.renderDataKurikulum();
      App.showToast(cab ? `Mata pelajaran dihapus dari ${cab.nama}` : 'Mata pelajaran dihapus', 'success');
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  // ============================================================================
  // 4. PENGATURAN DATA -> SESI DINAMIS (Hari -> Sesi, TANPA garis di kolom Hari)
  // ============================================================================
  renderDataSesi() {
    const el = document.getElementById('admin-page-data-sesi');
    if (!el || !this.meta) return;
    const st = this.sesiState;
    const hariList = this.meta.hari || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
    const allSesi = this.meta.sesi || [];
    const sesiHariIni = allSesi
      .filter(s => Array.isArray(s.hari) && s.hari.includes(st.hari))
      .sort((a, b) => String(a.mulai).localeCompare(String(b.mulai)));

    const editS = st.formMode === 'edit' ? allSesi.find(s => Number(s.id) === Number(st.editId)) : null;

    const sesiFormHtml = st.formMode ? `
      <form class="inline-panel" onsubmit="Admin.submitSesiForm(event)">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <strong style="font-size:14px;">${editS ? `Edit ${this.esc(editS.nama)}` : 'Tambah Sesi'}</strong>
          <button type="button" class="saas-btn sm" onclick="Admin.closeSesiForm()">Batal</button>
        </div>
        <div class="saas-form-grid">
          <div class="span-2">
            <label class="saas-field-label">Nama Sesi</label>
            <input type="text" id="sesi-input-nama" class="saas-input" placeholder="Sesi Pagi" required value="${this.esc(editS ? editS.nama : '')}" />
          </div>
          <div>
            <label class="saas-field-label">Jam Mulai</label>
            <input type="text" id="sesi-input-mulai" class="saas-input" placeholder="09.00" required value="${this.esc(editS ? editS.mulai : '')}" />
          </div>
          <div>
            <label class="saas-field-label">Jam Selesai</label>
            <input type="text" id="sesi-input-selesai" class="saas-input" placeholder="10.30" required value="${this.esc(editS ? editS.selesai : '')}" />
          </div>
          <div class="span-2">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <label class="saas-field-label" style="margin:0;">Berlaku pada Hari</label>
              <button type="button" class="saas-btn sm edit" onclick="Admin.selectSesiDraftWeekdays()">Senin–Jumat</button>
            </div>
            <div class="day-pick-row">
              ${hariList.map(h => `
                <button type="button" class="day-pick-btn ${st.draftHari.includes(h) ? 'is-picked' : ''}" onclick="Admin.toggleSesiDraftHari('${h}')">${h}</button>
              `).join('')}
            </div>
          </div>
          <div class="span-2" style="display:flex;justify-content:${editS ? 'space-between' : 'flex-end'};align-items:center;gap:8px;">
            ${editS ? `<button type="button" class="saas-btn danger" onclick="Admin.deleteSesi(${editS.id}, '')">Hapus Sesi</button>` : ''}
            <button type="submit" class="saas-btn primary">Simpan</button>
          </div>
        </div>
      </form>
    ` : '';

    el.innerHTML = `
      <div>
        <div class="saas-topbar">
          <div>
            <h1 class="saas-title">Sesi</h1>
            <div class="saas-meta">Pilih hari untuk melihat atau mengatur sesi belajar</div>
          </div>
          <button type="button" class="saas-btn primary" onclick="Admin.openAddSesi()">+ Tambah Sesi</button>
        </div>

        <div class="branch-stage">
          <div class="branch-grid">
            <!-- Kolom 1: Hari (Root, tanpa spine kiri) -->
            <div class="branch-col" style="max-width:260px;">
              <div class="branch-col-head"><span>Hari</span></div>
              <div class="branch-list">
                ${hariList.map(h => {
                  const cnt = allSesi.filter(s => Array.isArray(s.hari) && s.hari.includes(h)).length;
                  return `
                    <button type="button" class="tree-node ${st.hari === h ? 'is-active' : ''}" onclick="Admin.selectSesiHari('${h}')">
                      <div class="tree-node-title">${h}</div>
                      <span class="tree-node-count">${cnt} sesi</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Kolom 2: Sesi pada Hari Terpilih -->
            <div class="branch-col" style="flex:2;">
              <div class="branch-col-head">
                <span>Sesi · ${st.hari}</span>
                <span style="color:#059669;">${sesiHariIni.length} tersedia</span>
              </div>
              ${sesiFormHtml}
              <div class="branch-list has-spine">
                ${sesiHariIni.length ? sesiHariIni.map(s => `
                  <div class="tree-node" style="cursor:default;">
                    <div class="tree-node-title">${this.esc(s.nama)} · ${this.esc(s.mulai)} – ${this.esc(s.selesai)}</div>
                    <div style="display:flex;gap:6px;flex-shrink:0;">
                      <button type="button" class="saas-btn sm edit" onclick="Admin.openEditSesi(${s.id})">Edit</button>
                      ${(s.hari || []).length > 1
                        ? `<button type="button" class="saas-btn sm danger" onclick="Admin.deleteSesi(${s.id}, '${st.hari}')">Lepas</button>`
                        : `<button type="button" class="saas-btn sm danger" onclick="Admin.deleteSesi(${s.id}, '')">Hapus</button>`}
                    </div>
                  </div>
                `).join('') : `<div class="saas-meta">Belum ada sesi pada hari ${st.hari}.</div>`}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  selectSesiHari(hari) {
    this.sesiState.hari = hari;
    if (this.sesiState.formMode === 'add') this.sesiState.draftHari = [hari];
    this.renderDataSesi();
  },

  openAddSesi() {
    this.sesiState.formMode = 'add';
    this.sesiState.editId = null;
    this.sesiState.draftHari = [this.sesiState.hari];
    this.renderDataSesi();
  },

  openEditSesi(id) {
    const s = (this.meta?.sesi || []).find(x => Number(x.id) === Number(id));
    if (!s) return;
    this.sesiState.formMode = 'edit';
    this.sesiState.editId = s.id;
    this.sesiState.draftHari = Array.isArray(s.hari) ? s.hari.slice() : [this.sesiState.hari];
    this.renderDataSesi();
  },

  closeSesiForm() {
    this.sesiState.formMode = null;
    this.sesiState.editId = null;
    this.renderDataSesi();
  },

  toggleSesiDraftHari(hari) {
    this._preserveSesiDraftInputs();
    const list = this.sesiState.draftHari;
    const idx = list.indexOf(hari);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(hari);
    this.renderDataSesi();
    this._restoreSesiDraftInputs();
  },

  selectSesiDraftWeekdays() {
    this._preserveSesiDraftInputs();
    this.sesiState.draftHari = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
    this.renderDataSesi();
    this._restoreSesiDraftInputs();
  },

  _preserveSesiDraftInputs() {
    this._sesiTmp = {
      nama: document.getElementById('sesi-input-nama')?.value || '',
      mulai: document.getElementById('sesi-input-mulai')?.value || '',
      selesai: document.getElementById('sesi-input-selesai')?.value || ''
    };
  },

  _restoreSesiDraftInputs() {
    if (!this._sesiTmp) return;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    set('sesi-input-nama', this._sesiTmp.nama);
    set('sesi-input-mulai', this._sesiTmp.mulai);
    set('sesi-input-selesai', this._sesiTmp.selesai);
    this._sesiTmp = null;
  },

  async submitSesiForm(e) {
    e.preventDefault();
    if (!this.sesiState.draftHari.length) return App.showToast('Pilih minimal satu hari', 'error');
    const payload = {
      nama: document.getElementById('sesi-input-nama').value.trim(),
      mulai: document.getElementById('sesi-input-mulai').value.trim(),
      selesai: document.getElementById('sesi-input-selesai').value.trim(),
      hari: this.sesiState.draftHari.slice()
    };
    const token = Auth.getToken();
    try {
      if (this.sesiState.formMode === 'edit' && this.sesiState.editId) {
        await Api.adminUpdateSesi(token, this.sesiState.editId, payload);
        App.showToast('Sesi diperbarui', 'success');
      } else {
        await Api.adminAddSesi(token, payload);
        App.showToast('Sesi ditambahkan', 'success');
      }
      this.sesiState.formMode = null;
      this.sesiState.editId = null;
      await this.refreshAll();
      this.renderDataSesi();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async deleteSesi(id, hariOnly) {
    const ok = await App.confirmDialog({
      title: hariOnly ? `Lepas dari ${hariOnly}?` : 'Hapus Sesi?',
      message: hariOnly
        ? `Sesi tidak lagi muncul pada hari ${hariOnly} dan jadwal terkait akan dibersihkan.`
        : 'Sesi akan dihapus permanen beserta jadwal terkait.',
      confirmText: hariOnly ? 'Lepas' : 'Hapus'
    });
    if (!ok) return;
    try {
      await Api.adminDeleteSesi(Auth.getToken(), id, hariOnly);
      if (!hariOnly || Number(this.sesiState.editId) === Number(id)) {
        this.sesiState.formMode = null;
        this.sesiState.editId = null;
      }
      await this.refreshAll();
      this.renderDataSesi();
      App.showToast(hariOnly ? `Dilepas dari ${hariOnly}` : 'Sesi dihapus', 'success');
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  // ============================================================================
  // 5. PENGATURAN TENTOR (Tabel Ringkas 1 Baris + Tombol Edit/Hapus Berwarna)
  // ============================================================================
  formatTentorRingkas(t) {
    const penugasan = Array.isArray(t.penugasan) ? t.penugasan : [];
    const jenjangs = Array.from(new Set(penugasan.map(p => p.jenjang).filter(Boolean)));
    const jenjangTxt = jenjangs.length ? jenjangs.join(', ') : (t.jenjang || '—');

    const mapels = Array.from(new Set(penugasan.reduce((acc, p) => acc.concat(p.mapel || []), [])));
    let mapelTxt = '—';
    if (jenjangs.length === 1 && jenjangs[0] === 'SNBT' && mapels.length > 3) {
      mapelTxt = `${mapels.length} Subtes SNBT`;
    } else if (mapels.length > 3) {
      mapelTxt = `${mapels.slice(0, 3).join(', ')} +${mapels.length - 3}`;
    } else if (mapels.length) {
      mapelTxt = mapels.join(', ');
    }
    return { jenjangTxt, mapelTxt };
  },

  renderTentorPage() {
    const el = document.getElementById('admin-page-tentor');
    if (!el || !this.meta) return;
    if (this.tentorWs.open) return this.renderTentorWorkspace(el);

    const q = this.tentorFilter.q.trim().toLowerCase();
    const cabId = this.tentorFilter.cabang_id ? Number(this.tentorFilter.cabang_id) : null;
    const filtered = this.tentorRows.filter(t => {
      if (cabId && t.cabang_id !== cabId) return false;
      if (q && !`${t.nama_lengkap} ${t.username}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const rowsHtml = filtered.length ? filtered.map(t => {
      const info = this.formatTentorRingkas(t);
      return `
        <tr>
          <td>
            <div class="saas-row-primary">
              <span class="status-dot ${t.is_active !== false ? 'on' : 'off'}"></span>${this.esc(t.nama_lengkap)}
            </div>
            <div class="saas-row-sub">@${this.esc(t.username)}</div>
          </td>
          <td style="font-weight:600;color:#334155;">${this.esc(t.cabang_nama || '—')}</td>
          <td style="font-weight:700;color:#0f172a;">${this.esc(info.jenjangTxt)}</td>
          <td style="color:#334155;">${this.esc(info.mapelTxt)}</td>
          <td style="font-weight:700;">${t.jumlah_siswa || 0}</td>
          <td style="text-align:right;white-space:nowrap;">
            <div style="display:inline-flex;gap:6px;">
              <button type="button" class="saas-btn edit" onclick="Admin.openTentorWorkspace(${t.id})">Edit</button>
              <button type="button" class="saas-btn danger" onclick="Admin.deleteAkun(${t.id}, '${this.enc(t.nama_lengkap)}', 'tentor')">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    }).join('') : `
      <tr><td colspan="6" style="text-align:center;padding:36px;color:#64748b;">Tidak ada tentor.</td></tr>
    `;

    el.innerHTML = `
      <div>
        <div class="saas-topbar">
          <div>
            <h1 class="saas-title">Pengaturan Tentor</h1>
            <div class="saas-meta">${this.tentorRows.length} tentor terdaftar</div>
          </div>
          <button type="button" class="saas-btn primary" onclick="Admin.openTentorWorkspace(null)">+ Tambah Tentor</button>
        </div>

        ${this.renderCredentialBanner('tentor')}

        <div class="saas-surface">
          <div class="saas-toolbar">
            <select class="saas-input" style="width:auto;min-width:170px;padding:7px 12px;" onchange="Admin.setTentorCabangFilter(this.value)">
              <option value="">Semua Cabang</option>
              ${this.sortedCabang().map(c => `<option value="${c.id}" ${String(this.tentorFilter.cabang_id) === String(c.id) ? 'selected' : ''}>${this.esc(c.nama)}</option>`).join('')}
            </select>
            <div style="min-width:240px;flex:0 1 300px;">
              <input type="text" class="saas-input" style="padding:7px 12px;" placeholder="Cari tentor…" value="${this.esc(this.tentorFilter.q)}" oninput="Admin.setTentorQuery(this.value)" />
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table class="saas-table">
              <thead>
                <tr>
                  <th>Tentor</th>
                  <th>Cabang</th>
                  <th>Jenjang</th>
                  <th>Mata Pelajaran</th>
                  <th>Siswa</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  setTentorCabangFilter(val) { this.tentorFilter.cabang_id = val; this.renderTentorPage(); },
  setTentorQuery(val) { this.tentorFilter.q = val; this.renderTentorPage(); },

  openTentorWorkspace(editId = null) {
    const ws = this.tentorWs;
    ws.open = true;
    ws.editId = editId ? Number(editId) : null;
    ws.step = 1;

    const firstJ = this.meta?.jenjang?.[0] || null;
    ws.focusJenjang = firstJ ? firstJ.nama : null;
    ws.focusKelas = (firstJ && firstJ.has_kelas && firstJ.kelas_items?.length) ? firstJ.kelas_items[0].nama : null;
    ws.focusHari = 'Senin';

    if (ws.editId) {
      const t = this.tentorRows.find(x => x.id === ws.editId);
      if (t) {
        ws.form = {
          nama_lengkap: t.nama_lengkap || '',
          username: t.username || '',
          email: t.email || '',
          no_kontak: t.no_kontak || '',
          password: '',
          is_active: t.is_active !== false,
          cabang_id: t.cabang_id || null,
          penugasan: JSON.parse(JSON.stringify(t.penugasan || [])),
          jadwal_ajar: JSON.parse(JSON.stringify(t.jadwal_ajar || [])).filter(s => this.isSlotValid(s.hari, s.sesi))
        };
        if (ws.form.penugasan.length) {
          ws.focusJenjang = ws.form.penugasan[0].jenjang;
          ws.focusKelas = ws.form.penugasan[0].kelas || null;
        }
      }
    } else {
      const firstCab = this.sortedCabang()[0] || null;
      ws.form = {
        nama_lengkap: '',
        username: '',
        email: '',
        no_kontak: '',
        password: '',
        is_active: true,
        cabang_id: firstCab ? firstCab.id : null,
        penugasan: [],
        jadwal_ajar: []
      };
    }
    this.renderTentorPage();
  },

  closeTentorWorkspace() {
    this.tentorWs.open = false;
    this.renderTentorPage();
  },

  _syncTentorAccountDom() {
    const f = this.tentorWs.form;
    const read = id => document.getElementById(id);
    if (read('tw-nama')) f.nama_lengkap = read('tw-nama').value;
    if (read('tw-user')) f.username = read('tw-user').value;
    if (read('tw-email')) f.email = read('tw-email').value;
    if (read('tw-wa')) f.no_kontak = read('tw-wa').value;
    if (read('tw-pwd')) f.password = read('tw-pwd').value;
    if (read('tw-active')) f.is_active = read('tw-active').value === 'true';
  },

  setTentorStep(step) {
    this._syncTentorAccountDom();
    if (step > 1 && this.tentorWs.step === 1) {
      if (!this.tentorWs.form.nama_lengkap.trim() || !this.tentorWs.form.username.trim()) {
        App.showToast('Isi nama lengkap dan username terlebih dahulu', 'error');
        return;
      }
    }
    this.tentorWs.step = step;
    this.renderTentorPage();
  },

  renderTentorWorkspace(el) {
    const ws = this.tentorWs;
    const f = ws.form;
    const isEdit = Boolean(ws.editId);
    const cabObj = (this.meta.cabang || []).find(c => c.id === Number(f.cabang_id));

    const stepDone1 = Boolean(f.nama_lengkap.trim() && f.username.trim());
    const stepDone2 = Boolean(f.cabang_id);
    const stepDone3 = f.penugasan.some(p => p.mapel && p.mapel.length);
    const stepDone4 = f.jadwal_ajar.length > 0;

    let stageHtml = '';

    if (ws.step === 1) {
      stageHtml = `
        <div class="branch-stage">
          <div class="saas-form-grid">
            <div>
              <label class="saas-field-label">Nama Lengkap</label>
              <input type="text" id="tw-nama" class="saas-input" placeholder="Nama tentor" value="${this.esc(f.nama_lengkap)}" />
            </div>
            <div>
              <label class="saas-field-label">Username</label>
              <input type="text" id="tw-user" class="saas-input" placeholder="tentor.nama" value="${this.esc(f.username)}" />
            </div>
            <div>
              <label class="saas-field-label">Email</label>
              <input type="email" id="tw-email" class="saas-input" placeholder="email@bimbelartha.com" value="${this.esc(f.email)}" />
            </div>
            <div>
              <label class="saas-field-label">No. WhatsApp</label>
              <input type="text" id="tw-wa" class="saas-input" placeholder="0812 xxxx xxxx" value="${this.esc(f.no_kontak)}" />
            </div>
            <div>
              <label class="saas-field-label">${isEdit ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi Awal (Opsional)'}</label>
              <input type="text" id="tw-pwd" class="saas-input" placeholder="Kosongkan untuk otomatis" value="${this.esc(f.password)}" />
            </div>
            ${isEdit ? `
              <div>
                <label class="saas-field-label">Status</label>
                <select id="tw-active" class="saas-input">
                  <option value="true" ${f.is_active ? 'selected' : ''}>Aktif</option>
                  <option value="false" ${!f.is_active ? 'selected' : ''}>Nonaktif</option>
                </select>
              </div>
            ` : ''}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding-top:16px;border-top:1px solid #f1f5f9;">
            ${isEdit ? `<button type="button" class="saas-btn edit" onclick="Admin.resetAkunPassword(${ws.editId}, 'tentor')">Reset Sandi</button>` : '<span></span>'}
            <button type="button" class="saas-btn primary" onclick="Admin.setTentorStep(2)">Lanjut →</button>
          </div>
        </div>
      `;
    } else if (ws.step === 2) {
      stageHtml = `
        <div class="branch-stage">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="saas-meta" style="margin:0;">Pilih cabang penempatan tentor</span>
            ${f.cabang_id ? `<button type="button" class="saas-btn sm danger" onclick="Admin.clearTentorCabang()">Clear All</button>` : ''}
          </div>
          <div class="cabang-picker-grid">
            ${this.sortedCabang().filter(c => c.is_active !== false).map(c => `
              <button type="button" class="cabang-tile ${Number(f.cabang_id) === c.id ? 'is-active' : ''}" onclick="Admin.pickTentorCabang(${c.id})">
                <div class="cabang-tile-name">${this.esc(c.nama)}</div>
                <div class="cabang-tile-addr">${this.esc(c.alamat || '—')}</div>
              </button>
            `).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:20px;padding-top:16px;border-top:1px solid #f1f5f9;">
            <button type="button" class="saas-btn" onclick="Admin.setTentorStep(1)">← Sebelumnya</button>
            <button type="button" class="saas-btn primary" onclick="Admin.setTentorStep(3)">Lanjut →</button>
          </div>
        </div>
      `;
    } else if (ws.step === 3) {
      const jenjangs = (this.meta.jenjang || []).filter(j => this.isActiveInCabang(j, f.cabang_id));
      const jObj = jenjangs.find(j => j.nama === ws.focusJenjang) || jenjangs[0] || null;
      if (jObj) ws.focusJenjang = jObj.nama;
      const visibleKelas = jObj && jObj.has_kelas
        ? (jObj.kelas_items || []).filter(k => this.isActiveInCabang(k, f.cabang_id))
        : [];
      if (jObj && jObj.has_kelas) {
        if (!visibleKelas.some(k => k.nama === ws.focusKelas)) {
          ws.focusKelas = visibleKelas[0]?.nama || null;
        }
      } else {
        ws.focusKelas = null;
      }

      const activeKelas = jObj && jObj.has_kelas ? ws.focusKelas : null;
      const mapelOptions = jObj ? this.getMapelItems(jObj.nama, activeKelas, f.cabang_id) : [];
      const curNode = f.penugasan.find(p => p.jenjang === (jObj ? jObj.nama : '') && (p.kelas || null) === (activeKelas || null));
      const pickedMapels = curNode ? (curNode.mapel || []) : [];

      const summaryLines = f.penugasan.filter(p => p.mapel && p.mapel.length).map(p => {
        const lbl = p.kelas ? `${p.jenjang} · ${p.kelas}` : p.jenjang;
        return `${this.esc(lbl)}: <strong>${this.esc(p.mapel.join(', '))}</strong>`;
      });

      stageHtml = `
        <div class="branch-stage">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="saas-meta" style="margin:0;">Pilih jenjang, kelas, dan mata pelajaran yang diampu</span>
            ${summaryLines.length ? `<button type="button" class="saas-btn sm danger" onclick="Admin.clearTentorPenugasan()">Clear All</button>` : ''}
          </div>
          <div class="branch-grid">
            <!-- Kolom 1: Jenjang (Tanpa garis spine kiri) -->
            <div class="branch-col" style="max-width:250px;">
              <div class="branch-col-head"><span>1. Jenjang</span></div>
              <div class="branch-list">
                ${jenjangs.map(j => {
                  const countInJ = f.penugasan.filter(p => p.jenjang === j.nama && p.mapel?.length).reduce((a, p) => a + p.mapel.length, 0);
                  return `
                    <button type="button" class="tree-node ${jObj && jObj.nama === j.nama ? 'is-active' : ''} ${countInJ ? 'has-picks' : ''}" onclick="Admin.focusTentorJenjang('${this.enc(j.nama)}')">
                      <div class="tree-node-title">${this.esc(j.nama)}</div>
                      ${countInJ ? `<span class="tree-node-count">${countInJ} mapel</span>` : ''}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Kolom 2: Kelas -->
            ${jObj && jObj.has_kelas ? `
              <div class="branch-col" style="max-width:260px;">
                <div class="branch-col-head"><span>2. Kelas · ${this.esc(jObj.nama)}</span></div>
                <div class="branch-list has-spine">
                  ${visibleKelas.map(k => {
                    const pNode = f.penugasan.find(p => p.jenjang === jObj.nama && p.kelas === k.nama);
                    const cnt = pNode ? pNode.mapel.length : 0;
                    return `
                      <button type="button" class="tree-node ${activeKelas === k.nama ? 'is-active' : ''} ${cnt ? 'has-picks' : ''}" onclick="Admin.focusTentorKelas('${this.enc(k.nama)}')">
                        <div class="tree-node-title">${this.esc(k.nama)}</div>
                        ${cnt ? `<span class="tree-node-count">${cnt}</span>` : ''}
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}

            <!-- Kolom 3: Mata Pelajaran -->
            ${jObj ? `
              <div class="branch-col" style="flex:1.5;">
                <div class="branch-col-head">
                  <span>${jObj.has_kelas ? '3.' : '2.'} Mapel · ${this.esc(activeKelas || jObj.nama)}</span>
                  ${f.penugasan.some(p => p.jenjang === jObj.nama && p.mapel?.length) ? `<button type="button" class="saas-btn sm danger" onclick="Admin.clearTentorJenjang('${this.enc(jObj.nama)}')">Hapus ${this.esc(jObj.nama)}</button>` : ''}
                </div>
                <div class="branch-list has-spine">
                  ${mapelOptions.map(m => {
                    const picked = pickedMapels.includes(m.nama);
                    return `
                      <button type="button" class="tree-node ${picked ? 'is-picked' : ''}" onclick="Admin.toggleTentorMapel('${this.enc(jObj.nama)}', '${this.enc(activeKelas || '')}', '${this.enc(m.nama)}')">
                        <div>
                          <div class="tree-node-title">${this.esc(m.nama)}</div>
                          <div class="tree-node-sub">${this.esc(m.kode || '')}</div>
                        </div>
                      </button>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>

          <div style="margin-top:16px;padding:12px 14px;background:#f8fafc;border-radius:10px;font-size:12.5px;color:#334155;">
            ${summaryLines.length ? summaryLines.join(' &nbsp;·&nbsp; ') : '<span style="color:#94a3b8;">Belum ada mata pelajaran dipilih.</span>'}
          </div>

          <div style="display:flex;justify-content:space-between;margin-top:18px;padding-top:16px;border-top:1px solid #f1f5f9;">
            <button type="button" class="saas-btn" onclick="Admin.setTentorStep(2)">← Sebelumnya</button>
            <button type="button" class="saas-btn primary" onclick="Admin.setTentorStep(4)">Lanjut →</button>
          </div>
        </div>
      `;
    } else if (ws.step === 4) {
      const hariList = this.meta.hari || [];
      const allSesi = this.meta.sesi || [];
      const validJadwalAjar = f.jadwal_ajar.filter(x => this.isSlotValid(x.hari, x.sesi));
      const sesiOnDay = allSesi
        .filter(s => Array.isArray(s.hari) && s.hari.includes(ws.focusHari))
        .sort((a, b) => String(a.mulai).localeCompare(String(b.mulai)));

      stageHtml = `
        <div class="branch-stage">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="saas-meta" style="margin:0;">Pilih hari dan sesi mengajar tentor</span>
            ${validJadwalAjar.length ? `<button type="button" class="saas-btn sm danger" onclick="Admin.clearTentorSesi()">Clear All</button>` : ''}
          </div>
          <div class="branch-grid">
            <!-- Kolom 1: Hari (Tanpa garis spine kiri) -->
            <div class="branch-col" style="max-width:250px;">
              <div class="branch-col-head"><span>1. Hari</span></div>
              <div class="branch-list">
                ${hariList.map(h => {
                  const cnt = validJadwalAjar.filter(x => x.hari === h).length;
                  return `
                    <button type="button" class="tree-node ${ws.focusHari === h ? 'is-active' : ''} ${cnt ? 'has-picks' : ''}" onclick="Admin.focusTentorHari('${h}')">
                      <div class="tree-node-title">${h}</div>
                      ${cnt ? `<span class="tree-node-count">${cnt} sesi</span>` : ''}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Kolom 2: Sesi -->
            <div class="branch-col" style="flex:2;">
              <div class="branch-col-head"><span>2. Sesi · ${ws.focusHari}</span></div>
              <div class="branch-list has-spine">
                ${sesiOnDay.map(s => {
                  const picked = validJadwalAjar.some(x => x.hari === ws.focusHari && Number(x.sesi) === Number(s.id));
                  return `
                    <div style="display:flex;gap:8px;align-items:stretch;">
                      <button type="button" class="tree-node ${picked ? 'is-picked' : ''}" style="flex:1;" onclick="Admin.toggleTentorSlot('${ws.focusHari}', ${s.id})">
                        <div>
                          <div class="tree-node-title">${this.esc(s.nama)}</div>
                          <div class="tree-node-sub">${this.esc(s.mulai)} – ${this.esc(s.selesai)}</div>
                        </div>
                      </button>
                      <button type="button" class="saas-btn edit" onclick="Admin.applyTentorSesiAllDays(${s.id})">Semua Hari</button>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding-top:16px;border-top:1px solid #f1f5f9;">
            <button type="button" class="saas-btn" onclick="Admin.setTentorStep(3)">← Sebelumnya</button>
            <button type="button" class="saas-btn emerald" onclick="Admin.submitTentorWorkspace()">Simpan Tentor</button>
          </div>
        </div>
      `;
    }

    el.innerHTML = `
      <div>
        <button type="button" class="saas-back" onclick="Admin.closeTentorWorkspace()">← Kembali</button>
        <div class="saas-topbar" style="margin-bottom:16px;">
          <div>
            <h1 class="saas-title">${isEdit ? `Edit Tentor · ${this.esc(f.nama_lengkap)}` : 'Tambah Tentor'}</h1>
            <div class="saas-meta">${cabObj ? this.esc(cabObj.nama) : '—'}</div>
          </div>
          ${isEdit ? `<button type="button" class="saas-btn primary" onclick="Admin.submitTentorWorkspace()">Simpan</button>` : ''}
        </div>

        <div class="saas-steps">
          <button type="button" class="saas-step-btn ${ws.step === 1 ? 'active' : ''} ${stepDone1 ? 'done' : ''}" onclick="Admin.setTentorStep(1)"><span class="saas-step-num">1</span> Akun</button>
          <button type="button" class="saas-step-btn ${ws.step === 2 ? 'active' : ''} ${stepDone2 ? 'done' : ''}" onclick="Admin.setTentorStep(2)"><span class="saas-step-num">2</span> Cabang</button>
          <button type="button" class="saas-step-btn ${ws.step === 3 ? 'active' : ''} ${stepDone3 ? 'done' : ''}" onclick="Admin.setTentorStep(3)"><span class="saas-step-num">3</span> Kelas &amp; Mapel</button>
          <button type="button" class="saas-step-btn ${ws.step === 4 ? 'active' : ''} ${stepDone4 ? 'done' : ''}" onclick="Admin.setTentorStep(4)"><span class="saas-step-num">4</span> Sesi</button>
        </div>

        ${stageHtml}
      </div>
    `;
  },

  pickTentorCabang(id) { this.tentorWs.form.cabang_id = Number(id); this.renderTentorPage(); },
  clearTentorCabang() { this.tentorWs.form.cabang_id = null; this.renderTentorPage(); },
  clearTentorPenugasan() { this.tentorWs.form.penugasan = []; this.renderTentorPage(); },
  clearTentorJenjang(encJ) {
    const jName = this.dec(encJ);
    this.tentorWs.form.penugasan = this.tentorWs.form.penugasan.filter(p => p.jenjang !== jName);
    this.renderTentorPage();
  },
  clearTentorSesi() { this.tentorWs.form.jadwal_ajar = []; this.renderTentorPage(); },
  focusTentorJenjang(encJ) {
    const jName = this.dec(encJ);
    this.tentorWs.focusJenjang = jName;
    const jObj = (this.meta?.jenjang || []).find(j => j.nama === jName);
    const visKelas = jObj && jObj.has_kelas ? (jObj.kelas_items || []).filter(k => this.isActiveInCabang(k, this.tentorWs.form.cabang_id)) : [];
    this.tentorWs.focusKelas = visKelas.length ? visKelas[0].nama : null;
    this.renderTentorPage();
  },
  focusTentorKelas(encK) { this.tentorWs.focusKelas = this.dec(encK); this.renderTentorPage(); },
  toggleTentorMapel(encJ, encK, encM) {
    const jenjang = this.dec(encJ);
    const kelas = this.dec(encK) || null;
    const mapel = this.dec(encM);
    const list = this.tentorWs.form.penugasan;
    let node = list.find(p => p.jenjang === jenjang && (p.kelas || null) === kelas);
    if (!node) { node = { jenjang, kelas, mapel: [] }; list.push(node); }
    const idx = node.mapel.indexOf(mapel);
    if (idx >= 0) node.mapel.splice(idx, 1);
    else node.mapel.push(mapel);
    this.tentorWs.form.penugasan = list.filter(p => p.mapel && p.mapel.length > 0);
    this.renderTentorPage();
  },
  focusTentorHari(hari) { this.tentorWs.focusHari = hari; this.renderTentorPage(); },
  toggleTentorSlot(hari, sesiId) {
    const slots = this.tentorWs.form.jadwal_ajar;
    const idx = slots.findIndex(x => x.hari === hari && Number(x.sesi) === Number(sesiId));
    if (idx >= 0) slots.splice(idx, 1);
    else slots.push({ hari, sesi: Number(sesiId) });
    this.renderTentorPage();
  },
  applyTentorSesiAllDays(sesiId) {
    const sObj = (this.meta?.sesi || []).find(s => Number(s.id) === Number(sesiId));
    if (!sObj) return;
    const slots = this.tentorWs.form.jadwal_ajar;
    const allPresent = (sObj.hari || []).every(h => slots.some(x => x.hari === h && Number(x.sesi) === Number(sesiId)));
    if (allPresent) {
      this.tentorWs.form.jadwal_ajar = slots.filter(x => Number(x.sesi) !== Number(sesiId));
    } else {
      (sObj.hari || []).forEach(h => {
        if (!slots.some(x => x.hari === h && Number(x.sesi) === Number(sesiId))) {
          slots.push({ hari: h, sesi: Number(sesiId) });
        }
      });
    }
    this.renderTentorPage();
  },

  async submitTentorWorkspace() {
    this._syncTentorAccountDom();
    const ws = this.tentorWs;
    const f = ws.form;
    const payload = {
      nama_lengkap: f.nama_lengkap.trim(),
      username: f.username.trim(),
      email: f.email.trim(),
      no_kontak: f.no_kontak.trim(),
      cabang_id: Number(f.cabang_id),
      penugasan: f.penugasan,
      jadwal_ajar: f.jadwal_ajar,
      is_active: f.is_active
    };
    if (f.password && f.password.trim()) payload.password = f.password.trim();

    try {
      const token = Auth.getToken();
      if (ws.editId) {
        await Api.adminUpdateTentor(token, ws.editId, payload);
        App.showToast('Data tentor disimpan', 'success');
      } else {
        const res = await Api.adminCreateTentor(token, payload);
        if (res.data?.password_awal) {
          this.lastCredential = {
            role: 'tentor',
            nama: res.data.tentor.nama_lengkap,
            username: res.data.tentor.username,
            password: res.data.password_awal
          };
        }
        App.showToast('Tentor ditambahkan', 'success');
      }
      ws.open = false;
      await this.refreshAll();
      this.renderTentorPage();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  // ============================================================================
  // 6. PENGATURAN SISWA (Tabel Ringkas + Tombol Edit/Hapus Berwarna)
  // ============================================================================
  renderSiswaPage() {
    const el = document.getElementById('admin-page-siswa');
    if (!el || !this.meta) return;
    if (this.siswaWs.open) return this.renderSiswaWorkspace(el);

    const q = this.siswaFilter.q.trim().toLowerCase();
    const cabId = this.siswaFilter.cabang_id ? Number(this.siswaFilter.cabang_id) : null;
    const jen = this.siswaFilter.jenjang;
    const filtered = this.siswaRows.filter(s => {
      if (cabId && s.cabang_id !== cabId) return false;
      if (jen && s.jenjang !== jen) return false;
      if (q && !`${s.nama_lengkap} ${s.username} ${s.nis || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const formatJadwal = (s) => {
      if (!Array.isArray(s.jadwal_label) || !s.jadwal_label.length) return '<span style="color:#94a3b8;">Belum diatur</span>';
      return `<span style="color:#334155;">${this.esc(s.jadwal_label.map(j => `${j.hari.slice(0, 3)} (${j.waktu || j.nama})${j.tentor_nama ? ` · ${j.tentor_nama}` : ''}`).join(' · '))}</span>`;
    };

    const rowsHtml = filtered.length ? filtered.map(s => `
      <tr>
        <td>
          <div class="saas-row-primary">
            <span class="status-dot ${s.is_active !== false ? 'on' : 'off'}"></span>${this.esc(s.nama_lengkap)}
          </div>
          <div class="saas-row-sub">@${this.esc(s.username)}${s.nis ? ` · ${this.esc(s.nis)}` : ''}</div>
        </td>
        <td style="font-weight:600;color:#334155;">${this.esc(s.cabang_nama || '—')}</td>
        <td style="font-weight:700;color:#0f172a;">${this.esc(s.kelas || s.jenjang || '—')}</td>
        <td>${formatJadwal(s)}</td>
        <td style="text-align:right;white-space:nowrap;">
          <div style="display:inline-flex;gap:6px;">
            <button type="button" class="saas-btn edit" onclick="Admin.openSiswaWorkspace(${s.id})">Edit</button>
            <button type="button" class="saas-btn danger" onclick="Admin.deleteAkun(${s.id}, '${this.enc(s.nama_lengkap)}', 'siswa')">Hapus</button>
          </div>
        </td>
      </tr>
    `).join('') : `
      <tr><td colspan="5" style="text-align:center;padding:36px;color:#64748b;">Tidak ada siswa.</td></tr>
    `;

    el.innerHTML = `
      <div>
        <div class="saas-topbar">
          <div>
            <h1 class="saas-title">Pengaturan Siswa</h1>
            <div class="saas-meta">${this.siswaRows.length} siswa terdaftar</div>
          </div>
          <button type="button" class="saas-btn primary" onclick="Admin.openSiswaWorkspace(null)">+ Tambah Siswa</button>
        </div>

        ${this.renderCredentialBanner('siswa')}

        <div class="saas-surface">
          <div class="saas-toolbar">
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
              <select class="saas-input" style="width:auto;min-width:155px;padding:7px 12px;" onchange="Admin.setSiswaCabangFilter(this.value)">
                <option value="">Semua Cabang</option>
                ${this.sortedCabang().map(c => `<option value="${c.id}" ${String(this.siswaFilter.cabang_id) === String(c.id) ? 'selected' : ''}>${this.esc(c.nama)}</option>`).join('')}
              </select>
              <select class="saas-input" style="width:auto;min-width:140px;padding:7px 12px;" onchange="Admin.setSiswaJenjangFilter(this.value)">
                <option value="">Semua Jenjang</option>
                ${(this.meta.jenjang || []).map(j => `<option value="${this.esc(j.nama)}" ${this.siswaFilter.jenjang === j.nama ? 'selected' : ''}>${this.esc(j.nama)}</option>`).join('')}
              </select>
            </div>
            <div style="min-width:240px;flex:0 1 300px;">
              <input type="text" class="saas-input" style="padding:7px 12px;" placeholder="Cari siswa…" value="${this.esc(this.siswaFilter.q)}" oninput="Admin.setSiswaQuery(this.value)" />
            </div>
          </div>
          <div style="overflow-x:auto;">
            <table class="saas-table">
              <thead>
                <tr>
                  <th>Siswa</th>
                  <th>Cabang</th>
                  <th>Kelas</th>
                  <th>Jadwal</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  setSiswaCabangFilter(val) { this.siswaFilter.cabang_id = val; this.renderSiswaPage(); },
  setSiswaJenjangFilter(val) { this.siswaFilter.jenjang = val; this.renderSiswaPage(); },
  setSiswaQuery(val) { this.siswaFilter.q = val; this.renderSiswaPage(); },

  openSiswaWorkspace(editId = null) {
    const ws = this.siswaWs;
    ws.open = true;
    ws.editId = editId ? Number(editId) : null;
    ws.step = 1;
    ws.focusHari = 'Senin';
    ws.focusSesi = null;

    const firstCab = this.sortedCabang()[0] || null;
    const firstJ = this.meta?.jenjang?.[0] || null;
    if (ws.editId) {
      const s = this.siswaRows.find(x => x.id === ws.editId);
      if (s) {
        const cleanJadwal = JSON.parse(JSON.stringify(s.jadwal || [])).filter(j => this.isSlotValid(j.hari, j.sesi));
        ws.form = {
          nama_lengkap: s.nama_lengkap || '',
          username: s.username || '',
          email: s.email || '',
          no_kontak: s.no_kontak || '',
          no_kontak_ortu: s.no_kontak_ortu || '',
          password: '',
          is_active: s.is_active !== false,
          cabang_id: s.cabang_id || null,
          jenjang: s.jenjang || (firstJ ? firstJ.nama : null),
          kelas: s.kelas_clean || null,
          semester: Number(s.semester) === 2 ? 2 : 1,
          jadwal: cleanJadwal
        };
        if (ws.form.jadwal.length) {
          ws.focusHari = ws.form.jadwal[0].hari;
          ws.focusSesi = Number(ws.form.jadwal[0].sesi);
        }
      }
    } else {
      ws.form = {
        nama_lengkap: '',
        username: '',
        email: '',
        no_kontak: '',
        no_kontak_ortu: '',
        password: '',
        is_active: true,
        cabang_id: firstCab ? firstCab.id : null,
        jenjang: firstJ ? firstJ.nama : null,
        kelas: (firstJ && firstJ.has_kelas && firstJ.kelas_items?.length) ? firstJ.kelas_items[0].nama : null,
        semester: 1,
        jadwal: []
      };
    }
    this.renderSiswaPage();
  },

  closeSiswaWorkspace() { this.siswaWs.open = false; this.renderSiswaPage(); },

  _syncSiswaAccountDom() {
    const f = this.siswaWs.form;
    const read = id => document.getElementById(id);
    if (read('sw-nama')) f.nama_lengkap = read('sw-nama').value;
    if (read('sw-user')) f.username = read('sw-user').value;
    if (read('sw-email')) f.email = read('sw-email').value;
    if (read('sw-wa')) f.no_kontak = read('sw-wa').value;
    if (read('sw-ortu')) f.no_kontak_ortu = read('sw-ortu').value;
    if (read('sw-pwd')) f.password = read('sw-pwd').value;
    if (read('sw-active')) f.is_active = read('sw-active').value === 'true';
  },

  setSiswaStep(step) {
    this._syncSiswaAccountDom();
    if (step > 1 && this.siswaWs.step === 1) {
      if (!this.siswaWs.form.nama_lengkap.trim() || !this.siswaWs.form.username.trim()) {
        App.showToast('Isi nama lengkap dan username terlebih dahulu', 'error');
        return;
      }
    }
    this.siswaWs.step = step;
    this.renderSiswaPage();
  },

  renderSiswaWorkspace(el) {
    const ws = this.siswaWs;
    const f = ws.form;
    const isEdit = Boolean(ws.editId);
    const cabObj = (this.meta.cabang || []).find(c => c.id === Number(f.cabang_id));
    const jObj = (this.meta.jenjang || []).find(j => j.nama === f.jenjang) || null;
    const maksSlot = this.meta.maks_slot_siswa || 3;

    const stepDone1 = Boolean(f.nama_lengkap.trim() && f.username.trim());
    const stepDone2 = Boolean(f.cabang_id);
    const stepDone3 = Boolean(jObj && (!jObj.has_kelas || f.kelas));
    const stepDone4 = f.jadwal.length > 0;

    let stageHtml = '';

    if (ws.step === 1) {
      stageHtml = `
        <div class="branch-stage">
          <div class="saas-form-grid">
            <div>
              <label class="saas-field-label">Nama Lengkap</label>
              <input type="text" id="sw-nama" class="saas-input" placeholder="Nama siswa" value="${this.esc(f.nama_lengkap)}" />
            </div>
            <div>
              <label class="saas-field-label">Username</label>
              <input type="text" id="sw-user" class="saas-input" placeholder="username" value="${this.esc(f.username)}" />
            </div>
            <div>
              <label class="saas-field-label">No. WhatsApp Siswa</label>
              <input type="text" id="sw-wa" class="saas-input" placeholder="0812 xxxx xxxx" value="${this.esc(f.no_kontak)}" />
            </div>
            <div>
              <label class="saas-field-label">No. WhatsApp Orang Tua</label>
              <input type="text" id="sw-ortu" class="saas-input" placeholder="0813 xxxx xxxx" value="${this.esc(f.no_kontak_ortu)}" />
            </div>
            <div>
              <label class="saas-field-label">Email</label>
              <input type="email" id="sw-email" class="saas-input" placeholder="email@bimbelartha.com" value="${this.esc(f.email)}" />
            </div>
            <div>
              <label class="saas-field-label">${isEdit ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi Awal (Opsional)'}</label>
              <input type="text" id="sw-pwd" class="saas-input" placeholder="Kosongkan untuk otomatis" value="${this.esc(f.password)}" />
            </div>
            ${isEdit ? `
              <div>
                <label class="saas-field-label">Status</label>
                <select id="sw-active" class="saas-input">
                  <option value="true" ${f.is_active ? 'selected' : ''}>Aktif</option>
                  <option value="false" ${!f.is_active ? 'selected' : ''}>Nonaktif</option>
                </select>
              </div>
            ` : ''}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding-top:16px;border-top:1px solid #f1f5f9;">
            ${isEdit ? `<button type="button" class="saas-btn edit" onclick="Admin.resetAkunPassword(${ws.editId}, 'siswa')">Reset Sandi</button>` : '<span></span>'}
            <button type="button" class="saas-btn primary" onclick="Admin.setSiswaStep(2)">Lanjut →</button>
          </div>
        </div>
      `;
    } else if (ws.step === 2) {
      stageHtml = `
        <div class="branch-stage">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="saas-meta" style="margin:0;">Pilih cabang siswa</span>
            ${f.cabang_id ? `<button type="button" class="saas-btn sm danger" onclick="Admin.clearSiswaCabang()">Clear All</button>` : ''}
          </div>
          <div class="cabang-picker-grid">
            ${this.sortedCabang().filter(c => c.is_active !== false).map(c => `
              <button type="button" class="cabang-tile ${Number(f.cabang_id) === c.id ? 'is-active' : ''}" onclick="Admin.pickSiswaCabang(${c.id})">
                <div class="cabang-tile-name">${this.esc(c.nama)}</div>
                <div class="cabang-tile-addr">${this.esc(c.alamat || '—')}</div>
              </button>
            `).join('')}
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:20px;padding-top:16px;border-top:1px solid #f1f5f9;">
            <button type="button" class="saas-btn" onclick="Admin.setSiswaStep(1)">← Sebelumnya</button>
            <button type="button" class="saas-btn primary" onclick="Admin.setSiswaStep(3)">Lanjut →</button>
          </div>
        </div>
      `;
    } else if (ws.step === 3) {
      const jenjangs = (this.meta.jenjang || []).filter(j => this.isActiveInCabang(j, f.cabang_id));
      const scopedJObj = jenjangs.find(j => j.nama === f.jenjang) || null;
      const visibleKelas = scopedJObj && scopedJObj.has_kelas
        ? (scopedJObj.kelas_items || []).filter(k => this.isActiveInCabang(k, f.cabang_id))
        : [];
      const activeKelas = scopedJObj && scopedJObj.has_kelas ? f.kelas : null;
      const autoMapels = scopedJObj && (!scopedJObj.has_kelas || activeKelas) ? this.getMapelItems(scopedJObj.nama, activeKelas, f.cabang_id) : [];

      stageHtml = `
        <div class="branch-stage">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <span class="saas-meta" style="margin:0;">Pilih jenjang dan kelas siswa</span>
            ${f.jenjang ? `<button type="button" class="saas-btn sm danger" onclick="Admin.clearSiswaJenjang()">Clear All</button>` : ''}
          </div>
          <div class="branch-grid">
            <!-- Kolom 1: Jenjang (Tanpa garis spine kiri) -->
            <div class="branch-col" style="max-width:250px;">
              <div class="branch-col-head"><span>1. Jenjang</span></div>
              <div class="branch-list">
                ${jenjangs.map(j => {
                  const jKelas = (j.kelas_items || []).filter(k => this.isActiveInCabang(k, f.cabang_id));
                  return `
                    <button type="button" class="tree-node ${scopedJObj && scopedJObj.nama === j.nama ? 'is-active' : ''}" onclick="Admin.pickSiswaJenjang('${this.enc(j.nama)}')">
                      <div>
                        <div class="tree-node-title">${this.esc(j.nama)}</div>
                        <div class="tree-node-sub">${j.has_kelas ? `${jKelas.length} kelas` : this.esc(j.program_label || 'Program langsung')}</div>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Kolom 2: Kelas -->
            ${scopedJObj && scopedJObj.has_kelas ? `
              <div class="branch-col" style="max-width:260px;">
                <div class="branch-col-head"><span>2. Kelas · ${this.esc(scopedJObj.nama)}</span></div>
                <div class="branch-list has-spine">
                  ${visibleKelas.map(k => `
                    <button type="button" class="tree-node ${f.kelas === k.nama ? 'is-active' : ''}" onclick="Admin.pickSiswaKelas('${this.enc(k.nama)}')">
                      <div>
                        <div class="tree-node-title">${this.esc(k.nama)}</div>
                        <div class="tree-node-sub">${this.getMapelItems(scopedJObj.nama, k.nama, f.cabang_id).length} mapel</div>
                      </div>
                    </button>
                  `).join('')}
                </div>
                <div style="margin-top:14px;">
                  <div class="saas-field-label">Semester</div>
                  <div class="saas-seg">
                    <button type="button" class="saas-seg-btn ${Number(f.semester) !== 2 ? 'active' : ''}" onclick="Admin.pickSiswaSemester(1)">1</button>
                    <button type="button" class="saas-seg-btn ${Number(f.semester) === 2 ? 'active' : ''}" onclick="Admin.pickSiswaSemester(2)">2</button>
                  </div>
                </div>
              </div>
            ` : ''}

            <!-- Kolom 3: Mata Pelajaran Kelas -->
            ${autoMapels.length ? `
              <div class="branch-col" style="flex:1.4;">
                <div class="branch-col-head"><span>Mata Pelajaran</span></div>
                <div class="branch-list has-spine">
                  ${autoMapels.map(m => `
                    <div class="tree-node" style="cursor:default;background:#f8fafc;">
                      <div>
                        <div class="tree-node-title">${this.esc(m.nama)}</div>
                        <div class="tree-node-sub">${this.esc(m.kode || '')}</div>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>

          <div style="display:flex;justify-content:space-between;margin-top:20px;padding-top:16px;border-top:1px solid #f1f5f9;">
            <button type="button" class="saas-btn" onclick="Admin.setSiswaStep(2)">← Sebelumnya</button>
            <button type="button" class="saas-btn primary" onclick="Admin.setSiswaStep(4)">Lanjut →</button>
          </div>
        </div>
      `;
    } else if (ws.step === 4) {
      const hariList = this.meta.hari || [];
      const allSesi = this.meta.sesi || [];
      const validJadwal = f.jadwal.filter(j => this.isSlotValid(j.hari, j.sesi));
      const sesiOnDay = allSesi
        .filter(s => Array.isArray(s.hari) && s.hari.includes(ws.focusHari))
        .sort((a, b) => String(a.mulai).localeCompare(String(b.mulai)));

      const focusSesiObj = sesiOnDay.find(s => Number(s.id) === Number(ws.focusSesi)) || null;
      if (!focusSesiObj) ws.focusSesi = null;

      const focusSlot = focusSesiObj
        ? validJadwal.find(x => x.hari === ws.focusHari && Number(x.sesi) === Number(focusSesiObj.id))
        : null;
      const focusTentors = focusSesiObj ? this._matchTentorsForSiswa(ws.focusHari, focusSesiObj.id) : [];

      const jadwalTxt = validJadwal.map(j => {
        const so = allSesi.find(s => Number(s.id) === Number(j.sesi));
        const tObj = j.tentor_id ? this.tentorRows.find(t => Number(t.id) === Number(j.tentor_id)) : null;
        const tList = this._matchTentorsForSiswa(j.hari, j.sesi);
        const tLabel = tObj
          ? ` — ${tObj.nama_lengkap}`
          : (tList.length > 1 ? ' — (pilih tentor)' : '');
        return `${j.hari} (${so ? `${so.mulai}–${so.selesai}` : `Sesi ${j.sesi}`})${tLabel}`;
      });

      stageHtml = `
        <div class="branch-stage">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:14px;flex-wrap:wrap;">
            <span class="saas-meta" style="margin:0;">Maksimal ${maksSlot} sesi per minggu · Pilih hari, sesi, lalu tentor</span>
            <div style="display:flex;align-items:center;gap:18px;">
              <strong style="font-size:13px;color:${validJadwal.length >= maksSlot ? '#059669' : '#0f172a'};">${validJadwal.length} / ${maksSlot} slot</strong>
              ${validJadwal.length ? `<button type="button" class="saas-btn sm danger" onclick="Admin.clearSiswaJadwal()">Clear All</button>` : ''}
            </div>
          </div>

          <div class="branch-grid">
            <!-- Kolom 1: Hari (Tanpa garis spine kiri) -->
            <div class="branch-col" style="max-width:210px;">
              <div class="branch-col-head"><span>1. Hari</span></div>
              <div class="branch-list">
                ${hariList.map(h => {
                  const cnt = validJadwal.filter(x => x.hari === h).length;
                  return `
                    <button type="button" class="tree-node ${ws.focusHari === h ? 'is-active' : ''} ${cnt ? 'has-picks' : ''}" onclick="Admin.focusSiswaHari('${h}')">
                      <div class="tree-node-title">${h}</div>
                      ${cnt ? `<span class="tree-node-count">${cnt}</span>` : ''}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Kolom 2: Sesi -->
            <div class="branch-col" style="flex:1.3;">
              <div class="branch-col-head"><span>2. Sesi · ${ws.focusHari}</span></div>
              <div class="branch-list has-spine">
                ${sesiOnDay.map(s => {
                  const slot = validJadwal.find(x => x.hari === ws.focusHari && Number(x.sesi) === Number(s.id));
                  const picked = Boolean(slot);
                  const isFocus = Number(ws.focusSesi) === Number(s.id);
                  const tentors = this._matchTentorsForSiswa(ws.focusHari, s.id);
                  const pickedTentor = slot && slot.tentor_id
                    ? tentors.find(t => Number(t.id) === Number(slot.tentor_id)) || this.tentorRows.find(t => Number(t.id) === Number(slot.tentor_id))
                    : null;
                  let subTxt = tentors.length ? `${tentors.length} tentor tersedia` : 'Belum ada tentor';
                  if (pickedTentor) subTxt = `Tentor: ${pickedTentor.nama_lengkap}`;
                  else if (picked && tentors.length > 1) subTxt = 'Pilih tentor di kolom kanan →';
                  return `
                    <button type="button" class="tree-node ${picked ? 'is-picked' : ''} ${isFocus && !picked ? 'is-active' : ''}" onclick="Admin.selectSiswaSesi('${ws.focusHari}', ${s.id})">
                      <div>
                        <div class="tree-node-title">${this.esc(s.nama)} · ${this.esc(s.mulai)} – ${this.esc(s.selesai)}</div>
                        <div class="tree-node-sub">${this.esc(subTxt)}</div>
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <!-- Kolom 3: Tentor pada Sesi Terpilih -->
            ${focusSesiObj ? `
              <div class="branch-col" style="flex:1.2;">
                <div class="branch-col-head">
                  <span>3. Tentor · ${this.esc(focusSesiObj.nama)}</span>
                </div>
                <div class="branch-list has-spine">
                  ${focusTentors.length ? focusTentors.map(t => {
                    const isPickedT = focusSlot && Number(focusSlot.tentor_id) === Number(t.id);
                    const info = this.formatTentorRingkas(t);
                    return `
                      <button type="button" class="tree-node ${isPickedT ? 'is-picked' : ''}" onclick="Admin.pickSiswaTentor('${ws.focusHari}', ${focusSesiObj.id}, ${t.id})">
                        <div>
                          <div class="tree-node-title">${this.esc(t.nama_lengkap)}</div>
                          <div class="tree-node-sub">${this.esc(info.mapelTxt)}</div>
                        </div>
                      </button>
                    `;
                  }).join('') : `
                    <div class="tree-node" style="cursor:default;background:#f8fafc;">
                      <div>
                        <div class="tree-node-title" style="color:#64748b;font-weight:600;">Belum ada tentor</div>
                        <div class="tree-node-sub">Belum ada tentor yang dijadwalkan pada ${ws.focusHari} ${this.esc(focusSesiObj.nama)}.</div>
                      </div>
                    </div>
                  `}
                </div>
              </div>
            ` : ''}
          </div>

          <div style="margin-top:16px;padding:12px 14px;background:#f8fafc;border-radius:10px;font-size:12.5px;color:#334155;display:flex;flex-direction:column;gap:8px;">
            ${jadwalTxt.length ? jadwalTxt.map((line, i) => `<div><strong>${i + 1}.</strong> ${this.esc(line)}</div>`).join('') : '<span style="color:#94a3b8;">Belum ada sesi dipilih.</span>'}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px;padding-top:16px;border-top:1px solid #f1f5f9;">
            <button type="button" class="saas-btn" onclick="Admin.setSiswaStep(3)">← Sebelumnya</button>
            <button type="button" class="saas-btn emerald" onclick="Admin.submitSiswaWorkspace()">Simpan Siswa</button>
          </div>
        </div>
      `;
    }

    const headerSub = [
      cabObj ? cabObj.nama : null,
      f.jenjang ? (jObj?.has_kelas && f.kelas ? `${f.jenjang} · ${f.kelas}` : f.jenjang) : null
    ].filter(Boolean).join(' · ');

    el.innerHTML = `
      <div>
        <button type="button" class="saas-back" onclick="Admin.closeSiswaWorkspace()">← Kembali</button>
        <div class="saas-topbar" style="margin-bottom:16px;">
          <div>
            <h1 class="saas-title">${isEdit ? `Edit Siswa · ${this.esc(f.nama_lengkap)}` : 'Tambah Siswa'}</h1>
            <div class="saas-meta">${this.esc(headerSub || '—')}</div>
          </div>
          ${isEdit ? `<button type="button" class="saas-btn primary" onclick="Admin.submitSiswaWorkspace()">Simpan</button>` : ''}
        </div>

        <div class="saas-steps">
          <button type="button" class="saas-step-btn ${ws.step === 1 ? 'active' : ''} ${stepDone1 ? 'done' : ''}" onclick="Admin.setSiswaStep(1)"><span class="saas-step-num">1</span> Data Siswa</button>
          <button type="button" class="saas-step-btn ${ws.step === 2 ? 'active' : ''} ${stepDone2 ? 'done' : ''}" onclick="Admin.setSiswaStep(2)"><span class="saas-step-num">2</span> Cabang</button>
          <button type="button" class="saas-step-btn ${ws.step === 3 ? 'active' : ''} ${stepDone3 ? 'done' : ''}" onclick="Admin.setSiswaStep(3)"><span class="saas-step-num">3</span> Jenjang &amp; Kelas</button>
          <button type="button" class="saas-step-btn ${ws.step === 4 ? 'active' : ''} ${stepDone4 ? 'done' : ''}" onclick="Admin.setSiswaStep(4)"><span class="saas-step-num">4</span> Jadwal</button>
        </div>

        ${stageHtml}
      </div>
    `;
  },

  _matchTentorsForSiswa(hari, sesiId) {
    const f = this.siswaWs.form;
    const jObj = (this.meta?.jenjang || []).find(j => j.nama === f.jenjang) || null;
    return this.tentorRows.filter(t => {
      if (t.is_active === false || Number(t.cabang_id) !== Number(f.cabang_id)) return false;
      const matchKelas = (t.penugasan || []).some(p => p.jenjang === f.jenjang && (!jObj?.has_kelas || p.kelas === f.kelas));
      if (!matchKelas) return false;
      return Array.isArray(t.jadwal_ajar) && t.jadwal_ajar.length
        ? t.jadwal_ajar.some(x => x.hari === hari && Number(x.sesi) === Number(sesiId))
        : (t.sesi_ajar || []).map(Number).includes(Number(sesiId));
    });
  },

  pickSiswaCabang(id) { this.siswaWs.form.cabang_id = Number(id); this.renderSiswaPage(); },
  clearSiswaCabang() { this.siswaWs.form.cabang_id = null; this.renderSiswaPage(); },
  clearSiswaJenjang() { this.siswaWs.form.jenjang = null; this.siswaWs.form.kelas = null; this.renderSiswaPage(); },
  clearSiswaJadwal() { this.siswaWs.form.jadwal = []; this.siswaWs.focusSesi = null; this.renderSiswaPage(); },
  pickSiswaJenjang(encJ) {
    const jName = this.dec(encJ);
    this.siswaWs.form.jenjang = jName;
    const jObj = (this.meta?.jenjang || []).find(j => j.nama === jName);
    const visKelas = jObj && jObj.has_kelas ? (jObj.kelas_items || []).filter(k => this.isActiveInCabang(k, this.siswaWs.form.cabang_id)) : [];
    this.siswaWs.form.kelas = visKelas.length ? visKelas[0].nama : null;
    this.renderSiswaPage();
  },
  pickSiswaKelas(encK) { this.siswaWs.form.kelas = this.dec(encK); this.renderSiswaPage(); },
  pickSiswaSemester(sem) { this.siswaWs.form.semester = Number(sem) === 2 ? 2 : 1; this.renderSiswaPage(); },
  focusSiswaHari(hari) {
    this.siswaWs.focusHari = hari;
    const existing = this.siswaWs.form.jadwal.find(x => x.hari === hari && this.isSlotValid(x.hari, x.sesi));
    this.siswaWs.focusSesi = existing ? Number(existing.sesi) : null;
    this.renderSiswaPage();
  },
  selectSiswaSesi(hari, sesiId) {
    const ws = this.siswaWs;
    const slots = ws.form.jadwal;
    const maks = this.meta?.maks_slot_siswa || 3;
    const idx = slots.findIndex(x => x.hari === hari && Number(x.sesi) === Number(sesiId));
    if (idx < 0) {
      if (slots.length >= maks) {
        App.showToast(`Maksimal ${maks} sesi per minggu`, 'error');
        this.renderSiswaPage();
        return;
      }
      ws.focusSesi = Number(sesiId);
      const tentors = this._matchTentorsForSiswa(hari, sesiId);
      slots.push({
        hari,
        sesi: Number(sesiId),
        tentor_id: tentors.length === 1 ? Number(tentors[0].id) : null
      });
    } else if (Number(ws.focusSesi) === Number(sesiId)) {
      slots.splice(idx, 1);
      ws.focusSesi = null;
    } else {
      ws.focusSesi = Number(sesiId);
    }
    this.renderSiswaPage();
  },
  pickSiswaTentor(hari, sesiId, tentorId) {
    const slots = this.siswaWs.form.jadwal;
    const maks = this.meta?.maks_slot_siswa || 3;
    let slot = slots.find(x => x.hari === hari && Number(x.sesi) === Number(sesiId));
    if (!slot) {
      if (slots.length >= maks) {
        App.showToast(`Maksimal ${maks} sesi per minggu`, 'error');
        return;
      }
      slot = { hari, sesi: Number(sesiId), tentor_id: Number(tentorId) };
      slots.push(slot);
    } else {
      slot.tentor_id = Number(tentorId);
    }
    this.renderSiswaPage();
  },
  removeSiswaSlot(hari, sesiId) {
    const slots = this.siswaWs.form.jadwal;
    const idx = slots.findIndex(x => x.hari === hari && Number(x.sesi) === Number(sesiId));
    if (idx >= 0) slots.splice(idx, 1);
    this.renderSiswaPage();
  },

  async submitSiswaWorkspace() {
    this._syncSiswaAccountDom();
    const ws = this.siswaWs;
    const f = ws.form;
    for (const j of f.jadwal) {
      const tentors = this._matchTentorsForSiswa(j.hari, j.sesi);
      if (tentors.length > 1 && !j.tentor_id) {
        const sObj = (this.meta?.sesi || []).find(s => Number(s.id) === Number(j.sesi));
        App.showToast(`Pilih tentor untuk jadwal ${j.hari} (${sObj ? sObj.nama : `Sesi ${j.sesi}`})`, 'error');
        return;
      }
    }
    const payload = {
      nama_lengkap: f.nama_lengkap.trim(),
      username: f.username.trim(),
      email: f.email.trim(),
      no_kontak: f.no_kontak.trim(),
      no_kontak_ortu: f.no_kontak_ortu.trim(),
      cabang_id: Number(f.cabang_id),
      jenjang: f.jenjang,
      kelas: f.kelas,
      semester: f.semester,
      jadwal: f.jadwal,
      is_active: f.is_active
    };
    if (f.password && f.password.trim()) payload.password = f.password.trim();

    try {
      const token = Auth.getToken();
      if (ws.editId) {
        await Api.adminUpdateSiswa(token, ws.editId, payload);
        App.showToast('Data siswa disimpan', 'success');
      } else {
        const res = await Api.adminCreateSiswa(token, payload);
        if (res.data?.password_awal) {
          this.lastCredential = {
            role: 'siswa',
            nama: res.data.siswa.nama_lengkap,
            username: res.data.siswa.username,
            password: res.data.password_awal
          };
        }
        App.showToast('Siswa ditambahkan', 'success');
      }
      ws.open = false;
      await this.refreshAll();
      this.renderSiswaPage();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  // ============================================================================
  // UTILITAS AKUN
  // ============================================================================
  async resetAkunPassword(id, role) {
    const ok = await App.confirmDialog({
      title: 'Reset Kata Sandi?',
      message: 'Sistem akan membuat kata sandi baru secara otomatis.',
      confirmText: 'Reset',
      isDanger: false
    });
    if (!ok) return;
    try {
      const res = await Api.adminResetPassword(Auth.getToken(), id);
      const list = role === 'tentor' ? this.tentorRows : this.siswaRows;
      const u = list.find(x => x.id === Number(id));
      this.lastCredential = {
        role,
        nama: u ? u.nama_lengkap : res.data.username,
        username: res.data.username,
        password: res.data.password_baru
      };
      if (role === 'tentor') this.tentorWs.open = false;
      else this.siswaWs.open = false;
      this.openPage(role);
      App.showToast('Kata sandi direset', 'success');
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async deleteAkun(id, encNama, role) {
    const nama = this.dec(encNama);
    const ok = await App.confirmDialog({
      title: `Hapus ${nama}?`,
      message: 'Akun beserta penempatannya akan dihapus dari sistem.',
      confirmText: 'Hapus'
    });
    if (!ok) return;
    try {
      await Api.adminDeleteAkun(Auth.getToken(), id);
      await this.refreshAll();
      this.openPage(role);
      App.showToast('Akun dihapus', 'success');
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  }
};

if (typeof window !== 'undefined') {
  window.Admin = Admin;
}
