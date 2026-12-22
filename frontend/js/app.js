// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - APP ENTRY CONTROLLER (Iterasi 1)
// Menghubungkan seluruh modul, login, role-based routing (Siswa & Tentor),
// logout, notifikasi toast, & navigasi terpadu
// ==============================================================================

const App = {
  toastTimeout: null,

  init() {
    Settings.init();
    if (typeof Nav !== 'undefined') Nav.init();
    Unduhan.init();
    this.bindLoginEvents();
    this.bindHeaderEvents();

    // Periksa status login sesi & sinkronkan profil terbaru dari server
    if (Auth.isLoggedIn()) {
      this.restoreSession();
    } else {
      this.showLoginView();
    }
  },

  async restoreSession() {
    const token = Auth.getToken();
    try {
      const me = await Api.getMe(token);
      if (me && me.success && me.data) {
        Auth.setUser(me.data, token);
        this.showDashboardView(me.data);
        return;
      }
      Auth.clearUser();
      this.showLoginView();
    } catch (e) {
      // Jika offline penuh, gunakan cache; jika token lama ditolak, kembali ke login
      const cached = Auth.getUser();
      if (cached && String(token || '').split('-').length === 4) {
        this.showDashboardView(cached);
      } else {
        Auth.clearUser();
        this.showLoginView();
      }
    }
  },

  showLoginView() {
    const loginView = document.getElementById('login-view');
    const dashboardView = document.getElementById('dashboard-view');
    const tentorView = document.getElementById('tentor-view');
    const adminView = document.getElementById('admin-view');
    const errorEl = document.getElementById('login-error-msg');

    if (loginView) loginView.style.display = 'flex';
    if (dashboardView) dashboardView.style.display = 'none';
    if (tentorView) tentorView.style.display = 'none';
    if (adminView) adminView.style.display = 'none';
    if (errorEl) errorEl.textContent = '';
  },

  // Role-Based Access Control Routing (Siswa, Tentor, Master Admin)
  async showDashboardView(user) {
    const loginView = document.getElementById('login-view');
    const dashboardView = document.getElementById('dashboard-view');
    const tentorView = document.getElementById('tentor-view');
    const adminView = document.getElementById('admin-view');

    if (loginView) loginView.style.display = 'none';
    if (dashboardView) dashboardView.style.display = 'none';
    if (tentorView) tentorView.style.display = 'none';
    if (adminView) adminView.style.display = 'none';

    if (user.role === 'admin') {
      if (adminView) adminView.style.display = 'block';
      if (typeof Admin !== 'undefined') await Admin.init(user);
      if (typeof Nav !== 'undefined') Nav.goTo('admin', 'overview');
      return;
    }

    if (user.role === 'tentor') {
      if (tentorView) tentorView.style.display = 'block';

      const kurikulumSec = document.getElementById('tentor-kurikulum-section');
      const katalogPreview = document.getElementById('tentor-katalog-preview');
      const navKurikulum = document.getElementById('nav-tentor-kurikulum');
      const navKatalog = document.getElementById('nav-tentor-katalog');
      if (kurikulumSec) kurikulumSec.style.display = 'block';
      if (katalogPreview) katalogPreview.style.display = 'none';
      if (navKurikulum) navKurikulum.classList.add('active');
      if (navKatalog) navKatalog.classList.remove('active');

      Tentor.init(user);
      if (typeof Nav !== 'undefined') Nav.goTo('tentor', 'materi');
    } else {
      if (dashboardView) dashboardView.style.display = 'block';
      Dashboard.init(user);
      Unduhan.showKatalog();
      if (typeof Nav !== 'undefined') Nav.goTo('siswa', 'materi');
    }
  },

  showToast(message, type = 'info') {
    let toast = document.getElementById('app-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'app-toast';
      document.body.appendChild(toast);
    }

    toast.classList.remove('toast-leaving');
    toast.className = `toast-notice toast-${type}`;
    toast.textContent = message;
    toast.style.display = 'inline-flex';

    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.classList.add('toast-leaving');
      setTimeout(() => {
        if (toast.classList.contains('toast-leaving')) {
          toast.style.display = 'none';
          toast.classList.remove('toast-leaving');
        }
      }, 200);
    }, 2600);
  },

  // Modal Konfirmasi In-App (Pengganti window.confirm native yang rentan diblokir browser)
  confirmDialog({ title = 'Konfirmasi Tindakan', message = 'Apakah Anda yakin?', confirmText = 'Ya, Lanjutkan', cancelText = 'Batal', isDanger = true }) {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-confirm-action');
      if (!modal) {
        return resolve(window.confirm(message));
      }
      const titleEl = document.getElementById('modal-confirm-title');
      const descEl = document.getElementById('modal-confirm-desc');
      const btnCancel = document.getElementById('modal-confirm-btn-cancel');
      const btnOk = document.getElementById('modal-confirm-btn-ok');

      if (titleEl) titleEl.textContent = title;
      if (descEl) descEl.textContent = message;
      if (btnCancel) btnCancel.textContent = cancelText;
      if (btnOk) {
        btnOk.textContent = confirmText;
        btnOk.style.background = isDanger ? '#dc2626' : '#2563eb';
        btnOk.style.borderColor = isDanger ? '#dc2626' : '#2563eb';
      }

      modal.style.display = 'flex';

      const cleanup = () => {
        modal.style.display = 'none';
        btnOk.onclick = null;
        btnCancel.onclick = null;
      };

      btnOk.onclick = () => {
        cleanup();
        resolve(true);
      };

      btnCancel.onclick = () => {
        cleanup();
        resolve(false);
      };
    });
  },

  // Modal Informasi / Peringatan In-App (Pengganti window.alert native)
  alertDialog({ title = 'Pemberitahuan Sistem', message = 'Informasi penting.', buttonText = 'Mengerti' }) {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-alert-action');
      if (!modal) {
        alert(message);
        return resolve();
      }
      const titleEl = document.getElementById('modal-alert-title');
      const descEl = document.getElementById('modal-alert-desc');
      const btnOk = document.getElementById('modal-alert-btn-ok');

      if (titleEl) titleEl.textContent = title;
      if (descEl) descEl.textContent = message;
      if (btnOk) btnOk.textContent = buttonText;

      modal.style.display = 'flex';

      btnOk.onclick = () => {
        modal.style.display = 'none';
        btnOk.onclick = null;
        resolve();
      };
    });
  },

  bindLoginEvents() {
    const loginForm = document.getElementById('login-form');
    const loginUser = document.getElementById('login-username');
    const loginPwd = document.getElementById('login-password');
    const eyeBtn = document.getElementById('btn-toggle-eye');
    const forgotBtn = document.getElementById('btn-forgot-password');
    const errorEl = document.getElementById('login-error-msg');

    // Toggle tampilan kata sandi
    if (eyeBtn) {
      eyeBtn.onclick = () => {
        const isPassword = loginPwd.type === 'password';
        loginPwd.type = isPassword ? 'text' : 'password';
        eyeBtn.innerHTML = isPassword
          ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`
          : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;
      };
    }

    // Lupa kata sandi non-aktif sesuai proposal
    if (forgotBtn) {
      forgotBtn.onclick = (e) => {
        e.preventDefault();
        this.showToast('Fitur lupa kata sandi belum diaktifkan. Hubungi admin cabang Bimbel Artha.');
      };
    }

    // Submit Login
    if (loginForm) {
      loginForm.onsubmit = async (e) => {
        e.preventDefault();
        const username = loginUser.value.trim();
        const password = loginPwd.value;

        if (!username || !password) {
          if (errorEl) errorEl.textContent = 'Username dan kata sandi wajib diisi.';
          return;
        }

        try {
          const res = await Api.login(username, password);
          Auth.setUser(res.data.user, res.data.token);
          this.showDashboardView(res.data.user);
          const roleLabel = res.data.user.role === 'admin'
            ? 'Master Admin'
            : (res.data.user.role === 'tentor' ? 'Tentor' : 'Siswa');
          this.showToast(`Selamat datang, ${res.data.user.nama_lengkap} (${roleLabel})!`, 'success');
        } catch (err) {
          if (errorEl) errorEl.textContent = err.message || 'Username atau kata sandi tidak valid.';
        }
      };
    }

    // Quick Login Pills untuk mempermudah pengujian Siswa (SMP, SMA, SNBT) dan Tentor (SMP, SMA, SNBT)
    const pills = document.querySelectorAll('.quick-pill');
    pills.forEach(p => {
      p.onclick = () => {
        const user = p.getAttribute('data-user');
        const pwd = p.getAttribute('data-pwd') || 'password123';
        if (loginUser) loginUser.value = user;
        if (loginPwd) loginPwd.value = pwd;
        if (errorEl) errorEl.textContent = '';
      };
    });
  },

  bindHeaderEvents() {
    // Header Siswa
    const profileBtn = document.getElementById('header-profile-btn');
    const logoutBtn = document.getElementById('header-logout-btn');

    if (profileBtn) {
      profileBtn.onclick = () => Settings.open();
    }

    if (logoutBtn) {
      logoutBtn.onclick = () => this.handleLogout();
    }

    // Header Tentor
    const tentorProfileBtn = document.getElementById('tentor-header-profile-btn');
    const tentorLogoutBtn = document.getElementById('tentor-header-logout-btn');
    const tentorNavKurikulum = document.getElementById('nav-tentor-kurikulum');
    const tentorNavKatalog = document.getElementById('nav-tentor-katalog');
    const tentorNavUpload = document.getElementById('nav-tentor-upload');

    if (tentorProfileBtn) {
      tentorProfileBtn.onclick = () => Settings.open();
    }

    if (tentorLogoutBtn) {
      tentorLogoutBtn.onclick = () => this.handleLogout();
    }

    if (tentorNavKurikulum) {
      tentorNavKurikulum.onclick = () => {
        const kurikulumSec = document.getElementById('tentor-kurikulum-section');
        const katalogPreview = document.getElementById('tentor-katalog-preview');
        if (kurikulumSec) kurikulumSec.style.display = 'block';
        if (katalogPreview) katalogPreview.style.display = 'none';
        tentorNavKurikulum.classList.add('active');
        if (tentorNavKatalog) tentorNavKatalog.classList.remove('active');
      };
    }

    if (tentorNavKatalog) {
      tentorNavKatalog.onclick = () => {
        const kurikulumSec = document.getElementById('tentor-kurikulum-section');
        const katalogPreview = document.getElementById('tentor-katalog-preview');
        if (kurikulumSec) kurikulumSec.style.display = 'none';
        if (katalogPreview) {
          katalogPreview.style.display = 'block';
          this.loadTentorKatalogPreview();
        }
        tentorNavKatalog.classList.add('active');
        if (tentorNavKurikulum) tentorNavKurikulum.classList.remove('active');
      };
    }
  },

  async handleLogout() {
    const token = Auth.getToken();
    if (token) {
      try { await Api.logout(token); } catch (e) {}
    }
    Auth.clearUser();
    this.previewModulesCache = [];
    this.selectedPreviewMapel = 'Semua';
    this.selectedPreviewBab = 'Semua Bab';
    this.searchPreviewQuery = '';
    if (typeof SoalTentor !== 'undefined') {
      SoalTentor.currentView = 'list';
      SoalTentor.activeWorkspaceId = null;
      SoalTentor.activeJenjangOverride = null;
    }
    if (typeof Admin !== 'undefined') {
      Admin.tentorWs.open = false;
      Admin.siswaWs.open = false;
    }
    this.showLoginView();
    this.showToast('Anda telah berhasil keluar dari sesi.', 'info');
  },

  // ===== Pratinjau Tampilan Siswa (tab Tentor) - memakai pohon materi yang sama dengan siswa =====
  previewStructure: [],
  selectedPreviewMapel: 'Semua',
  searchPreviewQuery: '',

  async loadTentorKatalogPreview() {
    const lockedJenjang = Tentor.activeJenjang || (Tentor.assignedJenjang !== 'Semua' ? Tentor.assignedJenjang : 'SMA') || 'SMA';
    Tentor.activeJenjang = lockedJenjang;

    this.selectedPreviewMapel = 'Semua';
    this.searchPreviewQuery = '';

    const topKelasEl = document.getElementById('tentor-preview-top-kelas');
    const heroActiveEl = document.getElementById('tentor-preview-active-jenjang');
    const statModulLabelEl = document.getElementById('tentor-preview-stat-modul-label');
    const searchInput = document.getElementById('tentor-preview-search-input');
    const babSelect = document.getElementById('tentor-preview-filter-bab');

    const activeK = Tentor.activeKelas && lockedJenjang !== 'SNBT' ? ` · ${Tentor.activeKelas}` : '';
    if (topKelasEl) topKelasEl.textContent = `${lockedJenjang}${activeK}`;
    if (heroActiveEl) heroActiveEl.textContent = `${lockedJenjang}${activeK}`;
    if (statModulLabelEl) statModulLabelEl.textContent = `Modul ${Tentor.activeKelas || lockedJenjang}`;
    if (searchInput) searchInput.value = '';
    if (babSelect && babSelect.parentElement) babSelect.parentElement.style.display = 'none';

    const token = Auth.getToken();
    const res = await Api.getKurikulumStructure(token, lockedJenjang, Tentor.activeKelas, Tentor.activeSemester);
    const j = (res.data || [])[0];
    this.previewStructure = j ? (j.mata_pelajaran || []) : [];

    const withModul = this.previewStructure.filter(m => Katalog.countModul([m]) > 0);
    const statModulEl = document.getElementById('tentor-preview-stat-modul-count');
    const statMapelEl = document.getElementById('tentor-preview-stat-mapel-count');
    if (statModulEl) statModulEl.textContent = Katalog.countModul(this.previewStructure);
    if (statMapelEl) statMapelEl.textContent = withModul.length;

    const mapelSelect = document.getElementById('tentor-preview-filter-mapel');
    if (mapelSelect) {
      mapelSelect.innerHTML = '<option value="Semua">Semua Mata Pelajaran</option>';
      withModul.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.nama;
        opt.textContent = m.nama;
        mapelSelect.appendChild(opt);
      });
    }

    this.renderPreviewTree();
    this.bindTentorPreviewEvents();
  },

  bindTentorPreviewEvents() {
    const mapelSelect = document.getElementById('tentor-preview-filter-mapel');
    const searchInput = document.getElementById('tentor-preview-search-input');

    if (mapelSelect) {
      mapelSelect.onchange = (e) => {
        this.selectedPreviewMapel = e.target.value;
        this.renderPreviewTree();
      };
    }

    if (searchInput) {
      searchInput.oninput = (e) => {
        this.searchPreviewQuery = e.target.value;
        this.renderPreviewTree();
      };
    }
  },

  renderPreviewTree() {
    const container = document.getElementById('tentor-preview-cards-container');
    const emptyState = document.getElementById('tentor-preview-empty-state');
    if (!container) return;

    container.className = 'acc-root';
    const total = Katalog.render(container, this.previewStructure, {
      mapelFilter: this.selectedPreviewMapel,
      query: this.searchPreviewQuery
    });

    container.style.display = total === 0 ? 'none' : 'block';
    if (emptyState) emptyState.style.display = total === 0 ? 'block' : 'none';
  }
};

if (typeof window !== 'undefined') {
  window.App = App;
}

// Start application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
