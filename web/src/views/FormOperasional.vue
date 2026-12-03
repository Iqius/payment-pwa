<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { api, apiForm } from "../composables/api.js";
import { useToast } from "../composables/useToast.js";
import { useFormPencairan, formatNominalInput } from "../composables/useFormPencairan.js";
import { formatTanggal } from "../composables/format.js";
import StepAnggaran from "../components/form/StepAnggaran.vue";
import StepDokumen from "../components/form/StepDokumen.vue";
import StepPerjalanan from "../components/form/StepPerjalanan.vue";
import StepRincian from "../components/form/StepRincian.vue";
import StepReview from "../components/form/StepReview.vue";
import BottomSheet from "../components/BottomSheet.vue";
import { perluPerhatian } from "../composables/bukti.js";

const route = useRoute();
const router = useRouter();
const { message: toast, show } = useToast();
const form = useFormPencairan(route.query.type);
const { f, index, steps, current, isLast, wajibLengkap, breadcrumb, totalPengajuan, totalRincian } = form;
const busy = ref(false);
const loadError = ref("");

// Prefill dari badge Unrealized: ?id=...&idAnggaran=... (mode pertanggungjawaban, langkah 1 dihilangkan)
// Lanjutkan Draft / perbaiki Revise: ?edit=<id> memuat dokumen ke form
async function muatUntukEdit(editId) {
  try {
    const doc = await api.get(editId);
    if (!["draft", "revise"].includes(String(doc.status).toLowerCase())) throw new Error("Hanya dokumen Draft/Revise yang dapat diubah");
    f.flow = doc.flow || "operasional";
    f.skema = doc.skema || "pembayaran";
    f.pertanggungjawaban = doc.skema === "pertanggungjawaban";
    f.refId = doc.refId || null;
    f.docId = doc.id;
    f.docDate = doc.tanggal;
    f.keperluan = doc.keperluan || "";
    f.tanggalKegiatan = doc.tanggalKegiatan || "";
    f.nilaiPersekot = doc.nilaiPersekot ? formatNominalInput(doc.nilaiPersekot) : "";
    f.kepemilikan = doc.kepemilikan || "unit";
    f.unitSentral = doc.unitSentral || null;
    f.dokumen = (doc.dokumen || []).map((d, i) => ({ ...d, uid: "e" + i, status: "done", ai: d.ocr ? "done" : "", aiError: "" }));
    if (doc.perjalanan) f.perjalanan = { ...f.perjalanan, ...doc.perjalanan };
    f.rincian = structuredClone(doc.rincian || []);
    f.catatanRevisi = String(doc.status).toLowerCase() === "revise" ? doc.catatanRevisi || "" : "";
    const res = await apiForm.anggaran({ q: doc.idAnggaran, pageSize: 5 });
    f.anggaran = res.items.find((a) => a.idAnggaran === doc.idAnggaran) || null;
    if (f.anggaran) f.kategori = f.anggaran.kategori.toLowerCase();
    index.value = 0;
  } catch (e) {
    loadError.value = e.message;
  }
}

onMounted(async () => {
  const { id, idAnggaran, edit } = route.query;
  if (edit) return muatUntukEdit(edit);
  if (!id) return;
  try {
    const doc = await api.get(id);
    f.pertanggungjawaban = true;
    f.skema = "pertanggungjawaban";
    f.refId = doc.id;
    f.docDate = doc.tanggal;
    f.tanggalKegiatan = doc.tanggalKegiatan || doc.statusDate || "";
    f.nilaiPersekot = formatNominalInput(doc.nominal);
    f.keperluan = doc.keperluan || "";
    // Rincian awal pertanggungjawaban = rincian persekot (pengaju + nominal persekot); bisa diubah dan ditambah komponen
    if (doc.skema === "persekot") f.rincian = structuredClone(doc.rincian || []);
    const key = idAnggaran || doc.idAnggaran;
    const res = await apiForm.anggaran({ q: key, pageSize: 5 });
    f.anggaran = res.items.find((a) => a.idAnggaran === key) || null;
    if (f.anggaran) f.kategori = f.anggaran.kategori.toLowerCase();
    index.value = 0;
  } catch (e) {
    loadError.value = e.message;
  }
});

function onSkema(s) { form.setSkema(s); }
function lanjut() {
  const err = form.next();
  if (err) show(err);
  else window.scrollTo({ top: 0 });
}
function kembali() { form.prev(); window.scrollTo({ top: 0 }); }
function keluar() { router.back(); }

async function simpan() {
  const body = form.payload();
  const doc = f.docId ? await apiForm.update(f.docId, body) : await apiForm.create(body);
  f.docId = doc.id;
  return doc;
}
async function simpanDraft() {
  busy.value = true;
  try { const d = await simpan(); show(`Draft tersimpan (${d.id})`); } catch (e) { show(e.message); } finally { busy.value = false; }
}
// ---------- Pencocokan foto kuitansi (langkah 2) dengan rincian (langkah 3), tampil di Review ----------
const cocok = ref(null);
const cocokMemuat = ref(false);
const cocokError = ref("");
async function muatCocok() {
  if (f.skema === "persekot") return;
  cocokMemuat.value = true;
  cocokError.value = "";
  try {
    cocok.value = await apiForm.cocokkan(form.payload());
  } catch (e) {
    cocokError.value = e.message;
  } finally {
    cocokMemuat.value = false;
  }
}
watch(() => current.value?.key, (k) => { if (k === "review") muatCocok(); });
const rkCocok = computed(() => (f.skema === "persekot" ? null : cocok.value?.ringkasan || null));
const perlu = computed(() => perluPerhatian(rkCocok.value));

// Submit: bila ada kuitansi yang tidak sama / perlu dicek / belum ada foto, tampilkan konfirmasi dulu.
// Hasil pencocokan hanya penanda; submit tetap bisa. Server menghitung ulang & menyimpannya saat submit.
const konfirmasi = ref(false);
const alasan = ref("");
function submit() {
  for (const s of steps.value) { const err = form.validate(s.key); if (err) { show(err); index.value = steps.value.indexOf(s); return; } }
  if (perlu.value) konfirmasi.value = true;
  else kirim();
}
async function kirim() {
  busy.value = true;
  try {
    const d = await simpan();
    await apiForm.submit(d.id, perlu.value ? alasan.value : "");
    konfirmasi.value = false;
    show(f.skema === "persekot" ? `Persekot ${d.id} diajukan (Unrealized)` : `Pengajuan ${d.id} berhasil dikirim`);
    router.replace("/");
  } catch (e) { show(e.message); } finally { busy.value = false; }
}
</script>

<template>
  <div class="fm-page">
    <header class="fm-head">
      <div class="fm-head-top">
        <div>
          <h1 data-test="breadcrumb">{{ breadcrumb }}</h1>
          <p v-if="f.docId && !f.pertanggungjawaban" class="fm-sub">ID {{ f.docId }}</p>
        </div>
        <button type="button" class="fm-x lg" aria-label="Tutup" @click="keluar">✕</button>
      </div>
      <p v-if="loadError" class="fm-err">{{ loadError }}</p>
      <div class="fm-steps" role="progressbar" :aria-valuenow="index + 1" :aria-valuemax="steps.length">
        <span v-for="(s, i) in steps" :key="s.key" :class="{ done: i < index, on: i === index }"></span>
      </div>
      <p class="fm-step-label" data-test="step-label">Langkah {{ index + 1 }} dari {{ steps.length }} · <strong>{{ current.label }}</strong></p>
    </header>

    <main class="fm-body">
      <p v-if="f.catatanRevisi" class="fm-note warn fm-revisi" data-test="catatan-revisi"><strong>Dikembalikan untuk diperbaiki.</strong><br />{{ f.catatanRevisi }}</p>
      <StepAnggaran v-if="current.key === 'anggaran'" :f="f" @skema="onSkema" />
      <StepDokumen v-else-if="current.key === 'dokumen'" :f="f" :wajib-lengkap="wajibLengkap" />
      <StepPerjalanan v-else-if="current.key === 'perjalanan'" :f="f" />
      <StepRincian v-else-if="current.key === 'rincian'" :f="f" :total="totalPengajuan" />
      <StepReview v-else :f="f" :total="totalPengajuan" :wajib-lengkap="wajibLengkap" :cocok="cocok" :cocok-memuat="cocokMemuat" :cocok-error="cocokError" @muat-ulang="muatCocok" />
    </main>

    <div v-if="toast" class="toast show fm-toast" role="status">{{ toast }}</div>

    <BottomSheet v-if="konfirmasi" title="Kirim pengajuan?" @close="konfirmasi = false">
      <p class="fm-note warn" data-test="peringatan-submit">
        <template v-if="rkCocok.berbeda">{{ rkCocok.berbeda }} kuitansi tidak sama dengan rincian. </template>
        <template v-if="rkCocok.cek_manual">{{ rkCocok.cek_manual }} perlu dicek manual. </template>
        <template v-if="rkCocok.belum_foto">{{ rkCocok.belum_foto }} belum ada foto kuitansi. </template>
        Pengajuan tetap bisa dikirim dan akan diperiksa verifikator.
      </p>
      <label class="fm-lbl">Keterangan untuk verifikator (opsional)<textarea v-model="alasan" class="fm-input" rows="3" maxlength="500" placeholder="Mis. nota revisi menyusul, nominal sudah termasuk ongkir" data-test="alasan"></textarea></label>
      <template #footer>
        <div class="fm-row"><button type="button" class="fm-btn" @click="konfirmasi = false">Batal</button><button type="button" class="fm-btn primary" :disabled="busy" data-test="kirim" @click="kirim">Tetap Submit</button></div>
      </template>
    </BottomSheet>

    <footer class="fm-foot">
      <button type="button" class="fm-btn ghost" :disabled="busy" data-test="draft" @click="simpanDraft">Simpan Draft</button>
      <button v-if="index > 0" type="button" class="fm-btn ghost" data-test="kembali" @click="kembali">Kembali</button>
      <button v-if="!isLast" type="button" class="fm-btn primary" data-test="lanjut" @click="lanjut">Lanjut</button>
      <button v-else type="button" class="fm-btn primary" :disabled="busy" data-test="submit" @click="submit">{{ f.catatanRevisi ? "Kirim Ulang" : "Submit" }}</button>
    </footer>
  </div>
</template>
