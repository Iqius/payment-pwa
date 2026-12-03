// Perhitungan rincian biaya (dipakai form dan halaman detail). Server menghitung ulang dengan rumus yang sama.
import { TARIF_PPN, KELOMPOK_BIAYA } from "./formConfig.js";

export const fmt = (n) => new Intl.NumberFormat("id-ID").format(Math.round(Number(n) || 0));
export const rupiah = (n) => "Rp. " + fmt(n);

export function hitungKuitansi(k) {
  const nominal = Math.max(0, Number(k.nominal) || 0);
  const dpp = k.adaPpn ? Math.round(nominal / (1 + TARIF_PPN / 100)) : nominal;
  const tarif = Number(k.objek?.tarif) || 0;
  return { nominal, dpp, ppn: nominal - dpp, tarif, pph: Math.round((dpp * tarif) / 100) };
}

export function hitungKomponen(c) {
  const nominal = Math.round((Number(c.volume) || 0) * (Number(c.harga) || 0));
  const tarif = Number(c.tarif) || 0;
  return { nominal, tarif, pph: Math.round((nominal * tarif) / 100) };
}

// Ringkasan satu penerima: total biaya, potongan PPh, nilai transfer (estimasi)
export function ringkasPenerima(r) {
  const rows = r.tipe === "badan_usaha" ? (r.kuitansi || []).map(hitungKuitansi) : (r.komponen || []).map(hitungKomponen);
  const total = rows.reduce((s, x) => s + x.nominal, 0);
  const pph = rows.reduce((s, x) => s + x.pph, 0);
  return { total, pph, transfer: total - pph, jumlah: rows.length };
}

export const totalSemua = (list) => (list || []).reduce((s, r) => s + ringkasPenerima(r).total, 0);
export const namaKelompok = (v) => KELOMPOK_BIAYA.find((k) => k.v === v)?.t || v;
let seq = 0;
export const uid = () => `${Date.now().toString(36)}${(++seq).toString(36)}`;

// Rekening tujuan efektif penerima: hasil "Ganti Rekening" bila ada, selain itu rekening terdaftar
export function rekeningAktif(r) {
  const t = r.rekTujuan;
  if (t && t.noRek) return { sumber: t.sumber, bank: t.bank, kodeBank: t.kodeBank, swift: t.swift, noRek: t.noRek, namaRek: t.namaRek, diganti: t.sumber !== "terdaftar" };
  return { sumber: "terdaftar", bank: r.bank, kodeBank: "", swift: "", noRek: r.rekening, namaRek: r.nama, diganti: false };
}
