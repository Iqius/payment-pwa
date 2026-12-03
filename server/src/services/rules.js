// Aturan bisnis status dokumen (dipindahkan dari script-gridApproval.js)
export const STATUS_GROUPS = {
  disetujui: ["approved", "done"],
  belumDisetujui: ["submitted"],
};

export const getStatus = (item) => String(item.status || "").toLowerCase();

// Disetujui:
// - approval   : status approved / done
// - verifikasi : verified true, atau approved / done
export function isDisetujui(item, view) {
  const sudahFinal = STATUS_GROUPS.disetujui.includes(getStatus(item));
  return view === "verifikasi" ? item.verified === true || sudahFinal : sudahFinal;
}

// Belum disetujui (status submitted):
// - approval   : hanya yang sudah verified
// - verifikasi : hanya yang belum verified
export function isBelumDisetujui(item, view) {
  if (!STATUS_GROUPS.belumDisetujui.includes(getStatus(item))) return false;
  return view === "approval" ? item.verified === true : item.verified !== true;
}

// Kolom "Diproses Oleh"
export function getDiprosesOleh(item, view) {
  if (isBelumDisetujui(item, view)) {
    return view === "approval" ? item.verifikator || "-" : item.pengaju || "-";
  }
  return item.penyetuju || item.verifikator || "-";
}
