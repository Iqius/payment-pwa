<script setup>
// QR Tanda Tangan Elektronik: berisi alamat cek keaslian <origin>/tte/<kode>
import { ref, watchEffect } from "vue";
import QRCode from "qrcode";

const props = defineProps({
  kode: { type: String, default: "" },
  nama: { type: String, default: "" },
  jabatan: { type: String, default: "" },
  waktu: { type: String, default: "" }, // ISO; kosong = pratinjau
});
const svg = ref("");
const url = ref("");
watchEffect(async () => {
  if (!props.kode) { svg.value = ""; return; }
  url.value = `${window.location.origin}/tte/${props.kode}`;
  svg.value = await QRCode.toString(url.value, { type: "svg", errorCorrectionLevel: "M", margin: 0, color: { dark: "#0f172a", light: "#ffffff" } });
});
const fmtWaktu = (iso) => new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
</script>

<template>
  <div class="ax-qr" data-test="qr-tte">
    <div class="ax-qr-img" :data-url="url">
      <span v-if="svg" role="img" :aria-label="'QR tanda tangan elektronik ' + kode" v-html="svg"></span>
      <i v-else class="bk-spin"></i>
      <b v-if="svg" class="ax-qr-logo" aria-hidden="true">✓</b>
    </div>
    <p class="ax-qr-nama">{{ nama }}</p>
    <p class="ax-qr-jab">{{ jabatan }}</p>
    <p v-if="waktu" class="ax-qr-meta">Ditandatangani {{ fmtWaktu(waktu) }}</p>
    <p v-if="kode" class="ax-qr-meta">Kode: <b data-test="kode-tte">{{ kode }}</b></p>
  </div>
</template>
