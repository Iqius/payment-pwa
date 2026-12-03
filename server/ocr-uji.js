// Uji OCR (PaddleOCR lokal) pada sekumpulan foto kuitansi Anda:
//   npm run ocr:uji -w server -- "C:\\folder\\kuitansi"
// Menampilkan jenis tulisan, nominal (angka & terbilang), nomor, tanggal, dan fitur tiap gambar.
// Dipakai untuk menyetel THRESHOLD di src/services/ocr.js.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { analyzeFile, analisisGambar, tutupOcr } from "./src/services/ocr.js";

const dir = process.argv[2];
if (!dir) { console.log("Pemakaian: npm run ocr:uji -w server -- <folder gambar>"); process.exit(1); }
const rp = (n) => (n ? "Rp " + n.toLocaleString("id-ID") : "-");
for (const f of readdirSync(dir).filter((x) => /\.(jpe?g|png|webp)$/i.test(x)).sort()) {
  const t0 = Date.now();
  const r = await analyzeFile(join(dir, f));
  const { fitur } = await analisisGambar(join(dir, f));
  console.log(
    f.slice(0, 34).padEnd(35), (r.jenisTulisan || "").padEnd(13), "nominal", rp(r.nominal).padEnd(15),
    `(angka ${rp(r.nominalAngka)}, terbilang ${rp(r.terbilang)})`, "no", r.nomor || "-", "tgl", r.tanggal || "-",
    `| baris ${fitur.jumlahBaris}, yakin ${fitur.rataKeyakinan}, baris-tangan ${fitur.persenBarisTangan}% | ${Date.now() - t0} ms`,
  );
}
await tutupOcr();
