// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - SETTINGS (PENGATURAN AKUN & GANTI KATA SANDI)
// KETENTUAN NO. 5:
// Pengaturan berfungsi dengan baik. Ketika kata sandi diperbarui,
// otomatis keluar dari dashboard ke form login untuk login ulang.
// ==============================================================================

const Settings = {
  currentTab: 'profil',
  modalEl: null,

  init() {
    this.modalEl = document.getElementById('settings-modal');
    this.bindEvents();
  },

  open() {
    const user = Auth.getUser();
    if (!user) return;

    this.currentTab = 'profil';
    this.switchTab('profil');
    this.populateUserData(user);
    this.resetPasswordForm();

    if (this.modalEl) {
      this.modalEl.style.display = 'flex';
    }
  },

  close() {
    if (this.modalEl) {
      this.modalEl.style.display = 'none';
    }
  },

  applyAvatar(user) {
    if (!user) return;
    const initials = Dashboard.getInitials ? Dashboard.getInitials(user.nama_lengkap) : 'TR';
    const savedPhoto = localStorage.getItem(`artha_avatar_${user.id}`);
    const targets = [
      document.getElementById('settings-avatar'),
      document.getElementById('header-avatar'),
      document.getElementById('tentor-header-avatar'),
      document.getElementById('admin-header-avatar')
    ];
    targets.forEach((el) => {
      if (!el) return;
      if (savedPhoto) {
        el.innerHTML = `<img src="${savedPhoto}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;" />`;
        el.style.padding = '0';
        el.style.overflow = 'hidden';
      } else {
        el.textContent = initials;
      }
    });
  },

  populateUserData(user) {
    // Header modal preview
    const namePreview = document.getElementById('settings-name-preview');
    const nisPreview = document.getElementById('settings-nis-preview');

    this.applyAvatar(user);
    if (namePreview) namePreview.textContent = user.nama_lengkap;

    if (nisPreview) {
      const cab = user.cabang_nama ? `${user.cabang_nama} · ` : '';
      if (user.role === 'admin') {
        nisPreview.textContent = 'Master Admin Pusat';
      } else if (user.role === 'tentor') {
        nisPreview.textContent = `${cab}Tentor`;
      } else {
        nisPreview.textContent = `${cab}${user.kelas || user.jenjang || 'Siswa'}`;
      }
    }

    this.renderPenempatanBox(user);

    // Form inputs data kontak (Nama & Email hanya baca, No. WA bisa diperbarui)
    const inputNama = document.getElementById('input-profile-nama');
    const inputEmail = document.getElementById('input-profile-email');
    const inputWa = document.getElementById('input-profile-wa');

    if (inputNama) {
      inputNama.value = user.nama_lengkap || '';
      inputNama.readOnly = true;
      inputNama.disabled = true;
    }
    if (inputEmail) {
      inputEmail.value = user.email || '';
      inputEmail.readOnly = true;
      inputEmail.disabled = true;
    }
    if (inputWa) {
      inputWa.value = user.no_kontak || '';
    }
  },

  renderPenempatanBox(user) {
    const box = document.getElementById('profile-penempatan-box');
    if (!box) return;
    const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const rowStyle = 'display:grid;grid-template-columns:110px 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:12.5px;align-items:baseline;';
    const lastRowStyle = 'display:grid;grid-template-columns:110px 1fr;gap:10px;padding:7px 0;font-size:12.5px;align-items:baseline;';
    const keyStyle = 'color:#64748b;font-weight:600;';
    const valStyle = 'color:#0f172a;font-weight:600;line-height:1.45;';

    if (user.role === 'admin') {
      box.innerHTML = `
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:11px;padding:8px 14px;">
          <div style="${lastRowStyle}">
            <span style="${keyStyle}">Akses</span>
            <span style="${valStyle}">Master Admin Pusat · Seluruh Cabang</span>
          </div>
        </div>`;
      return;
    }

    if (user.role === 'tentor') {
      const penugasanLines = Array.isArray(user.penugasan) && user.penugasan.length
        ? user.penugasan.map(p => {
            const kLabel = p.kelas ? `${p.jenjang} · ${p.kelas}` : p.jenjang;
            const mLabel = Array.isArray(p.mapel) && p.mapel.length ? p.mapel.join(', ') : '-';
            return `<div style="line-height:1.55;">${esc(kLabel)} <span style="font-weight:500;color:#475569;">— ${esc(mLabel)}</span></div>`;
          }).join('')
        : esc((user.mapel_ajar || []).join(', ') || user.jenjang || '-');

      const HARI_ORDER = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
      const jadwalSource = Array.isArray(user.jadwal_ajar_label) && user.jadwal_ajar_label.length
        ? user.jadwal_ajar_label
        : (Array.isArray(user.jadwal_ajar) ? user.jadwal_ajar : []);

      let sesiRows = '<span style="color:#94a3b8;">-</span>';
      if (jadwalSource.length) {
        const perHari = {};
        jadwalSource.forEach(item => {
          if (!item || !item.hari) return;
          if (!perHari[item.hari]) perHari[item.hari] = new Set();
          perHari[item.hari].add(Number(item.sesi));
        });
        const rowsHtml = HARI_ORDER.filter(h => perHari[h] && perHari[h].size).map(hari => {
          const sesiNums = Array.from(perHari[hari]).sort((a, b) => a - b);
          return `
            <div style="display:grid;grid-template-columns:64px 1fr;gap:8px;line-height:1.6;">
              <span style="font-weight:700;color:#0f172a;">${esc(hari)}</span>
              <span style="font-weight:500;color:#334155;">Sesi ${esc(sesiNums.join(', '))}</span>
            </div>`;
        }).join('');
        if (rowsHtml) sesiRows = rowsHtml;
      } else if (Array.isArray(user.sesi_ajar) && user.sesi_ajar.length) {
        const nums = user.sesi_ajar.map(Number).sort((a, b) => a - b);
        sesiRows = `<div style="line-height:1.55;font-weight:500;color:#334155;">Sesi ${esc(nums.join(', '))}</div>`;
      }

      box.innerHTML = `
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:11px;padding:6px 14px;">
          <div style="${rowStyle}">
            <span style="${keyStyle}">Cabang</span>
            <span style="${valStyle}">${esc(user.cabang_nama || '-')}</span>
          </div>
          <div style="${rowStyle}">
            <span style="${keyStyle}">Penugasan</span>
            <div style="${valStyle}">${penugasanLines}</div>
          </div>
          <div style="${lastRowStyle}">
            <span style="${keyStyle}">Sesi</span>
            <div>${sesiRows}</div>
          </div>
        </div>`;
      return;
    }

    const jadwalItems = Array.isArray(user.jadwal_label) ? user.jadwal_label : [];
    const jadwalRows = jadwalItems.length
      ? jadwalItems.map(j => {
          const sesiTxt = j.waktu || j.sesi_nama || `Sesi ${j.sesi}`;
          const tentorTxt = j.tentor_nama ? ` · ${j.tentor_nama}` : '';
          return `
            <div style="display:grid;grid-template-columns:64px 1fr;gap:8px;line-height:1.6;">
              <span style="font-weight:700;color:#0f172a;">${esc(j.hari)}</span>
              <span style="font-weight:500;color:#334155;">${esc(sesiTxt + tentorTxt)}</span>
            </div>`;
        }).join('')
      : '<span style="color:#94a3b8;font-weight:500;">Belum dijadwalkan</span>';

    box.innerHTML = `
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:11px;padding:6px 14px;">
        <div style="${rowStyle}">
          <span style="${keyStyle}">Cabang</span>
          <span style="${valStyle}">${esc(user.cabang_nama || '-')}</span>
        </div>
        <div style="${rowStyle}">
          <span style="${keyStyle}">Kelas</span>
          <span style="${valStyle}">${esc(user.kelas || user.jenjang || '-')}</span>
        </div>
        <div style="${lastRowStyle}">
          <span style="${keyStyle}">Jadwal</span>
          <div>${jadwalRows}</div>
        </div>
      </div>`;
  },

  resetPasswordForm() {
    const lama = document.getElementById('input-pwd-lama');
    const baru = document.getElementById('input-pwd-baru');
    const ulang = document.getElementById('input-pwd-ulang');
    const err = document.getElementById('pwd-error-msg');

    if (lama) lama.value = '';
    if (baru) baru.value = '';
    if (ulang) ulang.value = '';
    if (err) err.textContent = '';

    this.checkPasswordCriteria();
  },

  switchTab(tab) {
    this.currentTab = tab;

    const tabBtnProfil = document.getElementById('tab-btn-profil');
    const tabBtnSandi = document.getElementById('tab-btn-sandi');
    const formProfil = document.getElementById('form-tab-profil');
    const formSandi = document.getElementById('form-tab-sandi');

    if (tab === 'profil') {
      tabBtnProfil.classList.add('active');
      tabBtnSandi.classList.remove('active');
      formProfil.style.display = 'block';
      formSandi.style.display = 'none';
    } else {
      tabBtnProfil.classList.remove('active');
      tabBtnSandi.classList.add('active');
      formProfil.style.display = 'none';
      formSandi.style.display = 'block';
      this.checkPasswordCriteria();
    }
  },

  checkPasswordCriteria() {
    const lama = document.getElementById('input-pwd-lama')?.value || '';
    const baru = document.getElementById('input-pwd-baru')?.value || '';
    const ulang = document.getElementById('input-pwd-ulang')?.value || '';
    const submitBtn = document.getElementById('btn-submit-password');

    const ruleLength = baru.length >= 8;
    const ruleLetter = /[a-zA-Z]/.test(baru);
    const ruleNumber = /\d/.test(baru);
    const ruleMatch = baru.length > 0 && baru === ulang;

    this.setRuleStatus('rule-length', ruleLength);
    this.setRuleStatus('rule-letter', ruleLetter);
    this.setRuleStatus('rule-number', ruleNumber);
    this.setRuleStatus('rule-match', ruleMatch);

    const isValid = lama.length > 0 && ruleLength && ruleLetter && ruleNumber && ruleMatch;
    if (submitBtn) {
      submitBtn.disabled = !isValid;
    }
    return isValid;
  },

  setRuleStatus(elemId, valid) {
    const el = document.getElementById(elemId);
    if (!el) return;

    if (valid) {
      el.classList.add('valid');
      el.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        ${el.getAttribute('data-label')}
      `;
    } else {
      el.classList.remove('valid');
      el.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"></circle>
        </svg>
        ${el.getAttribute('data-label')}
      `;
    }
  },

  async handleProfileSubmit(e) {
    e.preventDefault();
    const token = Auth.getToken();
    const user = Auth.getUser();

    const wa = document.getElementById('input-profile-wa').value.trim();

    try {
      const res = await Api.updateProfile(token, user.id, {
        nama_lengkap: user.nama_lengkap,
        email: user.email || '',
        no_kontak: wa,
        no_kontak_ortu: user.no_kontak_ortu || ''
      });

      // Perbarui sesi aktif
      Auth.setUser(res.data, token);
      if (res.data.role === 'admin') {
        if (typeof Admin !== 'undefined') Admin.updateSidebarHeader(res.data);
      } else if (res.data.role === 'tentor') {
        Tentor.init(res.data);
      } else {
        Dashboard.init(res.data);
      }
      this.applyAvatar(res.data);
      App.showToast('Data kontak berhasil disimpan.', 'success');
      Settings.close();
    } catch (err) {
      App.showToast(err.message, 'error');
    }
  },

  async handlePasswordSubmit(e) {
    e.preventDefault();
    const lama = document.getElementById('input-pwd-lama').value;
    const baru = document.getElementById('input-pwd-baru').value;
    const ulang = document.getElementById('input-pwd-ulang').value;
    const errEl = document.getElementById('pwd-error-msg');

    if (errEl) errEl.textContent = '';

    const token = Auth.getToken();
    const user = Auth.getUser();

    try {
      await Api.updatePassword(token, user.id, { lama, baru, ulang });

      // KETENTUAN NO. 5:
      // "ketika user melakukan pergantian kata sandi dan sudah mengisi nya lalu menekan perbarui kata sandi. 
      // maka, otomatis langsung keluar dari tampilan dashboard nya ke bagian form login untuk melakukan login ulang."
      
      this.close();
      Auth.clearUser();
      App.showLoginView();
      App.showToast('Kata sandi berhasil diperbarui. Silakan login kembali.', 'success');
      
      // Berikan pre-fill username agar memudahkan user login ulang
      const loginUser = document.getElementById('login-username');
      if (loginUser) loginUser.value = user.username;
      const loginPwd = document.getElementById('login-password');
      if (loginPwd) loginPwd.value = '';

    } catch (err) {
      if (errEl) errEl.textContent = err.message || 'Gagal memperbarui kata sandi.';
    }
  },

  bindEvents() {
    // Switch tabs
    const tabProfil = document.getElementById('tab-btn-profil');
    const tabSandi = document.getElementById('tab-btn-sandi');
    if (tabProfil) tabProfil.onclick = () => this.switchTab('profil');
    if (tabSandi) tabSandi.onclick = () => this.switchTab('sandi');

    // Close button & overlay
    const closeBtn = document.getElementById('btn-close-settings');
    if (closeBtn) closeBtn.onclick = () => this.close();

    const cancelProfil = document.getElementById('btn-cancel-profile');
    if (cancelProfil) cancelProfil.onclick = () => this.close();

    const cancelPwd = document.getElementById('btn-cancel-pwd');
    if (cancelPwd) cancelPwd.onclick = () => this.close();

    if (this.modalEl) {
      this.modalEl.onclick = (e) => {
        if (e.target === this.modalEl) this.close();
      };
    }

    // Input listeners for password validation
    const pwdLama = document.getElementById('input-pwd-lama');
    const pwdBaru = document.getElementById('input-pwd-baru');
    const pwdUlang = document.getElementById('input-pwd-ulang');

    if (pwdLama) pwdLama.oninput = () => this.checkPasswordCriteria();
    if (pwdBaru) pwdBaru.oninput = () => this.checkPasswordCriteria();
    if (pwdUlang) pwdUlang.oninput = () => this.checkPasswordCriteria();

    // Form submits
    const formProfil = document.getElementById('form-tab-profil');
    if (formProfil) formProfil.onsubmit = (e) => this.handleProfileSubmit(e);

    const formPwd = document.getElementById('form-tab-sandi');
    if (formPwd) formPwd.onsubmit = (e) => this.handlePasswordSubmit(e);

    // Upload avatar photo
    const avatarInput = document.getElementById('input-avatar-file');
    if (avatarInput) {
      avatarInput.onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
          App.showToast('Ukuran foto maksimal 2 MB.', 'error');
          e.target.value = '';
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          const user = Auth.getUser();
          if (!user) return;
          try {
            localStorage.setItem(`artha_avatar_${user.id}`, reader.result);
            this.applyAvatar(user);
            App.showToast('Foto profil berhasil diperbarui.', 'success');
          } catch (err) {
            App.showToast('Gagal menyimpan foto profil.', 'error');
          }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
      };
    }
  }
};

if (typeof window !== "undefined") {
  window.Settings = Settings;
}
