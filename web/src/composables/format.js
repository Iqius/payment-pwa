export function formatRupiah(val) {
  if (val === null || val === undefined || isNaN(val)) return "Rp. 0,00";
  return "Rp. " + new Intl.NumberFormat("id-ID").format(val) + ",00";
}

export function truncateText(text, maxLength = 36) {
  if (!text) return "-";
  return text.length <= maxLength ? text : text.substring(0, maxLength) + "...";
}

// "2025-12-08" -> "08 Des 2025" (long: true -> "8 Desember 2025")
export function formatTanggal(iso, long = false) {
  if (!iso) return "-";
  const [y, m, d] = String(iso).split("-").map(Number);
  const tgl = new Date(y, m - 1, d);
  // Data lama ada yang berupa teks (mis. "15 Jan 2026"): tampilkan apa adanya, jangan sampai error
  if (isNaN(tgl)) return String(iso);
  return new Intl.DateTimeFormat("id-ID", {
    day: long ? "numeric" : "2-digit",
    month: long ? "long" : "short",
    year: "numeric",
  }).format(tgl);
}

export const statusClass = (status) => String(status || "draft").toLowerCase().trim();
