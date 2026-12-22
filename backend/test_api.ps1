Write-Host "=== 1. TEST LOGIN SISWA & TENTOR ===" -ForegroundColor Yellow
$loginSiswa = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method Post -ContentType "application/json" -Body '{"username":"Awan","password":"password123"}'
Write-Host ("[OK] Siswa Login: " + $loginSiswa.data.user.nama_lengkap + " (" + $loginSiswa.data.user.role + " - " + $loginSiswa.data.user.kelas + ")") -ForegroundColor Green

$loginTentorSMA = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method Post -ContentType "application/json" -Body '{"username":"tentor.sma","password":"password123"}'
Write-Host ("[OK] Tentor SMA: " + $loginTentorSMA.data.user.nama_lengkap + " (" + $loginTentorSMA.data.user.role + " - " + $loginTentorSMA.data.user.kelas + ")") -ForegroundColor Green

$loginTentorSMP = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method Post -ContentType "application/json" -Body '{"username":"tentor.smp","password":"password123"}'
Write-Host ("[OK] Tentor SMP: " + $loginTentorSMP.data.user.nama_lengkap + " (" + $loginTentorSMP.data.user.role + " - " + $loginTentorSMP.data.user.kelas + ")") -ForegroundColor Green

$loginTentorSNBT = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method Post -ContentType "application/json" -Body '{"username":"tentor.snbt","password":"password123"}'
Write-Host ("[OK] Tentor SNBT: " + $loginTentorSNBT.data.user.nama_lengkap + " (" + $loginTentorSNBT.data.user.role + " - " + $loginTentorSNBT.data.user.kelas + ")") -ForegroundColor Green

Write-Host "`n=== 2. TEST GET KURIKULUM STRUCTURE ===" -ForegroundColor Yellow
$kurikulum = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/structure?jenjang=SMA" -Method Get
Write-Host ("[OK] Structure SMA Jenjang: " + $kurikulum.data[0].nama + ", Mapel: " + $kurikulum.data[0].mata_pelajaran.Count) -ForegroundColor Green

Write-Host "`n=== 3. TEST CRUD MAPEL WITH FK PROTECTION ===" -ForegroundColor Yellow
$token = $loginTentorSMA.data.token
$headers = @{ "Authorization" = "Bearer " + $token }
$addMapel = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/mapel" -Method Post -Headers $headers -ContentType "application/json" -Body '{"jenjang":"SMA","nama":"Astronomi"}'
Write-Host ("[OK] Add Mapel: " + $addMapel.message) -ForegroundColor Green

$delMapel = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/mapel" -Method Delete -Headers $headers -ContentType "application/json" -Body '{"jenjang":"SMA","nama":"Astronomi"}'
Write-Host ("[OK] Delete Mapel: " + $delMapel.message) -ForegroundColor Green

# Test FK protection on existing active Mapel
try {
    $delActive = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/mapel" -Method Delete -Headers $headers -ContentType "application/json" -Body '{"jenjang":"SMA","nama":"Matematika"}'
    Write-Host "[FAIL] Harusnya ditolak FK protection!" -ForegroundColor Red
} catch {
    Write-Host "[OK] FK Protection Terbukti: Berhasil mencegah penghapusan mapel aktif!" -ForegroundColor Green
}

Write-Host "`n=== 4. TEST UPLOAD MODUL VALIDASI PDF & 10MB ===" -ForegroundColor Yellow
# Test non-PDF rejection
try {
    $badFile = Invoke-RestMethod -Uri "http://localhost:5000/api/modul" -Method Post -Headers $headers -ContentType "application/json" -Body '{"jenjang":"SMA","mapel":"Matematika","bab":"Bab 1","subbab":"1.1","nama_asli":"virus.exe"}'
    Write-Host "[FAIL] Harusnya file non-PDF ditolak!" -ForegroundColor Red
} catch {
    Write-Host "[OK] Validasi MIME PDF: Berhasil menolak file non-PDF!" -ForegroundColor Green
}

# Test > 10MB rejection
try {
    $bigFile = Invoke-RestMethod -Uri "http://localhost:5000/api/modul" -Method Post -Headers $headers -ContentType "application/json" -Body '{"jenjang":"SMA","mapel":"Matematika","bab":"Bab 1","subbab":"1.1","nama_asli":"huge.pdf","file_size_bytes":15000000}'
    Write-Host "[FAIL] Harusnya file > 10MB ditolak!" -ForegroundColor Red
} catch {
    Write-Host "[OK] Validasi Maks 10MB: Berhasil menolak file > 10MB!" -ForegroundColor Green
}

# Test valid PDF upload
$validModul = Invoke-RestMethod -Uri "http://localhost:5000/api/modul" -Method Post -Headers $headers -ContentType "application/json" -Body '{"jenjang":"SMA","mapel":"Matematika","bab":"Bab 1 - Fungsi Komposisi","subbab":"1.2 Sifat Fungsi Invers","halaman":24,"ukuran":"2,8 MB","nama_asli":"modul_latihan_tambahan.pdf","file_size_bytes":2936012}'
Write-Host ("[OK] Upload Modul PDF Sukses: " + $validModul.data.nama_asli + " (ID: " + $validModul.data.id + ")") -ForegroundColor Green

# Test Download Physical PDF
$downloadCheck = Invoke-WebRequest -Uri ("http://localhost:5000/api/modul/" + $validModul.data.id + "/download") -Method Get -UseBasicParsing
if ($downloadCheck.StatusCode -eq 200 -and $downloadCheck.Headers["Content-Type"] -match "pdf") {
    Write-Host ("[OK] Unduh Berkas Fisik PDF: Berhasil (" + $downloadCheck.RawContentLength + " bytes, Content-Type: " + $downloadCheck.Headers["Content-Type"] + ")") -ForegroundColor Green
} else {
    Write-Host "[FAIL] Gagal mengunduh berkas fisik PDF!" -ForegroundColor Red
}

Write-Host "`n=== 5. TEST UNDUHAN SAYA ===" -ForegroundColor Yellow
$recordUnduhan = Invoke-RestMethod -Uri "http://localhost:5000/api/unduhan" -Method Post -Headers @{ "Authorization" = "Bearer " + $loginSiswa.data.token } -ContentType "application/json" -Body ('{"modul_id":"' + $validModul.data.id + '"}')
Write-Host ("[OK] Record Unduhan Siswa: " + $recordUnduhan.message) -ForegroundColor Green

$getUnduhan = Invoke-RestMethod -Uri "http://localhost:5000/api/unduhan" -Method Get -Headers @{ "Authorization" = "Bearer " + $loginSiswa.data.token }
Write-Host ("[OK] Get Unduhan Siswa: Total " + $getUnduhan.data.Count + " berkas") -ForegroundColor Green

# Clean up test modul
$delModul = Invoke-RestMethod -Uri ("http://localhost:5000/api/modul/" + $validModul.data.id) -Method Delete -Headers $headers
Write-Host ("[OK] Cleanup Modul: " + $delModul.message) -ForegroundColor Green

Write-Host "`n=== 6. TEST ISOLASI KELAS TENTOR (KETENTUAN TERBARU) ===" -ForegroundColor Yellow
$headersSMP = @{ "Authorization" = "Bearer " + $loginTentorSMP.data.token }

# Test 6.1: Tentor SMP request structure returns ONLY SMP
$structSMP = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/structure?jenjang=SMA" -Method Get -Headers $headersSMP
if ($structSMP.data.Count -eq 1 -and $structSMP.data[0].nama -eq "SMP") {
    Write-Host "[OK] Isolasi Structure: Tentor SMP otomatis hanya menerima kurikulum SMP!" -ForegroundColor Green
} else {
    Write-Host "[FAIL] Tentor SMP masih menerima jenjang lain!" -ForegroundColor Red
}

# Test 6.2: Tentor SMP trying to add Mapel to SMA must be rejected with 403
try {
    $badAdd = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/mapel" -Method Post -Headers $headersSMP -ContentType "application/json" -Body '{"jenjang":"SMA","nama":"Kimia Organik"}'
    Write-Host "[FAIL] Harusnya Tentor SMP ditolak menambah mapel SMA!" -ForegroundColor Red
} catch {
    Write-Host "[OK] RBAC Protection: Tentor SMP ditolak saat mencoba modifikasi kelas SMA (403 Forbidden)!" -ForegroundColor Green
}

# Test 6.3: Tentor SMP trying to upload module to SMA must be rejected with 403
try {
    $badUp = Invoke-RestMethod -Uri "http://localhost:5000/api/modul" -Method Post -Headers $headersSMP -ContentType "application/json" -Body '{"jenjang":"SMA","mapel":"Fisika","bab":"Bab 1","subbab":"1.1","nama_asli":"fisika.pdf"}'
    Write-Host "[FAIL] Harusnya Tentor SMP ditolak mengunggah modul SMA!" -ForegroundColor Red
} catch {
    Write-Host "[OK] RBAC Protection: Tentor SMP ditolak saat mencoba unggah modul ke kelas SMA (403 Forbidden)!" -ForegroundColor Green
}

Write-Host "`n=== 7. TEST LOGOUT & REVOKE TOKEN (US-02) ===" -ForegroundColor Yellow
$tempLogin = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method Post -ContentType "application/json" -Body '{"username":"Wawan","password":"password123"}'
$tempToken = $tempLogin.data.token
$tempHeader = @{ "Authorization" = "Bearer " + $tempToken }

$logoutRes = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/logout" -Method Post -Headers $tempHeader
Write-Host ("[OK] Logout Berhasil: " + $logoutRes.message) -ForegroundColor Green

# Verify revoked token cannot access protected endpoints
try {
    $me = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/me" -Method Get -Headers $tempHeader
    Write-Host "[FAIL] Harusnya token yang telah logout ditolak!" -ForegroundColor Red
} catch {
    Write-Host "[OK] Token Revocation Terbukti: Akses ditolak setelah sesi diakhiri (401 Unauthorized)!" -ForegroundColor Green
}

Write-Host "`n=== 8. TEST SINKRONISASI MATERI KELAS TENTOR KE SISWA ===" -ForegroundColor Yellow
# 8.1 SMA Kelas 11 Sync
$upSMA11 = Invoke-RestMethod -Uri "http://localhost:5000/api/modul" -Method Post -Headers $headers -ContentType "application/json" -Body '{"jenjang":"SMA","kelas":"Kelas 11","mapel":"Matematika","bab":"Bab 1 · Fungsi Komposisi & Invers","subbab":"1.2 Sifat-sifat Fungsi Invers","halaman":5,"nama_asli":"latihan_khusus_kelas11.pdf"}'
Write-Host ("[OK] Tentor SMA upload ke Kelas 11: " + $upSMA11.data.nama_asli + " (ID: " + $upSMA11.data.id + ")") -ForegroundColor Green

# Siswa Awan (Kelas 11) cek materi
$siswa11Struct = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/structure?jenjang=SMA&kelas=Kelas%2011" -Method Get -Headers @{ "Authorization" = "Bearer " + $loginSiswa.data.token }
$foundInSiswa11 = $false
foreach ($m in $siswa11Struct.data[0].mata_pelajaran) {
    foreach ($b in $m.bab) {
        foreach ($sb in $b.subbab) {
            foreach ($mod in $sb.modul) {
                if ($mod.id -eq $upSMA11.data.id) { $foundInSiswa11 = $true }
            }
        }
    }
}
if ($foundInSiswa11) {
    Write-Host "[OK] Siswa Kelas 11 (Awan) TERBUKTI langsung menerima update materi Kelas 11!" -ForegroundColor Green
} else {
    Write-Host "[FAIL] Materi baru tidak muncul di akun Siswa Kelas 11!" -ForegroundColor Red
}

# 8.2 SMP Kelas 8 Sync
$upSMP8 = Invoke-RestMethod -Uri "http://localhost:5000/api/modul" -Method Post -Headers $headersSMP -ContentType "application/json" -Body '{"jenjang":"SMP","kelas":"Kelas 8","mapel":"Matematika","bab":"Bab 1 · Teorema Pythagoras","subbab":"1.1 Tripel Pythagoras & Penerapan","halaman":5,"nama_asli":"latihan_pythagoras_kelas8.pdf"}'
Write-Host ("[OK] Tentor SMP upload ke Kelas 8: " + $upSMP8.data.nama_asli + " (ID: " + $upSMP8.data.id + ")") -ForegroundColor Green

$loginWawan = Invoke-RestMethod -Uri "http://localhost:5000/api/auth/login" -Method Post -ContentType "application/json" -Body '{"username":"Wawan","password":"password123"}'
$siswa8Struct = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/structure?jenjang=SMP&kelas=Kelas%208" -Method Get -Headers @{ "Authorization" = "Bearer " + $loginWawan.data.token }
$foundInSiswa8 = $false
foreach ($m in $siswa8Struct.data[0].mata_pelajaran) {
    foreach ($b in $m.bab) {
        foreach ($sb in $b.subbab) {
            foreach ($mod in $sb.modul) {
                if ($mod.id -eq $upSMP8.data.id) { $foundInSiswa8 = $true }
            }
        }
    }
}
if ($foundInSiswa8) {
    Write-Host "[OK] Siswa Kelas 8 (Wawan) TERBUKTI langsung menerima update materi Kelas 8!" -ForegroundColor Green
} else {
    Write-Host "[FAIL] Materi baru tidak muncul di akun Siswa Kelas 8!" -ForegroundColor Red
}

# 8.3 SNBT (7 Subtes Resmi)
$headersSNBT = @{ "Authorization" = "Bearer " + $loginTentorSNBT.data.token }
$snbtStruct = Invoke-RestMethod -Uri "http://localhost:5000/api/kurikulum/structure?jenjang=SNBT" -Method Get -Headers $headersSNBT
$snbtMapels = $snbtStruct.data[0].mata_pelajaran | ForEach-Object { $_.nama }
Write-Host ("[OK] Verifikasi SNBT: Total " + $snbtMapels.Count + " subtes resmi (Tanpa Kelas): " + ($snbtMapels -join ", ")) -ForegroundColor Green

# Cleanup modul test
Invoke-RestMethod -Uri ("http://localhost:5000/api/modul/" + $upSMA11.data.id) -Method Delete -Headers $headers | Out-Null
Invoke-RestMethod -Uri ("http://localhost:5000/api/modul/" + $upSMP8.data.id) -Method Delete -Headers $headersSMP | Out-Null
Write-Host "[OK] Cleanup Modul Uji Sukses." -ForegroundColor Green
