// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - SOAL & EXAM ENGINE SISWA (Iterasi 2)
// Katalog Kuis, Timer Server-Anchored, Auto-Save Jawaban, Auto-Submit 00:00,
// Riwayat Multi-Attempt ("Pengerjaan 1: Skor X, Pengerjaan 2: Skor Y"), & Pembahasan
// ==============================================================================

const SoalSiswa = {
  viewMode: 'list', // 'list' | 'exam' | 'review'
  kuisList: [],
  activeKuis: null,
  activePengerjaan: null,
  activeQuestions: [],
  currentQuestionIndex: 0,
  selectedAnswers: {},
  
  // Timer state
  timerInterval: null,
  deadlineMs: 0,
  
  // Review state
  reviewData: null,

  async init() {
    this.viewMode = 'list';
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.renderLoading();
    await this.loadKuisList();
  },

  renderLoading() {
    const page = document.getElementById('siswa-page-soal');
    if (!page) return;
    const user = typeof Auth !== 'undefined' ? Auth.getUser() : null;
    const isSnbt = user && user.jenjang === 'SNBT';
    const sem = (typeof Dashboard !== 'undefined' && Dashboard.activeSemester) ? Dashboard.activeSemester : 1;
    page.innerHTML = `
      <div style="max-width: 1200px; margin: 0 auto;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 24px;">
          <div>
            <h1 style="font-size: 26px; font-weight: 800; color: #0F172A; letter-spacing: -0.025em;">Latihan Soal &amp; Simulasi Ujian</h1>
            <p style="font-size: 14px; color: #64748B; margin-top: 4px;">Pengerjaan kuis dapat diulang untuk menguji peningkatan pemahaman Anda.</p>
          </div>
          ${isSnbt ? '' : `
            <div class="sem-toggle-wrapper">
              <span class="sem-toggle-label">Semester:</span>
              <div class="sem-toggle-group">
                <button type="button" class="sem-toggle-btn ${sem === 1 ? 'active' : ''}">1</button>
                <button type="button" class="sem-toggle-btn ${sem === 2 ? 'active' : ''}">2</button>
              </div>
            </div>
          `}
        </div>
        <div style="padding: 40px; text-align: center; color: #64748B; background: #fff; border-radius: 16px; border: 1px solid #E2E8F0;">
          <div style="font-size: 14px; font-weight: 600;">${isSnbt ? 'Memuat paket tryout...' : `Memuat paket kuis semester ${sem}...`}</div>
        </div>
      </div>
    `;
  },

  async loadKuisList() {
    const token = typeof Auth !== 'undefined' ? Auth.getToken() : null;
    try {
      const user = typeof Auth !== 'undefined' ? Auth.getUser() : null;
      const isSnbt = user && user.jenjang === 'SNBT';
      const sem = (typeof Dashboard !== 'undefined' && Dashboard.activeSemester) ? Dashboard.activeSemester : 1;
      const res = await Api.getKuisList(token, isSnbt ? {} : { semester: sem });
      this.kuisList = (res && res.data) ? res.data : [];
      this.renderList();
    } catch (e) {
      console.error('Gagal memuat kuis siswa:', e);
      if (typeof App !== 'undefined') App.showToast(e.message || 'Gagal memuat kuis.', 'error');
      this.renderList();
    }
  },

  // ============================================================================
  // 1. TAMPILAN KATALOG KUIS SISWA
  // ============================================================================
  renderList() {
    const page = document.getElementById('siswa-page-soal');
    if (!page) return;

    const user = Auth.getUser();
    const isSnbt = user && user.jenjang === 'SNBT';
    const sem = window.Dashboard ? Dashboard.activeSemester : 1;
    const esc = (txt) => (txt || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    page.innerHTML = `
      <div style="max-width: 1200px; margin: 0 auto;">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 24px;">
          <div>
            <h1 style="font-size: 26px; font-weight: 800; color: #0F172A; letter-spacing: -0.025em;">Latihan Soal &amp; Simulasi Ujian</h1>
            <p style="font-size: 14px; color: #64748B; margin-top: 4px;">
              Pengerjaan kuis dapat diulang untuk menguji peningkatan pemahaman Anda. Seluruh riwayat skor tercatat rapi.
            </p>
          </div>
          ${isSnbt ? '' : `
            <div style="display: flex; align-items: center; gap: 8px;">
              <div class="sem-toggle-wrapper">
                <span class="sem-toggle-label">Semester:</span>
                <div class="sem-toggle-group">
                  <button type="button" class="sem-toggle-btn ${sem === 1 ? 'active' : ''}" onclick="Dashboard.switchSemester(1); SoalSiswa.init();">1</button>
                  <button type="button" class="sem-toggle-btn ${sem === 2 ? 'active' : ''}" onclick="Dashboard.switchSemester(2); SoalSiswa.init();">2</button>
                </div>
              </div>
            </div>
          `}
        </div>

        <!-- Daftar Kartu Kuis -->
        <div id="siswa-kuis-grid" class="i2-grid-2">
          ${this.kuisList.length === 0 ? `
            <div class="empty-state" style="grid-column: 1 / -1; padding: 70px 20px; background: #fff; border-radius: 16px; border: 1px dashed #cbd5e1;">
              <p style="color: #64748B;">${isSnbt ? 'Belum ada paket tryout UTBK aktif.' : `Belum ada kuis atau evaluasi aktif untuk semester ${sem} di kelas Anda.`}</p>
            </div>
          ` : this.kuisList.map(k => {
            const doneAttempts = (k.attempts || []).filter(a => a.status !== 'IN_PROGRESS');
            const hasRunning = !!k.sedang_berjalan;
            
            // Ringkasan hasil pengerjaan (bersih tanpa tumpukan chip berulang)
            const attemptSummary = doneAttempts.length > 0 ? `
              <div style="background: #F8FAFC; border-radius: 10px; padding: 8px 12px; font-size: 12.5px; border: 1px solid #E2E8F0; display: flex; justify-content: space-between; align-items: center;">
                <span style="color: #64748B;">Sudah Dikerjakan: <strong>${doneAttempts.length}x</strong></span>
                <span style="color: #16A34A; font-weight: 800;">Skor Terbaik: ${k.skor_terbaik} / 100</span>
              </div>
            ` : '';

            return `
              <div class="kuis-card">
                <div class="kuis-card-top">
                  <div class="kuis-card-badges">
                    <span class="i2-badge i2-badge-blue">${esc(k.mapel)}</span>
                    ${k.status === 'ACTIVE' 
                      ? `<span class="i2-badge i2-badge-green"><span style="width:6px;height:6px;border-radius:9999px;background:#10B981;display:inline-block;margin-right:4px;"></span>Dibuka</span>`
                      : `<span class="i2-badge i2-badge-red">Sesi Ditutup</span>`
                    }
                  </div>

                  <div class="kuis-card-title">${esc(k.judul)}</div>
                  ${k.deskripsi ? `<div class="kuis-card-desc">${esc(k.deskripsi)}</div>` : ''}

                  ${attemptSummary}

                  <div class="kuis-card-meta">
                    <div class="kuis-card-meta-item">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                      <span>Durasi: <strong>${k.durasi_menit} Menit</strong></span>
                    </div>
                    <div class="kuis-card-meta-item">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                      <span>${k.jumlah_soal} Butir Soal</span>
                    </div>
                  </div>
                </div>

                <div style="display: flex; gap: 8px; flex-wrap: wrap; padding-top: 12px; border-top: 1px solid #F1F5F9;">
                  ${hasRunning ? `
                    <button type="button" class="btn-primary-action" style="flex: 1; padding: 10px 16px;" onclick="SoalSiswa.startExam(${k.id})">
                      Lanjutkan Pengerjaan
                    </button>
                  ` : (k.bisa_mulai ? `
                    <button type="button" class="btn-primary-action" style="flex: 1; padding: 10px 16px;" onclick="SoalSiswa.startExam(${k.id})">
                      ${doneAttempts.length === 0 ? 'Mulai Kerjakan' : 'Retake'}
                    </button>
                  ` : `
                    <button type="button" class="btn-secondary" disabled style="flex: 1; padding: 10px 16px; opacity: 0.6; cursor: not-allowed;">
                      ${esc(k.alasan_tutup || 'Sesi Ditutup')}
                    </button>
                  `)}

                  ${doneAttempts.length > 0 ? `
                    <button type="button" class="btn-secondary-action" style="padding: 10px 14px;" onclick="SoalSiswa.openReview(${doneAttempts[doneAttempts.length - 1].id})">
                      Lihat Hasil
                    </button>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  },

  // ============================================================================
  // 2. RUANG UJIAN (EXAM ROOM) & TIMER
  // ============================================================================
  async startExam(kuisId) {
    const token = Auth.getToken();
    try {
      const res = await Api.startPengerjaan(token, kuisId);
      const data = res.data;
      this.activePengerjaan = data;
      this.activeKuis = data.kuis;
      this.activeQuestions = data.soal || [];
      this.selectedAnswers = Object.assign({}, data.jawaban || {});
      this.currentQuestionIndex = 0;
      this.deadlineMs = new Date(data.deadline_at).getTime();

      this.renderExamRoom();
      this.startCountdownTimer();
    } catch (e) {
      App.showToast(e.message || 'Gagal memulai kuis.', 'error');
    }
  },

  renderExamRoom() {
    const page = document.getElementById('siswa-page-soal');
    if (!page) return;

    const esc = (txt) => (txt || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const k = this.activeKuis;
    const p = this.activePengerjaan;

    page.innerHTML = `
      <div style="max-width: 1200px; margin: 0 auto; padding-bottom: 60px;">
        <!-- Sticky Header Ujian -->
        <div class="exam-header">
          <div class="exam-title-box">
            <button type="button" class="btn-secondary" style="padding: 6px 12px; font-size: 12px; font-weight: 700; display: flex; align-items: center; gap: 4px;" onclick="SoalSiswa.exitExamWithDraft()">
              &larr; Keluar (Draft Tersimpan)
            </button>
            <div class="exam-title">${esc(k.judul)}</div>
            <span class="i2-badge i2-badge-slate">Percobaan #${p.attempt}</span>
          </div>

          <div style="display: flex; align-items: center; gap: 16px;">
            <div id="exam-save-status" class="exam-save-indicator">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
              Tersimpan
            </div>
            <div id="exam-timer-display" class="exam-timer-card">
              00:00
            </div>
          </div>
        </div>

        <!-- Layout Soal & Palette -->
        <div class="exam-layout">
          <!-- Kolom Kiri: Soal Aktif -->
          <div id="exam-active-question-container">
            <!-- Diisi oleh renderCurrentQuestion() -->
          </div>

          <!-- Kolom Kanan: Palet Nomor Soal -->
          <div>
            <div class="exam-palette-card">
              <div class="exam-palette-title">Navigasi Nomor Soal</div>
              <div class="exam-palette-grid" id="exam-palette-numbers">
                <!-- Diisi dinamis -->
              </div>

              <div style="margin-top: 18px; padding-top: 14px; border-top: 1px solid #F1F5F9; display: flex; flex-direction: column; gap: 8px; font-size: 11.5px; color: #64748B;">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="width: 14px; height: 14px; border-radius: 4px; background: #22C55E; display: inline-block;"></span>
                  <span>Sudah dijawab</span>
                </div>
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="width: 14px; height: 14px; border-radius: 4px; border: 2px solid #E2E8F0; background: #fff; display: inline-block;"></span>
                  <span>Belum dijawab</span>
                </div>
              </div>

              <div style="margin-top: 20px;">
                <button type="button" class="btn-primary-action" style="width: 100%; padding: 12px; font-size: 14px; font-weight: 800; background: #059669; border-color: #059669;" onclick="SoalSiswa.confirmSubmitExam()">
                  Kumpulkan Jawaban
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.renderCurrentQuestion();
    this.renderPalette();
  },

  renderCurrentQuestion() {
    const container = document.getElementById('exam-active-question-container');
    if (!container) return;

    const q = this.activeQuestions[this.currentQuestionIndex];
    if (!q) return;

    const total = this.activeQuestions.length;
    const currentNum = this.currentQuestionIndex + 1;
    const userAns = this.selectedAnswers[q.id];
    const esc = (txt) => (txt || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    container.innerHTML = `
      <div class="exam-question-card">
        <div class="exam-q-head">
          <div class="exam-q-num">Soal Nomor ${currentNum} dari ${total}</div>
          <div style="display: flex; gap: 6px;">
            <span class="i2-badge i2-badge-slate">${esc(q.bab_judul || '')}</span>
          </div>
        </div>

        <div class="exam-q-text">
          <div>${esc(q.teks || '')}</div>
          ${q.gambar ? `
            <div style="margin-top: 14px;">
              <img src="${q.gambar}" class="soal-image-preview" onclick="window.open('${q.gambar}', '_blank')" alt="Screenshot Rumus Soal" title="Klik untuk memperbesar">
            </div>
          ` : ''}
        </div>

        <div class="exam-options-group">
          ${(q.opsi || []).map(o => {
            const isSelected = userAns === o.key;
            return `
              <div class="exam-option-card ${isSelected ? 'selected' : ''}" onclick="SoalSiswa.chooseOption(${q.id}, '${o.key}')">
                <span class="exam-option-badge">${o.key}</span>
                <div class="exam-option-text">
                  ${o.teks ? `<span>${esc(o.teks)}</span>` : ''}
                  ${o.gambar ? `<img src="${o.gambar}" style="max-height: 90px; border-radius: 6px; display: block; margin-top: 4px;" alt="Opsi ${o.key}">` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Toolbar Navigasi -->
        <div class="exam-nav-toolbar">
          <button type="button" class="btn-secondary" ${this.currentQuestionIndex === 0 ? 'disabled style="opacity:0.4;cursor:not-allowed;"' : ''} onclick="SoalSiswa.prevQuestion()">
            &larr; Soal Sebelumnya
          </button>
          
          <button type="button" class="btn-secondary" style="color: #64748B;" onclick="SoalSiswa.clearAnswer(${q.id})">
            Hapus Jawaban
          </button>

          ${this.currentQuestionIndex === total - 1 ? `
            <button type="button" class="btn-primary-action" style="background: #059669; border-color: #059669;" onclick="SoalSiswa.confirmSubmitExam()">
              Kumpulkan Ujian &rarr;
            </button>
          ` : `
            <button type="button" class="btn-primary-action" onclick="SoalSiswa.nextQuestion()">
              Soal Selanjutnya &rarr;
            </button>
          `}
        </div>
      </div>
    `;

    this.renderPalette();
  },

  renderPalette() {
    const grid = document.getElementById('exam-palette-numbers');
    if (!grid) return;

    grid.innerHTML = this.activeQuestions.map((q, idx) => {
      const isAnswered = !!this.selectedAnswers[q.id];
      const isActive = idx === this.currentQuestionIndex;
      return `
        <button type="button" class="exam-palette-btn ${isAnswered ? 'answered' : ''} ${isActive ? 'active' : ''}" onclick="SoalSiswa.jumpToQuestion(${idx})">
          ${idx + 1}
        </button>
      `;
    }).join('');
  },

  jumpToQuestion(idx) {
    if (idx >= 0 && idx < this.activeQuestions.length) {
      this.currentQuestionIndex = idx;
      this.renderCurrentQuestion();
    }
  },

  prevQuestion() {
    if (this.currentQuestionIndex > 0) {
      this.currentQuestionIndex--;
      this.renderCurrentQuestion();
    }
  },

  nextQuestion() {
    if (this.currentQuestionIndex < this.activeQuestions.length - 1) {
      this.currentQuestionIndex++;
      this.renderCurrentQuestion();
    }
  },

  // Auto-save per klik opsi
  async chooseOption(soalId, key) {
    this.selectedAnswers[soalId] = key;
    this.renderCurrentQuestion();
    
    // Indikator menyimpan
    const indicator = document.getElementById('exam-save-status');
    if (indicator) {
      indicator.innerHTML = `<span style="color:#2563EB;">Menyimpan...</span>`;
    }

    const token = Auth.getToken();
    try {
      await Api.simpanJawaban(token, this.activePengerjaan.pengerjaan_id, soalId, key);
      if (indicator) {
        indicator.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg> Tersimpan`;
      }
    } catch (e) {
      if (indicator) {
        indicator.innerHTML = `<span style="color:#DC2626;">Offline (Antre lokal)</span>`;
      }
    }
  },

  async clearAnswer(soalId) {
    delete this.selectedAnswers[soalId];
    this.renderCurrentQuestion();
    const token = Auth.getToken();
    try {
      await Api.simpanJawaban(token, this.activePengerjaan.pengerjaan_id, soalId, '');
    } catch (e) {}
  },

  // Countdown Timer
  startCountdownTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);

    const updateTimer = () => {
      const remainingMs = Math.max(0, this.deadlineMs - Date.now());
      const display = document.getElementById('exam-timer-display');
      
      const totalSec = Math.floor(remainingMs / 1000);
      const minutes = Math.floor(totalSec / 60);
      const seconds = totalSec % 60;
      const str = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

      if (display) {
        display.textContent = str;
        if (remainingMs <= 60000) { // < 1 menit
          display.className = 'exam-timer-card danger';
        } else if (remainingMs <= 300000) { // < 5 menit
          display.className = 'exam-timer-card warning';
        } else {
          display.className = 'exam-timer-card';
        }
      }

      // Waktu habis: Auto-Submit ke Server!
      if (remainingMs <= 0) {
        clearInterval(this.timerInterval);
        App.showToast('Waktu ujian telah habis! Sistem mengumpulkan jawaban Anda secara otomatis.', 'info');
        this.autoSubmitExam();
      }
    };

    updateTimer();
    this.timerInterval = setInterval(updateTimer, 1000);
  },

  async confirmSubmitExam() {
    const total = this.activeQuestions.length;
    const answeredCount = Object.keys(this.selectedAnswers).length;
    const unanswered = total - answeredCount;

    const msg = unanswered > 0
      ? `Anda telah menjawab ${answeredCount} dari ${total} soal (${unanswered} soal masih kosong). Apakah Anda yakin ingin mengumpulkan ujian ini sekarang?`
      : `Seluruh ${total} soal telah dijawab. Yakin ingin mengumpulkan jawaban Anda sekarang?`;

    const ok = await App.confirmDialog({
      title: 'Kumpulkan Ujian',
      message: msg,
      confirmText: 'Ya, Kumpulkan Sekarang',
      isDanger: false
    });

    if (!ok) return;
    await this.autoSubmitExam();
  },

  async autoSubmitExam() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    const token = Auth.getToken();
    try {
      const res = await Api.submitPengerjaan(token, this.activePengerjaan.pengerjaan_id, this.selectedAnswers);
      App.showToast('Jawaban berhasil dikumpulkan!', 'success');
      this.reviewData = res.data;
      this.renderReviewView();
    } catch (e) {
      App.showToast(e.message || 'Gagal mengumpulkan ujian.', 'error');
    }
  },

  async exitExamWithDraft() {
    const ok = await App.confirmDialog({
      title: 'Keluar dari Ruang Ujian',
      message: 'Seluruh jawaban yang telah Anda pilih sudah tersimpan aman di server bimbel. Anda dapat melanjutkan pengerjaan selama batas waktu belum habis. Keluar ke daftar kuis sekarang?',
      confirmText: 'Ya, Keluar'
    });
    if (ok) {
      if (this.timerInterval) clearInterval(this.timerInterval);
      this.activePengerjaan = null;
      this.activeKuis = null;
      this.init();
    }
  },

  // ============================================================================
  // 3. TAMPILAN REVIEW & PEMBAHASAN HASIL UJIAN
  // ============================================================================
  async openReview(pengerjaanId) {
    const token = Auth.getToken();
    try {
      const res = await Api.getPengerjaan(token, pengerjaanId);
      this.reviewData = res.data;
      this.renderReviewView();
    } catch (e) {
      App.showToast(e.message || 'Gagal memuat hasil kuis.', 'error');
    }
  },

  renderReviewView() {
    const page = document.getElementById('siswa-page-soal');
    if (!page) return;

    const data = this.reviewData;
    if (!data) return;

    const p = data.pengerjaan;
    const k = data.kuis;
    const soal = data.soal || [];
    const bolehBahas = data.pembahasan_terbuka;
    const esc = (txt) => (txt || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    page.innerHTML = `
      <div style="max-width: 900px; margin: 0 auto; padding-bottom: 60px;">
        <!-- Top Action Bar -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
          <button type="button" class="btn-secondary" onclick="SoalSiswa.init()">
            &larr; Kembali ke Daftar Kuis
          </button>
          <button type="button" class="btn-primary-action" onclick="SoalSiswa.startExam(${k.id})">
            Retake
          </button>
        </div>

        <!-- Hero Hasil Ujian -->
        <div class="review-hero-card">
          <div style="flex: 1; min-width: 260px;">
            <span class="i2-badge i2-badge-blue" style="background: rgba(59,130,246,0.3); color: #93C5FD; border-color: rgba(59,130,246,0.4);">
              Evaluasi Selesai · Percobaan #${p.attempt}
            </span>
            <h1 style="font-size: 24px; font-weight: 800; margin-top: 10px;">${esc(k.judul)}</h1>
            <p style="font-size: 13.5px; opacity: 0.8; margin-top: 4px;">
              ${p.skor >= 75 ? 'Prestasi membanggakan! Pemahaman konsep materi Anda sangat solid.' : 'Latihan yang baik! Periksa kembali pembahasan di bawah untuk memahami konsep yang keliru.'}
            </p>

            <div class="review-stats-row" style="margin-top: 20px;">
              <div class="review-stat-pill">
                <span class="num" style="color: #4ADE80;">${p.benar}</span>
                <span class="lbl">Benar</span>
              </div>
              <div class="review-stat-pill">
                <span class="num" style="color: #F87171;">${p.salah}</span>
                <span class="lbl">Salah</span>
              </div>
              <div class="review-stat-pill">
                <span class="num" style="color: #94A3B8;">${p.kosong}</span>
                <span class="lbl">Kosong</span>
              </div>
            </div>
          </div>

          <div class="review-score-circle">
            <span class="review-score-val">${p.skor}</span>
            <span class="review-score-label">Skor Akhir</span>
          </div>
        </div>

        ${!bolehBahas ? `
          <div style="padding: 16px 20px; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 14px; margin-bottom: 24px; color: #92400E; font-size: 13.5px; display: flex; align-items: center; gap: 10px;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span>Kunci jawaban dan pembahasan akan terbuka otomatis setelah tentor menutup sesi ujian resmi.</span>
          </div>
        ` : ''}

        <!-- Pembahasan Butir demi Butir -->
        <div style="display: flex; flex-direction: column; gap: 20px;">
          ${soal.map(q => {
            const isCorrect = q.benar === true;
            const isWrong = q.benar === false;
            const isBlank = q.jawaban_siswa === null;

            return `
              <div class="soal-card" style="border-left: 5px solid ${isCorrect ? '#22C55E' : (isWrong ? '#EF4444' : '#94A3B8')};">
                <div class="soal-card-head">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-weight: 800; font-size: 14px; color: #0F172A;">Soal #${q.nomor}</span>
                    <span class="i2-badge i2-badge-slate">${esc(q.bab_judul || '')}</span>
                  </div>
                  <div>
                    ${isCorrect ? `<span class="i2-badge i2-badge-green">&check; Benar (+${Math.round(100 / soal.length * 10) / 10})</span>` : ''}
                    ${isWrong ? `<span class="i2-badge i2-badge-red">&times; Salah (0)</span>` : ''}
                    ${isBlank ? `<span class="i2-badge i2-badge-slate">Tidak Dijawab (0)</span>` : ''}
                  </div>
                </div>

                <div class="soal-card-body">
                  <div>${esc(q.teks || '')}</div>
                  ${q.gambar ? `
                    <div style="margin-top: 10px;">
                      <img src="${q.gambar}" class="soal-image-preview" onclick="window.open('${q.gambar}', '_blank')" alt="Screenshot Rumus">
                    </div>
                  ` : ''}
                </div>

                <!-- Opsi Jawaban -->
                <div class="soal-opsi-list">
                  ${(q.opsi || []).map(o => {
                    const isStudentChoice = q.jawaban_siswa === o.key;
                    const isKunci = bolehBahas && q.kunci === o.key;
                    
                    let bg = '#F8FAFC';
                    let border = '#E2E8F0';
                    let badgeBg = '#E2E8F0';
                    let badgeColor = '#475569';

                    if (isKunci) {
                      bg = '#F0FDF4';
                      border = '#86EFAC';
                      badgeBg = '#22C55E';
                      badgeColor = '#FFFFFF';
                    } else if (isStudentChoice && isWrong) {
                      bg = '#FEF2F2';
                      border = '#FECACA';
                      badgeBg = '#EF4444';
                      badgeColor = '#FFFFFF';
                    }

                    return `
                      <div class="soal-opsi-item" style="background: ${bg}; border-color: ${border};">
                        <span class="soal-opsi-key" style="background: ${badgeBg}; color: ${badgeColor};">${o.key}</span>
                        <div style="flex: 1;">
                          ${o.teks ? `<span>${esc(o.teks)}</span>` : ''}
                          ${o.gambar ? `<img src="${o.gambar}" style="max-height: 80px; border-radius: 6px; display: block; margin-top: 4px;" alt="Opsi ${o.key}">` : ''}
                        </div>
                        ${isStudentChoice ? `<span style="font-size: 11px; font-weight: 700; color: ${isCorrect ? '#16A34A' : '#DC2626'};">Jawaban Anda</span>` : ''}
                        ${isKunci ? `<span style="font-size: 11px; font-weight: 800; color: #16A34A; margin-left: 8px;">KUNCI JAWABAN</span>` : ''}
                      </div>
                    `;
                  }).join('')}
                </div>

                <!-- Box Pembahasan Langkah demi Langkah -->
                ${bolehBahas && (q.pembahasan || q.gambar_pembahasan) ? `
                  <div class="soal-pembahasan-box">
                    <div class="soal-pembahasan-head">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                      Pembahasan &amp; Solusi Langkah demi Langkah
                    </div>
                    ${q.pembahasan ? `<div>${esc(q.pembahasan)}</div>` : ''}
                    ${q.gambar_pembahasan ? `
                      <div style="margin-top: 10px;">
                        <img src="${q.gambar_pembahasan}" style="max-width: 100%; max-height: 280px; border-radius: 8px; border: 1px solid #BFDBFE;" alt="Diagram Pembahasan">
                      </div>
                    ` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
};

if (typeof window !== 'undefined') {
  window.SoalSiswa = SoalSiswa;
}
