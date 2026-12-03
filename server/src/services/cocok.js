// Pencocokan foto kuitansi (dokumen pendukung, hasil OCR) dengan rincian biaya.
//
// Foto bukti = dokumen pendukung berjenis "Kuitansi / Invoice" yang berupa gambar (diunggah di langkah 2).
// Satu "target" = satu baris rincian yang butuh bukti (diisi di langkah 3):
//   - badan usaha : satu target per kuitansi / nota
//   - perorangan  : satu target per komponen biaya
// Di langkah 4 (Review) foto dipasangkan OTOMATIS ke target yang paling cocok; pengaju bisa mengoreksi
// pasangan (disimpan di dokumen.targetId; "-" = foto ini bukan bukti rincian).
// Hasil per target:
//   cocok      : nominal terbaca sama, tidak ada data lain yang berbeda
//   berbeda    : ada data yang terbaca tapi tidak sama (nominal, nomor, atau tanggal)
//   cek_manual : nominal tidak terbaca / foto tidak jelas -> verifikator memeriksa sendiri
//   belum_foto : belum ada foto
// Hasilnya TIDAK menghalangi submit; hanya penanda untuk verifikator.

export const JENIS_BUKTI = "Kuitansi / Invoice";
const STATUS_URUT = ["berbeda", "cek_manual", "belum_foto", "cocok"];

// ---------- daftar target dari rincian ----------
export function daftarTarget(rincian = []) {
  const out = [];
  for (const r of rincian) {
    if (r.tipe === "badan_usaha") {
      for (const k of r.kuitansi || []) {
        out.push({
          targetId: k.id, jenis: "nota", penerimaUid: r.uid, penerima: r.nama,
          label: k.no ? `Nota ${k.no}` : "Nota tanpa nomor",
          nominal: k.nominal, dpp: k.dpp, no: k.no || "", tanggal: k.tanggal || null,
        });
      }
    } else {
      for (const c of r.komponen || []) {
        out.push({
          targetId: c.id, jenis: "komponen", penerimaUid: r.uid, penerima: r.nama,
          label: c.nama || "Komponen", nominal: c.nominal, dpp: null, no: "", tanggal: null,
        });
      }
    }
  }
  return out;
}

// ---------- normalisasi ----------
// Nomor nota: buang spasi & tanda baca, samakan huruf yang sering tertukar oleh OCR (O/0, I/L/1)
export const normNomor = (s) =>
  String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");

const normTeks = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const KATA_UMUM = new Set(["PT", "CV", "TBK", "PERSERO", "UD", "KOPERASI", "YAYASAN", "BIN", "BINTI", "DAN", "THE"]);

function jarak(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

// Berapa bagian nama penerima yang muncul di teks foto (0..1). Toleran salah baca 1 huruf.
export function kemiripanNama(nama, teks) {
  const kata = normTeks(nama).split(" ").filter((k) => k.length >= 3 && !KATA_UMUM.has(k));
  if (!kata.length) return 0;
  const isi = normTeks(teks);
  const kataTeks = new Set(isi.split(" "));
  const ketemu = kata.filter((k) => isi.includes(k) || (k.length >= 5 && [...kataTeks].some((t) => jarak(k, t) <= 1)));
  return ketemu.length / kata.length;
}

const samaAngka = (a, b) => a != null && b != null && Math.abs(Number(a) - Number(b)) <= 1;

// ---------- cocokkan satu target dengan satu foto ----------
export function cocokkan(t, foto) {
  const terbaca = foto?.ocr || null;
  const base = {
    targetId: t.targetId, jenis: t.jenis, penerimaUid: t.penerimaUid, penerima: t.penerima, label: t.label,
    rincian: { nominal: t.nominal, dpp: t.dpp, no: t.no, tanggal: t.tanggal, nama: t.penerima },
    buktiId: foto?.id || null, url: foto?.url || null,
  };
  if (!foto) return { ...base, status: "belum_foto", cek: {}, terbaca: null, catatan: "Belum ada foto" };

  const cek = {};
  // nominal: sama dengan nominal rincian, atau sama dengan DPP (nota mencantumkan harga sebelum PPN)
  // Kandidat nominal: hasil akhir OCR + angka dan terbilang bila keduanya berbeda (salah satu bisa salah baca)
  const kandidat = [terbaca?.nominal, terbaca?.nominalAngka, terbaca?.terbilang].filter((n) => n > 0);
  if (!kandidat.length) cek.nominal = "tidak_terbaca";
  else if (kandidat.some((n) => samaAngka(n, t.nominal))) cek.nominal = "sama";
  else if (t.dpp && t.dpp !== t.nominal && kandidat.some((n) => samaAngka(n, t.dpp))) cek.nominal = "sama_dpp";
  // Selisih hanya 1 digit (mis. 38.000.000 vs 8.000.000, 3.000.000 vs 8.000.000): kemungkinan salah baca OCR,
  // jadi "cek manual" (kuning), bukan "berbeda" (merah)
  else if (kandidat.some((n) => jarak(String(Math.round(n)), String(Math.round(t.nominal))) === 1)) cek.nominal = "mirip";
  else cek.nominal = "beda";

  if (t.jenis === "nota") {
    if (!t.no) cek.nomor = "tidak_ada";
    else if (!terbaca?.nomor) cek.nomor = "tidak_terbaca";
    else {
      const a = normNomor(terbaca.nomor), b = normNomor(t.no);
      cek.nomor = a === b || (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a))) ? "sama" : "beda";
    }
    if (!t.tanggal) cek.tanggal = "tidak_ada";
    else if (!terbaca?.tanggal) cek.tanggal = "tidak_terbaca";
    else cek.tanggal = terbaca.tanggal === t.tanggal ? "sama" : "beda";
  }

  // nama penerima: hanya penanda "ditemukan / tidak ditemukan", tidak pernah dianggap berbeda
  // (OCR sering melewatkan nama, terutama tulisan tangan)
  const teks = terbaca?.teks || terbaca?.ringkasan || "";
  cek.nama = teks ? (kemiripanNama(t.penerima, teks) >= 0.6 ? "sama" : "tidak_ditemukan") : "tidak_terbaca";

  const tidakJelas = !terbaca || terbaca.jenisTulisan === "tidak_terbaca";
  let status, catatan = null;
  if (tidakJelas) {
    status = "cek_manual";
    catatan = terbaca?.catatan || "Foto tidak terbaca, periksa manual";
  } else if (Object.values(cek).includes("beda")) {
    status = "berbeda";
    catatan = Object.entries(cek).filter(([, v]) => v === "beda").map(([k]) => LABEL_CEK[k]).join(", ") + " tidak sama";
  } else if (cek.nominal === "mirip") {
    status = "cek_manual";
    catatan = `Nominal terbaca Rp ${Number(terbaca.nominal).toLocaleString("id-ID")}, hanya beda 1 digit dari rincian; kemungkinan salah baca, periksa manual`;
  } else if (cek.nominal === "tidak_terbaca") {
    status = "cek_manual";
    catatan = "Nominal tidak terbaca, periksa manual";
  } else {
    status = "cocok";
    if (["tulis_tangan", "campuran"].includes(terbaca.jenisTulisan)) catatan = "Tulisan tangan: angka terbaca sama, tetap periksa sekilas";
    if (terbaca.nominalSumber === "terbilang" && terbaca.nominalAngka)
      catatan = `Angka (Rp ${terbaca.nominalAngka.toLocaleString("id-ID")}) dan terbilang (Rp ${terbaca.terbilang.toLocaleString("id-ID")}) di foto terbaca berbeda; salah satunya sama dengan rincian, periksa sekilas`;
  }
  return { ...base, status, cek, terbaca: ringkasOcr(terbaca), catatan };
}

const LABEL_CEK = { nominal: "Nominal", nomor: "Nomor", tanggal: "Tanggal", nama: "Nama" };

const ringkasOcr = (o) =>
  o ? { nominal: o.nominal ?? null, nominalAngka: o.nominalAngka ?? null, terbilang: o.terbilang ?? null, nominalSumber: o.nominalSumber ?? null, nomor: o.nomor ?? null, tanggal: o.tanggal ?? null, jenisTulisan: o.jenisTulisan || null, keyakinan: o.keyakinan || null } : null;

// ---------- foto bukti dari dokumen pendukung ----------
const isGambar = (d) => /^image\//.test(d.tipe || "") || /\.(jpe?g|png|webp)$/i.test(d.url || "");
export const fotoBukti = (dokumen = []) =>
  dokumen
    .filter((d) => d.jenis === JENIS_BUKTI && d.url && isGambar(d) && d.targetId !== "-")
    .map((d) => ({ id: d.url, url: d.url, nama: d.nama, ocr: d.ocr || null, pasangan: d.targetId || null }));

// Skor kemiripan foto dengan satu target: nominal paling kuat, lalu nomor nota, tanggal, nama.
function skor(t, ocr) {
  let s = 0;
  const kandidat = [ocr?.nominal, ocr?.nominalAngka, ocr?.terbilang].filter((n) => n > 0);
  if (kandidat.some((n) => samaAngka(n, t.nominal) || (t.dpp && samaAngka(n, t.dpp)))) s += 10;
  else if (kandidat.some((n) => jarak(String(Math.round(n)), String(Math.round(t.nominal))) === 1)) s += 4; // kemungkinan salah baca 1 digit
  if (t.no && ocr?.nomor) {
    const a = normNomor(ocr.nomor), b = normNomor(t.no);
    if (a === b || (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a)))) s += 8;
  }
  if (t.tanggal && ocr?.tanggal === t.tanggal) s += 3;
  const teks = ocr?.teks || ocr?.ringkasan || "";
  if (teks && kemiripanNama(t.penerima, teks) >= 0.6) s += 2;
  return s;
}

// Pasangkan semua foto ke target. Urutan: pasangan pilihan pengaju dulu, lalu otomatis
// (pasangan dengan skor tertinggi lebih dulu). Sisa satu foto + satu target kosong ikut dipasangkan.
export function pasangkan(rincian, dokumen) {
  const targets = daftarTarget(rincian);
  const valid = new Set(targets.map((t) => t.targetId));
  const fotos = fotoBukti(dokumen);
  const fotoKe = new Map(); // targetId -> foto
  const otomatis = new Set(); // url foto yang dipasangkan otomatis
  const sisa = [];
  for (const f of fotos) {
    if (f.pasangan && valid.has(f.pasangan) && !fotoKe.has(f.pasangan)) fotoKe.set(f.pasangan, f);
    else sisa.push(f);
  }
  const calon = [];
  for (const f of sisa) for (const t of targets) {
    if (fotoKe.has(t.targetId)) continue;
    const n = skor(t, f.ocr);
    if (n > 0) calon.push([n, f, t]);
  }
  calon.sort((a, b) => b[0] - a[0]);
  const terpakai = new Set();
  for (const [, f, t] of calon) {
    if (terpakai.has(f.id) || fotoKe.has(t.targetId)) continue;
    fotoKe.set(t.targetId, f);
    terpakai.add(f.id);
    otomatis.add(f.id);
  }
  let lepas = sisa.filter((f) => !terpakai.has(f.id));
  const kosong = targets.filter((t) => !fotoKe.has(t.targetId));
  if (lepas.length === 1 && kosong.length === 1) {
    fotoKe.set(kosong[0].targetId, lepas[0]);
    otomatis.add(lepas[0].id);
    lepas = [];
  }
  return { targets, fotoKe, otomatis, lepas };
}

// ---------- seluruh dokumen ----------
export function hitungPencocokan(doc) {
  const { targets, fotoKe, otomatis, lepas } = pasangkan(doc.rincian || [], doc.dokumen || []);
  const items = targets.map((t) => {
    const f = fotoKe.get(t.targetId);
    return { ...cocokkan(t, f), nama: f?.nama || null, otomatis: f ? otomatis.has(f.id) : false };
  });
  const ringkasan = { cocok: 0, berbeda: 0, cek_manual: 0, belum_foto: 0, total: items.length };
  for (const it of items) ringkasan[it.status]++;
  return {
    waktu: new Date().toISOString(),
    ringkasan,
    tanpaTarget: lepas.length,
    lepas: lepas.map((f) => ({ url: f.url, nama: f.nama, nominal: f.ocr?.nominal ?? null })),
    items,
  };
}
