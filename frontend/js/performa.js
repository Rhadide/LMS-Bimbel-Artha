// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - PERFORMANCE CONTROLLER (Iterasi 2)
// Analitik Kemajuan Belajar Siswa (Riwayat Attempt, Grafik Tren, Penguasaan Bab)
// & Panel Evaluasi Tentor (Hasil Siswa per Kuis, Soal Paling Sering Salah)
// ==============================================================================

const Performa = {
  currentRole: 'siswa',
  activeCharts: [],
  chartMap: {},
  lastDetail: null,
  tentorDetailData: null,
  selectedKuisId: null,
  tentorDetailTab: 'nilai',
  tentorSort: { key: 'rata_rata', dir: 'desc' },
  tentorTestPage: 0,
  openBabIndices: [],
  activeAccordionBabs: [],
  _openingDetailAt: 0,

  state: { semester: null, jenjang: null, kelas: null },

  destroyCharts() {
    if (this.activeCharts && this.activeCharts.length) {
      this.activeCharts.forEach(ch => { try { ch.destroy(); } catch (e) {} });
      this.activeCharts = [];
    }
    this.chartMap = {};
  },

  async init(role = 'siswa') {
    this.destroyCharts();
    this.currentRole = role;
    this.state = { semester: null, jenjang: null, kelas: null };
    const page = document.getElementById(`${role}-page-performa`);
    if (!page) return;
    page.innerHTML = `
      <div style="padding: 80px 20px; text-align: center; color: #64748B;">
        <div class="perf-spinner"></div>
        <div style="font-size: 13.5px; font-weight: 600;">Memuat data...</div>
      </div>`;
    await this.loadDashboard();
  },

  // ============================================================================
  // DASHBOARD PERKEMBANGAN (Iterasi 3 & Redesign Tentor Per-Kelas)
  // ============================================================================
  esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },

  shortKelasLabel(kl) {
    return String(kl || '').replace(/^Kelas\s+/i, '').trim() || String(kl || '');
  },

  async loadDashboard() {
    const page = document.getElementById(`${this.currentRole}-page-performa`);
    if (!page) return;
    try {
      const params = {};
      if (this.state.semester) params.semester = this.state.semester;
      if (this.state.jenjang) params.jenjang = this.state.jenjang;
      if (this.state.kelas) params.kelas = this.state.kelas;
      const res = await Api.getDashboardPerforma(Auth.getToken(), params);
      if (!res.success) throw new Error(res.message);
      this.data = res.data;
      this.state.semester = res.data.semester;
      if (res.data.jenjang) this.state.jenjang = res.data.jenjang;
      if (res.data.kelas_aktif !== undefined) this.state.kelas = res.data.kelas_aktif;
      this.renderDashboard();
    } catch (e) {
      page.innerHTML = `<div style="padding: 60px 20px; text-align: center; color: #DC2626;">${this.esc(e.message)}</div>`;
    }
  },

  onPilihSemester(s) { this.state.semester = Number(s); this.loadDashboard(); },
  onPilihJenjang(j) { this.state.jenjang = j; this.state.kelas = null; this.state.semester = null; this.loadDashboard(); },
  async onPilihKelas(encKelas, inDetail = false) {
    let kl = encKelas;
    try { kl = decodeURIComponent(encKelas); } catch (e) {}
    this.state.kelas = kl || null;
    await this.loadDashboard();
    if (inDetail && this.detailKartu && this.data && Array.isArray(this.data.kartu)) {
      const idx = this.data.kartu.findIndex(k => k.kode === this.detailKartu.kode);
      if (idx >= 0) {
        await this.bukaDetail(idx, null);
      }
    }
  },

  renderKelasFilterSeg(opsiKelas, kelasAktif, inDetail = false) {
    if (!Array.isArray(opsiKelas) || !opsiKelas.length) return '';
    return `
      <div style="display: inline-flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); padding: 3px 5px 3px 10px; border-radius: 10px; flex-wrap: wrap;">
        <span style="font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.05em;">Kelas:</span>
        <div style="display: inline-flex; gap: 3px;">
          ${opsiKelas.map(kl => {
            const act = String(kelasAktif) === String(kl);
            const enc = encodeURIComponent(kl);
            return `<button type="button" title="${this.esc(kl)}" onclick="Performa.onPilihKelas('${enc}', ${inDetail})" style="min-width: 30px; padding: 4px 10px; border-radius: 7px; font-size: 12px; font-weight: 800; cursor: pointer; background: ${act ? '#3B82F6' : 'transparent'}; color: ${act ? '#FFFFFF' : '#CBD5E1'};">${this.esc(this.shortKelasLabel(kl))}</button>`;
          }).join('')}
        </div>
      </div>`;
  },

  WARNA_GRAFIK: [
    { garis: '#2563EB', teks: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE', soft: 'rgba(37, 99, 235, 0.08)' }, // Biru
    { garis: '#059669', teks: '#047857', bg: '#ECFDF5', border: '#A7F3D0', soft: 'rgba(5, 150, 105, 0.08)' }, // Hijau Emerald
    { garis: '#7C3AED', teks: '#6D28D9', bg: '#F5F3FF', border: '#DDD6FE', soft: 'rgba(124, 58, 237, 0.08)' }, // Ungu Violet
    { garis: '#EA580C', teks: '#C2410C', bg: '#FFF7ED', border: '#FED7AA', soft: 'rgba(234, 88, 12, 0.08)' }  // Oranye
  ],

  kurvaHalus(pts, keyY = 'y') {
    if (!pts.length) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0][keyY]}`;
    let d = `M ${pts[0].x} ${pts[0][keyY]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0[keyY]}, ${cx} ${p1[keyY]}, ${p1.x} ${p1[keyY]}`;
    }
    return d;
  },

  inisialNama(nama) {
    return String(nama || 'S').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
  },

  grafikTren(tes, idx = 0, isTentor = false) {
    const tema = this.WARNA_GRAFIK[idx % this.WARNA_GRAFIK.length];
    if (!tes.length) {
      return '<div style="height: 155px; display: flex; align-items: center; justify-content: center; color: #94A3B8; font-size: 13px; background: #F8FAFC; border-radius: 12px; border: 1px dashed #CBD5E1; margin-top: 6px;">Belum ada data tes pada semester ini</div>';
    }
    const W = Math.max(920, tes.length * 100);
    const H = 195;
    const L = 38, R = 28, T = 28, B = 32;
    const x = i => tes.length === 1 ? (L + W - R) / 2 : L + i * ((W - L - R) / (tes.length - 1));
    const y = v => T + (1 - v / 100) * (H - T - B);
    const pts = tes.map((t, i) => ({
      x: x(i),
      y: y(t.skor),
      v: t.skor,
      kuis_id: t.kuis_id || null,
      max: t.max != null ? t.max : null,
      min: t.min != null ? t.min : null,
      yMax: t.max != null ? y(t.max) : null,
      yMin: t.min != null ? y(t.min) : null,
      tgl: new Date(t.tanggal)
    }));
    const fmt = d => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const pathAvg = this.kurvaHalus(pts, 'y');
    const areaAvg = `${pathAvg} L ${pts[pts.length - 1].x} ${y(0)} L ${pts[0].x} ${y(0)} Z`;
    const gradId = `gradPerforma${idx}`;

    // Khusus Tentor: 2 kurva halus tipis putus-putus abu-abu untuk batas atas (max) dan batas bawah (min)
    let boundLines = '';
    if (isTentor && pts[0].max != null) {
      const pathMax = this.kurvaHalus(pts, 'yMax');
      const pathMin = this.kurvaHalus(pts, 'yMin');
      const revPts = pts.slice().reverse();
      let bandPath = pathMax + ` L ${revPts[0].x} ${revPts[0].yMin}`;
      for (let i = 0; i < revPts.length - 1; i++) {
        const p0 = revPts[i];
        const p1 = revPts[i + 1];
        const cx = (p0.x + p1.x) / 2;
        bandPath += ` C ${cx} ${p0.yMin}, ${cx} ${p1.yMin}, ${p1.x} ${p1.yMin}`;
      }
      bandPath += ' Z';

      boundLines = `
        ${pts.length > 1 ? `<path d="${bandPath}" fill="#94A3B8" fill-opacity="0.11"/>` : ''}
        <path d="${pathMax}" fill="none" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="5 4" stroke-linecap="round"/>
        <path d="${pathMin}" fill="none" stroke="#94A3B8" stroke-width="1.5" stroke-dasharray="5 4" stroke-linecap="round"/>
        ${pts.map(p => `
          <circle cx="${p.x}" cy="${p.yMax}" r="2.6" fill="#fff" stroke="#94A3B8" stroke-width="1.6"/>
          <text x="${p.x}" y="${p.yMax - 6}" font-size="8.5" font-weight="700" fill="#64748B" text-anchor="middle">${Math.round(p.max)}</text>
          <circle cx="${p.x}" cy="${p.yMin}" r="2.6" fill="#fff" stroke="#94A3B8" stroke-width="1.6"/>
          <text x="${p.x}" y="${p.yMin + 12}" font-size="8.5" font-weight="700" fill="#94A3B8" text-anchor="middle">${Math.round(p.min)}</text>
        `).join('')}
      `;
    }

    return `
      <div style="background: #F8FAFC; border: 1px solid #F1F5F9; border-radius: 14px; padding: 10px 14px 6px 10px;">
        <svg viewBox="0 0 ${W} ${H}" style="width: 100%; height: auto; display: block; overflow: visible;">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${tema.garis}" stop-opacity="0.24"/>
              <stop offset="100%" stop-color="${tema.garis}" stop-opacity="0.01"/>
            </linearGradient>
          </defs>
          ${[0, 25, 50, 75, 100].map(g => `
            <line x1="${L}" y1="${y(g)}" x2="${W - R}" y2="${y(g)}" stroke="${g === 0 ? '#CBD5E1' : '#E2E8F0'}" ${g === 0 ? 'stroke-width="1.2"' : 'stroke-dasharray="3 4"'}/>
            ${g % 50 === 0 ? `<text x="${L - 8}" y="${y(g) + 3}" font-size="9" font-weight="600" fill="#94A3B8" text-anchor="end">${g}</text>` : ''}`).join('')}
          ${pts.map(p => `
            <line x1="${p.x}" y1="${p.y}" x2="${p.x}" y2="${y(0)}" stroke="${tema.garis}" stroke-opacity="0.15" stroke-width="1" stroke-dasharray="2 3"/>
          `).join('')}
          ${!isTentor && pts.length > 1 ? `<path d="${areaAvg}" fill="url(#${gradId})"/>` : ''}
          ${boundLines}
          <path class="perf-chart-line" d="${pathAvg}" fill="none" stroke="${tema.garis}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          ${pts.map(p => {
            const labelY = isTentor ? p.y - 11 : p.y - 12;
            const clickAttr = p.kuis_id ? `onclick="event.stopPropagation(); Performa.bukaDetail(${idx}, '${this.esc(p.kuis_id)}')"` : '';
            return `
              <g class="perf-svg-node" ${clickAttr} style="cursor: pointer;">
                <circle cx="${p.x}" cy="${p.y}" r="11" fill="transparent"/>
                <circle cx="${p.x}" cy="${p.y}" r="7.5" fill="${tema.garis}" fill-opacity="0.14"/>
                <circle cx="${p.x}" cy="${p.y}" r="4.3" fill="#FFFFFF" stroke="${tema.garis}" stroke-width="2.6"/>
                <rect x="${p.x - 14}" y="${labelY - 10}" width="28" height="15" rx="5" fill="${tema.bg}" stroke="${tema.border}" stroke-width="1"/>
                <text x="${p.x}" y="${labelY + 1}" font-size="9.5" font-weight="800" fill="${tema.teks}" text-anchor="middle">${Math.round(p.v)}</text>
              </g>
              <text x="${p.x}" y="${H - 8}" font-size="9.5" font-weight="700" fill="#475569" text-anchor="middle">${fmt(p.tgl)}</text>
            `;
          }).join('')}
        </svg>
      </div>`;
  },

  renderApexChart(containerId, tes, idx = 0, isTentor = false, chartHeight = 220) {
    const el = document.getElementById(containerId);
    if (!el || typeof ApexCharts === 'undefined' || !tes.length) return;

    const tema = this.WARNA_GRAFIK[idx % this.WARNA_GRAFIK.length];
    const fmt = d => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    const labels = tes.map((t, i) => t.judul ? `${fmt(t.tanggal)}` : `Tes ${i + 1}`);
    const fullTitles = tes.map((t, i) => t.judul || `Evaluasi #${i + 1}`);

    const series = isTentor && tes[0].max != null
      ? [
          { name: 'Max', data: tes.map(t => Math.round(t.max)) },
          { name: 'Rata-rata', data: tes.map(t => Math.round(t.skor)) },
          { name: 'Min', data: tes.map(t => Math.round(t.min)) }
        ]
      : [
          { name: 'Skor Nilai', data: tes.map(t => Math.round(t.skor)) }
        ];

    const colors = isTentor && tes[0].max != null
      ? ['#10B981', tema.garis, '#94A3B8']
      : [tema.garis];

    const strokeWidths = isTentor && tes[0].max != null ? [2, 3.2, 2] : [3.2];
    const dashArrays = isTentor && tes[0].max != null ? [5, 0, 5] : [0];

    const options = {
      series,
      chart: {
        type: isTentor ? 'line' : 'area',
        height: chartHeight,
        fontFamily: 'inherit',
        toolbar: { show: false },
        zoom: { enabled: false },
        animations: {
          enabled: true,
          easing: 'easeinout',
          speed: 800,
          animateGradually: { enabled: true, delay: 90 },
          dynamicAnimation: { enabled: true, speed: 350 }
        },
        events: {
          markerClick: (event, chartContext, cfg) => {
            if (event && event.stopPropagation) event.stopPropagation();
            const dpIdx = cfg && typeof cfg.dataPointIndex === 'number' ? cfg.dataPointIndex : -1;
            const kuisId = (isTentor && dpIdx >= 0 && tes[dpIdx]) ? tes[dpIdx].kuis_id : null;
            this.bukaDetail(idx, kuisId);
          },
          click: (event, chartContext, cfg) => {
            if (event && event.stopPropagation) event.stopPropagation();
            const dpIdx = cfg && typeof cfg.dataPointIndex === 'number' ? cfg.dataPointIndex : -1;
            const kuisId = (isTentor && dpIdx >= 0 && tes[dpIdx]) ? tes[dpIdx].kuis_id : null;
            this.bukaDetail(idx, kuisId);
          }
        }
      },
      colors,
      stroke: {
        curve: 'smooth',
        width: strokeWidths,
        dashArray: dashArrays
      },
      fill: isTentor
        ? { type: 'solid', opacity: [1, 1, 1] }
        : {
            type: 'gradient',
            gradient: {
              shadeIntensity: 1,
              opacityFrom: 0.34,
              opacityTo: 0.03,
              stops: [0, 90, 100]
            }
          },
      markers: {
        size: isTentor ? [2.5, 4, 2.5] : 4,
        colors: '#FFFFFF',
        strokeColors: colors,
        strokeWidth: 2,
        hover: { size: 6, sizeOffset: 1.5 }
      },
      dataLabels: {
        enabled: true,
        enabledOnSeries: isTentor && tes[0].max != null ? [1] : undefined,
        offsetY: -6,
        style: { fontSize: '11px', fontWeight: 800, colors: [tema.teks] },
        background: { enabled: false },
        dropShadow: { enabled: false }
      },
      xaxis: {
        categories: labels,
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: {
          style: { colors: '#475569', fontSize: '10.5px', fontWeight: 600 }
        },
        tooltip: { enabled: false }
      },
      yaxis: {
        min: 0,
        max: 100,
        tickAmount: 4,
        labels: {
          offsetX: -6,
          style: { colors: '#94A3B8', fontSize: '10.5px', fontWeight: 600 },
          formatter: v => Math.round(v)
        }
      },
      grid: {
        borderColor: '#E2E8F0',
        strokeDashArray: 4,
        padding: { top: 4, right: 20, bottom: 0, left: 22 }
      },
      legend: {
        show: isTentor && tes[0].max != null,
        position: 'top',
        horizontalAlign: 'right',
        offsetY: -4,
        fontSize: '11px',
        fontWeight: 700,
        markers: { size: 4, width: 7, height: 7, radius: 7 }
      },
      tooltip: {
        theme: 'dark',
        shared: true,
        intersect: false,
        x: {
          formatter: (val, opts) => {
            const idxPt = opts ? opts.dataPointIndex : 0;
            return `${fullTitles[idxPt] || val} (${labels[idxPt] || ''})`;
          }
        },
        y: {
          formatter: v => `${v} Poin`
        }
      }
    };

    const chart = new ApexCharts(el, options);
    chart.render();
    this.activeCharts.push(chart);
    this.chartMap[idx] = chart;
  },

  renderDashboard() {
    this.destroyCharts();
    const page = document.getElementById(`${this.currentRole}-page-performa`);
    const d = this.data;
    const s = d.siswa;
    const isTentor = d.mode === 'tentor';
    const useApex = typeof ApexCharts !== 'undefined';
    const cols = Math.max(1, Math.min(d.kartu.length, 4));
    const chartHeight = cols === 1 ? 330 : (cols === 2 ? 280 : 260);

    // 1. Kartu Ringkasan per Mapel (Atas, sejajar sesuai jumlah mapel) — Tampilan Asli untuk Siswa & Tentor (Tentor terpisah ketat per kelas)
    const summaryCards = d.kartu.map((c, i) => {
      const tema = this.WARNA_GRAFIK[i % this.WARNA_GRAFIK.length];
      const avgText = c.rata_rata !== null ? Math.round(c.rata_rata) : '-';
      const rightMeta = `${c.tes.length} evaluasi`;
      return `
        <div class="perf-sum-card perf-anim-enter" onclick="Performa.bukaDetail(${i})" style="animation-delay: ${Math.min(i * 0.05, 0.2)}s; background: #FFFFFF; border: 1px solid ${tema.border}; border-left: 4px solid ${tema.garis}; box-shadow: 0 4px 12px -4px rgba(15, 23, 42, 0.06);">
          <div style="font-size: 13px; font-weight: 800; color: ${tema.teks}; letter-spacing: -0.01em; margin-bottom: 6px;">${this.esc(c.judul)}</div>
          <div style="display: flex; align-items: baseline; justify-content: space-between; gap: 8px;">
            <div style="display: inline-flex; align-items: baseline; gap: 6px;">
              <span style="font-size: 26px; font-weight: 900; color: ${tema.garis}; line-height: 1.05; letter-spacing: -0.02em;">${avgText}</span>
              <span style="font-size: 11.5px; font-weight: 600; color: #64748B;">Rata-rata</span>
            </div>
            <span style="font-size: 11.5px; font-weight: 700; color: #475569; white-space: nowrap;">${rightMeta}</span>
          </div>
        </div>`;
    }).join('');

    // 2. Tumpukan Grafik Tren per Mapel (Bawah, atas-bawah full container)
    const kartu = d.kartu.map((c, i) => {
      const tema = this.WARNA_GRAFIK[i % this.WARNA_GRAFIK.length];
      const chartBox = !c.tes.length
        ? `<div style="height: ${chartHeight}px; display: flex; align-items: center; justify-content: center; color: #94A3B8; font-size: 12.5px; background: #F8FAFC; border-radius: 12px; border: 1px dashed #CBD5E1;">Belum ada data tes pada semester ini</div>`
        : useApex
          ? `<div onclick="event.stopPropagation()" style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 6px 10px 2px 6px; cursor: pointer;"><div id="${this.currentRole}-perf-apex-${i}"></div></div>`
          : `<div onclick="event.stopPropagation()">${this.grafikTren(c.tes, i, isTentor)}</div>`;

      return `
        <div class="i2-card perf-chart-card perf-anim-enter" style="animation-delay: ${Math.min(i * 0.06, 0.3)}s; width: 100%; cursor: pointer; padding: 12px 16px; border-radius: 16px; border: 1px solid #E2E8F0; border-left: 4px solid ${tema.garis}; background: #FFFFFF; box-shadow: 0 4px 14px -4px rgba(15, 23, 42, 0.06); display: flex; flex-direction: column; gap: 8px;" onclick="Performa.bukaDetail(${i})">
          <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
            <span style="width: 9px; height: 9px; border-radius: 999px; background: ${tema.garis}; flex-shrink: 0; display: inline-block;"></span>
            <div style="font-size: 14.5px; font-weight: 800; color: #0F172A; letter-spacing: -0.01em;">${this.esc(c.judul)}</div>
          </div>
          ${chartBox}
        </div>`;
    }).join('');

    page.innerHTML = `
      <div style="width: 100%;">
        <!-- Banner Profil Gelap di Atas -->
        <div class="hero-card perf-anim-enter" style="width: 100%; padding: 15px 22px; margin-bottom: 12px; border-radius: 16px; background: #0F172A; border: 1px solid #1E293B; box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);">
          <div class="hero-glow-1"></div>
          <div class="hero-circle-1"></div>
          <div style="position: relative; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
            <div style="display: flex; align-items: center; gap: 12px;">
              <div style="width: 40px; height: 40px; border-radius: 11px; background: linear-gradient(135deg, #3B82F6, #6366F1); color: #fff; font-size: 14px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.35);">
                ${this.esc(this.inisialNama(s.nama))}
              </div>
              <div>
                <div style="font-size: 17.5px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.02em; line-height: 1.2;">${this.esc(s.nama)}</div>
                <div style="display: inline-flex; align-items: center; gap: 6px; margin-top: 3px; font-size: 12px; font-weight: 600; color: #93C5FD;">
                  <span style="width: 6px; height: 6px; border-radius: 999px; background: #38BDF8; display: inline-block;"></span>
                  <span>${this.esc(s.kelas)}</span>
                </div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              ${isTentor && d.boleh_pilih_jenjang ? `
                <div style="display: inline-flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); padding: 4px; border-radius: 10px;">
                  ${(d.opsi_jenjang || ['SMA', 'SMP', 'SNBT']).map(j => `
                    <button type="button" onclick="Performa.onPilihJenjang('${j}')" style="padding: 5px 11px; border-radius: 7px; font-size: 12px; font-weight: 700; cursor: pointer; background: ${d.jenjang === j ? '#3B82F6' : 'transparent'}; color: ${d.jenjang === j ? '#FFFFFF' : '#CBD5E1'};">
                      ${j}
                    </button>
                  `).join('')}
                </div>` : ''}
              ${isTentor ? this.renderKelasFilterSeg(d.opsi_kelas, d.kelas_aktif, false) : ''}
              ${d.snbt ? '' : `
                <div style="display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); padding: 3px 5px 3px 10px; border-radius: 10px;">
                  <span style="font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.05em;">Semester:</span>
                  <div style="display: inline-flex; gap: 4px;">
                    <button type="button" onclick="Performa.onPilihSemester(1)" style="min-width: 28px; padding: 4px 9px; border-radius: 7px; font-size: 12.5px; font-weight: 800; cursor: pointer; background: ${d.semester === 1 ? '#3B82F6' : 'transparent'}; color: ${d.semester === 1 ? '#FFFFFF' : '#CBD5E1'};">1</button>
                    <button type="button" onclick="Performa.onPilihSemester(2)" style="min-width: 28px; padding: 4px 9px; border-radius: 7px; font-size: 12.5px; font-weight: 800; cursor: pointer; background: ${d.semester === 2 ? '#3B82F6' : 'transparent'}; color: ${d.semester === 2 ? '#FFFFFF' : '#CBD5E1'};">2</button>
                  </div>
                </div>`}
              ${!isTentor ? `
                <button type="button" id="btn-unduh-rekap-siswa" onclick="Performa.downloadRekapPdf()" style="display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 10px; background: linear-gradient(135deg, #10B981, #059669); border: 1px solid rgba(255,255,255,0.18); color: #FFFFFF; font-size: 12px; font-weight: 800; cursor: pointer; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                  <span>Unduh Rekap (PDF)</span>
                </button>` : ''}
            </div>
          </div>
        </div>

        <!-- Baris Kartu Nilai Rata-rata di Atas -->
        <div class="perf-summary-grid" style="--perf-cols: ${cols};">
          ${summaryCards}
        </div>

        <!-- Tumpukan Line Chart per Mata Pelajaran di Bawah -->
        <div class="perf-charts-stack">
          ${kartu}
        </div>
      </div>`;

    if (useApex) {
      d.kartu.forEach((c, i) => {
        if (c.tes.length) {
          this.renderApexChart(`${this.currentRole}-perf-apex-${i}`, c.tes, i, isTentor, chartHeight);
        }
      });
    }
  },

  async bukaDetail(idx, kuisId = null) {
    const now = Date.now();
    if (now - (this._openingDetailAt || 0) < 180) return;
    this._openingDetailAt = now;

    this.destroyCharts();
    const page = document.getElementById(`${this.currentRole}-page-performa`);
    const c = this.data.kartu[idx];
    if (!c) return;
    this.detailKartu = c;
    this.openBabIndices = [];
    this.tentorTestPage = 0;
    page.innerHTML = `
      <div style="padding: 80px 20px; text-align: center; color: #64748B;">
        <div class="perf-spinner"></div>
        <div style="font-size: 13.5px; font-weight: 600;">Menyiapkan rincian evaluasi ${this.esc(c.judul)}...</div>
      </div>`;
    try {
      const params = { kode: c.kode, semester: this.data.semester || '' };
      if (this.state.jenjang) params.jenjang = this.state.jenjang;
      if (this.state.kelas) params.kelas = this.state.kelas;
      if (kuisId) params.kuis_id = kuisId;
      const res = await Api.getDashboardDetail(Auth.getToken(), params);
      if (!res.success) throw new Error(res.message);
      this.renderDetail(res.data, kuisId || null);
    } catch (e) {
      page.innerHTML = `<div style="padding: 60px 20px; text-align: center; color: #DC2626;">${this.esc(e.message)}</div>`;
    }
  },

  fmtAngkaId(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return '-';
    const n = Math.round(Number(v) * 100) / 100;
    return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
  },

  pilihTesTentor(kuisId) {
    this.selectedKuisId = kuisId || null;
    this.openBabIndices = [];
    this.tentorSort = { key: kuisId ? `kuis:${kuisId}` : 'rata_rata', dir: 'desc' };
    this.renderTentorDetailView();
  },

  pilihTabTentor(tab) {
    this.tentorDetailTab = tab === 'materi' ? 'materi' : 'nilai';
    this.renderTentorDetailView();
  },

  prevTestPage() {
    if ((this.tentorTestPage || 0) > 0) {
      this.tentorTestPage--;
      this.renderTentorDetailView();
    }
  },

  nextTestPage() {
    const daftarTes = (this.tentorDetailData && this.tentorDetailData.daftar_tes) || [];
    const maxPage = Math.max(0, Math.ceil(daftarTes.length / 5) - 1);
    if ((this.tentorTestPage || 0) < maxPage) {
      this.tentorTestPage++;
      this.renderTentorDetailView();
    }
  },

  sortTabelTentor(key) {
    if (this.tentorSort && this.tentorSort.key === key) {
      this.tentorSort.dir = this.tentorSort.dir === 'asc' ? 'desc' : 'asc';
    } else {
      this.tentorSort = { key, dir: key === 'nama' ? 'asc' : 'desc' };
    }
    this.renderTentorDetailView();
  },

  statusPenguasaan(persen) {
    if (persen >= 70) {
      return { label: 'Dikuasai', warna: '#047857', bg: '#ECFDF5', border: '#D1FAE5', bar: '#10B981' };
    }
    if (persen >= 50) {
      return { label: 'Perlu ditingkatkan', warna: '#B45309', bg: '#FFFBEB', border: '#FEF3C7', bar: '#F59E0B' };
    }
    return { label: 'Belum dikuasai', warna: '#B91C1C', bg: '#FEF2F2', border: '#FEE2E2', bar: '#EF4444' };
  },

  buildGroupedBabs(evalSrc) {
    const allBabs = (evalSrc.bab_lemah || []).concat(evalSrc.bab_baik || []);
    const allSubs = (evalSrc.lemah || []).concat(evalSrc.baik || []);
    const subsByBab = {};
    allSubs.forEach(s => {
      const k = s.bab || 'Umum';
      if (!subsByBab[k]) subsByBab[k] = [];
      subsByBab[k].push(s);
    });
    return allBabs
      .map(b => ({
        nama: b.nama,
        benar: b.benar,
        total: b.total,
        persen: b.persen,
        subbabs: (subsByBab[b.nama] || []).slice().sort((a, c) => String(a.nama).localeCompare(String(c.nama), 'id', { numeric: true }))
      }))
      .sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id', { numeric: true }));
  },

  toggleBabAccordion(idx) {
    if (!Array.isArray(this.openBabIndices)) this.openBabIndices = [];
    const pos = this.openBabIndices.indexOf(idx);
    if (pos >= 0) {
      this.openBabIndices.splice(pos, 1);
    } else {
      this.openBabIndices.push(idx);
    }
    const host = document.getElementById('perf-bab-accordion-list');
    if (host) {
      host.innerHTML = this.renderAccordionCardsHtml();
    }
  },

  renderAccordionCardsHtml() {
    const babs = this.activeAccordionBabs || [];
    if (!babs.length) {
      return '<div style="padding: 28px; text-align: center; color: #94A3B8; font-size: 13px; border: 1px dashed #CBD5E1; border-radius: 12px;">Belum ada data bab & sub-bab untuk dianalisis.</div>';
    }
    const openList = Array.isArray(this.openBabIndices) ? this.openBabIndices : [];
    return babs.map((b, idx) => {
      const isOpen = openList.includes(idx);
      const st = this.statusPenguasaan(b.persen);
      const subCount = b.subbabs.length;
      return `
        <div class="perf-bab-card ${isOpen ? 'is-open' : ''}" style="padding: 14px 18px;">
          <div onclick="Performa.toggleBabAccordion(${idx})" style="display: flex; justify-content: space-between; align-items: center; gap: 12px; cursor: pointer;">
            <div style="min-width: 0; flex: 1;">
              <div style="font-size: 14px; font-weight: 800; color: #0F172A; line-height: 1.35;">${this.esc(b.nama)}</div>
              <div style="font-size: 11.5px; color: #64748B; margin-top: 2px;">${subCount} subbab · Klik untuk ${isOpen ? 'menutup' : 'melihat'} rincian</div>
            </div>
            <div style="display: flex; align-items: center; gap: 10px; flex-shrink: 0;">
              <span style="font-size: 13.5px; font-weight: 800; color: #0F172A;">${b.persen}/100</span>
              <span style="font-size: 11.5px; font-weight: 700; color: ${st.warna}; background: ${st.bg}; border: 1px solid ${st.border}; padding: 4px 11px; border-radius: 999px;">${st.label}</span>
            </div>
          </div>
          ${isOpen ? `
            <div style="margin-top: 12px; border-top: 1px solid #F1F5F9;">
              ${subCount ? b.subbabs.map(sub => {
                const sst = this.statusPenguasaan(sub.persen);
                return `
                  <div style="display: grid; grid-template-columns: minmax(160px, 1fr) minmax(120px, 1.1fr) 44px; align-items: center; gap: 14px; padding: 11px 0; border-bottom: 1px solid #F1F5F9;">
                    <span style="font-size: 13px; font-weight: 700; color: #0F172A;">${this.esc(sub.nama)}</span>
                    <div style="height: 7px; background: #F1F5F9; border-radius: 999px; overflow: hidden;">
                      <div style="height: 100%; width: ${sub.persen}%; background: ${sst.bar}; border-radius: 999px;"></div>
                    </div>
                    <span style="font-size: 13px; font-weight: 800; color: #0F172A; text-align: right;">${sub.persen}</span>
                  </div>`;
              }).join('') : '<div style="padding-top: 10px; font-size: 12px; color: #94A3B8;">Tidak ada rincian subbab terpisah pada bab ini.</div>'}
            </div>` : ''}
        </div>`;
    }).join('');
  },

  buildPenguasaanTopHtml(babs, avgNilai, showSummaryCards = true) {
    const totalBab = babs.length;
    const dikuasaiCount = babs.filter(b => b.persen >= 70).length;

    const topCards = showSummaryCards ? `
      <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px;">
        <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; padding: 14px 18px;">
          <div style="font-size: 12px; font-weight: 600; color: #64748B;">Rata-rata nilai</div>
          <div style="font-size: 26px; font-weight: 800; color: #0F172A; margin-top: 4px; line-height: 1.15;">${this.fmtAngkaId(avgNilai)}</div>
        </div>
        <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; padding: 14px 18px;">
          <div style="font-size: 12px; font-weight: 600; color: #64748B;">Bab dikuasai</div>
          <div style="font-size: 26px; font-weight: 800; color: #0F172A; margin-top: 4px; line-height: 1.15;">${dikuasaiCount}/${totalBab}</div>
        </div>
      </div>` : '';

    return `
      ${topCards}
      <div style="display: flex; align-items: center; gap: 16px; flex-wrap: wrap; padding: 10px 14px; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; font-size: 11.5px; font-weight: 600; color: #64748B;">
        <span style="display: inline-flex; align-items: center; gap: 5px;"><span style="width: 7px; height: 7px; border-radius: 999px; background: #10B981; display: inline-block;"></span> Dikuasai (≥70)</span>
        <span style="display: inline-flex; align-items: center; gap: 5px;"><span style="width: 7px; height: 7px; border-radius: 999px; background: #F59E0B; display: inline-block;"></span> Perlu ditingkatkan (50–69)</span>
        <span style="display: inline-flex; align-items: center; gap: 5px;"><span style="width: 7px; height: 7px; border-radius: 999px; background: #EF4444; display: inline-block;"></span> Belum dikuasai (&lt;50)</span>
      </div>`;
  },

  renderTentorDetailView() {
    const r = this.tentorDetailData;
    if (!r) return;
    const page = document.getElementById(`${this.currentRole}-page-performa`);
    const anakList = r.nilai_anak || [];
    const daftarTes = r.daftar_tes || [];
    const activeTes = this.selectedKuisId ? daftarTes.find(t => t.kuis_id === this.selectedKuisId) : null;
    const evalSrc = (activeTes && r.evaluasi_per_kuis && r.evaluasi_per_kuis[activeTes.kuis_id]) ? r.evaluasi_per_kuis[activeTes.kuis_id] : r;

    this.activeAccordionBabs = this.buildGroupedBabs(evalSrc);

    const nilaiKpi = activeTes
      ? anakList.map(a => a.skor_per_kuis ? a.skor_per_kuis[activeTes.kuis_id] : null).filter(v => v != null)
      : anakList.filter(a => a.jumlah_tes > 0).map(a => (a.rata_rata_desimal != null ? a.rata_rata_desimal : a.rata_rata));

    const kpiAvg = nilaiKpi.length ? nilaiKpi.reduce((s, v) => s + v, 0) / nilaiKpi.length : null;
    const kpiMin = nilaiKpi.length ? Math.min(...nilaiKpi) : null;
    const kpiMax = nilaiKpi.length ? Math.max(...nilaiKpi) : null;

    const sortState = this.tentorSort || { key: 'rata_rata', dir: 'desc' };
    const sortedAnak = anakList.slice().sort((a, b) => {
      let va, vb;
      if (sortState.key === 'nama') {
        va = (a.nama || '').toLowerCase();
        vb = (b.nama || '').toLowerCase();
        return sortState.dir === 'asc' ? va.localeCompare(vb, 'id') : vb.localeCompare(va, 'id');
      }
      if (sortState.key && sortState.key.startsWith('kuis:')) {
        const kId = sortState.key.slice(5);
        va = a.skor_per_kuis && a.skor_per_kuis[kId] != null ? a.skor_per_kuis[kId] : -1;
        vb = b.skor_per_kuis && b.skor_per_kuis[kId] != null ? b.skor_per_kuis[kId] : -1;
      } else {
        va = a.rata_rata_desimal != null ? a.rata_rata_desimal : (a.rata_rata || 0);
        vb = b.rata_rata_desimal != null ? b.rata_rata_desimal : (b.rata_rata || 0);
      }
      return sortState.dir === 'asc' ? va - vb : vb - va;
    });

    const sortArrow = key => {
      if (sortState.key !== key) return '<span style="opacity: 0.35; margin-left: 3px; font-size: 10px;">⇅</span>';
      return `<span style="color: #0F172A; margin-left: 3px; font-size: 10px;">${sortState.dir === 'asc' ? '▲' : '▼'}</span>`;
    };

    const metricStripHtml = `
      <div class="saas-metric-strip">
        <div class="saas-metric-cell">
          <div class="saas-metric-val">${this.fmtAngkaId(kpiAvg)}</div>
          <div class="saas-metric-lbl">Rata-rata</div>
        </div>
        <div class="saas-metric-cell">
          <div class="saas-metric-val">${this.fmtAngkaId(kpiMax)}</div>
          <div class="saas-metric-lbl">Tertinggi</div>
        </div>
        <div class="saas-metric-cell">
          <div class="saas-metric-val">${this.fmtAngkaId(kpiMin)}</div>
          <div class="saas-metric-lbl">Terendah</div>
        </div>
        <div class="saas-metric-cell">
          <div class="saas-metric-val">${anakList.length}</div>
          <div class="saas-metric-lbl">Siswa</div>
        </div>
      </div>`;

    const PAGE_SIZE = 5;
    const totalTes = daftarTes.length;
    const totalPages = Math.max(1, Math.ceil(totalTes / PAGE_SIZE));
    const curPage = Math.min(Math.max(0, this.tentorTestPage || 0), totalPages - 1);
    this.tentorTestPage = curPage;
    const startIdx = curPage * PAGE_SIZE;
    const visibleTes = daftarTes.slice(startIdx, startIdx + PAGE_SIZE);

    const tesFilterBar = (activeTes || totalTes > PAGE_SIZE) ? `
      <div class="saas-toolbar" style="justify-content: space-between;">
        <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:#64748B;font-weight:600;">
          ${activeTes
            ? `<span>Menampilkan: <strong style="color:#0F172A;">${this.esc(activeTes.judul)}</strong></span>
               <button type="button" class="saas-btn ghost" style="padding:3px 9px;font-size:11.5px;" onclick="Performa.pilihTesTentor(null)">Tampilkan semua</button>`
            : `<span>Evaluasi ${startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, totalTes)} dari ${totalTes}</span>`}
        </div>
        ${!activeTes && totalTes > PAGE_SIZE ? `
          <div style="display:inline-flex;align-items:center;gap:4px;">
            <button type="button" class="saas-btn ghost" onclick="Performa.prevTestPage()" ${curPage === 0 ? 'disabled style="padding:4px 8px;opacity:0.4;cursor:not-allowed;"' : 'style="padding:4px 8px;"'} title="5 tes sebelumnya" aria-label="Sebelumnya">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <span style="font-size:11.5px;font-weight:700;color:#475569;padding:0 4px;">${curPage + 1}/${totalPages}</span>
            <button type="button" class="saas-btn ghost" onclick="Performa.nextTestPage()" ${curPage >= totalPages - 1 ? 'disabled style="padding:4px 8px;opacity:0.4;cursor:not-allowed;"' : 'style="padding:4px 8px;"'} title="5 tes berikutnya" aria-label="Berikutnya">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
          </div>` : ''}
      </div>` : '';

    let tabelHtml = '';
    if (!sortedAnak.length) {
      tabelHtml = '<div style="padding: 36px; text-align: center; color: #94A3B8; font-size: 13px;">Belum ada siswa pada kelas ini.</div>';
    } else if (activeTes) {
      tabelHtml = `
        <div style="overflow-x: auto;">
          <table class="saas-table">
            <thead>
              <tr>
                <th style="width: 48px;">#</th>
                <th onclick="Performa.sortTabelTentor('nama')" style="cursor: pointer; user-select: none;">Siswa ${sortArrow('nama')}</th>
                <th onclick="Performa.sortTabelTentor('kuis:${this.esc(activeTes.kuis_id)}')" style="text-align: right; cursor: pointer; user-select: none;">Nilai ${sortArrow(`kuis:${activeTes.kuis_id}`)}</th>
              </tr>
            </thead>
            <tbody>
              ${sortedAnak.map((a, idx) => {
                const skor = a.skor_per_kuis ? a.skor_per_kuis[activeTes.kuis_id] : null;
                return `
                  <tr>
                    <td style="color: #64748B;">${idx + 1}</td>
                    <td>
                      <div class="saas-row-primary">${this.esc(a.nama)}</div>
                    </td>
                    <td style="text-align: right; font-size: 14.5px; font-weight: 800; color: ${skor == null ? '#94A3B8' : (skor >= 70 ? '#059669' : '#DC2626')};">${skor != null ? this.fmtAngkaId(skor) : '—'}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    } else {
      tabelHtml = `
        <div style="overflow-x: auto;">
          <table class="saas-table">
            <thead>
              <tr>
                <th style="width: 44px;">#</th>
                <th onclick="Performa.sortTabelTentor('nama')" style="min-width: 150px; cursor: pointer; user-select: none;">Siswa ${sortArrow('nama')}</th>
                ${visibleTes.map((t, idx) => `
                  <th onclick="Performa.sortTabelTentor('kuis:${this.esc(t.kuis_id)}')" title="${this.esc(t.judul)}" style="text-align: right; white-space: nowrap; cursor: pointer; user-select: none;">
                    T${startIdx + idx + 1}${sortArrow(`kuis:${t.kuis_id}`)}
                  </th>`).join('')}
                <th onclick="Performa.sortTabelTentor('rata_rata')" style="text-align: right; white-space: nowrap; color: #0F172A; cursor: pointer; user-select: none;">Rata-rata ${sortArrow('rata_rata')}</th>
              </tr>
            </thead>
            <tbody>
              ${sortedAnak.map((a, idx) => {
                const avgVal = a.rata_rata_desimal != null ? a.rata_rata_desimal : a.rata_rata;
                return `
                  <tr>
                    <td style="color: #64748B;">${idx + 1}</td>
                    <td><div class="saas-row-primary">${this.esc(a.nama)}</div></td>
                    ${visibleTes.map(t => {
                      const v = a.skor_per_kuis ? a.skor_per_kuis[t.kuis_id] : null;
                      return `<td style="text-align: right; font-weight: 600; color: ${v == null ? '#94A3B8' : (v >= 70 ? '#1E293B' : '#DC2626')};">${v != null ? this.fmtAngkaId(v) : '—'}</td>`;
                    }).join('')}
                    <td style="text-align: right; font-size: 14px; font-weight: 800; color: ${a.jumlah_tes ? (avgVal >= 70 ? '#059669' : '#DC2626') : '#94A3B8'};">${a.jumlah_tes ? this.fmtAngkaId(avgVal) : '—'}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    }

    const btnKembali = `
      <button type="button" class="perf-btn-back" onclick="Performa.loadDashboard()" title="Kembali">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
      </button>`;

    const activeTab = this.tentorDetailTab === 'materi' ? 'materi' : 'nilai';
    const metaInfo = [r.kelas_label, `${anakList.length} siswa`].filter(Boolean).join(' · ');

    const tabContentHtml = activeTab === 'nilai'
      ? `
        ${metricStripHtml}
        <div class="saas-surface">
          ${tesFilterBar}
          ${tabelHtml}
        </div>`
      : `
        ${metricStripHtml}
        <div style="display: flex; flex-direction: column; gap: 12px;">
          ${this.buildPenguasaanTopHtml(this.activeAccordionBabs, kpiAvg, false)}
          <div id="perf-bab-accordion-list" style="display: flex; flex-direction: column; gap: 10px;">
            ${this.renderAccordionCardsHtml()}
          </div>
        </div>`;

    page.innerHTML = `
      <div style="width: 100%; display: flex; flex-direction: column; gap: 14px;">
        <div class="hero-card" style="width: 100%; padding: 16px 22px; border-radius: 16px; background: #0F172A; border: 1px solid #1E293B; box-shadow: 0 10px 24px -6px rgba(15, 23, 42, 0.24);">
          <div class="hero-glow-1"></div>
          <div class="hero-circle-1"></div>
          <div style="position: relative; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
            <div style="display: flex; align-items: center; gap: 14px;">
              ${btnKembali}
              <div>
                <h1 style="font-size: 20px; font-weight: 800; color: #FFFFFF; margin: 0 0 3px; letter-spacing: -0.01em;">${this.esc(r.judul)}${activeTes ? ` · ${this.esc(activeTes.judul)}` : ''}</h1>
                <div style="font-size: 12px; color: #CBD5E1;">${this.esc(metaInfo)}</div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              ${this.renderKelasFilterSeg(r.opsi_kelas, r.kelas_aktif, true)}
              <div style="display: inline-flex; align-items: center; gap: 4px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); padding: 4px; border-radius: 10px;">
                <button type="button" onclick="Performa.pilihTabTentor('nilai')" style="padding: 6px 13px; border-radius: 7px; font-size: 12px; font-weight: 700; cursor: pointer; background: ${activeTab === 'nilai' ? '#3B82F6' : 'transparent'}; color: ${activeTab === 'nilai' ? '#FFFFFF' : '#CBD5E1'};">
                  Nilai
                </button>
                <button type="button" onclick="Performa.pilihTabTentor('materi')" style="padding: 6px 13px; border-radius: 7px; font-size: 12px; font-weight: 700; cursor: pointer; background: ${activeTab === 'materi' ? '#3B82F6' : 'transparent'}; color: ${activeTab === 'materi' ? '#FFFFFF' : '#CBD5E1'};">
                  Materi
                </button>
              </div>
            </div>
          </div>
        </div>

        ${tabContentHtml}
      </div>`;
  },

  renderDetail(r, kuisId = null) {
    const isTentor = r.mode === 'tentor';
    if (isTentor) {
      this.tentorDetailData = r;
      this.selectedKuisId = kuisId || null;
      this.tentorSort = { key: kuisId ? `kuis:${kuisId}` : 'rata_rata', dir: 'desc' };
      this.renderTentorDetailView();
      return;
    }

    const page = document.getElementById(`${this.currentRole}-page-performa`);
    this.lastDetail = r;
    this.activeAccordionBabs = this.buildGroupedBabs(r);

    const kartuAvg = this.detailKartu && this.detailKartu.rata_rata != null
      ? this.detailKartu.rata_rata
      : (this.activeAccordionBabs.length
          ? Math.round(this.activeAccordionBabs.reduce((s, b) => s + b.persen, 0) / this.activeAccordionBabs.length)
          : null);
    const subTxt = r.snbt
      ? 'Analisis hasil evaluasi dan penguasaan materi Persiapan SNBT.'
      : `Analisis hasil evaluasi dan penguasaan materi Semester ${r.semester || 1}.`;

    const btnKembali = `
      <button type="button" class="perf-btn-back" onclick="Performa.loadDashboard()" title="Kembali ke Grafik">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
      </button>`;

    const topSummaryHtml = this.buildPenguasaanTopHtml(this.activeAccordionBabs, kartuAvg, true);

    // POV MURID: Header navy solid + 2 Kartu Summary + Penguasaan Materi + Daftar Bab & Subbab
    page.innerHTML = `
      <div style="width: 100%; display: flex; flex-direction: column; gap: 14px;">
        <div class="hero-card perf-anim-enter" style="width: 100%; padding: 16px 22px; border-radius: 16px; background: #0F172A; border: 1px solid #1E293B; box-shadow: 0 10px 24px -6px rgba(15, 23, 42, 0.24);">
          <div class="hero-glow-1"></div>
          <div class="hero-circle-1"></div>
          <div style="position: relative; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
            <div style="display: flex; align-items: center; gap: 14px;">
              ${btnKembali}
              <div>
                <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.06em; color: #93C5FD; text-transform: uppercase;">DETAIL MATA PELAJARAN</div>
                <h1 style="font-size: 20px; font-weight: 800; color: #FFFFFF; margin: 2px 0 3px; letter-spacing: -0.01em;">${this.esc(r.judul)}</h1>
                <div style="font-size: 12px; color: #CBD5E1;">${this.esc(subTxt)}</div>
              </div>
            </div>
            <button type="button" onclick="Performa.downloadDetailPdf()" style="display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 10px; border: 1px solid #059669; background: #059669; color: #FFFFFF; font-size: 12.5px; font-weight: 700; cursor: pointer;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              <span>Unduh Rekap (PDF)</span>
            </button>
          </div>
        </div>

        ${topSummaryHtml}

        <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 14px; padding: 18px 20px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; gap: 8px;">
            <div style="font-size: 15px; font-weight: 800; color: #0F172A;">Daftar Bab dan Subbab</div>
            <div style="font-size: 12px; color: #64748B;">Klik bab untuk melihat subbab</div>
          </div>
          <div id="perf-bab-accordion-list" style="display: flex; flex-direction: column; gap: 10px;">
            ${this.renderAccordionCardsHtml()}
          </div>
        </div>
      </div>`;
  },

  // ============================================================================
  // EKSPOR & UNDUH GRAFIK NILAI + REKAPITULASI SISWA (US-22 - Iterasi 3)
  // ============================================================================
  async getChartImageUri(idx) {
    const chart = this.chartMap && this.chartMap[idx];
    if (chart && typeof chart.dataURI === 'function') {
      try {
        const res = await chart.dataURI({ scale: 2 });
        if (res && res.imgURI) return res.imgURI;
      } catch (e) {}
    }
    const svgEl = document.querySelector(`#${this.currentRole}-perf-apex-${idx} svg`);
    if (!svgEl) return null;
    try {
      const svgStr = new XMLSerializer().serializeToString(svgEl);
      const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = url;
      });
      const cv = document.createElement('canvas');
      cv.width = (img.width || 800) * 2;
      cv.height = (img.height || 240) * 2;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      return cv.toDataURL('image/png');
    } catch (e) {
      return null;
    }
  },

  async downloadChartPng(idx) {
    const d = this.data;
    const c = d && d.kartu && d.kartu[idx];
    if (!d || !c || !c.tes.length) return;
    const imgUri = await this.getChartImageUri(idx);
    if (!imgUri) {
      alert('Grafik belum siap diunduh. Silakan coba lagi.');
      return;
    }

    const chartImg = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = imgUri;
    });

    const W = Math.max(1000, chartImg.width);
    const headerH = 116;
    const footerH = 68;
    const pad = 28;
    const chartH = Math.round((chartImg.height / chartImg.width) * (W - pad * 2));
    const H = headerH + chartH + footerH + 24;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Header banner
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, W, headerH);

    ctx.fillStyle = '#93C5FD';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('LBB ARTHA BALIKPAPAN · REKAPITULASI GRAFIK NILAI SISWA', pad, 34);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${c.judul} — ${d.siswa.nama}`, pad, 70);

    const semLabel = d.snbt ? 'Persiapan SNBT' : `Semester ${d.semester || 1}`;
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 16px sans-serif';
    ctx.fillText(`${d.siswa.kelas}  •  ${semLabel}  •  ${c.tes.length} Evaluasi`, pad, 98);

    // Rata-rata badge at top right
    const avgTxt = `Rata-rata: ${c.rata_rata !== null ? Math.round(c.rata_rata) : '-'}`;
    ctx.fillStyle = '#10B981';
    ctx.fillRect(W - pad - 185, 34, 185, 48);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(avgTxt, W - pad - 165, 65);

    // Draw chart image
    ctx.drawImage(chartImg, pad, headerH + 14, W - pad * 2, chartH);

    // Footer summary
    const fy = headerH + chartH + 28;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, fy);
    ctx.lineTo(W - pad, fy);
    ctx.stroke();

    const ringkas = c.tes.map((t, n) => `${t.judul || 'Tes ' + (n + 1)}: ${Math.round(t.skor)}`).join('   |   ');
    ctx.fillStyle = '#334155';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(ringkas.slice(0, 125) + (ringkas.length > 125 ? ' ...' : ''), pad, fy + 26);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 13px sans-serif';
    ctx.fillText(`Diunduh pada ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, pad, fy + 50);

    const safeSlug = String(`${c.judul}_${d.siswa.nama}`).replace(/[^a-zA-Z0-9_-]+/g, '_');
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `Grafik_Nilai_${safeSlug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  },

  printHtmlDocument(htmlContent) {
    const oldFrame = document.getElementById('perf-print-iframe');
    if (oldFrame) oldFrame.remove();
    const iframe = document.createElement('iframe');
    iframe.id = 'perf-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(htmlContent);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } catch (e) {
        alert('Gagal membuka dialog cetak PDF. Pastikan browser mengizinkan pencetakan halaman.');
      }
    }, 350);
  },

  async downloadRekapPdf() {
    const d = this.data;
    if (!d || !d.kartu) return;
    const s = d.siswa || {};
    const semLabel = d.snbt ? 'Persiapan SNBT' : `Semester ${d.semester || 1}`;
    const tglCetak = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

    const chartImgs = await Promise.all(
      d.kartu.map((c, i) => (c.tes.length ? this.getChartImageUri(i) : Promise.resolve(null)))
    );

    const summaryRows = d.kartu.map(c => {
      const scores = c.tes.map(t => Math.round(t.skor));
      const maxS = scores.length ? Math.max(...scores) : '-';
      const minS = scores.length ? Math.min(...scores) : '-';
      const avgS = c.rata_rata !== null ? Math.round(c.rata_rata) : '-';
      const status = typeof avgS === 'number'
        ? (avgS >= 70 ? '<span class="pill ok">Tuntas (&ge;70)</span>' : '<span class="pill warn">Perlu Ditingkatkan</span>')
        : '<span class="pill muted">Belum Ada Tes</span>';
      return `
        <tr>
          <td><strong>${this.esc(c.judul)}</strong></td>
          <td class="c">${c.tes.length}</td>
          <td class="c">${minS}</td>
          <td class="c">${maxS}</td>
          <td class="c"><strong>${avgS}</strong></td>
          <td class="c">${status}</td>
        </tr>`;
    }).join('');

    const detailSections = d.kartu.map((c, i) => {
      const imgHtml = chartImgs[i]
        ? `<div class="chart-img-box"><img src="${chartImgs[i]}" alt="Grafik ${this.esc(c.judul)}" /></div>`
        : `<div class="empty-box">Belum ada data tes pada periode ini.</div>`;
      const rowsTes = c.tes.map((t, idxTes) => {
        const tgl = new Date(t.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
        const sk = Math.round(t.skor);
        return `
          <tr>
            <td class="c">${idxTes + 1}</td>
            <td>${this.esc(t.judul || `Evaluasi #${idxTes + 1}`)}</td>
            <td class="c">${tgl}</td>
            <td class="c"><strong>${sk}</strong></td>
            <td class="c">${sk >= 70 ? 'Tuntas' : 'Perlu Latihan'}</td>
          </tr>`;
      }).join('');
      return `
        <div class="subject-block">
          <div class="subject-head">
            <h3>${this.esc(c.judul)}</h3>
            <span>Rata-rata: <strong>${c.rata_rata !== null ? Math.round(c.rata_rata) : '-'}</strong> &bull; ${c.tes.length} Evaluasi</span>
          </div>
          ${imgHtml}
          ${c.tes.length ? `
            <table>
              <thead>
                <tr><th style="width:44px;">No</th><th>Judul Kuis / Tryout</th><th style="width:120px;">Tanggal</th><th style="width:72px;">Skor</th><th style="width:120px;">Keterangan</th></tr>
              </thead>
              <tbody>${rowsTes}</tbody>
            </table>` : ''}
        </div>`;
    }).join('');

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>Rekapitulasi Nilai &amp; Grafik Performa - ${this.esc(s.nama)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 0; padding: 24px 30px; font-size: 12px; line-height: 1.45; }
  .banner { background: #0F172A; color: #FFFFFF; padding: 18px 22px; border-radius: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; }
  .banner small { color: #93C5FD; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; display: block; margin-bottom: 4px; }
  .banner h1 { margin: 0; font-size: 19px; }
  .banner .meta { text-align: right; font-size: 11.5px; color: #E2E8F0; }
  h2 { font-size: 14px; margin: 16px 0 8px; color: #1E3A8A; border-bottom: 2px solid #E2E8F0; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; margin-bottom: 14px; }
  th, td { border: 1px solid #CBD5E1; padding: 6px 9px; text-align: left; }
  th { background: #F1F5F9; font-weight: 700; color: #1E293B; }
  td.c, th.c { text-align: center; }
  .pill { padding: 2px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 700; display: inline-block; }
  .pill.ok { background: #DCFCE7; color: #166534; }
  .pill.warn { background: #FEE2E2; color: #991B1B; }
  .pill.muted { background: #F1F5F9; color: #64748B; }
  .subject-block { border: 1px solid #CBD5E1; border-radius: 10px; padding: 14px 16px; margin-bottom: 16px; page-break-inside: avoid; }
  .subject-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  .subject-head h3 { margin: 0; font-size: 14px; color: #0F172A; }
  .subject-head span { font-size: 11.5px; color: #475569; }
  .chart-img-box img { width: 100%; max-height: 220px; object-fit: contain; display: block; border: 1px solid #E2E8F0; border-radius: 8px; padding: 6px; background: #FFFFFF; }
  .empty-box { padding: 14px; background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 8px; color: #64748B; text-align: center; }
  @media print {
    body { padding: 10px 14px; }
    .banner { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    th, .pill { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
  <div class="banner">
    <div>
      <small>LBB Artha Balikpapan · Laporan Perkembangan Belajar Siswa</small>
      <h1>${this.esc(s.nama)}</h1>
      <div style="font-size: 12px; color: #CBD5E1; margin-top: 2px;">${this.esc(s.kelas)} &bull; ${this.esc(semLabel)}</div>
    </div>
    <div class="meta">
      <div><strong>Rekapitulasi Grafik &amp; Nilai</strong></div>
      <div>Tanggal Cetak: ${tglCetak}</div>
    </div>
  </div>

  <h2>1. Ringkasan Nilai per Mata Pelajaran</h2>
  <table>
    <thead>
      <tr><th>Mata Pelajaran / Subtes</th><th class="c">Jumlah Tes</th><th class="c">Terendah</th><th class="c">Tertinggi</th><th class="c">Rata-rata</th><th class="c">Status (&ge;70)</th></tr>
    </thead>
    <tbody>${summaryRows}</tbody>
  </table>

  <h2>2. Grafik Tren Perkembangan Nilai &amp; Rincian Riwayat Evaluasi</h2>
  ${detailSections}
</body>
</html>`;

    this.printHtmlDocument(html);
  },

  downloadDetailPdf() {
    const r = this.lastDetail;
    const d = this.data;
    if (!r || !d) return;
    const s = d.siswa || {};
    const tglCetak = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    const mkRows = (arr) => arr.length
      ? arr.map((x, idx) => `<tr><td class="c">${idx + 1}</td><td>${this.esc(x.nama)}${x.bab ? ` <small style="color:#64748B">(${this.esc(x.bab)})</small>` : ''}</td><td class="c">${x.benar}/${x.total}</td><td class="c"><strong>${x.persen}%</strong></td></tr>`).join('')
      : '<tr><td colspan="4" class="c" style="color:#64748B;">Tidak ada materi pada kategori ini.</td></tr>';

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>Rekap Diagnostik ${this.esc(r.judul)} - ${this.esc(s.nama)}</title>
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 0; padding: 24px 30px; font-size: 12px; }
  .banner { background: #0F172A; color: #FFFFFF; padding: 16px 20px; border-radius: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; }
  .banner small { color: #93C5FD; font-weight: 700; display: block; margin-bottom: 4px; text-transform: uppercase; }
  .banner h1 { margin: 0; font-size: 18px; }
  h2 { font-size: 13.5px; margin: 14px 0 6px; color: #1E3A8A; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  th, td { border: 1px solid #CBD5E1; padding: 6px 9px; text-align: left; }
  th { background: #F1F5F9; font-weight: 700; }
  td.c, th.c { text-align: center; }
  @media print { .banner, th { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style>
</head>
<body>
  <div class="banner">
    <div>
      <small>LBB Artha Balikpapan · Rekapitulasi Diagnostik Penguasaan Materi</small>
      <h1>${this.esc(r.judul)} — ${this.esc(s.nama)}</h1>
      <div style="font-size:12px; color:#CBD5E1;">${this.esc(s.kelas)}</div>
    </div>
    <div style="text-align:right; font-size:11.5px;">Tanggal Cetak: ${tglCetak}</div>
  </div>
  <h2>A. Materi Perlu Ditingkatkan (&lt; 70%)</h2>
  <table><thead><tr><th class="c" style="width:40px;">No</th><th>Bab / Sub-bab</th><th class="c" style="width:90px;">Benar/Total</th><th class="c" style="width:80px;">Capaian</th></tr></thead><tbody>${mkRows(r.lemah || [])}</tbody></table>
  <h2>B. Materi Sudah Dikuasai (&ge; 70%)</h2>
  <table><thead><tr><th class="c" style="width:40px;">No</th><th>Bab / Sub-bab</th><th class="c" style="width:90px;">Benar/Total</th><th class="c" style="width:80px;">Capaian</th></tr></thead><tbody>${mkRows(r.baik || [])}</tbody></table>
</body>
</html>`;
    this.printHtmlDocument(html);
  },

  // ============================================================================
  // PLACEHOLDER LAMA (Iterasi 2) - tidak lagi dipakai oleh init()
  // ============================================================================
  async initPlaceholderIterasi2(role = 'siswa') {
    this.currentRole = role;
    const page = document.getElementById(`${role}-page-performa`);
    if (!page) return;

    page.innerHTML = `
      <div style="max-width: 800px; margin: 40px auto; padding: 60px 24px; text-align: center; background: #ffffff; border-radius: 18px; border: 1.5px dashed #cbd5e1;">
        <div style="width: 56px; height: 56px; border-radius: 14px; background: #f1f5f9; color: #64748b; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 16px;">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
        </div>
        <h2 style="font-size: 19px; font-weight: 800; color: #0f172a; margin: 0 0 6px 0;">Modul Performance</h2>
        <p style="font-size: 13.5px; color: #64748b; max-width: 480px; margin: 0 auto; line-height: 1.5;">
          Fitur analitik grafik perkembangan nilai siswa dan diagnostik pemetaan penguasaan materi per bab dijadwalkan untuk dikembangkan pada Iterasi 3.
        </p>
      </div>
    `;
  },

  // ============================================================================
  // PERFORMA SISWA
  // ============================================================================
  async loadSiswaData() {
    const token = Auth.getToken();
    const page = document.getElementById('siswa-page-performa');
    if (!page) return;

    try {
      const res = await Api.getPerformaSiswa(token);
      this.renderSiswaView(res.data);
    } catch (e) {
      page.innerHTML = `
        <div class="empty-state" style="padding: 60px 20px; background: #fff; border-radius: 16px;">
          <p style="color: #DC2626;">Gagal memuat analitik performa: ${e.message}</p>
        </div>
      `;
    }
  },

  renderSiswaView(data) {
    const page = document.getElementById('siswa-page-performa');
    if (!page) return;

    const r = data.ringkasan || {};
    const tren = data.tren || [];
    const perBab = data.per_bab || [];
    const fokus = data.fokus_belajar || [];
    const esc = (txt) => (txt || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // Buat SVG grafik tren skor
    let chartSvg = '';
    if (tren.length > 0) {
      const W = 700;
      const H = 180;
      const padX = 40;
      const padY = 24;
      const pts = tren.map((t, i) => {
        const x = padX + (i / Math.max(1, tren.length - 1)) * (W - 2 * padX);
        const y = H - padY - (t.skor / 100) * (H - 2 * padY);
        return { x, y, skor: t.skor, judul: t.judul, att: t.attempt };
      });

      const polyPoints = pts.map(p => `${p.x},${p.y}`).join(' ');
      const areaPoints = `${pts[0].x},${H - padY} ` + polyPoints + ` ${pts[pts.length - 1].x},${H - padY}`;

      chartSvg = `
        <svg viewBox="0 0 ${W} ${H}" style="width: 100%; height: 180px; overflow: visible;">
          <defs>
            <linearGradient id="gradScore" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#3B82F6" stop-opacity="0.35"/>
              <stop offset="100%" stop-color="#3B82F6" stop-opacity="0.0"/>
            </linearGradient>
          </defs>
          <!-- Grid Lines -->
          <line x1="${padX}" y1="${padY}" x2="${W - padX}" y2="${padY}" stroke="#E2E8F0" stroke-dasharray="4"/>
          <text x="${padX - 8}" y="${padY + 4}" font-size="10" fill="#94A3B8" text-anchor="end">100</text>
          <line x1="${padX}" y1="${H / 2}" x2="${W - padX}" y2="${H / 2}" stroke="#E2E8F0" stroke-dasharray="4"/>
          <text x="${padX - 8}" y="${H / 2 + 4}" font-size="10" fill="#94A3B8" text-anchor="end">50</text>
          <line x1="${padX}" y1="${H - padY}" x2="${W - padX}" y2="${H - padY}" stroke="#E2E8F0"/>
          <text x="${padX - 8}" y="${H - padY + 4}" font-size="10" fill="#94A3B8" text-anchor="end">0</text>

          <!-- Gradient Area -->
          <polygon points="${areaPoints}" fill="url(#gradScore)"/>
          <!-- Line -->
          <polyline points="${polyPoints}" fill="none" stroke="#2563EB" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
          <!-- Dots -->
          ${pts.map(p => `
            <circle cx="${p.x}" cy="${p.y}" r="5" fill="#FFFFFF" stroke="#2563EB" stroke-width="3"/>
            <text x="${p.x}" y="${p.y - 10}" font-size="11" font-weight="800" fill="#1E40AF" text-anchor="middle">${p.skor}</text>
          `).join('')}
        </svg>
      `;
    }

    page.innerHTML = `
      <div style="max-width: 1200px; margin: 0 auto; padding-bottom: 60px;">
        <div style="margin-bottom: 24px;">
          <h1 style="font-size: 26px; font-weight: 800; color: #0F172A; letter-spacing: -0.025em;">Statistik &amp; Performa Belajar</h1>
          <p style="font-size: 14px; color: #64748B; margin-top: 4px;">Pantau kemajuan pemahaman konsep materi dan riwayat nilai latihan soal Anda.</p>
        </div>

        <!-- 4 Metric Cards -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 24px;">
          <div class="i2-card">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B;">Total Pengerjaan</div>
            <div style="font-size: 32px; font-weight: 800; color: #0F172A; margin-top: 6px;">${r.total_pengerjaan || 0} <span style="font-size: 14px; font-weight: 600; color: #64748B;">Kali</span></div>
            <div style="font-size: 12px; color: #2563EB; margin-top: 4px;">${r.kuis_dikerjakan || 0} paket kuis tuntas</div>
          </div>
          <div class="i2-card">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B;">Rata-rata Nilai</div>
            <div style="font-size: 32px; font-weight: 800; color: #2563EB; margin-top: 6px;">${r.rata_rata !== null ? r.rata_rata : '-'} <span style="font-size: 14px; font-weight: 600; color: #64748B;">/ 100</span></div>
            <div style="font-size: 12px; color: #059669; margin-top: 4px;">Seluruh pengerjaan</div>
          </div>
          <div class="i2-card">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B;">Skor Tertinggi</div>
            <div style="font-size: 32px; font-weight: 800; color: #059669; margin-top: 6px;">${r.tertinggi !== null ? r.tertinggi : '-'} <span style="font-size: 14px; font-weight: 600; color: #64748B;">/ 100</span></div>
            <div style="font-size: 12px; color: #64748B; margin-top: 4px;">Pencapaian terbaik</div>
          </div>
          <div class="i2-card">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B;">Skor Terakhir</div>
            <div style="font-size: 32px; font-weight: 800; color: #7C3AED; margin-top: 6px;">${r.terakhir !== null ? r.terakhir : '-'} <span style="font-size: 14px; font-weight: 600; color: #64748B;">/ 100</span></div>
            <div style="font-size: 12px; color: #64748B; margin-top: 4px;">Evaluasi terbaru</div>
          </div>
        </div>

        <!-- Baris Grafik Tren & Rekomendasi Fokus Belajar -->
        <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 20px; margin-bottom: 24px;">
          <!-- Grafik Tren Skor -->
          <div class="i2-card">
            <h3 style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 12px;">Grafik Peningkatan Skor Belajar</h3>
            ${tren.length === 0 ? `
              <div style="padding: 40px 10px; text-align: center; color: #64748B; font-size: 13px;">
                Belum ada data evaluasi. Kerjakan kuis pada menu Soal untuk melihat grafik tren.
              </div>
            ` : `
              ${chartSvg}
              <div style="margin-top: 10px; font-size: 12px; color: #64748B; text-align: center;">
                Perjalanan skor pengerjaan demi pengerjaan (kronologis)
              </div>
            `}
          </div>

          <!-- Rekomendasi Bab yang Perlu Diperdalam -->
          <div class="i2-card">
            <h3 style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 12px;">Fokus Belajar Anda</h3>
            ${fokus.length === 0 ? `
              <div style="padding: 30px 10px; text-align: center; color: #059669; font-size: 13px;">
                <strong>Hebat!</strong> Seluruh bab materi yang telah diuji memiliki tingkat pemahaman &ge; 70%.
              </div>
            ` : `
              <div style="font-size: 12.5px; color: #64748B; margin-bottom: 14px;">Bab yang paling disarankan untuk membaca ulang modul materinya:</div>
              <div style="display: flex; flex-direction: column; gap: 10px;">
                ${fokus.map(f => `
                  <div style="background: #FEF2F2; padding: 10px 12px; border-radius: 10px; border: 1px solid #FECACA;">
                    <div style="font-size: 13px; font-weight: 700; color: #991B1B;">${esc(f.bab_judul)}</div>
                    <div style="font-size: 11.5px; color: #7F1D1D; margin-top: 2px;">
                      Penguasaan: <strong>${f.persen}%</strong> (${f.benar}/${f.total} benar)
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- Penguasaan per Bab Materi -->
        <div class="i2-card" style="margin-bottom: 24px;">
          <h3 style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 16px;">Tingkat Penguasaan Konsep per Bab</h3>
          ${perBab.length === 0 ? `
            <div style="padding: 20px 0; color: #64748B; font-size: 13px;">Belum ada butir soal yang dijawab.</div>
          ` : `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px;">
              ${perBab.map(b => `
                <div style="background: #F8FAFC; padding: 14px 16px; border-radius: 12px; border: 1px solid #E2E8F0;">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span class="i2-badge i2-badge-blue" style="font-size: 10px;">${esc(b.mapel)}</span>
                    <span style="font-size: 13px; font-weight: 800; color: ${b.persen >= 75 ? '#059669' : (b.persen >= 50 ? '#2563EB' : '#DC2626')};">${b.persen}%</span>
                  </div>
                  <div style="font-size: 13.5px; font-weight: 700; color: #1E293B; margin-top: 8px;">${esc(b.bab_judul)}</div>
                  <div class="mastery-progress-bar">
                    <div class="mastery-progress-fill" style="width: ${b.persen}%; background: ${b.persen >= 75 ? '#10B981' : (b.persen >= 50 ? '#3B82F6' : '#EF4444')};"></div>
                  </div>
                  <div style="font-size: 11px; color: #64748B; margin-top: 6px;">${b.benar} dari ${b.total} soal terjawab benar</div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <!-- Tabel Riwayat Semua Pengerjaan -->
        <div class="i2-card">
          <h3 style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 16px;">Riwayat Lengkap Pengerjaan Ujian</h3>
          ${tren.length === 0 ? `
            <div style="padding: 20px 0; color: #64748B; font-size: 13px;">Belum ada riwayat pengerjaan.</div>
          ` : `
            <div style="overflow-x: auto;">
              <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 13px;">
                <thead>
                  <tr style="border-bottom: 2px solid #E2E8F0; color: #64748B; font-size: 11.5px; text-transform: uppercase;">
                    <th style="padding: 10px;">Tanggal</th>
                    <th style="padding: 10px;">Paket Kuis</th>
                    <th style="padding: 10px;">Mapel</th>
                    <th style="padding: 10px; text-align: center;">Percobaan</th>
                    <th style="padding: 10px; text-align: center;">Skor Akhir</th>
                    <th style="padding: 10px; text-align: right;">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${tren.slice().reverse().map(t => `
                    <tr style="border-bottom: 1px solid #F1F5F9;">
                      <td style="padding: 12px 10px; color: #64748B;">${new Date(t.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td style="padding: 12px 10px; font-weight: 700; color: #0F172A;">${esc(t.judul)}</td>
                      <td style="padding: 12px 10px;"><span class="i2-badge i2-badge-blue">${esc(t.mapel)}</span></td>
                      <td style="padding: 12px 10px; text-align: center;"><span class="i2-badge i2-badge-slate">#${t.attempt}</span></td>
                      <td style="padding: 12px 10px; text-align: center; font-weight: 800; font-size: 14px; color: ${t.skor >= 75 ? '#059669' : (t.skor >= 50 ? '#2563EB' : '#DC2626')};">${t.skor}</td>
                      <td style="padding: 12px 10px; text-align: right;">
                        <button type="button" class="btn-mini primary" onclick="Nav.goTo('siswa', 'soal'); setTimeout(() => SoalSiswa.openReview(${t.pengerjaan_id}), 100);">
                          Buka Pembahasan
                        </button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  },

  // ============================================================================
  // PERFORMA TENTOR
  // ============================================================================
  async loadTentorData() {
    const token = Auth.getToken();
    const page = document.getElementById('tentor-page-performa');
    if (!page) return;

    try {
      const res = await Api.getPerformaTentor(token);
      this.renderTentorView(res.data);
    } catch (e) {
      page.innerHTML = `
        <div class="empty-state" style="padding: 60px 20px; background: #fff; border-radius: 16px;">
          <p style="color: #DC2626;">Gagal memuat analitik tentor: ${e.message}</p>
        </div>
      `;
    }
  },

  renderTentorView(data) {
    const page = document.getElementById('tentor-page-performa');
    if (!page) return;

    const r = data.ringkasan || {};
    const kuisList = data.kuis || [];
    const tersulit = data.soal_tersulit || [];
    const esc = (txt) => (txt || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    page.innerHTML = `
      <div style="max-width: 1200px; margin: 0 auto; padding-bottom: 60px;">
        <div style="margin-bottom: 24px;">
          <h1 style="font-size: 26px; font-weight: 800; color: #0F172A; letter-spacing: -0.025em;">Analitik Evaluasi &amp; Nilai Siswa</h1>
          <p style="font-size: 14px; color: #64748B; margin-top: 4px;">Pantau hasil ujian per kelas, rekapan pengerjaan tiap siswa, serta identifikasi butir soal tersulit.</p>
        </div>

        <!-- Metric Cards Tentor -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 24px;">
          <div class="i2-card">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B;">Total Paket Kuis</div>
            <div style="font-size: 32px; font-weight: 800; color: #0F172A; margin-top: 6px;">${r.total_kuis || 0}</div>
            <div style="font-size: 12px; color: #059669; margin-top: 4px;">${r.kuis_aktif || 0} sesi aktif</div>
          </div>
          <div class="i2-card">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B;">Total Pengerjaan Siswa</div>
            <div style="font-size: 32px; font-weight: 800; color: #2563EB; margin-top: 6px;">${r.total_pengerjaan || 0} <span style="font-size: 14px; font-weight: 600; color: #64748B;">Kali</span></div>
            <div style="font-size: 12px; color: #64748B; margin-top: 4px;">Termasuk pengerjaan ulang</div>
          </div>
          <div class="i2-card">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B;">Rata-rata Skor Keseluruhan</div>
            <div style="font-size: 32px; font-weight: 800; color: #059669; margin-top: 6px;">${r.rata_rata !== null ? r.rata_rata : '-'} <span style="font-size: 14px; font-weight: 600; color: #64748B;">/ 100</span></div>
            <div style="font-size: 12px; color: #64748B; margin-top: 4px;">Seluruh kelas binaan</div>
          </div>
          <div class="i2-card">
            <div style="font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748B;">Bank Soal Tersedia</div>
            <div style="font-size: 32px; font-weight: 800; color: #7C3AED; margin-top: 6px;">${r.bank_soal || 0}</div>
            <div style="font-size: 12px; color: #64748B; margin-top: 4px;">Butir soal terdaftar</div>
          </div>
        </div>

        <!-- 5 Soal Paling Sering Salah (Tersulit) -->
        <div class="i2-card" style="margin-bottom: 24px;">
          <h3 style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 8px;">Top Butir Soal Tersulit (Paling Sering Salah)</h3>
          <p style="font-size: 13px; color: #64748B; margin-bottom: 16px;">Gunakan informasi ini untuk mengulang penjelasan materi pada sesi bimbingan tatap muka berikutnya.</p>
          ${tersulit.length === 0 ? `
            <div style="padding: 20px 0; color: #64748B; font-size: 13px;">Belum cukup data jawaban siswa untuk dianalisis.</div>
          ` : `
            <div style="display: flex; flex-direction: column; gap: 10px;">
              ${tersulit.map((s, idx) => `
                <div style="background: #F8FAFC; padding: 12px 16px; border-radius: 12px; border: 1px solid #E2E8F0; display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;">
                  <div style="flex: 1; min-width: 240px;">
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                      <span class="i2-badge i2-badge-red" style="font-size: 10.5px;">Peringkat #${idx + 1} Tersulit</span>
                      <span class="i2-badge i2-badge-blue" style="font-size: 10.5px;">${esc(s.mapel)}</span>
                      <span style="font-size: 11.5px; color: #64748B;">${esc(s.bab_judul)}</span>
                    </div>
                    <div style="font-size: 13.5px; font-weight: 600; color: #0F172A;">${esc(s.teks)}</div>
                  </div>
                  <div style="text-align: right; min-width: 140px;">
                    <div style="font-size: 20px; font-weight: 800; color: #DC2626;">${s.persen_benar}% <span style="font-size: 11px; font-weight: 600; color: #64748B;">Benar</span></div>
                    <div style="font-size: 11px; color: #64748B;">Dari total ${s.dijawab} jawaban siswa</div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <!-- Rekapan Hasil Siswa per Kuis -->
        <div class="i2-card">
          <h3 style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 16px;">Rekapitulasi Nilai Siswa per Paket Kuis</h3>
          ${kuisList.length === 0 ? `
            <div style="padding: 20px 0; color: #64748B; font-size: 13px;">Belum ada paket kuis yang dikerjakan siswa.</div>
          ` : `
            <div style="display: flex; flex-direction: column; gap: 16px;">
              ${kuisList.map(k => `
                <div style="border: 1px solid #E2E8F0; border-radius: 14px; overflow: hidden;">
                  <div style="background: #F8FAFC; padding: 14px 18px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                    <div>
                      <div style="display: flex; align-items: center; gap: 8px;">
                        <span class="i2-badge i2-badge-blue">${esc(k.tipe)}</span>
                        <span style="font-size: 16px; font-weight: 800; color: #0F172A;">${esc(k.judul)}</span>
                        ${k.kelas ? `<span class="i2-badge i2-badge-slate">${esc(k.kelas)}</span>` : ''}
                      </div>
                      <div style="font-size: 12px; color: #64748B; margin-top: 4px;">
                        ${k.peserta_count} Peserta · ${k.pengerjaan_count} Pengerjaan · Durasi: ${k.durasi_menit || '-'}m
                      </div>
                    </div>
                    <div style="display: flex; gap: 16px; align-items: center;">
                      <div style="text-align: right;">
                        <div style="font-size: 11px; color: #64748B;">Rata-rata:</div>
                        <div style="font-size: 18px; font-weight: 800; color: #2563EB;">${k.rata_rata !== null ? k.rata_rata : '-'}</div>
                      </div>
                      <div style="text-align: right;">
                        <div style="font-size: 11px; color: #64748B;">Tertinggi:</div>
                        <div style="font-size: 18px; font-weight: 800; color: #059669;">${k.tertinggi !== null ? k.tertinggi : '-'}</div>
                      </div>
                    </div>
                  </div>

                  <!-- Tabel Peserta Kuis -->
                  ${k.peserta.length === 0 ? `
                    <div style="padding: 16px 20px; font-size: 13px; color: #64748B;">Belum ada siswa yang mengerjakan kuis ini.</div>
                  ` : `
                    <div style="padding: 12px 18px;">
                      <table style="width: 100%; border-collapse: collapse; font-size: 12.5px;">
                        <thead>
                          <tr style="border-bottom: 1px solid #E2E8F0; color: #64748B; text-align: left;">
                            <th style="padding: 8px 4px;">Nama Siswa</th>
                            <th style="padding: 8px 4px;">Kelas</th>
                            <th style="padding: 8px 4px; text-align: center;">Jumlah Percobaan</th>
                            <th style="padding: 8px 4px; text-align: center;">Nilai Terbaik</th>
                            <th style="padding: 8px 4px; text-align: center;">Nilai Terakhir</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${k.peserta.map(p => `
                            <tr style="border-bottom: 1px solid #F1F5F9;">
                              <td style="padding: 10px 4px; font-weight: 700; color: #0F172A;">${esc(p.nama)}</td>
                              <td style="padding: 10px 4px; color: #64748B;">${esc(p.kelas || '-')}</td>
                              <td style="padding: 10px 4px; text-align: center;">
                                <span class="i2-badge i2-badge-slate">${p.percobaan}x</span>
                              </td>
                              <td style="padding: 10px 4px; text-align: center; font-weight: 800; color: #059669;">${p.terbaik}</td>
                              <td style="padding: 10px 4px; text-align: center; font-weight: 700; color: #2563EB;">${p.terakhir}</td>
                            </tr>
                          `).join('')}
                        </tbody>
                      </table>
                    </div>
                  `}
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
  }
};

if (typeof window !== 'undefined') {
  window.Performa = Performa;
}
