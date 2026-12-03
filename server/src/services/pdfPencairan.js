// Dokumen Pelengkap (dulu "Dokumen Pencairan"): semua dokumen pendukung (foto & PDF) + struk pembayaran digabung menjadi SATU file PDF.
// Dipakai halaman Approval (dilihat berurutan sebelum approve) dan bisa diunduh.
// Urutan: halaman daftar isi -> dokumen pendukung sesuai urutan unggah -> struk pembayaran.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, basename } from "node:path";
import { DOKUMEN_DIR } from "../routes/uploads.js";
import { UPLOAD_DIR as STRUK_DIR } from "./documents.js";

const A4 = [595.28, 841.89];
const M = 28; // margin
// Font standar PDF hanya mendukung huruf Latin dasar: ganti karakter lain supaya tidak error
const aman = (s) => String(s ?? "").replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
const rp = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");

function fileDari(url) {
  if (/^\/uploads\/dokumen\/[\w.-]+$/.test(url || "")) return join(DOKUMEN_DIR, basename(url));
  if (/^\/uploads\/struk\/[\w.-]+$/.test(url || "")) return join(STRUK_DIR, basename(url));
  return null;
}

function tulisBaris(page, font, teks, x, y, size = 10, warna = rgb(0.2, 0.25, 0.33), maxW = A4[0] - 2 * M) {
  let t = aman(teks);
  while (t.length > 3 && font.widthOfTextAtSize(t, size) > maxW) t = t.slice(0, -4) + "...";
  page.drawText(t, { x, y, size, font, color: warna });
}

// Halaman pengganti bila file tidak ada / gagal dibaca
function halamanKosong(pdf, font, judul, pesan) {
  const p = pdf.addPage(A4);
  tulisBaris(p, font, judul, M, A4[1] - M - 14, 12, rgb(0.06, 0.09, 0.16));
  tulisBaris(p, font, pesan, M, A4[1] - M - 36, 10, rgb(0.6, 0.15, 0.15));
}

export async function buatPdfPencairan(doc) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(aman(`Dokumen Pelengkap ${doc.id}`));
  pdf.setCreator("Payment3");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const tebal = await pdf.embedFont(StandardFonts.HelveticaBold);

  const sumber = [
    ...(doc.dokumen || []).map((d) => ({ judul: d.jenis || "Dokumen pendukung", nama: d.nama, url: d.url, tipe: d.tipe || "" })),
    ...(doc.strukUrl ? [{ judul: "Struk Pembayaran", nama: basename(doc.strukUrl), url: doc.strukUrl, tipe: "image/" }] : []),
  ];

  // ---- halaman 1: daftar isi ----
  const sampul = pdf.addPage(A4);
  let y = A4[1] - M - 18;
  tulisBaris(sampul, tebal, "DOKUMEN PELENGKAP", M, y, 16, rgb(0.06, 0.09, 0.16)); y -= 22;
  tulisBaris(sampul, font, `ID Dokumen ${doc.id}  -  ${doc.jenis || ""}`, M, y, 10); y -= 14;
  tulisBaris(sampul, font, `Pengaju: ${(doc.pengaju || "-").replace(/\.$/, "")}  -  Verifikator: ${doc.verifikator || "-"}`, M, y, 10); y -= 14;
  tulisBaris(sampul, font, `Keperluan: ${doc.keperluan || "-"}`, M, y, 10); y -= 14;
  tulisBaris(sampul, font, `Total pengajuan: ${rp(doc.nominal)}`, M, y, 10); y -= 26;
  tulisBaris(sampul, tebal, `Isi (${sumber.length} dokumen)`, M, y, 11, rgb(0.06, 0.09, 0.16)); y -= 16;
  if (!sumber.length) tulisBaris(sampul, font, "Tidak ada dokumen pendukung yang diunggah.", M, y, 10, rgb(0.6, 0.15, 0.15));
  sumber.forEach((s, i) => {
    if (y < M + 20) return;
    tulisBaris(sampul, font, `${i + 1}. ${s.judul} - ${s.nama}`, M + 6, y, 10); y -= 14;
  });

  // ---- isi: satu halaman per foto, semua halaman PDF disalin ----
  for (const [i, s] of sumber.entries()) {
    const label = `${i + 1}/${sumber.length}  ${s.judul} - ${s.nama}`;
    const file = fileDari(s.url);
    if (!file || !existsSync(file)) { halamanKosong(pdf, font, label, "Berkas tidak tersedia di server (data contoh atau sudah dihapus)."); continue; }
    try {
      const bytes = await readFile(file);
      if (/\.pdf$/i.test(file) || s.tipe === "application/pdf") {
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const pages = await pdf.copyPages(src, src.getPageIndices());
        pages.forEach((p) => pdf.addPage(p));
      } else {
        // foto: ikuti orientasi EXIF, perkecil secukupnya, simpan sebagai JPEG
        const jpg = await sharp(bytes).rotate().resize({ width: 1654, height: 2339, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toBuffer();
        const img = await pdf.embedJpg(jpg);
        const page = pdf.addPage(A4);
        tulisBaris(page, font, label, M, A4[1] - M - 10, 9, rgb(0.4, 0.45, 0.52));
        const maxW = A4[0] - 2 * M, maxH = A4[1] - 2 * M - 22;
        const sk = Math.min(maxW / img.width, maxH / img.height);
        const w = img.width * sk, h = img.height * sk;
        page.drawImage(img, { x: (A4[0] - w) / 2, y: M + (maxH - h), width: w, height: h });
      }
    } catch (e) {
      halamanKosong(pdf, font, label, `Berkas tidak dapat dibaca: ${e.message}`);
    }
  }
  return Buffer.from(await pdf.save());
}
