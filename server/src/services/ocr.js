// OCR lokal dengan PaddleOCR (model PP-OCRv3, ONNX) lewat ppu-paddle-ocr + onnxruntime-node.
// Model disimpan di server/models/ppocr (ikut di proyek), jadi tidak ada unduhan atau internet saat berjalan,
// dan tidak ada data kuitansi yang dikirim ke luar.
// Dibanding Tesseract, PaddleOCR jauh lebih tahan terhadap foto HP (kecil, buram, miring, berbayang).
import { PaddleOcrService } from "ppu-paddle-ocr";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { readFile } from "node:fs/promises";

const MODEL_DIR = join(dirname(fileURLToPath(import.meta.url)), "../../models/ppocr");

// Ambang batas penilaian jenis tulisan. Setel dengan kuitansi asli: npm run ocr:uji -w server -- <folder>
export const THRESHOLD = {
  minBaris: 2, // kurang dari ini: tidak ada teks yang terbaca
  tidakJelasMaxConf: 0.6, // rata-rata keyakinan di bawah ini: foto terlalu buram/gelap
  barisPecah: 0.2, // satu baris dianggap "tulisan tangan" bila >= 20% potongannya kata/angka yang terbelah
  campuranMin: 0.12, // >= 12% baris tulisan tangan -> campuran
  tulisMin: 0.4, // >= 40% baris tulisan tangan -> tulisan tangan
};

let servicePromise = null;
const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
function getService() {
  servicePromise ??= (async () => {
    const [det, rec, dict] = await Promise.all(["det.onnx", "rec.onnx", "dict.txt"].map((f) => readFile(join(MODEL_DIR, f))));
    const svc = new PaddleOcrService({ model: { detection: ab(det), recognition: ab(rec), charactersDictionary: ab(dict) } });
    await svc.initialize();
    return svc;
  })();
  servicePromise.catch(() => (servicePromise = null)); // gagal start -> coba lagi di permintaan berikutnya
  return servicePromise;
}

// OCR satu per satu supaya RAM server aman saat banyak foto diunggah bersamaan
let antrean = Promise.resolve();
const giliran = (fn) => (antrean = antrean.then(fn, fn));

const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

// Tulisan tangan cenderung terbaca sebagai kata/angka yang terbelah ("Su d ahterima", "R p 1 500.0 00"),
// sedangkan huruf cetak terbaca utuh. Kata pendek yang memang umum tidak dihitung.
const KATA_PENDEK = new Set(["di", "ke", "no", "rp", "pt", "cv", "jl", "ud", "dr", "ir", "sh", "se", "tgl", "a", "b", "c", "x", "&"]);
function porsiPecah(text) {
  const tok = text.split(/\s+/).filter(Boolean);
  if (tok.length < 2) return 0;
  const frag = tok.filter((w) => {
    const c = w.replace(/[^A-Za-z0-9]/g, "");
    return c.length > 0 && c.length <= 2 && !KATA_PENDEK.has(w.toLowerCase().replace(/[:.,]/g, ""));
  });
  return frag.length / tok.length;
}

export function nilaiFitur(items) {
  const baris = items.filter((x) => /[A-Za-z0-9]/.test(x.text));
  const conf = baris.map((x) => x.confidence);
  const tangan = baris.filter((x) => porsiPecah(x.text) >= THRESHOLD.barisPecah).length;
  return {
    jumlahBaris: baris.length,
    rataKeyakinan: Math.round(mean(conf) * 1000) / 1000,
    persenBarisTangan: baris.length ? Math.round((tangan / baris.length) * 100) : 0,
  };
}

export function klasifikasi(f) {
  if (f.jumlahBaris < THRESHOLD.minBaris) return { jenis: "tidak_terbaca", skor: 0 };
  if (f.rataKeyakinan < THRESHOLD.tidakJelasMaxConf) return { jenis: "tidak_jelas", skor: Math.round(f.rataKeyakinan * 100) };
  // skor 0..100: makin tinggi makin "cetak/digital"
  const skor = Math.round(Math.max(0, Math.min(100, f.rataKeyakinan * 100 - f.persenBarisTangan * 0.6)));
  const porsi = f.persenBarisTangan / 100;
  if (porsi >= THRESHOLD.tulisMin) return { jenis: "tulis_tangan", skor };
  if (porsi >= THRESHOLD.campuranMin) return { jenis: "campuran", skor };
  return { jenis: "cetak", skor };
}

// Ikuti orientasi EXIF kamera HP dan batasi ukuran (PaddleOCR bekerja baik di gambar apa adanya,
// jadi tidak perlu diolah seperti untuk Tesseract)
async function siapkan(buffer) {
  return sharp(buffer).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).png().toBuffer();
}

export function analisisGambar(filePath) {
  return giliran(async () => {
    const img = await siapkan(await readFile(filePath));
    const svc = await getService();
    const r = await svc.recognize(ab(img));
    const items = (r.lines || []).flat();
    const fitur = nilaiFitur(items);
    return { ...klasifikasi(fitur), fitur, teks: String(r.text || "").trim().slice(0, 1500) };
  });
}

export async function tutupOcr() {
  if (servicePromise) (await servicePromise).destroy();
  servicePromise = null;
}

// ---------------------------------------------------------------------------
// Adaptor untuk tampilan form: bentuk hasil sama dengan yang dibaca StepDokumen.vue
// (jenisTulisan, jenisDokumen, keyakinan, nominal, tanggal, pihak, ringkasan, catatan).
// Semua diproses di server ini; tidak ada data yang dikirim ke layanan luar.
// ---------------------------------------------------------------------------
export const ocrEnabled = () => true;

const BULAN = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12 };

// ---------- Terbilang: "Delapan juta rupiah" -> 8000000 ----------
// Angka di foto mudah salah baca (mis. "Rp8.000.000" tulisan bergaya tangan terbaca "Rp38.000.000"
// karena huruf "p" menempel dengan angka 8), sedangkan kata terbilang jauh lebih stabil dibaca OCR.
const KATA_ANGKA = {
  nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9,
  sepuluh: "x10", sebelas: "x11", seratus: "x100", seribu: "x1000", sejuta: "x1000000",
  belas: "belas", puluh: "puluh", ratus: "ratus", ribu: 1e3, juta: 1e6, miliar: 1e9, milyar: 1e9, triliun: 1e12,
};
const DAFTAR_KATA = Object.keys(KATA_ANGKA);
function jarakKata(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
// kata hasil OCR -> kata angka terdekat (toleran 1 huruf salah, 2 untuk kata panjang)
function kenaliKata(w) {
  if (KATA_ANGKA[w] !== undefined) return w;
  if (w.length < 4) return null;
  let best = null, bd = 9;
  for (const k of DAFTAR_KATA) { const d = jarakKata(w, k); if (d < bd) { bd = d; best = k; } }
  return bd <= (w.length >= 7 ? 2 : 1) ? best : null;
}
// Pecah huruf yang menempel menjadi kata angka ("delapanjutarupiah" -> delapan juta rupiah),
// boleh salah 1-2 huruf per kata (hasil OCR). Dynamic programming: biaya = jumlah huruf salah + huruf dibuang.
const KAMUS_SEG = [...DAFTAR_KATA, "rupiah"];
function segmentasi(huruf) {
  const n = huruf.length;
  const best = Array(n + 1).fill(Infinity), dari = Array(n + 1).fill(null);
  best[0] = 0;
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue;
    if (best[i] + 1 < best[i + 1]) { best[i + 1] = best[i] + 1; dari[i + 1] = [i, null]; } // buang 1 huruf (noise)
    for (const w of KAMUS_SEG) {
      const tol = w.length >= 7 ? 2 : w.length >= 4 ? 1 : 0;
      for (let L = Math.max(1, w.length - tol); L <= w.length + tol && i + L <= n; L++) {
        const d = jarakKata(huruf.slice(i, i + L), w);
        if (d > tol) continue;
        if (best[i] + d < best[i + L]) { best[i + L] = best[i] + d; dari[i + L] = [i, w]; }
      }
    }
  }
  const kata = [];
  for (let j = n; j > 0; ) { const [i, w] = dari[j]; if (w) kata.unshift(w); j = i; }
  return { kata, biaya: best[n] };
}

export function bacaTerbilang(teks) {
  const baris = String(teks || "").toLowerCase().split("\n");
  // baris berlabel "terbilang", atau baris yang berisi kata angka + "rupiah"
  const calon = [];
  baris.forEach((l, i) => {
    if (/terb[a-z]{0,2}l?[a-z]{0,3}ng|terbilang/.test(l)) calon.push(l.replace(/^.*?terb[a-z]*\s*:?/, "") + " " + (baris[i + 1] || ""));
    else if (/rup[a-z]{0,2}h|juta|ribu|ratus/.test(l)) calon.push(l);
  });
  for (const c of calon) {
    let huruf = c.replace(/[^a-z]/g, "");
    const r = huruf.search(/rup[i1l]?a?h/);
    if (r > 0) huruf = huruf.slice(0, r + 6);
    if (huruf.length < 4) continue;
    const { kata, biaya } = segmentasi(huruf);
    if (biaya > Math.max(3, huruf.length * 0.25)) continue; // terlalu banyak huruf asing: bukan terbilang
    let total = 0, grup = 0, digit = 0, dikenal = 0;
    for (const k of kata) {
      if (k === "rupiah") break;
      dikenal++;
      const v = KATA_ANGKA[k];
      if (typeof v === "number" && v < 10) { grup += digit; digit = v; }
      else if (v === "belas") { grup += 10 + digit; digit = 0; }
      else if (v === "puluh") { grup += digit * 10; digit = 0; }
      else if (v === "ratus") { grup += digit * 100; digit = 0; }
      else if (typeof v === "string" && v.startsWith("x")) {
        const n = Number(v.slice(1));
        if (n >= 1000) total += n; else grup += n;
      } else if (typeof v === "number") { total += (grup + digit || 1) * v; grup = 0; digit = 0; }
    }
    total += grup + digit;
    if (dikenal && total > 0) return total;
  }
  return null;
}

// "8.000.000" -> 8000000, "2.775.000,00" -> 2775000 (sen dibuang).
// Format rusak hasil salah baca (mis. "1.500.00", satu angka 0 hilang) dianggap tidak terbaca, bukan ditebak.
function angkaRupiah(x) {
  let s = x;
  const sen = s.match(/([.,])(\d{1,2})$/);
  if (sen) {
    const lain = (s.slice(0, -sen[0].length).match(/[.,]/g) || []);
    if (lain.length && lain.includes(sen[1])) return NaN;
    s = s.slice(0, -sen[0].length);
  }
  const bagian = s.split(/[.,]/);
  if (bagian.length > 1 && bagian.slice(1).some((b) => b.length !== 3)) return NaN;
  return Number(bagian.join(""));
}

export function ekstrakData(teks) {
  const t = String(teks || "");
  // Nominal setelah "Rp" (PaddleOCR kadang membaca "Rp" sebagai "ap", dan angka 0 sebagai huruf o/O)
  const uangDari = (s) => [...s.matchAll(/(?:R\s?p|\bap)\.?\s*:?\s*([\dOo](?:[\dOo]|[.,](?=[\dOo]))*)/gi)]
    .map((m) => m[1].replace(/[Oo]/g, "0"))
    .filter((x) => /\d/.test(x) && /\d{3}/.test(x.replace(/[.,]/g, "")))
    .map(angkaRupiah)
    .filter((n) => n > 0);
  const uang = uangDari(t);
  // angka pada baris berlabel jumlah/total/sebesar lebih dipercaya daripada sekadar angka terbesar
  // (tanpa batas kata, karena spasi sering hilang: "Uangsejumlah")
  const barisJumlah = t.split("\n").filter((l) => /(jumlah|sebesar|total)/i.test(l));
  const uangLabel = barisJumlah.flatMap(uangDari);
  const angka = uangLabel.length ? Math.max(...uangLabel) : uang.length ? Math.max(...uang) : null;
  // nominal: bila ada terbilang, terbilang menjadi pembanding; angka yang sama dengan terbilang dipakai
  const terbilang = bacaTerbilang(t);
  let nominal = angka, nominalSumber = angka ? "angka" : null, catatanNominal = null;
  if (terbilang) {
    if (uang.includes(terbilang)) { nominal = terbilang; nominalSumber = "angka_terbilang"; }
    else {
      nominal = terbilang;
      nominalSumber = "terbilang";
      if (angka) catatanNominal = `Angka terbaca Rp ${angka.toLocaleString("id-ID")}, terbilang Rp ${terbilang.toLocaleString("id-ID")}; dipakai terbilang`;
    }
  }
  // tanggal: "12 Oktober 2026" atau "12/10/2026"
  let tanggal = null;
  const a = t.match(/(\d{1,2})\s*(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)\s*(\d{4})/i);
  const b = t.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  const p = (n) => String(n).padStart(2, "0");
  if (a) tanggal = `${a[3]}-${p(BULAN[a[2].toLowerCase()])}-${p(a[1])}`;
  else if (b && +b[2] >= 1 && +b[2] <= 12) tanggal = `${b[3]}-${p(b[2])}-${p(b[1])}`;
  const pihak = (t.match(/terima\s*dari\s*:?\s*([^\n]{3,80})/i)?.[1] || "").trim() || null;
  let jenisDokumen = "lainnya";
  if (/faktur\s+pajak/i.test(t)) jenisDokumen = "faktur_pajak";
  // toleran salah baca: huruf I tipis sering hilang ("KUTANS", "KWTANS", "Kwitdnsi"); kuitansi juga dikenali
  // dari frasa khasnya
  else if (/k\s?[uw]?\s?[i1l]?\s?t\s?[a-z]?\s?n\s?s\s?[i1l]?\b/i.test(t) || /terima\s*dari|terbilang|untuk\s*pembayaran/i.test(t)) jenisDokumen = "kuitansi";
  else if (/inv[o0]ice/i.test(t)) jenisDokumen = "invoice";
  else if (/laporan/i.test(t)) jenisDokumen = "laporan";
  else if (/struk|total\s+bayar/i.test(t)) jenisDokumen = "struk";
  // nomor kuitansi/invoice, faktur pajak (16 digit, mis. 010.000-26.12345678), dan indikasi PPN
  // Nomor dengan kata kunci (No. Invoice/Kuitansi/Nota) didahulukan, supaya alamat "Jl. ... No. 21" tidak terambil.
  // "No"/"Nomor" harus berdiri sendiri, supaya "November" tidak terbaca sebagai nomor.
  const NOMOR = "([A-Z0-9][A-Z0-9/.\\-]{2,29})";
  const nomorKunci = t.match(new RegExp(`\\b(?:nomor|no)\\s*\\.?\\s*(?:invoice|kuitansi|kwitansi|nota|faktur|bukti|ref|transaksi)\\s*[:.]?\\s*${NOMOR}`, "i"))?.[1];
  const nomorUmum = t.split("\n").filter((l) => !/\b(jl|jln|jalan|alamat|telp|tlp|hp|rt|rw)\b/i.test(l))
    .map((l) => l.match(new RegExp(`\\b(?:nomor|no\\.|no(?=\\s|:))\\s*[:.]?\\s*${NOMOR}`, "i"))?.[1]).find(Boolean);
  const nomor = (nomorKunci || nomorUmum || "").replace(/[.\-]+$/, "") || null;
  const noFaktur = t.match(/\b\d{3}[.\-]?\d{3}[.\-]?\d{2}[.\-]?\d{8}\b/)?.[0] || null;
  const adaPpn = /\bppn\b|pajak\s+pertambahan/i.test(t) || !!noFaktur;
  return { nominal, nominalAngka: angka, terbilang, nominalSumber, catatanNominal, tanggal, pihak, jenisDokumen, nomor, noFaktur, adaPpn };
}

const JENIS_TULISAN = { cetak: "mesin_cetak", tulis_tangan: "tulis_tangan", campuran: "campuran", tidak_jelas: "tidak_terbaca", tidak_terbaca: "tidak_terbaca" };

export async function analyzeFile(filePath) {
  if (!/\.(jpe?g|png|webp)$/i.test(filePath)) {
    return { jenisTulisan: "tidak_terbaca", jenisDokumen: "lainnya", nominal: null, tanggal: null, pihak: null, ringkasan: "", keyakinan: "rendah", catatan: "PDF belum dianalisis, hanya foto/gambar" };
  }
  const r = await analisisGambar(filePath);
  const d = ekstrakData(r.teks);
  const keyakinan = r.jenis === "cetak" && r.skor >= 85 && r.fitur.jumlahBaris >= 4 ? "tinggi" : r.skor >= 65 && !["tidak_jelas", "tidak_terbaca"].includes(r.jenis) ? "sedang" : "rendah";
  const catatan =
    r.jenis === "tidak_jelas" ? "Foto kurang jelas (buram/gelap), sebaiknya ambil ulang"
    : r.jenis === "tidak_terbaca" ? "Tidak ada teks yang terbaca"
    : d.catatanNominal || (r.jenis === "tulis_tangan" || r.jenis === "campuran" ? "Ada tulisan tangan; periksa nominal dan tanggal sekilas" : null);
  return {
    jenisTulisan: JENIS_TULISAN[r.jenis],
    jenisDokumen: d.jenisDokumen,
    nominal: d.nominal,
    nominalAngka: d.nominalAngka,
    terbilang: d.terbilang,
    nominalSumber: d.nominalSumber,
    tanggal: d.tanggal,
    pihak: d.pihak,
    nomor: d.nomor,
    noFaktur: d.noFaktur,
    adaPpn: d.adaPpn,
    ringkasan: r.teks.replace(/\s+/g, " ").slice(0, 160),
    teks: r.teks.slice(0, 1500), // teks lengkap untuk mencocokkan nama penerima
    keyakinan,
    catatan,
  };
}
