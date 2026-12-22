// ==============================================================================
// LMS BIMBEL ARTHA BALIKPAPAN - KATALOG POHON MATERI (Siswa & Pratinjau Tentor)
// Tampilan ringkas: Mata Pelajaran -> Bab (dropdown) -> Sub-bab -> berkas PDF
// ==============================================================================

const Katalog = {
  registry: {},
  openKeys: new Set(),

  esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },

  toggle(btn, key) {
    const box = btn.closest('.acc-bab');
    if (!box) return;
    const open = box.classList.toggle('open');
    if (open) this.openKeys.add(key); else this.openKeys.delete(key);
  },

  // Hitung total modul pada struktur
  countModul(mapels) {
    let n = 0;
    (mapels || []).forEach(m => (m.bab || []).forEach(b => (b.subbab || []).forEach(sb => { n += (sb.modul || []).length; })));
    return n;
  },

  // Render pohon materi untuk siswa. Hanya bab/sub-bab yang berisi berkas yang ditampilkan.
  render(container, mapels, { mapelFilter = 'Semua', query = '' } = {}) {
    if (!container) return 0;
    const q = (query || '').trim().toLowerCase();
    this.registry = {};
    let total = 0;
    let html = '';

    (mapels || []).forEach(m => {
      if (mapelFilter !== 'Semua' && m.nama !== mapelFilter) return;

      let babHtml = '';
      (m.bab || []).forEach(b => {
        let subHtml = '';
        let babHit = false;
        (b.subbab || []).forEach(sb => {
          const files = (sb.modul || []).filter(mod => {
            if (!q) return true;
            return [m.nama, b.judul, sb.judul, mod.nama_asli].some(t => (t || '').toLowerCase().includes(q));
          });
          if (files.length === 0) return;
          babHit = true;
          total += files.length;
          subHtml += `
            <div class="acc-sub">
              <div class="acc-sub-title">${this.esc(sb.judul)}</div>
              ${files.map(mod => {
                this.registry[mod.id] = mod;
                const tipe = (mod.tipe || (String(mod.nama_asli || '').toLowerCase().match(/\.(mp4|webm|mov|mkv)$/) ? 'VIDEO' : (String(mod.nama_asli || '').toLowerCase().match(/\.(doc|docx)$/) ? 'WORD' : (String(mod.nama_asli || '').toLowerCase().match(/\.(ppt|pptx)$/) ? 'PPT' : 'PDF')))).toUpperCase();
                const tagColors = { PDF: 'background:#FEE2E2;color:#DC2626;', WORD: 'background:#DBEAFE;color:#1D4ED8;', VIDEO: 'background:#F3E8FF;color:#7C3AED;', PPT: 'background:#FFEDD5;color:#C2410C;' };
                const primaryBtn = tipe === 'PDF'
                  ? `<button type="button" class="btn-mini primary" onclick="PdfViewer.openById('${this.esc(mod.id)}')">Buka</button>`
                  : (tipe === 'VIDEO'
                      ? `<button type="button" class="btn-mini primary" onclick="window.open('${Api.getFileUrl(mod.id)}', '_blank')">Putar</button>`
                      : '');
                return `
                <div class="acc-file">
                  <span class="acc-file-tag" style="${tagColors[tipe] || ''}">${tipe}</span>
                  <div style="flex: 1; min-width: 0;">
                    <div class="acc-file-name" title="${this.esc(mod.nama_asli)}">${this.esc(mod.nama_asli)}</div>
                    ${mod.deskripsi ? `<div style="font-size: 11.5px; color: #64748B; margin-top: 2px;">${this.esc(mod.deskripsi)}</div>` : ''}
                  </div>
                  <div class="acc-file-actions">
                    ${primaryBtn}
                    <button type="button" class="btn-mini" onclick="Unduhan.downloadById('${this.esc(mod.id)}')">Unduh</button>
                  </div>
                </div>`;
              }).join('')}
            </div>`;
        });
        if (!babHit) return;
        const key = `s-${m.nama}-${b.id}`;
        const open = q || this.openKeys.has(key);
        babHtml += `
          <div class="acc-bab ${open ? 'open' : ''}">
            <button type="button" class="acc-bab-head" onclick="Katalog.toggle(this, '${this.esc(key)}')">
              <svg class="acc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"/></svg>
              <span class="acc-bab-title">${this.esc(b.judul)}</span>
            </button>
            <div class="acc-bab-body">${subHtml}</div>
          </div>`;
      });

      if (!babHtml) return;
      const badge = (typeof Dashboard !== 'undefined' && Dashboard.getBadgeClass) ? Dashboard.getBadgeClass(m.nama) : 'badge-matematika';
      html += `
        <section class="mapel-group">
          <div class="mapel-group-head"><span class="mapel-pill ${badge}">${this.esc(m.nama)}</span></div>
          ${babHtml}
        </section>`;
    });

    container.innerHTML = html;
    return total;
  }
};

if (typeof window !== "undefined") {
  window.Katalog = Katalog;
}
