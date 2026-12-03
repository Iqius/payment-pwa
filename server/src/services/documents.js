import { readFileSync, existsSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { getAnggaran, pakaiAnggaran } from "./anggaran.js";
import { getDiprosesOleh, getStatus, isBelumDisetujui, isDisetujui } from "./rules.js";
import { hitungPencocokan } from "./cocok.js";
import { PENYETUJU, buatKode, cekPassword, sidikDokumen } from "./tte.js";

const here = dirname(fileURLToPath(import.meta.url));
export const UPLOAD_DIR = join(here, "../../uploads/struk");
const seed = JSON.parse(readFileSync(join(here, "../data/documents.json"), "utf8"));

// Penyimpanan sementara di memori (reset setiap server restart).
// Ganti dengan database saat data asli tersedia.
let documents = []; // diisi di akhir file (setelah fungsi pembantu terdefinisi)

const CURRENT_APPROVER = PENYETUJU.nama;
const today = () => new Date().toISOString().slice(0, 10);
const VIEWS = ["pengajuan", "approval", "verifikasi"];

const SEARCH_FIELDS = {
  pengajuan: ["id", "keperluan", "anggaran", "verifikator"],
  approval: ["id", "kantor", "metode", "jenis", "keperluan", "pengaju"],
  verifikasi: ["id", "kantor", "metode", "jenis", "keperluan", "pengaju"],
};

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function matchStatus(item, { view, status, kategori }) {
  if (view === "pengajuan") {
    const wanted = String(status || "all").toLowerCase();
    return wanted === "all" || getStatus(item) === wanted;
  }
  if (kategori === "disetujui") return isDisetujui(item, view);
  return isBelumDisetujui(item, view); // default: belumDisetujui
}

function present(item, view) {
  if (view === "pengajuan") return item;
  const out = { ...item, diprosesOleh: getDiprosesOleh(item, view) };
  if (view === "approval" && isDisetujui(item, view)) out.tanggalDisetujui = tanggalSetuju(item);
  return out;
}

// Tanggal disetujui; data lama/contoh belum punya field ini -> pakai tanggal status terakhir
export const tanggalSetuju = (item) => item.tanggalDisetujui || item.statusDate || item.tanggal || null;

export function listDocuments(query = {}) {
  const view = VIEWS.includes(query.view) ? query.view : "pengajuan";
  const keyword = String(query.q || "").toLowerCase().trim();
  const start = query.start || "";
  const end = query.end || "";
  const pageSize = Math.min(Math.max(parseInt(query.pageSize, 10) || 20, 1), 100);
  const JENIS_KEY = { operasional: "operasional", perjalanan_dinas: "perjalanan", pengadaan: "pengadaan", remunerasi: "remunerasi", pelatihan: "pelatihan" };
  const jenisKey = JENIS_KEY[query.jenis] || "";

  const cocok = (item) => {
    const okSearch = SEARCH_FIELDS[view].some((f) =>
      String(item[f] || "").toLowerCase().includes(keyword),
    );
    // Approval tab Disetujui: rentang tanggal berdasarkan tanggal disetujui; lainnya tanggal pengajuan
    const tgl = view === "approval" && query.kategori === "disetujui" ? tanggalSetuju(item) : item.tanggal;
    const okDate = (!start || (tgl && tgl >= start)) && (!end || (tgl && tgl <= end));
    const okJenis = !jenisKey || String(item.jenis || "").toLowerCase().includes(jenisKey);
    return matchStatus(item, { view, status: query.status, kategori: query.kategori }) && okSearch && okDate && okJenis;
  };

  // Daftar pengajuan: persekot kerja + pertanggungjawabannya adalah satu kesatuan (grup).
  // Grup tampil utuh (induk lalu anak) bila salah satu anggotanya lolos filter/pencarian,
  // dan tidak pernah terpisah antar halaman.
  let units;
  if (view === "pengajuan") {
    const byId = new Map(documents.map((d) => [d.id, d]));
    const anakDari = new Map();
    for (const d of documents) {
      if (d.refId && byId.has(d.refId)) anakDari.set(d.refId, [...(anakDari.get(d.refId) || []), d]);
    }
    units = documents
      .filter((d) => !(d.refId && byId.has(d.refId)))
      .map((d) => [d, ...(anakDari.get(d.id) || [])])
      .filter((u) => u.some(cocok));
  } else {
    units = documents.filter(cocok).map((d) => [d]);
  }

  const total = units.reduce((n, u) => n + u.length, 0);
  const totalPages = Math.ceil(units.length / pageSize) || 1;
  const page = Math.min(Math.max(parseInt(query.page, 10) || 1, 1), totalPages);
  const items = units.slice((page - 1) * pageSize, page * pageSize).flat().map((d) => present(d, view));

  return { items, total, page, pageSize, totalPages };
}

export function getDocument(id) {
  const item = documents.find((d) => d.id === id);
  if (!item) throw new HttpError(404, `Dokumen ${id} tidak ditemukan`);
  return item;
}

// Verifikator: submitted & belum verified -> verified
export function verifyDocument(id) {
  const item = getDocument(id);
  if (getStatus(item) !== "submitted" || item.verified) {
    throw new HttpError(409, "Dokumen tidak berada pada tahap verifikasi");
  }
  item.verified = true;
  item.statusDate = today();
  return item;
}

const bolehApprove = (item) => getStatus(item) === "submitted" && item.verified;

const wajibPassword = (password) => {
  if (!password) throw new HttpError(400, "Password wajib diisi untuk tanda tangan elektronik");
  if (!cekPassword(password)) throw new HttpError(401, "Password salah");
};

// Pratinjau TTE: password diperiksa dulu, baru kode disiapkan (dipakai ulang selama dokumen belum disetujui / disubmit ulang)
export function pratinjauTte(id, opts = {}) {
  const item = getDocument(id);
  if (!bolehApprove(item)) throw new HttpError(409, "Dokumen belum terverifikasi atau sudah diproses");
  wajibPassword(opts.password);
  if (!item.tteDraft) item.tteDraft = buatKode();
  return { kode: item.tteDraft, nama: PENYETUJU.nama, jabatan: PENYETUJU.jabatan };
}

// Approver: submitted & sudah verified -> Approved, sekaligus dibubuhi TTE
export function approveDocument(id, opts = {}) {
  const item = getDocument(id);
  if (!bolehApprove(item)) {
    throw new HttpError(409, "Dokumen belum terverifikasi atau sudah diproses");
  }
  wajibPassword(opts.password);
  const kode = opts.kode && opts.kode === item.tteDraft ? opts.kode : item.tteDraft || buatKode();
  item.status = "Approved";
  item.penyetuju = CURRENT_APPROVER;
  item.statusDate = today();
  item.tanggalDisetujui = today(); // dipakai filter rentang tanggal di tab Disetujui (Approval)
  item.tte = { kode, nama: PENYETUJU.nama, jabatan: PENYETUJU.jabatan, waktu: new Date().toISOString(), sidik: sidikDokumen(item) };
  delete item.tteDraft;
  return item;
}

// Cek keaslian TTE dari kode di QR
export function cekTte(kode) {
  const k = String(kode || "").toUpperCase();
  const item = documents.find((d) => d.tte?.kode === k);
  if (!item) return { valid: false, kode: k };
  return {
    valid: true,
    utuh: sidikDokumen(item) === item.tte.sidik, // isi dokumen tidak berubah sejak ditandatangani
    kode: k,
    id: item.id,
    keperluan: item.keperluan,
    nominal: item.nominal,
    jenis: item.jenis,
    pengaju: item.pengaju,
    status: item.status,
    nama: item.tte.nama,
    jabatan: item.tte.jabatan,
    waktu: item.tte.waktu,
  };
}

// Kembalikan ke pengaju untuk revisi
export function returnDocument(id, note = "") {
  const item = getDocument(id);
  if (getStatus(item) !== "submitted") {
    throw new HttpError(409, "Hanya dokumen Submitted yang bisa dikembalikan");
  }
  // Dokumen kembali ke pengaju: pengaruh anggaran dibatalkan dan dihitung ulang saat diajukan lagi
  if (item.anggaranDipakai) {
    pakaiAnggaran(item.idAnggaran, -item.anggaranDipakai);
    item.anggaranDipakai = 0;
  }
  item.status = "Revise";
  item.verified = false;
  item.statusDate = today();
  item.catatanRevisi = String(note || "").slice(0, 500);
  return item;
}

// Hapus: hanya Draft
export function deleteDrafts(ids = []) {
  const set = new Set(ids);
  const blocked = documents.filter((d) => set.has(d.id) && getStatus(d) !== "draft");
  if (blocked.length) throw new HttpError(409, "Hanya dokumen Draft yang bisa dihapus");
  const before = documents.length;
  documents = documents.filter((d) => !set.has(d.id));
  return before - documents.length;
}

export function resetDocuments() {
  documents = seedCopy();
}

// ---- Struk pembayaran (satu gambar per dokumen) ----
function removeStrukFile(item) {
  if (!item.strukUrl) return;
  const file = join(UPLOAD_DIR, item.strukUrl.split("/").pop());
  if (existsSync(file)) unlinkSync(file);
}

export function setStruk(id, filename) {
  const item = getDocument(id);
  removeStrukFile(item); // ganti struk lama
  item.strukUrl = `/uploads/struk/${filename}`;
  return item;
}

export function clearStruk(id) {
  const item = getDocument(id);
  removeStrukFile(item);
  item.strukUrl = null;
  return item;
}

// ---- Pembuatan & pengajuan dokumen (form pencairan) ----
const nextId = () => {
  const d = new Date();
  const p = (n, l = 2) => String(n).padStart(l, "0");
  let id;
  do {
    id = `${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
  } while (documents.some((x) => x.id === id));
  return id;
};

const METODE = {
  pembayaran: "Reimburse / Klaim Langsung",
  persekot: "Persekot Kerja",
  pertanggungjawaban: "Pertanggungjawaban Persekot Kerja",
};

const cleanOcr = (o) => ({
  jenisTulisan: String(o.jenisTulisan || "").slice(0, 20),
  jenisDokumen: String(o.jenisDokumen || "").slice(0, 20),
  nominal: Number(o.nominal) > 0 ? Number(o.nominal) : null,
  nominalAngka: Number(o.nominalAngka) > 0 ? Number(o.nominalAngka) : null,
  terbilang: Number(o.terbilang) > 0 ? Number(o.terbilang) : null,
  nominalSumber: ["angka", "terbilang", "angka_terbilang"].includes(o.nominalSumber) ? o.nominalSumber : null,
  tanggal: /^\d{4}-\d{2}-\d{2}$/.test(o.tanggal || "") ? o.tanggal : null,
  pihak: o.pihak ? String(o.pihak).slice(0, 120) : null,
  ringkasan: String(o.ringkasan || "").slice(0, 160),
  keyakinan: String(o.keyakinan || "").slice(0, 10),
  catatan: o.catatan ? String(o.catatan).slice(0, 200) : null,
  nomor: o.nomor ? String(o.nomor).slice(0, 60) : null,
  noFaktur: o.noFaktur ? String(o.noFaktur).slice(0, 40) : null,
  adaPpn: o.adaPpn === true,
  teks: String(o.teks || "").slice(0, 1500),
});

// Pratinjau pencocokan foto kuitansi vs rincian untuk langkah Review (form belum tentu tersimpan)
export function pratinjauPencocokan(body) {
  return hitungPencocokan(sanitize(body));
}


// ---- Rincian biaya: bersihkan input & hitung ulang total di server (jangan percaya hitungan klien) ----
const num = (v, max = 1e13) => Math.min(Math.max(Number(v) || 0, 0), max);
const txt = (v, n) => String(v ?? "").slice(0, n);
const PPN = 11;

function cleanKuitansi(k) {
  const nominal = Math.round(num(k.nominal));
  const adaPpn = k.adaPpn === true;
  const dpp = adaPpn ? Math.round(nominal / (1 + PPN / 100)) : nominal;
  const objek = k.objek && typeof k.objek === "object"
    ? { kode: txt(k.objek.kode, 20), nama: txt(k.objek.nama, 150), tarif: Math.min(num(k.objek.tarif, 100), 100), pasal: txt(k.objek.pasal, 20) }
    : null;
  const pph = Math.round((dpp * (objek?.tarif || 0)) / 100);
  return { id: txt(k.id, 40), no: txt(k.no, 60), tanggal: /^\d{4}-\d{2}-\d{2}$/.test(k.tanggal || "") ? k.tanggal : null, nominal, adaPpn, noFaktur: adaPpn ? txt(k.noFaktur, 40) : "", objek, dpp, ppn: nominal - dpp, pph };
}
function cleanKomponen(c) {
  const volume = num(c.volume, 1e7);
  const harga = Math.round(num(c.harga));
  const tarif = Math.min(num(c.tarif, 100), 100);
  const nominal = Math.round(volume * harga);
  return { id: txt(c.id, 40), kelompok: txt(c.kelompok, 20), nama: txt(c.nama, 120), volume, satuan: txt(c.satuan, 20), harga, tarif, nominal, pph: Math.round((nominal * tarif) / 100) };
}
const TIPE_PERORANGAN = ["direksi", "penasihat", "dewan", "pegawai", "perorangan"];
function cleanRek(t) {
  if (!t || typeof t !== "object" || !txt(t.noRek, 40)) return null;
  const sumber = ["terdaftar", "referensi", "baru"].includes(t.sumber) ? t.sumber : "baru";
  return { sumber, bank: txt(t.bank, 60), kodeBank: txt(t.kodeBank, 10), swift: txt(t.swift, 15), noRek: txt(t.noRek, 40), namaRek: txt(t.namaRek, 120) };
}
function cleanPenerima(r) {
  const badan = r.tipe === "badan_usaha";
  const kuitansi = badan ? (Array.isArray(r.kuitansi) ? r.kuitansi : []).slice(0, 200).map(cleanKuitansi) : [];
  const komponen = badan ? [] : (Array.isArray(r.komponen) ? r.komponen : []).slice(0, 200).map(cleanKomponen);
  const rows = badan ? kuitansi : komponen;
  const total = rows.reduce((s, x) => s + x.nominal, 0);
  const pph = rows.reduce((s, x) => s + x.pph, 0);
  return {
    uid: txt(r.uid, 40), kode: txt(r.kode, 30), nama: txt(r.nama, 120), tipe: badan ? "badan_usaha" : (TIPE_PERORANGAN.includes(r.tipe) ? r.tipe : "perorangan"), sub: txt(r.sub, 150),
    rekTujuan: cleanRek(r.rekTujuan),
    bank: txt(r.bank, 60), rekening: txt(r.rekening, 40), npwp: txt(r.npwp, 30), npwpOk: r.npwpOk === true, ktp: txt(r.ktp, 20), ktpOk: r.ktpOk === true,
    ptkp: txt(r.ptkp, 10), unit: txt(r.unit, 60), kuitansi, komponen, total, pph, transfer: total - pph,
  };
}

function sanitize(body = {}) {
  const rincian = (Array.isArray(body.rincian) ? body.rincian : []).slice(0, 200).map(cleanPenerima);
  return {
    skema: METODE[body.skema] ? body.skema : "pembayaran",
    flow: body.flow === "perjalanan_dinas" ? "perjalanan_dinas" : "operasional",
    idAnggaran: String(body.idAnggaran || ""),
    kepemilikan: body.kepemilikan === "sentralisasi" && body.unitSentral?.kode ? "sentralisasi" : "unit",
    unitSentral: body.kepemilikan === "sentralisasi" && body.unitSentral?.kode ? { kode: txt(body.unitSentral.kode, 10), nama: txt(body.unitSentral.nama, 120) } : null,
    keperluan: String(body.keperluan || "").slice(0, 1000),
    tanggalKegiatan: body.tanggalKegiatan || null,
    nilaiPersekot: Math.max(0, Number(body.nilaiPersekot) || 0),
    dokumen: (Array.isArray(body.dokumen) ? body.dokumen : []).slice(0, 50).map((f) => ({
      nama: String(f.nama || "").slice(0, 150),
      ukuran: Number(f.ukuran) || 0,
      jenis: String(f.jenis || "").slice(0, 80),
      tipe: String(f.tipe || "").slice(0, 40),
      url: /^\/uploads\/dokumen\/[\w.-]+$/.test(f.url || "") ? f.url : null,
      ocr: f.ocr && typeof f.ocr === "object" ? cleanOcr(f.ocr) : null,
      // pasangan foto kuitansi -> nota/komponen yang dipilih pengaju di Review (null = otomatis, "-" = bukan bukti)
      targetId: f.targetId ? txt(f.targetId, 40) : null,
    })),
    perjalanan: body.perjalanan && typeof body.perjalanan === "object" ? body.perjalanan : null,
    rincian,
    refId: body.refId ? String(body.refId) : null,
  };
}

function ensureEditable(item) {
  if (!["draft", "revise"].includes(getStatus(item))) {
    throw new HttpError(409, "Hanya dokumen Draft/Revise yang dapat diubah");
  }
}

export function createDocument(body, anggaranLookup) {
  const data = sanitize(body);
  const agg = anggaranLookup?.(data.idAnggaran);
  if (!agg) throw new HttpError(400, "Anggaran kegiatan belum dipilih");
  const total = data.rincian.reduce((s, r) => s + r.total, 0);
  const item = {
    id: nextId(),
    tanggal: today(),
    kantor: "33A",
    metode: METODE[data.skema],
    anggaran: agg.judul,
    nominal: data.skema === "persekot" ? data.nilaiPersekot : total,
    keperluan: data.keperluan,
    status: "Draft",
    statusDate: null,
    verifikator: "Aprillia Wahyuningtyas, A.Md.",
    pengaju: "Satria Arindra.",
    idAnggaran: data.idAnggaran,
    jenis: data.flow === "perjalanan_dinas" ? "Perjalanan Dinas" : "Operasional Umum",
    penyetuju: null,
    verified: false,
    ...data,
  };
  item.pencocokan = hitungPencocokan(item);
  documents.unshift(item);
  return item;
}

export function updateDocument(id, body, anggaranLookup) {
  const item = getDocument(id);
  ensureEditable(item);
  const data = sanitize(body);
  const agg = anggaranLookup?.(data.idAnggaran);
  if (!agg) throw new HttpError(400, "Anggaran kegiatan belum dipilih");
  const total = data.rincian.reduce((s, r) => s + r.total, 0);
  Object.assign(item, data, {
    metode: METODE[data.skema],
    anggaran: agg.judul,
    nominal: data.skema === "persekot" ? data.nilaiPersekot : total,
    jenis: data.flow === "perjalanan_dinas" ? "Perjalanan Dinas" : "Operasional Umum",
  });
  item.pencocokan = hitungPencocokan(item); // rincian bisa berubah -> hitung ulang
  return item;
}

export function submitDocument(id, opts = {}) {
  const item = getDocument(id);
  ensureEditable(item);
  if (!item.keperluan) throw new HttpError(422, "Keperluan pencairan wajib diisi");
  if (item.skema !== "persekot" && !(item.rincian || []).length) {
    throw new HttpError(422, "Rincian biaya belum diisi");
  }
  const saldo = getAnggaran(item.idAnggaran)?.saldo ?? 0;
  const cekSaldo = (butuh) => {
    if (butuh > saldo) throw new HttpError(422, "Saldo anggaran tidak mencukupi");
  };

  if (item.skema === "persekot") {
    const rows = item.rincian || [];
    if (!rows.length) throw new HttpError(422, "Rincian biaya pengaju belum diisi");
    if (rows.some((r) => (r.komponen || []).some((c) => c.kelompok !== "honor"))) {
      throw new HttpError(422, "Persekot kerja hanya boleh memakai kelompok biaya Honor dan Jasa Perorangan");
    }
    const jumlah = rows.reduce((t, r) => t + r.total, 0);
    if (Math.round(jumlah) !== Math.round(item.nilaiPersekot || 0)) throw new HttpError(422, "Jumlah rincian harus sama dengan nilai persekot kerja");
    cekSaldo(item.nilaiPersekot);
    // Persekot kerja: langsung Unrealized (tanpa verifikasi/approval) dan langsung mengurangi anggaran
    pakaiAnggaran(item.idAnggaran, item.nilaiPersekot);
    item.anggaranDipakai = item.nilaiPersekot;
    item.status = "Unrealized";
    item.verified = true;
    item.statusDate = today();
    return item;
  }

  // Hasil pencocokan foto dihitung ulang di server saat submit (bukan dari HP) dan disimpan
  // bersama dokumen, supaya verifikator melihat kondisi saat dokumen dikirim. Tidak menghalangi submit.
  item.pencocokan = hitungPencocokan(item);
  item.alasanPengaju = txt(opts.alasan, 500).trim() || null;

  let ref = null;
  if (item.refId) {
  ref = documents.find((d) => d.id === item.refId);
  const milikSendiri = ref && getStatus(ref) === "realized" && ref.pjId === item.id;
  if (!ref || (getStatus(ref) !== "unrealized" && !milikSendiri)) {
    throw new HttpError(409, "Persekot ini tidak dalam status Unrealized");
  }
    // Selisih realisasi vs persekot: sama -> anggaran tetap; lebih kecil -> kembali; lebih besar -> tambahan beban
    const selisih = item.nominal - (ref.nilaiPersekot || ref.nominal || 0);
    if (selisih > 0) cekSaldo(selisih);
    pakaiAnggaran(item.idAnggaran, selisih);
    item.anggaranDipakai = selisih;
    item.nilaiPersekotRef = ref.nilaiPersekot || ref.nominal || 0;
    ref.status = "Realized";
    ref.statusDate = today();
    ref.pjId = item.id;
  } else {
    cekSaldo(item.nominal);
    pakaiAnggaran(item.idAnggaran, item.nominal);
    item.anggaranDipakai = item.nominal;
  }
  // Diajukan ulang setelah Revise: catatan lama dipindah ke riwayat, dokumen tetap (id sama)
  if (item.catatanRevisi) {
    item.riwayatRevisi = [...(item.riwayatRevisi || []), { tanggal: today(), catatan: item.catatanRevisi }];
    item.catatanRevisi = null;
  }
  item.statusDate = today();
  item.status = "Submitted";
  item.verified = false;
  // Penanda pengajuan ke-n: setiap submit ulang (mis. setelah dikembalikan) dianggap dokumen baru
  // bagi approver, sehingga Dokumen Pengajuan & Pencairan terkunci lagi dan harus dibaca ulang.
  item.diajukanPada = new Date().toISOString();
  delete item.tteDraft; // kode TTE lama tidak berlaku untuk pengajuan baru
  return item;
}

// Data contoh: dokumen bawaan (seed) belum punya rincian & lampiran, jadi dibuatkan agar halaman
// detail approval/verifikasi punya isi. Total rincian = nominal dokumen.
function seedCopy() {
  return structuredClone(seed).map((d) => {
    if (d.rincian) {
      const doc = { ...d, rincian: d.rincian.map(cleanPenerima), dokumen: d.dokumen || [] };
      doc.nominal = doc.rincian.reduce((s, r) => s + r.total, 0);
      if (getStatus(doc) === "draft") doc.pencocokan = hitungPencocokan(doc);
      return doc;
    }
    const nominal = Number(d.nominal) || 0;
    const bagianBadan = Math.round(nominal * 0.4);
    const bagianOrang = nominal - bagianBadan;
    const rincian = [
      cleanPenerima({
        uid: `seed-${d.id}-1`, kode: "RC100000470", nama: "PT Toyota Motor Manufacturing Indonesia", tipe: "badan_usaha", sub: "Ahmad Rizki Pratama",
        bank: "Bank BNI", rekening: "061-880-2201", npwp: "01.234.567.8-091.000", npwpOk: true, ktp: "1234567890123456", ktpOk: true, ptkp: "-", unit: "J13 - Jakarta Salemba",
        kuitansi: [{ id: `k-${d.id}-1`, no: `INV-${d.id.slice(-4)}-A`, tanggal: d.tanggal, nominal: bagianBadan, adaPpn: true, noFaktur: "010.000-26.00000001",
          objek: { kode: "23-100-01", nama: "Jasa Teknik (contoh)", tarif: 2, pasal: "PPh Psl 23" } }],
      }),
      cleanPenerima({
        uid: `seed-${d.id}-2`, kode: "131230122", nama: "Siti Rahmawati", tipe: "perorangan", sub: "Kementerian Sosial",
        bank: "BCA", rekening: "220-455-1980", npwp: "12-34.39843.883023", npwpOk: false, ktp: "1234567890123456", ktpOk: true, ptkp: "K/3", unit: "J13 - Jakarta Salemba",
        komponen: [{ id: `c-${d.id}-1`, kelompok: "honor", nama: "Honor narasumber", volume: 1, satuan: "Kegiatan", harga: bagianOrang, tarif: 5 }],
      }),
    ];
    const dokumen = [
      { nama: "Kuitansi.pdf", ukuran: 820000, tipe: "application/pdf", jenis: "Kuitansi / Invoice", url: null },
      { nama: "BA-Penyelesaian-Pekerjaan.pdf", ukuran: 1450000, tipe: "application/pdf", jenis: "B.A. Penyelesaian Pekerjaan", url: null },
      { nama: "Laporan-Kegiatan.pdf", ukuran: 2300000, tipe: "application/pdf", jenis: "Laporan Kegiatan", url: null },
      { nama: "Faktur-Pajak.pdf", ukuran: 510000, tipe: "application/pdf", jenis: "Dokumen Perpajakan", url: null },
    ];
    const doc = { ...d, rincian, dokumen };
    if (getStatus(doc) === "draft") doc.pencocokan = hitungPencocokan(doc);
    return doc;
  });
}

documents = seedCopy();
