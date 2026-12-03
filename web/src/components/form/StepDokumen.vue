<script setup>
import { ref, onMounted } from "vue";
import { JENIS_DOKUMEN, DOKUMEN_WAJIB, TULISAN, SARAN_JENIS } from "../../composables/formConfig.js";
import InfoPengajuan from "./InfoPengajuan.vue";
import { apiUpload } from "../../composables/api.js";
import { useToast } from "../../composables/useToast.js";

const props = defineProps({ f: Object, wajibLengkap: Number });
const { show } = useToast();
const cam = ref(null);
const pick = ref(null);
const MAX = 10 * 1024 * 1024;
const OK = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
let uid = 0;
const aiOn = ref(false);
// Catatan revisi per dokumen: baris "nama-file: catatan" dari verifikator/penyetuju
const catatanFile = (d) => {
  const baris = String(props.f.catatanRevisi || "").split("\n").find((l) => l.startsWith(d.nama + ":"));
  return baris ? baris.slice(d.nama.length + 1).trim() : "";
};
onMounted(() => apiUpload.aiStatus().then((r) => (aiOn.value = r.enabled)).catch(() => {}));

// Minta AI memeriksa file: jenis tulisan + data kuitansi. Gagal tidak menghalangi form.
async function analisis(item) {
  if (!aiOn.value || !item.url) return;
  item.ai = "loading";
  item.aiError = "";
  try {
    item.ocr = await apiUpload.analyze(item.url);
    item.ai = "done";
    const saran = SARAN_JENIS[item.ocr.jenisDokumen];
    if (!item.jenis && saran && item.ocr.keyakinan !== "rendah") item.jenis = saran;
  } catch (e) {
    item.ai = "error";
    item.aiError = e.message;
  }
}

// Foto dari kamera HP bisa 5-10 MB: perkecil dulu (maks 1600px, JPEG) agar unggahan cepat
async function compress(file) {
  if (!file.type.startsWith("image/") || file.size < 400 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    const nama = file.name.replace(/\.\w+$/, "") + ".jpg";
    return new File([blob], nama, { type: "image/jpeg" });
  } catch {
    return file; // browser tanpa createImageBitmap: kirim apa adanya
  }
}

async function add(fileList, fromCamera = false) {
  const files = [...fileList];
  for (const raw of files) {
    if (!OK.includes(raw.type)) { show(`${raw.name}: format harus PDF/JPG/PNG`); continue; }
    let file = await compress(raw);
    if (fromCamera && /^image\.(jpe?g|png)$/i.test(file.name)) {
      file = new File([file], `Foto-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")}.jpg`, { type: file.type });
    }
    if (file.size > MAX) { show(`${file.name}: maksimal 10 Mb`); continue; }
    const d = reactiveItem(file);
    props.f.dokumen.push(d);
    const item = props.f.dokumen[props.f.dokumen.length - 1]; // proxy reaktif
    apiUpload.file(file).then(
      (r) => { Object.assign(item, { url: r.url, status: "done" }); analisis(item); },
      (e) => { show(`${file.name}: ${e.message}`); remove(item.uid, false); },
    );
  }
  if (cam.value) cam.value.value = "";
  if (pick.value) pick.value.value = "";
}
const reactiveItem = (file) => ({ uid: ++uid, nama: file.name, ukuran: file.size, tipe: file.type, jenis: "", url: null, status: "uploading", ai: "", aiError: "", ocr: null });
const rp = (n) => "Rp. " + new Intl.NumberFormat("id-ID").format(n);

function remove(u, deleteRemote = true) {
  const d = props.f.dokumen.find((x) => x.uid === u);
  if (d?.url && deleteRemote) apiUpload.remove(d.url).catch(() => {});
  props.f.dokumen = props.f.dokumen.filter((x) => x.uid !== u);
}
const mb = (n) => (n / 1048576 >= 0.1 ? (n / 1048576).toFixed(1) + " Mb" : Math.ceil(n / 1024) + " Kb");
const isImg = (d) => d.tipe?.startsWith("image/");
</script>

<template>
  <section class="fm-section">
    <InfoPengajuan :f="f" />

    <div class="fm-progress">
      <div class="fm-progress-text"><strong>{{ f.dokumen.length }}</strong> dokumen diunggah · <strong>{{ wajibLengkap }}/{{ DOKUMEN_WAJIB.length }}</strong> wajib lengkap</div>
      <div class="fm-bar"><i :style="{ width: (wajibLengkap / DOKUMEN_WAJIB.length) * 100 + '%' }"></i></div>
      <ul class="fm-wajib"><li v-for="j in DOKUMEN_WAJIB" :key="j" :class="{ ok: f.dokumen.some((d) => d.jenis === j) }">{{ j }}</li></ul>
    </div>

    <div class="fm-grid2">
      <label class="fm-drop" data-test="ambil-foto">
        <input ref="cam" type="file" accept="image/*" capture="environment" @change="add($event.target.files, true)" />
        <strong>📷 Ambil Foto</strong>
        <span>Buka kamera HP</span>
      </label>
      <label class="fm-drop" data-test="pilih-file">
        <input ref="pick" type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*" @change="add($event.target.files)" />
        <strong>📁 Pilih File</strong>
        <span>PDF / foto, maks. 10 Mb</span>
      </label>
    </div>

    <div class="fm-stack">
      <div v-for="d in f.dokumen" :key="d.uid" class="fm-file" :class="{ warn: !d.jenis }">
        <div class="fm-file-top">
          <img v-if="isImg(d) && d.url" :src="d.url" alt="" class="fm-thumb" />
          <span v-else class="fm-thumb doc">{{ isImg(d) ? "🖼" : "PDF" }}</span>
          <div class="fm-file-info">
            <span class="fm-file-name">{{ d.nama }}</span>
            <span class="fm-file-size">{{ d.status === "uploading" ? "Mengunggah..." : mb(d.ukuran) }}</span>
            <span v-if="catatanFile(d)" class="fm-file-rev" data-test="catatan-file">Perbaikan: {{ catatanFile(d) }}</span>
          </div>
          <button type="button" class="fm-x" aria-label="Hapus file" @click="remove(d.uid)">✕</button>
        </div>
        <div v-if="d.ai === 'loading'" class="fm-ai loading" data-test="ai-loading">🔍 AI sedang memeriksa dokumen...</div>
        <div v-else-if="d.ocr" class="fm-ai" :class="TULISAN[d.ocr.jenisTulisan]?.cls" data-test="ai-hasil">
          <div class="fm-ai-top">
            <span class="fm-tag" data-test="ai-tulisan">{{ TULISAN[d.ocr.jenisTulisan]?.icon }} {{ TULISAN[d.ocr.jenisTulisan]?.label }}</span>
            <span class="fm-tag soft">{{ d.ocr.jenisDokumen.replace("_", " ") }}</span>
            <span class="fm-tag soft" :class="'k-' + d.ocr.keyakinan">yakin {{ d.ocr.keyakinan }}</span>
          </div>
          <div v-if="d.ocr.nominal || d.ocr.tanggal || d.ocr.pihak" class="fm-ai-data">
            <span v-if="d.ocr.nominal">{{ rp(d.ocr.nominal) }}</span>
            <span v-if="d.ocr.tanggal">{{ d.ocr.tanggal }}</span>
            <span v-if="d.ocr.pihak">{{ d.ocr.pihak }}</span>
          </div>
          <div v-if="d.ocr.catatan" class="fm-ai-note">⚠ {{ d.ocr.catatan }}</div>
          <div class="fm-ai-foot">Hasil AI, mohon dicek. <button type="button" class="fm-link" @click="analisis(d)">Periksa ulang</button></div>
        </div>
        <div v-else-if="d.ai === 'error'" class="fm-ai bad">{{ d.aiError }} <button type="button" class="fm-link" @click="analisis(d)">Coba lagi</button></div>
        <p v-if="d.jenis === 'Kuitansi / Invoice' && isImg(d)" class="bk-hint" data-test="hint-cocok">🔗 Akan dicocokkan dengan rincian biaya di langkah Review</p>
        <select v-model="d.jenis" class="fm-input">
          <option value="">Belum pilih jenis dokumen</option>
          <option v-for="j in JENIS_DOKUMEN" :key="j" :value="j">{{ j }}</option>
        </select>
      </div>
      <p v-if="!f.dokumen.length" class="fm-empty">Belum ada dokumen. Ambil foto atau pilih file.</p>
    </div>
  </section>
</template>
