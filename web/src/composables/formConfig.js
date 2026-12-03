// Konfigurasi alur form (dipindahkan dari FLOWS_CONFIG di script-form.js)
export const FLOWS = {
  operasional: [
    { key: "anggaran", label: "Sumber Anggaran & Kegiatan", short: "Anggaran" },
    { key: "dokumen", label: "Dokumen Pendukung", short: "Dokumen" },
    { key: "rincian", label: "Rincian Biaya", short: "Rincian" },
    { key: "review", label: "Review & Submit", short: "Review" },
  ],
  perjalanan_dinas: [
    { key: "anggaran", label: "Sumber Anggaran & Kegiatan", short: "Anggaran" },
    { key: "dokumen", label: "Dokumen Pendukung", short: "Dokumen" },
    { key: "perjalanan", label: "Detil Perjalanan", short: "Perjalanan" },
    { key: "rincian", label: "Rincian Biaya", short: "Rincian" },
    { key: "review", label: "Review & Submit", short: "Review" },
  ],
};

export const SKEMA = {
  pembayaran: { nama: "Klaim Langsung", desc: "Pembayaran reimburse, tagihan, dan biaya kegiatan" },
  persekot: { nama: "Persekot Kerja", desc: "Dana muka untuk kegiatan yang akan berlangsung" },
  pertanggungjawaban: {
    nama: "Pertanggungjawaban Persekot Kerja",
    desc: "Pertanggungjawaban dana muka persekot kerja",
  },
};

export const JENIS_DOKUMEN = [
  "Dokumen Perpajakan",
  "B.A. Penyelesaian Pekerjaan",
  "Kuitansi / Invoice",
  "Laporan Kegiatan",
];
export const DOKUMEN_WAJIB = ["Dokumen Perpajakan", "B.A. Penyelesaian Pekerjaan", "Laporan Kegiatan"];

export const TRANSAKSI = {
  dalam_negeri: "Dalam Negeri",
  luar_negeri: "Luar Negeri",
  kegiatan_dinas: "Kegiatan Kedinasan",
};
export const KATEGORI_PERJALANAN = [
  { v: "dalam_kota", t: "Dalam Kota", d: "Perjalanan ≤60 km, tidak menginap" },
  { v: "luar_kota", t: "Luar Kota", d: "Perjalanan >60 km, atau >30 km laut/sungai" },
];
export const TUJUAN = {
  dalam_negeri: [
    "Tugas kedinasan luar kantor",
    "Undangan / Pemeriksaan / Upaya Hukum",
    "Pengurusan jenazah karyawan",
  ],
  luar_negeri: [
    "Undangan Terkait BPJS Ketenagakerjaan",
    "Kegiatan Studi Banding, Konferensi dan kegiatan sejenis",
    "Workshop, Seminar, Training, Short Course dan kegiatan sejenis",
    "Kegiatan terkait PMI di negara yang berbatasan langsung",
  ],
  kegiatan_dinas: ["Rapat / koordinasi kedinasan", "Kegiatan kedinasan lainnya"],
};

// Tipe penerima. Semua tipe selain badan_usaha memakai alur perorangan (kelompok biaya + komponen).
export const TIPE_PENERIMA = [
  { v: "direksi", t: "Direksi" }, { v: "penasihat", t: "Penasihat" }, { v: "dewan", t: "Dewan Pengawas dan Komite" },
  { v: "pegawai", t: "Pegawai" }, { v: "perorangan", t: "Perorangan" }, { v: "badan_usaha", t: "Badan Usaha" },
];
export const tipeLabel = (v) => TIPE_PENERIMA.find((x) => x.v === v)?.t || "Perorangan";

// Data penerima contoh. Nanti diganti pencarian ke master data penerima.
export const PENERIMA = [
  { kode: "131230081", nama: "Budi Santoso", tipe: "pegawai", sub: "Kepala Bidang - Deputi Bidang Pengembangan Produk", bank: "Bank Mandiri", rekening: "131-00-113-7576-1", npwp: "12-34.39843.883024", npwpOk: true, ktp: "1234567890123457", ktpOk: false, ptkp: "K/2", unit: "J13 - Jakarta Salemba" },
  { kode: "131230122", nama: "Siti Rahmawati", tipe: "perorangan", sub: "Kementerian Sosial", bank: "BCA", rekening: "220-455-1980", npwp: "12-34.39843.883023", npwpOk: false, ktp: "1234567890123456", ktpOk: true, ptkp: "K/3", unit: "J13 - Jakarta Salemba" },
  { kode: "131230033", nama: "Aldi Suandana K", tipe: "perorangan", sub: "Kementerian Keuangan", bank: "Bank Tabungan Negara Unit Syariah", rekening: "131-00-113-7576-9", npwp: "12-34.39843.883023", npwpOk: false, ktp: "1234567890123456", ktpOk: true, ptkp: "K/3", unit: "J13 - Jakarta Salemba" },
  { kode: "131200001", nama: "Dr. Hendra Wijaya", tipe: "direksi", sub: "Direktur Utama", bank: "Bank Mandiri", rekening: "131-00-200-0001-1", npwp: "12-34.39843.883030", npwpOk: true, ktp: "3171010101700001", ktpOk: true, ptkp: "K/3", unit: "J13 - Jakarta Salemba" },
  { kode: "131200045", nama: "Prof. Lestari Ananda", tipe: "penasihat", sub: "Penasihat Bidang Hukum", bank: "BCA", rekening: "220-455-4500", npwp: "12-34.39843.883031", npwpOk: true, ktp: "3171010101650002", ktpOk: true, ptkp: "K/1", unit: "J13 - Jakarta Salemba" },
  { kode: "131200078", nama: "Rudi Hartono", tipe: "dewan", sub: "Anggota Komite Audit", bank: "Bank BNI", rekening: "061-880-7800", npwp: "12-34.39843.883032", npwpOk: false, ktp: "3171010101680003", ktpOk: true, ptkp: "K/2", unit: "J13 - Jakarta Salemba" },
  { kode: "RC100000470", nama: "PT Toyota Motor Manufacturing Indonesia", tipe: "badan_usaha", sub: "Ahmad Rizki Pratama", bank: "Bank BNI", rekening: "061-880-2201", npwp: "01.234.567.8-091.000", npwpOk: true, ktp: "1234567890123456", ktpOk: true, ptkp: "-", unit: "J13 - Jakarta Salemba" },
  { kode: "RC100000512", nama: "CV Mitra Sejahtera", tipe: "badan_usaha", sub: "Rina Marlina", bank: "Bank BRI", rekening: "0021-01-004455-30-1", npwp: "02.345.678.9-012.000", npwpOk: true, ktp: "1234567890123458", ktpOk: true, ptkp: "-", unit: "J13 - Jakarta Salemba" },
];

// Kelompok biaya (penerima perorangan). Tarif PPh di bawah hanya CONTOH/estimasi:
// ganti dengan ketentuan perpajakan yang berlaku sebelum dipakai sungguhan.
export const KELOMPOK_BIAYA = [
  { v: "honor", t: "Honor dan Jasa Perorangan", tarif: 5 },
  { v: "royalti", t: "Hadiah Royalti dan Sewa", tarif: 15 },
  { v: "deposito", t: "Pendapatan Bunga Deposito", tarif: 20 },
  { v: "usaha", t: "Penghasilan Usaha Perseorangan", tarif: 0.5 },
  { v: "profesional", t: "Penghasilan dari Jasa Profesional", tarif: 2 },
  { v: "sewa", t: "Pendapatan Sewa Properti", tarif: 10 },
];

// Objek pajak untuk kuitansi/invoice. Empat pertama dari modal lama; sisanya contoh.
export const OBJEK_PAJAK = [
  { kode: "21-100-07", nama: "Tenaga Ahli", tarif: 15, pasal: "PPh Psl 21", grup: "pph21" },
  { kode: "21-100-08", nama: "Bukan Pegawai Yang Menerima Imbalan Yang Bersifat Berkesinambungan", tarif: 15, pasal: "PPh Psl 21", grup: "pph21" },
  { kode: "27-100-99", nama: "Pegawai Atau Pemberi Jasa Sebagai Wajib Pajak Luar Negeri", tarif: 15, pasal: "PPh Psl 26", grup: "pph26" },
  { kode: "42-000-01", nama: "Hadiah Undian Yang Dikenakan Pajak Final PPh 4 Ayat (2)", tarif: 15, pasal: "PPh Psl 4 (2)", grup: "pph4" },
  { kode: "23-100-01", nama: "Jasa Teknik (contoh)", tarif: 2, pasal: "PPh Psl 23", grup: "pph23" },
  { kode: "23-100-02", nama: "Jasa Manajemen (contoh)", tarif: 2, pasal: "PPh Psl 23", grup: "pph23" },
  { kode: "23-100-03", nama: "Sewa dan Penghasilan Lain Sehubungan Penggunaan Harta (contoh)", tarif: 2, pasal: "PPh Psl 23", grup: "pph23" },
];
export const GRUP_PAJAK = [
  { v: "all", t: "Semua" },
  { v: "pph21", t: "PPh 21" },
  { v: "pph23", t: "PPh 23" },
  { v: "pph26", t: "PPh 26" },
  { v: "pph4", t: "PPh 4 (2)" },
];
export const TARIF_PPN = 11;
export const SATUAN = ["Orang", "Hari", "Jam", "Kegiatan", "Paket", "Bulan"];
export const TRANSPORTASI = ["Pesawat", "Kereta Api", "Bus", "Kendaraan Dinas", "Kapal"];

// Label hasil deteksi jenis tulisan pada dokumen (dipakai kartu dokumen & review)
export const TULISAN = {
  tulis_tangan: { icon: "✍️", label: "Tulis tangan", cls: "hand" },
  mesin_cetak: { icon: "🖨️", label: "Mesin / cetak", cls: "print" },
  digital: { icon: "💻", label: "Digital", cls: "digital" },
  campuran: { icon: "✍️", label: "Cetak + tulis tangan", cls: "hand" },
  tidak_terbaca: { icon: "⚠️", label: "Tidak terbaca", cls: "bad" },
};
// Saran jenis dokumen dari hasil deteksi
export const SARAN_JENIS = {
  kuitansi: "Kuitansi / Invoice",
  invoice: "Kuitansi / Invoice",
  struk: "Kuitansi / Invoice",
  faktur_pajak: "Dokumen Perpajakan",
  laporan: "Laporan Kegiatan",
};

// Daftar bank (contoh). Kode bank & swiftcode dipakai pada form rekening tujuan.
export const BANK = [
  { nama: "Bank Mandiri", kode: "008", swift: "BMRIDJA" },
  { nama: "BCA", kode: "014", swift: "CENAIDJA" },
  { nama: "Bank BNI", kode: "009", swift: "BNINIDJA" },
  { nama: "Bank BRI", kode: "002", swift: "BRINIDJA" },
  { nama: "Bank Tabungan Negara Unit Syariah", kode: "200", swift: "BTANIDJA" },
  { nama: "Bank Syariah Indonesia", kode: "451", swift: "BSDRIDJA" },
];
export const infoBank = (nama) => BANK.find((b) => b.nama === nama) || { nama, kode: "", swift: "" };

// Akun yang sedang masuk (pengaju). Pada Persekot Kerja pengaju otomatis menjadi penerima rincian.
export const PENGAJU = {
  kode: "131230080", nama: "Satria Arindra", tipe: "pegawai", sub: "Asisten Deputi - Deputi Bidang Pengadaan",
  bank: "Bank Mandiri", rekening: "131-00-113-7576-0", npwp: "12-34.39843.883022", npwpOk: true, ktp: "1234567890123450", ktpOk: true, ptkp: "K/3", unit: "J13 - Jakarta Salemba",
};
export const TIPE_PENGAJU = ["direksi", "perorangan", "pegawai"];

// Unit kerja akun yang login (pemilik anggaran default) dan daftar unit untuk Sentralisasi
export const UNIT_AKUN = { kode: "33A", nama: "Deputi Bidang Keuangan" };
export const UNIT_SENTRALISASI = [
  { kode: "42A", nama: "Deputi Bidang Human Capital" },
  { kode: "42B", nama: "Kepala Bagian Keuangan" },
  { kode: "42C", nama: "Asisten Manajer Proyek" },
  { kode: "42D", nama: "Staf Administrasi" },
  { kode: "42E", nama: "Manajer Sumber Daya Manusia" },
  { kode: "42F", nama: "Koordinator Pelatihan" },
  { kode: "42G", nama: "Spesialis Pengadaan" },
].map((u, i) => ({ ...u, no: i + 1, tipe: "Anggaran Kegiatan" }));
