// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - UNDUHAN SAYA (KETENTUAN NO. 7 & US-07)
// Mengelola pengunduhan berkas PDF dan riwayat berkas terunduh pengguna
// ==============================================================================

const Unduhan = {
  items: [],

  async init() {
    this.bindEvents();
    await this.refreshBadge();
  },

  async refreshBadge() {
    const token = Auth.getToken();
    if (!token) return;
    const res = await Api.getUnduhan(token);
    this.items = res.data || [];
    const badge = document.getElementById('unduhan-nav-badge');
    if (badge) badge.textContent = this.items.length;
  },

  downloadById(id) {
    const modul = (typeof Katalog !== 'undefined' && Katalog.registry[id]) || null;
    if (modul) return this.downloadModul(modul);
  },

  async downloadModul(modul) {
    if (!modul) return;
    const token = Auth.getToken();

    try {
      // Unduh berkas PDF yang SAMA persis dengan yang tampil di pembaca & tab baru.
      // Nama berkas ditentukan server lewat header Content-Disposition.
      const a = document.createElement('a');
      a.href = `${API_BASE_URL}/modul/${encodeURIComponent(modul.id)}/download`;
      a.setAttribute('download', '');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Catat ke riwayat unduhan
      await Api.recordUnduhan(token, modul.id);
      await this.refreshBadge();

      if (typeof App !== 'undefined' && App.showToast) {
        App.showToast(`"${modul.nama_asli || modul.subbab}" berhasil diunduh.`, 'success');
      }
    } catch (err) {
      console.error('Error downloading modul:', err);
      if (typeof App !== 'undefined' && App.showToast) {
        App.showToast('Gagal mengunduh modul: ' + err.message, 'error');
      }
    }
  },


  async show() {
    const token = Auth.getToken();
    const res = await Api.getUnduhan(token);
    this.items = res.data || [];

    // Perbarui badge counter di header nav
    const badge = document.getElementById('unduhan-nav-badge');
    if (badge) badge.textContent = this.items.length;

    // Render daftar unduhan
    this.renderUnduhanList();

    // Tampilkan View Unduhan, sembunyikan View Katalog
    const katalogSection = document.getElementById('katalog-section');
    const unduhanSection = document.getElementById('unduhan-section');
    const navKatalog = document.getElementById('nav-katalog-modul');
    const navUnduhan = document.getElementById('nav-unduhan-saya');

    if (katalogSection) katalogSection.style.display = 'none';
    if (unduhanSection) unduhanSection.style.display = 'block';

    if (navKatalog) navKatalog.classList.remove('active');
    if (navUnduhan) navUnduhan.classList.add('active');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  renderUnduhanList() {
    const container = document.getElementById('unduhan-list-container');
    const emptyState = document.getElementById('unduhan-empty-state');
    if (!container || !emptyState) return;

    if (this.items.length === 0) {
      container.style.display = 'none';
      emptyState.style.display = 'block';
      return;
    }

    container.style.display = 'grid';
    emptyState.style.display = 'none';

    container.innerHTML = this.items.map(item => {
      const m = item.modul;
      if (!m) return '';
      const babParts = (m.bab || '').split(' · ');
      const babNomor = babParts[0];
      const babJudul = babParts[1] || m.bab;
      const badgeClass = Dashboard.getBadgeClass ? Dashboard.getBadgeClass(m.mapel) : 'badge-matematika';
      const downloadedDate = item.downloaded_at ? new Date(item.downloaded_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Baru saja';

      return `
        <article class="modul-card">
          <div class="card-top">
            <span class="mapel-pill ${badgeClass}">${m.mapel}</span>
            <span class="pdf-badge" style="background: #10B981; color: #ffffff;">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              Tersimpan
            </span>
          </div>

          <div class="card-body">
            <p class="bab-label">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/>
                <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/>
                <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>
              </svg>
              ${babNomor}
            </p>
            <h3 class="modul-title">${babJudul}</h3>
            <p class="subbab-text">${m.subbab}</p>
          </div>

          <div class="card-meta">
            <span>${m.ukuran}</span>
            <span class="meta-dot"></span>
            <span>${m.halaman} hlm</span>
            <span class="meta-date">Diunduh: ${downloadedDate}</span>
          </div>

          <div class="card-actions">
            <button type="button" class="btn-open-modul" onclick="PdfViewer.open(${JSON.stringify(m).replace(/"/g, '&quot;')})">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
              </svg>
              Buka Kembali
            </button>
            <button type="button" class="btn-download-pdf" onclick="Unduhan.downloadModul(${JSON.stringify(m).replace(/"/g, '&quot;')})">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Unduh Ulang
            </button>
          </div>
        </article>
      `;
    }).join('');
  },

  showKatalog() {
    const katalogSection = document.getElementById('katalog-section');
    const unduhanSection = document.getElementById('unduhan-section');
    const navKatalog = document.getElementById('nav-katalog-modul');
    const navUnduhan = document.getElementById('nav-unduhan-saya');

    if (katalogSection) katalogSection.style.display = 'block';
    if (unduhanSection) unduhanSection.style.display = 'none';

    if (navKatalog) navKatalog.classList.add('active');
    if (navUnduhan) navUnduhan.classList.remove('active');
  },

  bindEvents() {
    const navUnduhan = document.getElementById('nav-unduhan-saya');
    const navKatalog = document.getElementById('nav-katalog-modul');
    const btnBackKatalog = document.getElementById('btn-back-katalog');

    if (navUnduhan) {
      navUnduhan.onclick = () => this.show();
    }

    if (navKatalog) {
      navKatalog.onclick = () => this.showKatalog();
    }

    if (btnBackKatalog) {
      btnBackKatalog.onclick = () => this.showKatalog();
    }
  }
};

if (typeof window !== "undefined") {
  window.Unduhan = Unduhan;
}
