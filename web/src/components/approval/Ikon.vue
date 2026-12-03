<script setup>
// Ikon garis sederhana (inline SVG) untuk tampilan Approval baru
defineProps({ n: { type: String, required: true }, s: { type: [Number, String], default: 18 } });
const P = {
  kembali: "M15 6l-6 6 6 6",
  panah: "M19 12H5M11 6l-6 6 6 6",
  cari: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4.2-4.2",
  menu: "M4 7h16M4 12h16M4 17h16",
  jam: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5V12l3 2",
  cek: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.2l2.7 2.6L16.2 9.4",
  centang: "M5 12.5l4.5 4.5L19 7.5",
  pena: "M15.2 5.2l3.6 3.6M4 20l1-4.6L15.9 4.5a1.8 1.8 0 0 1 2.6 0l1 1a1.8 1.8 0 0 1 0 2.6L8.6 19 4 20z",
  dokumen: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5zM14 3v5h5M9 13h6M9 17h6",
  kotak: "M4 13l2.5-7.5A2 2 0 0 1 8.4 4h7.2a2 2 0 0 1 1.9 1.5L20 13M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M4 13h4.5l1.2 2h4.6l1.2-2H20",
  kirim: "M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z",
  kembalikan: "M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  kunci: "M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z",
  kalender: "M7 3v4M17 3v4M4 8h16M5 5h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  perisai: "M12 3l7 3v6c0 4.4-3 7.7-7 9-4-1.3-7-4.6-7-9V6l7-3zM9 12l2 2 4-4",
  silang: "M6 6l12 12M18 6L6 18",
  mata: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  mataTutup: "M3 3l18 18M10.6 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6A17.4 17.4 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
  verif: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM20 20l-4.8-4.8M7.8 10.6l1.9 1.8 3.4-3.4",
};
</script>

<template>
  <svg :width="s" :height="s" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="P[n]" /></svg>
</template>
