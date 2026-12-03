// Label & bentuk tampilan hasil pencocokan foto bukti (dihitung di server: server/src/services/cocok.js)
import { rupiah } from "./rincian.js";
import { formatTanggal } from "./format.js";

export const STATUS_BUKTI = {
  berbeda: { label: "Berbeda", icon: "✕", cls: "bad" },
  cek_manual: { label: "Cek manual", icon: "?", cls: "warn" },
  belum_foto: { label: "Belum ada foto", icon: "○", cls: "none" },
  cocok: { label: "Cocok", icon: "✓", cls: "ok" },
};
export const URUTAN_STATUS = ["berbeda", "cek_manual", "belum_foto", "cocok"];

export const HASIL_CEK = {
  sama: { label: "Sama", cls: "ok" },
  sama_dpp: { label: "Sama (DPP)", cls: "ok" },
  beda: { label: "Berbeda", cls: "bad" },
  mirip: { label: "Mirip, salah baca?", cls: "warn" },
  tidak_terbaca: { label: "Tidak terbaca", cls: "warn" },
  tidak_ditemukan: { label: "Tidak ditemukan", cls: "warn" },
  tidak_ada: { label: "—", cls: "none" },
};

const tgl = (v) => (v ? formatTanggal(v, true) : "-");

// Baris perbandingan "di rincian" vs "terbaca di foto" untuk satu target
export function barisBanding(it) {
  const r = it.rincian || {};
  const t = it.terbaca || {};
  const rows = [{ k: "Nominal", rincian: rupiah(r.nominal), terbaca: t.nominal ? rupiah(t.nominal) : "-", cek: it.cek?.nominal }];
  if (it.jenis === "nota") {
    rows.push({ k: "No. nota", rincian: r.no || "-", terbaca: t.nomor || "-", cek: it.cek?.nomor });
    rows.push({ k: "Tanggal", rincian: tgl(r.tanggal), terbaca: tgl(t.tanggal), cek: it.cek?.tanggal });
  }
  rows.push({ k: "Nama", rincian: r.nama || "-", terbaca: it.cek?.nama === "sama" ? "ditemukan" : "-", cek: it.cek?.nama });
  return it.status === "belum_foto" ? rows.map((x) => ({ ...x, terbaca: "-", cek: null })) : rows;
}

// Satu baris ringkas untuk daftar: tampilkan yang paling penting (yang berbeda dulu)
export function ringkasBeda(it) {
  if (it.status === "belum_foto") return "Belum ada foto";
  const beda = barisBanding(it).filter((x) => x.cek === "beda");
  if (beda.length) return beda.map((x) => `${x.k}: ${x.rincian} → ${x.terbaca}`).join(" · ");
  return it.catatan || (it.terbaca?.nominal ? `Terbaca ${rupiah(it.terbaca.nominal)}` : "");
}

export const urutkan = (items = []) => [...items].sort((a, b) => URUTAN_STATUS.indexOf(a.status) - URUTAN_STATUS.indexOf(b.status));
export const perluPerhatian = (rk) => (rk ? rk.berbeda + rk.cek_manual + rk.belum_foto : 0);
