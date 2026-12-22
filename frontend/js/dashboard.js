// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - DASHBOARD COMPONENT
// Menangani katalog modul (Mapel -> Bab -> Sub-bab -> PDF), isolasi jenjang per akun
// ==============================================================================

const Dashboard = {
  currentUser: null,
  currentJenjang: 'SMA',
  activeKelas: null,
  activeSemester: 1, // Iterasi 2: Default Semester 1
  selectedMapel: 'Semua',
  searchQuery: '',
  structure: [],

  // Inisialisasi tampilan dashboard sesuai akun yang login
  async init(user) {
    this.currentUser = user;
    this.currentJenjang = user.jenjang || 'SMA';
    this.selectedMapel = 'Semua';
    this.searchQuery = '';
    const search = document.getElementById('search-modul-input');
    if (search) search.value = '';

    // Tentukan kelas aktif awal siswa
    if (user.kelas && user.kelas.includes('Kelas 10')) this.activeKelas = 'Kelas 10';
    else if (user.kelas && user.kelas.includes('Kelas 11')) this.activeKelas = 'Kelas 11';
    else if (user.kelas && user.kelas.includes('Kelas 12')) this.activeKelas = 'Kelas 12';
    else if (user.kelas && user.kelas.includes('Kelas 7')) this.activeKelas = 'Kelas 7';
    else if (user.kelas && user.kelas.includes('Kelas 8')) this.activeKelas = 'Kelas 8';
    else if (user.kelas && user.kelas.includes('Kelas 9')) this.activeKelas = 'Kelas 9';
    else this.activeKelas = null;

    this.updateHeaderProfile(user);
    this.updateHeroSection(user);
    this.renderSemesterToggle();

    await this.loadStructure();
    this.bindEvents();
  },

  renderSemesterToggle() {
    const slot = document.getElementById('materi-semester-toggle');
    if (!slot) return;
    if (this.currentJenjang === 'SNBT') {
      slot.innerHTML = '';
      return;
    }
    slot.innerHTML = `
      <div class="sem-toggle-wrapper">
        <span class="sem-toggle-label">Semester:</span>
        <div class="sem-toggle-group">
          <button type="button" class="sem-toggle-btn ${this.activeSemester === 1 ? 'active' : ''}" onclick="Dashboard.switchSemester(1)">1</button>
          <button type="button" class="sem-toggle-btn ${this.activeSemester === 2 ? 'active' : ''}" onclick="Dashboard.switchSemester(2)">2</button>
        </div>
      </div>
    `;
  },

  async switchSemester(sem) {
    this.activeSemester = Number(sem);
    this.renderSemesterToggle();
    const user = Auth.getUser();
    if (user) this.updateHeroSection(user);
    await this.loadStructure();
  },

  updateHeaderProfile(user) {
    const initials = this.getInitials(user.nama_lengkap);
    const avatarEl = document.getElementById('header-avatar');
    const nameEl = document.getElementById('header-user-name');
    const jenjangBadgeEl = document.getElementById('header-jenjang-label');

    const cabTxt = user.cabang_nama ? `${user.cabang_nama} · ` : '';
    if (avatarEl) avatarEl.textContent = initials;
    if (nameEl) nameEl.textContent = user.nama_lengkap.split(' ')[0] + (user.nama_lengkap.split(' ')[1] ? ' ' + user.nama_lengkap.split(' ')[1] : '');
    if (jenjangBadgeEl) jenjangBadgeEl.textContent = `${cabTxt}${user.kelas}`;
    if (typeof Settings !== 'undefined' && Settings.applyAvatar) Settings.applyAvatar(user);
  },

  updateHeroSection(user) {
    const titleEl = document.getElementById('hero-greeting');
    const jenjangActiveEl = document.getElementById('hero-active-jenjang');
    const statModulLabelEl = document.getElementById('stat-modul-label');
    const heroTagEl = document.getElementById('hero-semester-tag');

    const firstName = user.nama_lengkap.split(' ')[0];
    if (titleEl) titleEl.textContent = `Selamat pagi, ${firstName}.`;
    const cabPrefix = user.cabang_nama ? `${user.cabang_nama} · ` : '';
    if (this.currentJenjang === 'SNBT') {
      if (jenjangActiveEl) jenjangActiveEl.textContent = `${cabPrefix}${user.kelas || 'Persiapan SNBT 2027'}`;
      if (heroTagEl) heroTagEl.textContent = 'Persiapan UTBK-SNBT 2027';
    } else {
      if (jenjangActiveEl) jenjangActiveEl.textContent = `${cabPrefix}${user.kelas || this.currentJenjang} · Semester ${this.activeSemester}`;
      if (heroTagEl) heroTagEl.textContent = `Semester ${this.activeSemester} · Tahun Ajaran 2026/2027`;
    }
    if (statModulLabelEl) statModulLabelEl.textContent = `Modul ${this.activeKelas ? this.activeKelas : this.currentJenjang}`;
  },

  async loadStructure() {
    const token = Auth.getToken();
    const semParam = this.currentJenjang === 'SNBT' ? null : this.activeSemester;
    const res = await Api.getKurikulumStructure(token, this.currentJenjang, this.activeKelas, semParam);
    const j = (res.data || [])[0];
    this.structure = j ? (j.mata_pelajaran || []) : [];

    // Hanya mapel yang sudah memiliki modul yang ditampilkan ke siswa
    const withModul = this.structure.filter(m => Katalog.countModul([m]) > 0);

    const statModulEl = document.getElementById('stat-modul-count');
    const statMapelEl = document.getElementById('stat-mapel-count');
    if (statModulEl) statModulEl.textContent = Katalog.countModul(this.structure);
    if (statMapelEl) statMapelEl.textContent = withModul.length;

    const selectMapel = document.getElementById('filter-mapel-select');
    if (selectMapel) {
      selectMapel.innerHTML = '<option value="Semua">Semua Mata Pelajaran</option>';
      withModul.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.nama;
        opt.textContent = m.nama;
        if (this.selectedMapel === m.nama) opt.selected = true;
        selectMapel.appendChild(opt);
      });
    }

    this.renderTree();
  },

  renderTree() {
    const container = document.getElementById('modul-cards-container');
    const emptyState = document.getElementById('empty-state-container');
    if (!container) return;

    container.className = 'acc-root';
    const total = Katalog.render(container, this.structure, {
      mapelFilter: this.selectedMapel,
      query: this.searchQuery
    });

    container.style.display = total === 0 ? 'none' : 'block';
    if (emptyState) emptyState.style.display = total === 0 ? 'block' : 'none';
  },

  getBadgeClass(mapel) {
    if (!mapel) return 'badge-matematika';
    const m = mapel.toLowerCase();
    if (m.includes('matematika') && (m.includes('penalaran') || m.includes('(pm)'))) return 'badge-pm';
    if (m.includes('matematika')) return 'badge-matematika';
    if (m.includes('ipa')) return 'badge-ipa';
    if (m.includes('fisika')) return 'badge-fisika';
    if (m.includes('kimia')) return 'badge-kimia';
    if (m.includes('penalaran umum') || m.includes('(pu)')) return 'badge-pu';
    if (m.includes('kuantitatif') || m.includes('(pk)')) return 'badge-pk';
    if (m.includes('bacaan') || m.includes('(pbm)')) return 'badge-pbm';
    if (m.includes('indonesia')) return 'badge-lit-indo';
    if (m.includes('inggris')) return 'badge-bing';
    return 'badge-matematika';
  },

  getInitials(name) {
    if (!name) return 'BA';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  },

  bindEvents() {
    const selectMapel = document.getElementById('filter-mapel-select');
    const searchInput = document.getElementById('search-modul-input');

    if (selectMapel) {
      selectMapel.onchange = (e) => {
        this.selectedMapel = e.target.value;
        this.renderTree();
      };
    }

    if (searchInput) {
      searchInput.oninput = (e) => {
        this.searchQuery = e.target.value;
        this.renderTree();
      };
    }
  }
};

if (typeof window !== 'undefined') {
  window.Dashboard = Dashboard;
}
