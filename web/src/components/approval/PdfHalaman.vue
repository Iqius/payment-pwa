<script setup>
// Menggambar semua halaman PDF ke <canvas> (pdf.js), supaya bisa digulir di dalam aplikasi
// dan terdeteksi sudah dibaca sampai akhir. pdf.js dimuat hanya saat dibutuhkan.
import { onMounted, onUnmounted, ref } from "vue";

const props = defineProps({ url: { type: String, required: true } });
const emit = defineEmits(["siap", "gagal"]);
const wadah = ref(null);
const status = ref("memuat"); // memuat | siap | gagal
const pesan = ref("");
const jumlah = ref(0);
let tugas = null;

onMounted(async () => {
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const worker = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    tugas = pdfjs.getDocument({ url: props.url });
    const pdf = await tugas.promise;
    jumlah.value = pdf.numPages;
    const lebar = wadah.value.clientWidth || 360;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const vp1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: (lebar / vp1.width) * dpr });
      const c = document.createElement("canvas");
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      c.className = "dv-hal";
      c.dataset.test = "pdf-halaman";
      c.setAttribute("aria-label", `Halaman ${n} dari ${pdf.numPages}`);
      wadah.value?.appendChild(c);
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    }
    status.value = "siap";
    emit("siap", pdf.numPages);
  } catch (e) {
    status.value = "gagal";
    pesan.value = e?.message || "PDF tidak dapat dibuka";
    emit("gagal", pesan.value);
  }
});
onUnmounted(() => tugas?.destroy?.());
</script>

<template>
  <div class="dv-pdf">
    <p v-if="status === 'memuat'" class="dv-info dv-tengah"><i class="bk-spin"></i> Menyiapkan PDF{{ jumlah ? ` (${jumlah} halaman)` : "" }}...</p>
    <p v-else-if="status === 'gagal'" class="fm-err">{{ pesan }}</p>
    <div ref="wadah" class="dv-halaman"></div>
  </div>
</template>
