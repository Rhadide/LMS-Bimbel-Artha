// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - SIDEBAR NAVIGATION CONTROLLER
// Menangani navigasi untuk Siswa, Tentor, dan Master Admin (termasuk dropdown Pengaturan Data)
// ==============================================================================

const Nav = {
  currentRole: 'siswa',
  currentPage: 'materi',

  init() {
    this.bindEvents();
  },

  bindEvents() {
    document.querySelectorAll('.side-link, .side-sublink').forEach(btn => {
      if (btn.getAttribute('onclick')) return;
      btn.addEventListener('click', () => {
        const page = btn.getAttribute('data-page');
        const role = btn.getAttribute('data-role');
        if (page && role) {
          this.goTo(role, page);
        }
      });
    });
  },

  toggleAdminDropdown(forceOpen) {
    const dd = document.getElementById('admin-data-dropdown');
    if (!dd) return;
    if (typeof forceOpen === 'boolean') {
      dd.classList.toggle('is-open', forceOpen);
    } else {
      dd.classList.toggle('is-open');
    }
  },

  goTo(role, page) {
    this.currentRole = role;
    this.currentPage = page;

    const sidebar = document.querySelector(`.sidebar[data-role="${role}"]`);
    if (sidebar) {
      sidebar.querySelectorAll('.side-link, .side-sublink').forEach(link => {
        link.classList.toggle('active', link.getAttribute('data-page') === page);
      });

      if (role === 'admin') {
        const dd = document.getElementById('admin-data-dropdown');
        const isDataSub = String(page || '').startsWith('data-');
        if (dd) {
          dd.classList.toggle('has-active', isDataSub);
          if (isDataSub) dd.classList.add('is-open');
        }
      }
    }

    const pageNames = role === 'admin'
      ? ['overview', 'data-cabang', 'data-kurikulum', 'data-sesi', 'tentor', 'siswa']
      : ['materi', 'soal', 'performa', 'profil'];

    pageNames.forEach(name => {
      const p = document.getElementById(`${role}-page-${name}`);
      if (p) p.style.display = 'none';
    });

    const target = document.getElementById(`${role}-page-${page}`);
    if (target) {
      target.style.display = 'block';
    }

    const shell = target ? target.closest('.shell-body') : null;
    if (shell) shell.scrollTop = 0;

    try {
      if (role === 'admin') {
        if (typeof Admin !== 'undefined') Admin.openPage(page);
        return;
      }

      if (page === 'soal') {
        if (role === 'tentor' && typeof SoalTentor !== 'undefined') {
          SoalTentor.init();
        } else if (role === 'siswa' && typeof SoalSiswa !== 'undefined') {
          SoalSiswa.init();
        }
      } else if (page === 'performa') {
        if (typeof Performa !== 'undefined') Performa.init(role);
      } else if (page === 'profil') {
        if (typeof Settings !== 'undefined') Settings.open();
      } else if (page === 'materi') {
        if (role === 'siswa' && typeof Dashboard !== 'undefined' && Dashboard.currentUser) {
          Dashboard.loadStructure();
        } else if (role === 'tentor' && typeof Tentor !== 'undefined' && Tentor.currentUser) {
          Tentor.loadKurikulum();
        }
      }
    } catch (err) {
      console.error('Error switching page to', page, err);
      if (target) {
        target.innerHTML = `
          <div style="padding: 40px; text-align: center; color: #ef4444;">
            <h3>Terjadi Kendala Memuat Halaman</h3>
            <p style="color: #64748b; font-size: 14px; margin-top: 8px;">${err.message || 'Silakan muat ulang halaman.'}</p>
          </div>
        `;
      }
    }
  }
};

if (typeof window !== 'undefined') {
  window.Nav = Nav;
}
