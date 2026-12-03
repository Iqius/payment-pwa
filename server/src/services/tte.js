// Tanda Tangan Elektronik (TTE) sederhana untuk Approval.
// - Saat sheet TTE dibuka, server menyiapkan KODE unik (pratinjau QR memakai kode ini).
// - Saat "Tanda Tangan" ditekan, kode dikunci ke dokumen bersama nama, jabatan, waktu, dan SIDIK dokumen
//   (hash SHA-256 isi penting dokumen). QR berisi alamat cek keaslian: <web>/tte/<kode>.
// - Cek keaslian: kode dicari, lalu sidik dihitung ulang -> "utuh" bila isi dokumen tidak berubah sejak ditandatangani.
// Catatan: ini bukan sertifikat elektronik resmi (BSrE/PSrE); hanya penanda persetujuan yang bisa diverifikasi di aplikasi.
import { createHash, randomBytes } from "node:crypto";

export const PENYETUJU = { nama: "Aldi Suadana", jabatan: "Kepala Bidang Keuangan" };

export const buatKode = () => randomBytes(6).toString("hex").toUpperCase(); // 12 karakter, mis. 3F9A0C1B22DE

export function sidikDokumen(item) {
  const isi = {
    id: item.id,
    nominal: item.nominal,
    keperluan: item.keperluan,
    rincian: item.rincian || [],
    dokumen: (item.dokumen || []).map((d) => d.url || d.nama),
    struk: item.strukUrl || null,
    diajukanPada: item.diajukanPada || null,
  };
  return createHash("sha256").update(JSON.stringify(isi)).digest("hex");
}
