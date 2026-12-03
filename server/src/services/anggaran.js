import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(join(here, "../data/anggaran.json"), "utf8"));

// Pemakaian anggaran (di memori): persekot/klaim yang disubmit mengurangi saldo,
// pertanggungjawaban hanya menambah/mengembalikan selisihnya.
const dipakai = new Map();
const sisa = (a) => ({ ...a, saldo: a.saldo - (dipakai.get(a.idAnggaran) || 0) });
export function pakaiAnggaran(id, delta) {
  dipakai.set(id, (dipakai.get(id) || 0) + delta);
}

export function listAnggaran({ kategori = "", q = "", page = 1, pageSize = 5 } = {}) {
  const kw = String(q).toLowerCase().trim();
  const kat = String(kategori).toUpperCase();
  const filtered = data.filter(
    (a) =>
      (!kat || a.kategori === kat) &&
      (!kw || a.judul.toLowerCase().includes(kw) || a.idAnggaran.toLowerCase().includes(kw)),
  );
  const size = Math.min(Math.max(parseInt(pageSize, 10) || 5, 1), 50);
  const totalPages = Math.ceil(filtered.length / size) || 1;
  const p = Math.min(Math.max(parseInt(page, 10) || 1, 1), totalPages);
  return { items: filtered.slice((p - 1) * size, p * size).map(sisa), total: filtered.length, page: p, pageSize: size, totalPages };
}

export const getAnggaran = (id) => {
  const a = data.find((x) => x.idAnggaran === id);
  return a ? sisa(a) : null;
};
