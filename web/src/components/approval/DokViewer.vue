<script setup>
// Penampil dokumen layar penuh untuk Approval. Dokumen dianggap dibaca begitu dibuka (diatur halaman induk).
// "lanjut" (opsional): label dokumen berikutnya -> tombol "Lanjut" di bawah untuk membuka dokumen itu.
import { onMounted, onUnmounted } from "vue";

defineProps({
  title: { type: String, required: true },
  sub: { type: String, default: "" },
  lanjut: { type: String, default: "" },
});
const emit = defineEmits(["close", "lanjut"]);

const onKey = (e) => e.key === "Escape" && emit("close");
onMounted(() => {
  document.body.style.overflow = "hidden";
  window.addEventListener("keydown", onKey);
});
onUnmounted(() => {
  document.body.style.overflow = "";
  window.removeEventListener("keydown", onKey);
});
</script>

<template>
  <Teleport to="body">
    <div class="dv" role="dialog" :aria-label="title" data-test="viewer">
      <header class="dv-head">
        <button type="button" class="dd-back" aria-label="Tutup" data-test="viewer-tutup" @click="emit('close')">‹</button>
        <div class="dv-judul"><h2>{{ title }}</h2><p v-if="sub">{{ sub }}</p></div>
      </header>
      <div class="dv-body" data-test="viewer-body">
        <div class="dv-isi"><slot /></div>
      </div>
      <footer class="dv-foot">
        <span class="dv-ok" data-test="viewer-selesai">✓ Sudah dibuka</span>
        <button v-if="lanjut" type="button" class="fm-btn primary" data-test="viewer-lanjut" @click="emit('lanjut')">{{ lanjut }} ›</button>
        <button v-else type="button" class="fm-btn primary" @click="emit('close')">Selesai</button>
      </footer>
    </div>
  </Teleport>
</template>
