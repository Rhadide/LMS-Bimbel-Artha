// ==============================================================================
// PDF SERVICE (backend/services/pdfService.js)
// Layanan penambahan Header, Watermark "BIMBEL ARTHA BALIKPAPAN",
// serta pembuatan dokumen modul ajar berkualitas tinggi
// ==============================================================================

const { PDFDocument, rgb, degrees, StandardFonts } = require('pdf-lib');

// Formula kurikulum berdasarkan rumpun mata pelajaran
function getFormulaByMapel(mapel) {
  const m = (mapel || '').toLowerCase();
  if (m.includes('matematika')) {
    return {
      title: 'Formula & Konsep Kunci Matematika',
      formula1: '(f o g)(x) = f(g(x))   |   f(x) = y <=> f^-1(y) = x',
      formula2: 'lim [f(x) / g(x)] = f\'(a) / g\'(a)   |   f\'(x) = lim [f(x+h) - f(x)] / h',
      catatan: '*Perhatikan batasan syarat nilai domain dan konsistensi aljabar pada operasi hitung.'
    };
  }
  if (m.includes('fisika')) {
    return {
      title: 'Formula & Konsep Kunci Fisika',
      formula1: 'v_t = v_0 + a.t   |   s = v_0.t + 1/2 a.t^2   |   v_t^2 = v_0^2 + 2a.s',
      formula2: 'Sigma F = m . a   |   W = Delta Ek = 1/2 m(v_t^2 - v_0^2)',
      catatan: '*Gunakan sistem satuan internasional (SI) dan tentukan arah vektor acuan secara konsisten.'
    };
  }
  if (m.includes('kimia')) {
    return {
      title: 'Formula & Konsep Kunci Kimia',
      formula1: 'n = m / Mr   |   M = n / V   |   P.V = n.R.T (Hukum Gas Ideal)',
      formula2: 'pH = -log[H+]   |   pOH = -log[OH-]   |   pH + pOH = 14',
      catatan: '*Perhatikan koefisien reaksi setara dan wujud zat (s, l, aq, g) saat perhitungan stoikiometri.'
    };
  }
  if (m.includes('ipa')) {
    return {
      title: 'Formula & Konsep Kunci IPA Terpadu',
      formula1: 'rho = m / V   |   s = v . t   |   F = m . a   |   w = m . g',
      formula2: 'Ek = 1/2 m.v^2   |   Ep = m.g.h   |   Em = Ek + Ep = Konstan',
      catatan: '*Pahami keterkaitan antara pengamatan empiris biologis dan formulasi hukum alam fisika.'
    };
  }
  return {
    title: 'Formula & Kaidah Logika SNBT',
    formula1: 'Silogisme: (p => q) ^ (q => r) => (p => r)   |   Modus Tollens: [(p => q) ^ ~q] => ~p',
    formula2: 'P(A|B) = P(A n B) / P(B)   |   Peluang Komplemen: P(A\') = 1 - P(A)',
    catatan: '*Identifikasi premis utama, abaikan informasi pengecoh, dan terapkan metode eliminasi cepat.'
  };
}

/**
 * Menambahkan Header Bimbel Artha Balikpapan dan Watermark diagonal pada setiap halaman PDF
 */
async function stampPdf(inputBuffer, rawModulInfo) {
  // Font standar PDF hanya mendukung karakter Latin; ganti karakter lain agar tidak error
  const clean = (v) => (v == null ? v : String(v).replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014]/g, '-'));
  const modulInfo = {
    ...rawModulInfo,
    jenjang: clean(rawModulInfo.jenjang),
    mapel: clean(rawModulInfo.mapel),
    bab: clean(rawModulInfo.bab),
    subbab: clean(rawModulInfo.subbab)
  };
  const pdfDoc = await PDFDocument.load(inputBuffer, { ignoreEncryption: true });
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  for (let i = 0; i < totalPages; i++) {
    const page = pages[i];
    const { width, height } = page.getSize();
    const pageNum = i + 1;

    // 1. WATERMARK DIAGONAL "BIMBEL ARTHA BALIKPAPAN" DI TENGAH
    const wmText = 'BIMBEL ARTHA BALIKPAPAN';
    const wmFontSize = Math.round(Math.min(width, height) / 14); // ~40-42pt pada A4
    const wmTextWidth = fontBold.widthOfTextAtSize(wmText, wmFontSize);
    const rad = Math.PI / 4; // 45 derajat
    const centerX = width / 2;
    const centerY = height / 2;
    const wmX = centerX - (wmTextWidth / 2) * Math.cos(rad);
    const wmY = centerY - (wmTextWidth / 2) * Math.sin(rad);

    page.drawText(wmText, {
      x: wmX,
      y: wmY,
      size: wmFontSize,
      font: fontBold,
      color: rgb(0.68, 0.78, 0.92), // Soft pastel blue
      opacity: 0.16,
      rotate: degrees(45),
    });

    // 2. HEADER RESMI BIMBEL ARTHA BALIKPAPAN
    const margin = 40;
    const topY = height - 26;

    // Judul Header Lembaga
    page.drawText('BIMBEL ARTHA BALIKPAPAN', {
      x: margin,
      y: topY,
      size: 11,
      font: fontBold,
      color: rgb(0.12, 0.16, 0.23), // Slate 900
    });

    // Sub-header: Jenjang · Kelas · Mapel
    const cleanJenjang = (modulInfo.jenjang || 'SMA').toUpperCase();
    const cleanKelas = (modulInfo.kelas && modulInfo.jenjang !== 'SNBT') ? ` · ${modulInfo.kelas}` : '';
    const cleanMapel = modulInfo.mapel || 'Modul Pembelajaran';
    const subheaderText = `${cleanJenjang}${cleanKelas} · ${cleanMapel}`.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, ' ');
    page.drawText(subheaderText, {
      x: margin,
      y: topY - 13,
      size: 9,
      font: fontBold,
      color: rgb(0.14, 0.43, 0.88), // Primary Blue 600
    });

    // Judul Bab / Materi Pokok
    const rawBabText = `${modulInfo.bab || ''}${modulInfo.subbab ? ' - ' + modulInfo.subbab : ''}`;
    const babText = rawBabText.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, ' ');
    const safeBab = babText.length > 58 ? babText.substring(0, 55) + '...' : babText;
    if (safeBab) {
      page.drawText(safeBab, {
        x: margin,
        y: topY - 24,
        size: 8,
        font: fontRegular,
        color: rgb(0.39, 0.45, 0.55), // Slate 500
      });
    }

    // Nomor Halaman di kanan atas
    const pageText = `Halaman ${pageNum} dari ${totalPages}`;
    const pageTextWidth = fontRegular.widthOfTextAtSize(pageText, 8.5);
    page.drawText(pageText, {
      x: width - margin - pageTextWidth,
      y: topY,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.39, 0.45, 0.55),
    });

    const semText = 'Tahun Ajaran 2026/2027';
    const semWidth = fontRegular.widthOfTextAtSize(semText, 7.5);
    page.drawText(semText, {
      x: width - margin - semWidth,
      y: topY - 12,
      size: 7.5,
      font: fontRegular,
      color: rgb(0.58, 0.64, 0.72),
    });

    // Garis pemisah Header
    page.drawLine({
      start: { x: margin, y: topY - 29 },
      end: { x: width - margin, y: topY - 29 },
      thickness: 1,
      color: rgb(0.80, 0.85, 0.92),
    });

    // 3. FOOTER
    const footerY = 22;
    page.drawLine({
      start: { x: margin, y: footerY + 10 },
      end: { x: width - margin, y: footerY + 10 },
      thickness: 0.5,
      color: rgb(0.86, 0.90, 0.94),
    });

    page.drawText('Dokumen Bahan Ajar Resmi · Bimbel Artha Balikpapan', {
      x: margin,
      y: footerY,
      size: 7.5,
      font: fontRegular,
      color: rgb(0.55, 0.60, 0.68),
    });

    const copyrightText = 'Hak Cipta Dilindungi Undang-Undang';
    const copyWidth = fontRegular.widthOfTextAtSize(copyrightText, 7.5);
    page.drawText(copyrightText, {
      x: width - margin - copyWidth,
      y: footerY,
      size: 7.5,
      font: fontRegular,
      color: rgb(0.55, 0.60, 0.68),
    });
  }

  const savedBytes = await pdfDoc.save();
  return {
    buffer: Buffer.from(savedBytes),
    pageCount: totalPages
  };
}

/**
 * Membuat dokumen PDF modul belajar 5 halaman kurikulum berkualitas tinggi
 */
async function generateFullModulPdf(modulInfo) {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const formulaData = getFormulaByMapel(modulInfo.mapel);
  const totalPages = 5;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = pdfDoc.addPage([595.28, 841.89]); // A4
    const { width, height } = page.getSize();
    const margin = 45;
    let y = height - 85;

    if (pageNum === 1) {
      // HALAMAN 1: RINGKASAN TEORI & FORMULA KUNCI
      page.drawText(modulInfo.bab || 'Bahan Ajar Eksak', {
        x: margin,
        y: y,
        size: 15,
        font: fontBold,
        color: rgb(0.09, 0.12, 0.17),
      });
      y -= 18;

      page.drawText(`Sub-bahasan: ${modulInfo.subbab || 'Materi Pokok'}`, {
        x: margin,
        y: y,
        size: 11,
        font: fontBold,
        color: rgb(0.14, 0.43, 0.88),
      });
      y -= 16;

      page.drawText(`Pengampu Akademik: ${modulInfo.uploaded_by_name || 'Tim Akademik Bimbel Artha Balikpapan'}`, {
        x: margin,
        y: y,
        size: 9,
        font: fontOblique,
        color: rgb(0.40, 0.46, 0.55),
      });
      y -= 25;

      // Section A
      page.drawText('A. Ringkasan Kompetensi Inti & Tujuan Belajar', {
        x: margin,
        y: y,
        size: 11,
        font: fontBold,
        color: rgb(0.12, 0.16, 0.23),
      });
      y -= 16;

      const p1 = `Modul pembelajaran ${modulInfo.mapel || ''} untuk jenjang ${modulInfo.jenjang || 'SMA'} pada pokok bahasan ini disusun`;
      const p2 = 'secara komprehensif oleh Bimbingan Belajar Artha Balikpapan guna memperdalam pemahaman';
      const p3 = 'konseptual, mengasah kemampuan nalar analitis, serta mempersiapkan ketuntasan ujian.';
      [p1, p2, p3].forEach(line => {
        page.drawText(line, { x: margin, y: y, size: 9.5, font: fontRegular, color: rgb(0.20, 0.25, 0.33) });
        y -= 14;
      });
      y -= 12;

      // Kotak Formula
      const boxHeight = 76;
      page.drawRectangle({
        x: margin,
        y: y - boxHeight,
        width: width - margin * 2,
        height: boxHeight,
        color: rgb(0.95, 0.97, 1.0),
        borderColor: rgb(0.75, 0.84, 0.98),
        borderWidth: 1,
      });

      page.drawText(`[!] ${formulaData.title}`, {
        x: margin + 12,
        y: y - 18,
        size: 10,
        font: fontBold,
        color: rgb(0.11, 0.35, 0.78),
      });

      page.drawText(formulaData.formula1, {
        x: margin + 12,
        y: y - 34,
        size: 9,
        font: fontBold,
        color: rgb(0.09, 0.12, 0.18),
      });

      page.drawText(formulaData.formula2, {
        x: margin + 12,
        y: y - 48,
        size: 9,
        font: fontBold,
        color: rgb(0.09, 0.12, 0.18),
      });

      page.drawText(formulaData.catatan, {
        x: margin + 12,
        y: y - 64,
        size: 8,
        font: fontOblique,
        color: rgb(0.35, 0.42, 0.52),
      });

      y -= (boxHeight + 25);

      // Section B
      page.drawText('B. Prinsip Dasar & Penjabaran Konsep', {
        x: margin,
        y: y,
        size: 11,
        font: fontBold,
        color: rgb(0.12, 0.16, 0.23),
      });
      y -= 16;

      const poinB = [
        '1. Penguasaan Definisi Pokok: Memahami makna fisis dan matematis dari setiap variabel.',
        '2. Syarat Batas & Ruang Lingkup: Memeriksa keberlakuan rumus sebelum melakukan kalkulasi.',
        '3. Pola Keterkaitan Parameter: Mengidentifikasi hubungan proporsionalitas antar variabel.',
        '4. Strategi Eliminasi: Menerapkan penalaran eliminasi opsi jawaban pada soal pilihan ganda.'
      ];
      poinB.forEach(p => {
        page.drawText(p, { x: margin, y: y, size: 9, font: fontRegular, color: rgb(0.20, 0.25, 0.33) });
        y -= 15;
      });

    } else if (pageNum === 2) {
      // HALAMAN 2: PENURUNAN RUMUS & CONTOH SOAL STANDAR
      page.drawText('C. Penurunan Formula & Contoh Soal Standar Sekolah', {
        x: margin,
        y: y,
        size: 12,
        font: fontBold,
        color: rgb(0.12, 0.16, 0.23),
      });
      y -= 20;

      page.drawText('Analisis Penurunan Rumus:', {
        x: margin,
        y: y,
        size: 10,
        font: fontBold,
        color: rgb(0.14, 0.43, 0.88),
      });
      y -= 15;

      const langkahTeori = [
        'Berdasarkan hukum kesetaraan aljabar, setiap operasi pada sisi kiri persamaan harus',
        'diimbangi dengan operasi sejenis pada sisi kanan. Dengan menetapkan variabel target sebagai',
        'subjek persamaan, kita memperoleh formulasi turunan yang efisien untuk menyelesaikan soal.'
      ];
      langkahTeori.forEach(line => {
        page.drawText(line, { x: margin, y: y, size: 9, font: fontRegular, color: rgb(0.22, 0.27, 0.35) });
        y -= 14;
      });
      y -= 18;

      // Kotak Soal 1
      page.drawText('Contoh Soal 1 (Tipe Penilaian Harian):', {
        x: margin,
        y: y,
        size: 10,
        font: fontBold,
        color: rgb(0.09, 0.12, 0.18),
      });
      y -= 15;

      page.drawText(`Diberikan permasalahan terkait ${modulInfo.subbab || 'materi pokok ini'}. Tentukan himpunan nilai`, {
        x: margin,
        y: y,
        size: 9,
        font: fontRegular,
        color: rgb(0.20, 0.25, 0.33),
      });
      y -= 14;
      page.drawText('atau besaran akhir yang memenuhi syarat kesetimbangan sistem secara presisi.', {
        x: margin,
        y: y,
        size: 9,
        font: fontRegular,
        color: rgb(0.20, 0.25, 0.33),
      });
      y -= 22;

      // Pembahasan
      page.drawText('Pembahasan Sistematis:', {
        x: margin,
        y: y,
        size: 9.5,
        font: fontBold,
        color: rgb(0.11, 0.35, 0.78),
      });
      y -= 15;

      const solusiSteps = [
        'Langkah 1: Menuliskan besaran yang diketahui dan besaran yang hendak dihitung.',
        'Langkah 2: Memilih persamaan model yang relevan dan menyubstitusikan angka yang tepat.',
        'Langkah 3: Melakukan penyederhanaan aljabar dan memastikan keselarasan satuan.',
        'Kesimpulan: Nilai akhir terbukti memenuhi semua prasyarat batasan fisis yang ditentukan.'
      ];
      solusiSteps.forEach(s => {
        page.drawText(s, { x: margin + 10, y: y, size: 8.5, font: fontRegular, color: rgb(0.22, 0.27, 0.35) });
        y -= 14;
      });

    } else if (pageNum === 3) {
      // HALAMAN 3: PENDALAMAN SOAL HOTS & SNBT
      page.drawText('D. Pendalaman Soal Tipe HOTS & Seleksi PTN (SNBT)', {
        x: margin,
        y: y,
        size: 12,
        font: fontBold,
        color: rgb(0.12, 0.16, 0.23),
      });
      y -= 20;

      page.drawText('Karakteristik Soal Berpikir Tingkat Tinggi (HOTS):', {
        x: margin,
        y: y,
        size: 10,
        font: fontBold,
        color: rgb(0.85, 0.35, 0.10), // Orange / Accent
      });
      y -= 15;

      const hotsDesc = [
        'Soal tipe HOTS tidak sekadar menguji hafalan rumus, melainkan kemampuan sintesis multi-konsep,',
        'analisis data tersirat, serta interpretasi diagram maupun grafik kontekstual secara kritis.'
      ];
      hotsDesc.forEach(l => {
        page.drawText(l, { x: margin, y: y, size: 9, font: fontRegular, color: rgb(0.22, 0.27, 0.35) });
        y -= 14;
      });
      y -= 18;

      page.drawText('Model Soal SNBT / Ujian Masuk PTN:', {
        x: margin,
        y: y,
        size: 10,
        font: fontBold,
        color: rgb(0.09, 0.12, 0.18),
      });
      y -= 15;

      page.drawText('Sebuah fenomena kontekstual dimodelkan melalui persamaan sistem terbuka. Jika parameter', {
        x: margin,
        y: y,
        size: 9,
        font: fontRegular,
        color: rgb(0.20, 0.25, 0.33),
      });
      y -= 14;
      page.drawText('awal ditingkatkan sebesar 50%, bagaimanakah perubahan nilai output sistem tersebut?', {
        x: margin,
        y: y,
        size: 9,
        font: fontRegular,
        color: rgb(0.20, 0.25, 0.33),
      });
      y -= 22;

      page.drawText('Solusi Cepat (Smart Reasoning Bimbel Artha):', {
        x: margin,
        y: y,
        size: 9.5,
        font: fontBold,
        color: rgb(0.11, 0.35, 0.78),
      });
      y -= 15;

      const smartSteps = [
        '* Buat rasio perbandingan keadaan 2 terhadap keadaan 1: (K2 / K1).',
        '* Coret konstanta yang bernilai sama sehingga kalkulasi menjadi sangat ringkas.',
        '* Ditemukan faktor pengali baru secara instan tanpa perlu menghitung nilai riil yang rumit.',
        '* Efisiensi waktu pengerjaan: Berhasil memangkas durasi dari 3 menit menjadi 45 detik!'
      ];
      smartSteps.forEach(s => {
        page.drawText(s, { x: margin + 10, y: y, size: 8.5, font: fontRegular, color: rgb(0.22, 0.27, 0.35) });
        y -= 14;
      });

    } else if (pageNum === 4) {
      // HALAMAN 4: ANALISIS KESALAHAN UMUM SISWA
      page.drawText('E. Analisis Kesalahan Umum Siswa & Mitigasi Jebakan Ujian', {
        x: margin,
        y: y,
        size: 12,
        font: fontBold,
        color: rgb(0.12, 0.16, 0.23),
      });
      y -= 20;

      page.drawText('Tiga Jebakan Konseptual yang Sering Terjadi:', {
        x: margin,
        y: y,
        size: 10,
        font: fontBold,
        color: rgb(0.75, 0.15, 0.15), // Red / Warning
      });
      y -= 16;

      const jebakan = [
        '1. Kesalahan Tanda Negatif (-): Lupa mendistribusikan tanda minus ke seluruh suku kurung.',
        '2. Salah Konversi Satuan: Mengabaikan konversi gram ke kilogram atau cm ke meter.',
        '3. Pembagian dengan Variabel Bernilai Nol: Menghilangkan solusi akar persamaan karena pencoretan.',
        '4. Salah Menafsirkan Soal Cerita: Menganggap yang ditanyakan adalah x, padahal soal meminta 2x + 1.'
      ];
      jebakan.forEach(j => {
        page.drawText(j, { x: margin, y: y, size: 9, font: fontRegular, color: rgb(0.22, 0.27, 0.35) });
        y -= 15;
      });
      y -= 20;

      page.drawText('Daftar Periksa Mandiri (Checklist Ketelitian):', {
        x: margin,
        y: y,
        size: 10,
        font: fontBold,
        color: rgb(0.11, 0.35, 0.78),
      });
      y -= 16;

      const checklist = [
        '[ v ] Apakah satuan besaran sudah seragam dalam standar SI?',
        '[ v ] Apakah syarat penyebut tidak sama dengan nol (x != 0) telah dipenuhi?',
        '[ v ] Apakah hasil kalkulasi masuk akal secara logika fisika / matematika?',
        '[ v ] Sudahkah memeriksa ulang kembali pertanyaan spesifik yang dicari soal?'
      ];
      checklist.forEach(c => {
        page.drawText(c, { x: margin + 10, y: y, size: 8.5, font: fontRegular, color: rgb(0.22, 0.27, 0.35) });
        y -= 14;
      });

    } else if (pageNum === 5) {
      // HALAMAN 5: LATIHAN MANDIRI & EVALUASI
      page.drawText('F. Lembar Latihan Mandiri & Evaluasi Pemahaman Siswa', {
        x: margin,
        y: y,
        size: 12,
        font: fontBold,
        color: rgb(0.12, 0.16, 0.23),
      });
      y -= 20;

      page.drawText('Petunjuk Pengerjaan Portofolio Siswa:', {
        x: margin,
        y: y,
        size: 9.5,
        font: fontBold,
        color: rgb(0.14, 0.43, 0.88),
      });
      y -= 15;

      page.drawText('Kerjakan latihan berikut pada buku catatan portofolio bimbingan belajar Anda.', {
        x: margin,
        y: y,
        size: 9,
        font: fontRegular,
        color: rgb(0.20, 0.25, 0.33),
      });
      y -= 14;
      page.drawText('Tuliskan langkah pengerjaan analitis lengkap untuk dibahas bersama Tentor pengampu.', {
        x: margin,
        y: y,
        size: 9,
        font: fontRegular,
        color: rgb(0.20, 0.25, 0.33),
      });
      y -= 24;

      // 4 Butir Soal Latihan
      const latihanSoal = [
        'Soal 1: Tentukan nilai variabel utama dengan menggunakan substitusi langsung formula dasar.',
        'Soal 2: Analisis hubungan antara kedua besaran jika salah satu parameter digandakan nilainya.',
        'Soal 3 (HOTS): Selesaikan pemodelan masalah kontekstual yang melibatkan sistem dua persamaan.',
        'Soal 4 (Tantangan PTN): Terapkan penalaran cepat untuk menentukan opsi paling efisien.'
      ];
      latihanSoal.forEach((s, idx) => {
        page.drawText(s, { x: margin, y: y, size: 9, font: fontBold, color: rgb(0.15, 0.20, 0.28) });
        y -= 14;
        page.drawText('Ruang Kerja & Catatan Pembahasan Siswa: .....................................................................................', {
          x: margin + 12,
          y: y,
          size: 8,
          font: fontOblique,
          color: rgb(0.60, 0.65, 0.72),
        });
        y -= 22;
      });

      page.drawText('Catatan Tentor Bimbel Artha Balikpapan: __________________  Nilai: [ ____ / 100 ]', {
        x: margin,
        y: y - 10,
        size: 9,
        font: fontBold,
        color: rgb(0.12, 0.16, 0.23),
      });
    }
  }

  // Stamp header & watermark ke 5 halaman tersebut
  const rawBytes = await pdfDoc.save();
  return await stampPdf(Buffer.from(rawBytes), modulInfo);
}

module.exports = {
  stampPdf,
  generateFullModulPdf,
  getFormulaByMapel
};
