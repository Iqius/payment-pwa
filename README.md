# Pencairan Anggaran — Vue 3 PWA + Express

Hasil migrasi dari HTML/JS biasa (`payment3`) ke:

- **web/** — Vue 3 + Vite + Vue Router, PWA lewat `vite-plugin-pwa` (installable, offline, auto-update)
- **server/** — Express REST API (data contoh di memori, reset tiap restart)

## Menjalankan

```bash
npm install
npm run dev        # API :3000 + web :5173 (proxy /api)
npm start          # build PWA lalu disajikan Express di :3000 (mode produksi)
```

Service worker hanya aktif pada build produksi (`npm start`), bukan `npm run dev`.

## Yang WAJIB Anda salin

CSS dan gambar asli tidak ikut terkirim, jadi file berikut masih placeholder:

| Salin dari proyek lama | Ke |
|---|---|
| `css/style.css`, `style-popup.css`, `style-submit.css`, `style-verifikasi.css` | `web/src/assets/css/` (timpa file stub) |
| `assets/images/struk2.png` | `web/src/assets/images/struk2.png` |

## Peta file lama -> baru

| Lama | Baru |
|---|---|
| `index.html` + `script-grid.js` | `web/src/views/GridPengajuan.vue` |
| `grid-approval.html` / `grid-verifikasi.html` + `script-gridApproval.js` | `web/src/views/GridApproval.vue` (prop `mode`) |
| `form-approval.html` / `form-verifikasi.html` + `script-verifikasi.js` + `script-formApproval.js` | `web/src/views/DetailDokumen.vue` (prop `mode`, `readonly`) |
| `script-dataGridPengajuan.js` | `server/src/data/documents.json` + `GET /api/documents` |
| aturan status di `script-gridApproval.js` | `server/src/services/rules.js` |
| `form-operasional.html` + `script-form.js` | **belum dimigrasi** (`FormOperasional.vue` masih placeholder) |

## API

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/documents?view=pengajuan\|approval\|verifikasi&kategori=belumDisetujui\|disetujui&status=&q=&start=&end=&page=&pageSize=` | daftar + filter + paging |
| GET | `/api/documents/:id` | detail |
| POST | `/api/documents/:id/verify` | verifikasi (submitted & belum verified) |
| POST | `/api/documents/:id/approve` | approve (submitted & sudah verified) |
| POST | `/api/documents/:id/return` | kembalikan -> status Revise, body `{ note }` |
| DELETE | `/api/documents` | hapus draft, body `{ ids: [] }` |

## Perubahan data

- `status` kini satu field berisi teks tampilan (`"Draft"`, `"Submitted"`, ...), `statusText` dihapus.
- `tanggal` kini satu field ISO (`"2025-12-08"`), `tanggalRaw` dihapus; format tampilan lewat `formatTanggal()`.
- Spasi/tab pada `metode` dan `pengaju` dibersihkan, `penyetuju` diseragamkan.

## Rute

`/` · `/approval` · `/verifikasi` · `/approval/:id` · `/verifikasi/:id` (tambah `?mode=view` untuk tanpa aksi) · `/pencairan/form`

## Form pencairan (mobile-first)

`/pencairan/form?type=operasional|perjalanan_dinas` — satu kolom, stepper ringkas, footer menempel di bawah, modal penerima sebagai bottom sheet.
`/pencairan/form?id=…&idAnggaran=…` (dari badge Unrealized) — mode Pertanggungjawaban Persekot Kerja: langkah 1 dihilangkan, data diprefill.

API tambahan: `GET /api/anggaran`, `POST /api/documents` (draft), `PUT /api/documents/:id`, `POST /api/documents/:id/submit`.
Dokumen pendukung: tombol Ambil Foto (kamera HP) dan Pilih File; foto diperkecil di HP lalu diunggah ke `POST /api/uploads` (disimpan di `server/uploads/dokumen/`, maks 10 MB, PDF/JPG/PNG/WEBP).

## Deteksi kwitansi (OCR lokal, PaddleOCR)

Foto dokumen pendukung dibaca di server dengan **PaddleOCR** (model PP-OCRv3 format ONNX, lewat paket
`ppu-paddle-ocr` + `onnxruntime-node`). Model disimpan di `server/models/ppocr/` (±13 MB, Apache-2.0), jadi server
tidak mengunduh apa pun saat berjalan, bisa offline, dan tidak ada data kuitansi yang keluar. Sebelumnya memakai
Tesseract; pada foto HP kuitansi (kecil, buram, miring) PaddleOCR jauh lebih akurat (uji: nominal benar 11/11
variasi foto, Tesseract 4/10).

Hasil per foto: jenis tulisan (cetak / tulis tangan / campuran / tidak terbaca), jenis dokumen, nominal (angka di
baris Jumlah/Total + **terbilang** sebagai pembanding), nomor nota, tanggal, pihak. Kode: `server/src/services/ocr.js`.
- Kebiasaan PaddleOCR yang ditangani: spasi hilang ("Uangsejumlah", "12November2026", "Delapanjutarupiah"),
  angka 0 terbaca huruf o ("Rp 4.0oo.000"), "Rp" terbaca "ap", huruf I hilang ("KUTANS" = kuitansi).
- Angka berformat rusak (mis. "Rp 1.500.00") dianggap tidak terbaca, bukan ditebak.
- **Jenis tulisan hanya perkiraan**: dinilai dari banyaknya kata/angka yang terbaca terpecah ("Su d ahterima").
  Keyakinan PaddleOCR tidak membedakan cetak vs tulisan tangan. Setel `THRESHOLD` dengan kuitansi asli:
  `npm run ocr:uji -w server -- "C:\\folder\\kuitansi"` (menampilkan jenis, nominal, nomor, tanggal, dan fiturnya).
- Tulisan tangan asli tetap sulit untuk OCR lokal mana pun; foto seperti itu biasanya berakhir **Cek manual**.
- PDF belum dianalisis (hanya gambar). `npm install` kini lebih besar (onnxruntime-node ±300 MB, berisi binary
  Windows/Linux/Mac); di Windows tidak ada unduhan tambahan.
- Ganti model: timpa `det.onnx`, `rec.onnx`, `dict.txt` di `server/models/ppocr/` (lihat README di folder itu).

## Halaman Approval (satu halaman)

Detail dokumen di menu **Approval** (`/approval/:id`) tidak lagi memakai tab. Verifikasi tetap memakai tab.
- Isi: Total Pengajuan, Informasi Pengajuan (Verifikator di bawah Keperluan), card **Dokumen**, catatan revisi.
- Card Dokumen berisi dua dokumen yang harus dibuka **berurutan** dan **digulir sampai akhir**:
  1. **Dokumen Pengajuan**: info pengajuan, total, rincian biaya, dan hasil pencocokan bukti kuitansi.
  2. **Dokumen Pencairan**: semua dokumen pendukung + struk digabung server menjadi **1 PDF**
     (`GET /api/documents/:id/pencairan.pdf`, `?unduh=1` untuk mengunduh; `server/src/services/pdfPencairan.js`).
     Halaman 1 berisi daftar isi; foto jadi satu halaman A4, PDF disisipkan utuh. Ditampilkan di aplikasi dengan pdf.js.
- Dokumen Pencairan terkunci sampai Dokumen Pengajuan selesai dibaca; tombol **Approve** aktif setelah keduanya selesai.
  Status "sudah dibaca" disimpan per tab browser (sessionStorage), jadi tetap ada saat halaman dimuat ulang.
- Kembalikan: catatan untuk pengaju (opsional). Upload struk tetap dilakukan dari Verifikasi.
- Kode: `web/src/views/DetailDokumen.vue` (mode approval), `web/src/components/approval/` (DokViewer, PdfHalaman).

## Tampilan mobile (grid, approval, verifikasi)
- Semua halaman memakai shell mobile (`AppShell.vue`): header, bottom-nav Pengajuan / Verifikasi / Approval, kartu dokumen (`DocCard.vue`), filter lewat bottom sheet.
- Halaman detail (`DetailDokumen.vue`) punya tab Ringkasan, Dokumen, Rincian, Struk. Tombol Verifikasi/Approve/Kembalikan hanya muncul bila dokumen memang menunggu aksi Anda dan bukan `?mode=view`.
- Reviewer bisa menandai tiap penerima (?, sesuai, tidak sesuai) dan memberi catatan perbaikan per dokumen; catatan ikut terkirim saat "Kembalikan".
- Rincian Biaya: penerima → kuitansi (badan usaha) / kelompok biaya + komponen (perorangan). Server menghitung ulang DPP, PPN, PPh, total, dan nilai transfer.
- CATATAN: daftar objek pajak dan tarif PPh di `formConfig.js` hanya contoh; ganti dengan aturan pajak sebenarnya.
- Data dummy tersimpan di memori server dan kembali ke awal saat server restart.

## Pencocokan kuitansi (OCR) dengan rincian

Alur form tetap 4 langkah: **Sumber Anggaran → Dokumen Pendukung → Rincian Biaya → Review & Submit**.
Draft dibuka di form ini seperti biasa. Versi HTML desktop **tidak** disambungkan ke server ini.

1. **Langkah 2 (Dokumen Pendukung)** — foto kuitansi/nota diunggah seperti dokumen lain. OCR mengisi jenis
   "Kuitansi / Invoice" otomatis bila yakin (bisa diubah). Foto berjenis itu ditandai "akan dicocokkan di Review".
2. **Langkah 3 (Rincian Biaya)** — isi nota (badan usaha) / komponen (perorangan) seperti biasa.
3. **Langkah 4 (Review)** — server memasangkan foto ke nota/komponen yang paling cocok lalu membandingkan.
   Tampil ringkasan Berbeda / Cek manual / Belum ada foto / Cocok. Ketuk satu baris untuk melihat foto + perbandingan
   dan mengganti pasangannya; foto yang tidak bisa dipasangkan muncul di "Foto kuitansi belum terpasang".
   Submit **tetap bisa**; bila ada yang tidak cocok muncul konfirmasi + keterangan opsional untuk verifikator.

Aturan:
- Badan usaha: 1 foto per nota/kuitansi. Perorangan: 1 foto per komponen biaya.
- Hanya dokumen pendukung berjenis **Kuitansi / Invoice** berupa **gambar** (PDF belum dibaca OCR).
- Pemasangan otomatis: skor nominal (atau DPP) > nomor nota > tanggal > nama; pasangan skor tertinggi lebih dulu.
  Sisa satu foto + satu nota kosong ikut dipasangkan. Koreksi pengaju disimpan di `dokumen[].targetId`
  (`null` = otomatis, `"-"` = foto ini bukan bukti rincian); saat mengoreksi, pasangan otomatis lain dikunci.
- Nominal sama bila sama dengan nominal rincian atau DPP-nya. Nomor nota dibandingkan tanpa tanda baca, O/0 dan I/L/1 disamakan.
- Nama penerima hanya "ditemukan / tidak ditemukan", tidak pernah membuat status Berbeda.
- Foto buram / nominal tidak terbaca → **Cek manual**, bukan Berbeda.
- Persekot kerja tidak dicocokkan (belum ada nota saat persekot diajukan).
- Dihitung di server (`server/src/services/cocok.js`); dihitung ulang dan disimpan saat submit (`pencocokan`, `alasanPengaju`).

Verifikator/Approver: kartu di daftar diberi penanda (⚠ berbeda / ? perlu dicek / ✓ cocok); halaman detail punya tab
**Bukti** berisi keterangan pengaju, ringkasan, dan perbandingan "di rincian vs terbaca di foto". Keputusan tetap manual.

API: `POST /api/documents/cocokkan` (pratinjau untuk Review, isi = payload form, tidak menyimpan),
`POST /api/documents/:id/submit` body `{ alasan }`.

### Menguji
- Dua draft contoh: **26112300000101** (3 nota CV Sinar Abadi + 2 komponen Rina) dan **26112300000102**
  (2 nota PT Cahaya Media + 1 komponen Budi), di `server/src/data/documents.json`.
- Gambar kuitansi contoh di `contoh-kuitansi/` (nama file menyebut hasil yang diharapkan: COCOK, NOMINAL-BEDA,
  NOMOR-TANGGAL-BEDA, BURAM). Buka di laptop lalu foto dari HP, atau kirim ke HP dan unggah di langkah 2.
  Buat ulang: `python tools/buat-kuitansi-contoh.py`.
- Data kembali ke awal setiap server restart.

### Filter tanggal disetujui (Approval)
- Tab **Disetujui** di menu Approval punya tombol **Tanggal** untuk menyaring berdasarkan **tanggal disetujui** (dari–sampai).
- Server mencatat `tanggalDisetujui` saat Approve; data lama memakai tanggal status terakhir / tanggal pengajuan.
- Tombol unduh PDF Dokumen Pencairan disembunyikan sementara (endpoint `GET /api/documents/:id/pencairan.pdf?unduh=1` tetap ada).

### Hasil OCR hanya untuk pengaju & verifikator
- Hasil pencocokan bukti (OCR) **tidak** ditampilkan di Dokumen Pengajuan (Approval) dan **tidak** ada label bukti di kartu daftar.
- Tetap tampil di langkah Review form pengaju dan di halaman Verifikasi. PDF Dokumen Pencairan hanya berisi berkas asli + struk.

### Approval: cukup dibuka
- Dokumen Pengajuan dan Dokumen Pelengkap (dulu "Dokumen Pencairan") dianggap dibaca begitu **dibuka**; tidak perlu digulir sampai akhir.
- Urutan tetap: Pengajuan dulu. Di Dokumen Pengajuan ada tombol **Dokumen Pelengkap ›** untuk lanjut; Approve aktif setelah keduanya dibuka.
- Pratinjau Dokumen Pengajuan hanya menampilkan baris ringkas per penerima (tidak bisa dibuka-tutup).

### Tampilan baru Approval + Tanda Tangan Elektronik (QR)
- `/approval` memakai `views/ApprovalDaftar.vue`: bar cari dengan tombol bulat, tab pill berangka, kartu dengan avatar inisial
  dan label status/jenis, serta menu bawah dengan badge jumlah dokumen yang menunggu (Verifikasi & Approval).
  Verifikasi dan Pengajuan masih memakai tampilan lama, kecuali menu bawah (`NavBawah.vue`) yang sekarang dipakai di semua halaman lewat `AppShell.vue`.
- Detail Approval diberi class `.ax-detail` (gaya di `assets/css/approval-baru.css`, prefix `ax-`).
- **Approve → sheet "Tanda Tangan Elektronik"** berisi pratinjau QR, nama, dan jabatan penyetuju → tombol **Tanda Tangan**.
  - `GET /api/documents/:id/tte`: menyiapkan kode TTE (12 karakter hex).
  - `POST /api/documents/:id/approve {kode}`: menyimpan `tte = {kode, nama, jabatan, waktu, sidik}`.
    `sidik` adalah SHA-256 dari isi penting dokumen.
  - QR berisi `<alamat web>/tte/<kode>`. Halaman `/tte/:kode` (`views/CekTte.vue`) memanggil `GET /api/tte/:kode`
    dan menampilkan: sah, dokumen berubah setelah ditandatangani, atau tidak ditemukan.
  - Nama dan jabatan penyetuju ada di `server/src/services/tte.js` (`PENYETUJU`).
  - Ini penanda persetujuan di aplikasi, bukan sertifikat elektronik resmi (BSrE/PSrE).
- Dokumen yang disetujui menampilkan kartu TTE (QR + tautan Cek keaslian) di detail.
  Dokumen lama tanpa TTE menampilkan keterangan.
- Paket baru: `qrcode` (web).
