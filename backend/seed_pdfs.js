// ==============================================================================
// SEED PDF GENERATOR (backend/seed_pdfs.js)
// Menghasilkan berkas PDF fisik resmi ber-Header & Watermark Bimbel Artha
// untuk seluruh modul pada basis data
// ==============================================================================

const fs = require('fs');
const path = require('path');
const { generateFullModulPdf } = require('./services/pdfService');

const STORAGE_DIR = path.join(__dirname, 'storage', 'moduls');
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

const DB_PATH = path.join(__dirname, 'database', 'db.json');
const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8').replace(/^\uFEFF/, ''));

async function seedAllPdfs() {
  console.log(`Generating official stamped PDFs for ${db.modul.length} modules...`);
  let count = 0;

  for (const m of db.modul) {
    const fileName = m.nama_hash || `modul_${m.id}.pdf`;
    m.nama_hash = fileName;
    const filePath = path.join(STORAGE_DIR, fileName);

    const result = await generateFullModulPdf(m);
    fs.writeFileSync(filePath, result.buffer);

    m.halaman = result.pageCount;
    m.ukuran_byte = result.buffer.length;
    m.ukuran = (result.buffer.length / 1024).toFixed(1).replace('.', ',') + ' KB';
    m.file_path = `/storage/moduls/${fileName}`;
    count++;
    console.log(`[${count}/${db.modul.length}] Generated ${fileName} (${result.pageCount} pages, ${m.ukuran})`);
  }

  // Simpan kembali db.json yang diperbarui
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  console.log(`\nBerhasil membuat & menyelaraskan ${count} berkas PDF resmi ber-Watermark di ${STORAGE_DIR}`);
}

seedAllPdfs().catch(err => {
  console.error('Gagal membuat seed PDF:', err);
  process.exit(1);
});
