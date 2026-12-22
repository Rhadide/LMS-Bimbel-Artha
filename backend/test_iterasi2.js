// Uji alur backend Iterasi 2 (jalankan saat server hidup): node test_iterasi2.js
// Catatan: skrip ini menambah data uji lalu membersihkannya kembali.
const B = 'http://localhost:5000/api';
const call = async (method, url, token, body) => {
  const r = await fetch(B + url, {
    method, headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
let fails = 0;
const check = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' -> ' + JSON.stringify(extra))); if (!cond) fails++; };

(async () => {
  const login = async u => (await call('POST', '/auth/login', null, { username: u, password: 'password123' })).json;
  const l1 = await login('Awan'); const sTok = l1.token || (l1.data && l1.data.token);
  const l2 = await login('tentor.sma'); const tTok = l2.token || (l2.data && l2.data.token);
  check('login siswa & tentor', sTok && tTok, { l1, l2 });

  let r = await call('GET', '/kurikulum/structure?semester=2', sTok);
  const babs2 = r.json.data[0].mata_pelajaran.flatMap(m => m.bab);
  check('struktur semester 2 hanya bab sem 2', babs2.length > 0 && babs2.every(b => b.semester === 2), babs2.length);

  r = await call('GET', '/kuis', sTok);
  check('siswa melihat kuis UTS', r.json.data.some(k => k.id === 1 && k.attempts.length === 1), r.json);
  r = await call('GET', '/kuis', tTok);
  check('tentor melihat kuis', r.json.data.length >= 1);

  r = await call('POST', '/pengerjaan/start', sTok, { kuis_id: 1 });
  check('start attempt 2', r.status === 201 && r.json.data.attempt === 2 && !JSON.stringify(r.json.data.soal).includes('kunci'), r.json);
  const pid = r.json.data.pengerjaan_id; const soal = r.json.data.soal;
  r = await call('POST', '/pengerjaan/start', sTok, { kuis_id: 1 });
  check('start ulang = resume', r.json.data.pengerjaan_id === pid);
  r = await call('PUT', `/pengerjaan/${pid}/jawaban`, sTok, { soal_id: soal[0].id, jawaban: 'B' });
  check('auto-save jawaban', r.json.success, r.json);
  r = await call('POST', `/pengerjaan/${pid}/submit`, sTok, {});
  check('submit & skor', r.json.success && r.json.data.pengerjaan.benar === 1 && r.json.data.pengerjaan.kosong === 5, r.json);
  r = await call('PUT', `/pengerjaan/${pid}/jawaban`, sTok, { soal_id: soal[0].id, jawaban: 'A' });
  check('simpan setelah submit ditolak', r.status === 409);
  r = await call('GET', '/performa/siswa', sTok);
  check('performa siswa', r.json.data.ringkasan.total_pengerjaan === 2 && r.json.data.per_bab.length > 0, r.json);
  r = await call('GET', '/performa/tentor', tTok);
  check('performa tentor', r.json.data.kuis.length >= 1);
  r = await call('POST', '/bank-soal', sTok, {});
  check('siswa tidak boleh akses bank soal', r.status === 403);
  r = await call('DELETE', '/bank-soal/1', tTok);
  check('hapus soal terpakai kuis aktif ditolak', r.status === 409, r.json);
  r = await call('POST', '/kuis', tTok, { judul: 'x', durasi_menit: 10, soal_ids: [1, 2, 3] });
  check('buat kuis DRAFT', r.status === 201, r.json);
  const kid = r.json.data && r.json.data.id;
  r = await call('PATCH', `/kuis/${kid}/status`, tTok, { status: 'ACTIVE' });
  check('aktifkan kuis', r.json.success, r.json);
  r = await call('PATCH', `/kuis/${kid}/status`, tTok, { status: 'CLOSED' });
  check('tutup kuis', r.json.success, r.json);
  r = await call('POST', '/pengerjaan/start', sTok, { kuis_id: kid });
  check('start kuis tertutup ditolak', r.status === 403, r.json);
  r = await call('PATCH', `/kuis/${kid}/status`, tTok, { status: 'DRAFT' });
  await call('PATCH', `/kuis/${kid}/status`, tTok, { status: 'ACTIVE' });
  await call('PATCH', `/kuis/${kid}/status`, tTok, { status: 'DRAFT' });
  r = await call('DELETE', `/kuis/${kid}`, tTok);
  check('hapus kuis uji', r.json.success, r.json);
  console.log(fails ? `\n${fails} GAGAL` : '\nSEMUA LULUS');
})();
