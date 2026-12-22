// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - PEMBACA PDF (US-07)
// Pembaca di aplikasi menampilkan BERKAS PDF YANG SAMA dengan "tab baru" dan "unduh"
// (/api/modul/:id/file), sehingga isi, halaman, header, & watermark selalu identik.
// ==============================================================================

const PdfViewer = {
  currentModul: null,

  openById(id) {
    const modul = (typeof Katalog !== 'undefined' && Katalog.registry[id]) || null;
    if (modul) this.open(modul);
  },

  open(modul) {
    if (!modul) return;
    this.currentModul = modul;

    const modal = document.getElementById('pdf-viewer-modal');
    if (!modal) return;

    const titleEl = document.getElementById('pdf-viewer-title');
    const subtitleEl = document.getElementById('pdf-viewer-subtitle');
    const badgeEl = document.getElementById('pdf-viewer-badge');
    const frame = document.getElementById('pdf-viewer-frame');
    const openNativeBtn = document.getElementById('btn-open-native-pdf');
    const url = `/api/modul/${encodeURIComponent(modul.id)}/file`;

    if (titleEl) titleEl.textContent = modul.nama_asli || modul.subbab || 'Modul Materi';
    if (subtitleEl) subtitleEl.textContent = `${modul.jenjang} · ${modul.mapel} · ${modul.bab} · ${modul.subbab}`;
    if (badgeEl) {
      badgeEl.textContent = modul.mapel;
      badgeEl.className = `mapel-pill ${Dashboard.getBadgeClass ? Dashboard.getBadgeClass(modul.mapel) : 'badge-matematika'}`;
    }
    if (openNativeBtn) openNativeBtn.href = url;
    if (frame) frame.src = url;

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  },

  close() {
    const modal = document.getElementById('pdf-viewer-modal');
    const frame = document.getElementById('pdf-viewer-frame');
    if (modal) modal.style.display = 'none';
    if (frame) frame.src = 'about:blank';
    document.body.style.overflow = '';
  },

  downloadCurrent() {
    if (!this.currentModul) return;
    Unduhan.downloadModul(this.currentModul);
  }
};

if (typeof window !== "undefined") {
  window.PdfViewer = PdfViewer;
}
