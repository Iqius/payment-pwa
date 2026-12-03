<script setup>
// Dipakai untuk /approval (mode "approval") dan /verifikasi (mode "verifikasi")
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useDocumentList } from "../composables/useDocumentList";
import { formatTanggal } from "../composables/format";
import AppShell from "../components/AppShell.vue";
import BottomSheet from "../components/BottomSheet.vue";
import DocCard from "../components/DocCard.vue";

const props = defineProps({ mode: { type: String, required: true } });
const { filters, paging, result, loading, error, load, goToPage } = useDocumentList({ view: props.mode }, 10);

const title = computed(() => (props.mode === "verifikasi" ? "Verifikasi" : "Approval"));
const subtitle = computed(() => (props.mode === "verifikasi" ? "Dokumen yang perlu Anda verifikasi" : "Dokumen yang menunggu persetujuan"));

// Tujuan link ID dokumen
// - Approval                        : form approval
// - Verifikasi, sudah verified      : form approval (lihat saja)
// - Verifikasi, belum verified      : form verifikasi
function formLink(item) {
  if (props.mode === "approval") return { name: "form-approval", params: { id: item.id } };
  return item.verified === true
    ? { name: "form-approval", params: { id: item.id }, query: { mode: "view" } }
    : { name: "form-verifikasi", params: { id: item.id } };
}
// Filter rentang tanggal disetujui: hanya menu Approval, tab Disetujui
const bisaFilterTgl = computed(() => props.mode === "approval" && filters.kategori === "disetujui");
const adaFilterTgl = computed(() => !!(filters.start || filters.end));
const sheetTgl = ref(false);
const draf = reactive({ start: "", end: "" });
const drafSalah = computed(() => !!(draf.start && draf.end && draf.start > draf.end));
const labelRentang = computed(() => {
  if (filters.start && filters.end) return `${formatTanggal(filters.start)} – ${formatTanggal(filters.end)}`;
  if (filters.start) return `Sejak ${formatTanggal(filters.start)}`;
  return `Sampai ${formatTanggal(filters.end)}`;
});
function bukaFilterTgl() { draf.start = filters.start; draf.end = filters.end; sheetTgl.value = true; }
function terapkanTgl() { if (drafSalah.value) return; filters.start = draf.start; filters.end = draf.end; sheetTgl.value = false; }
function resetTgl() { filters.start = ""; filters.end = ""; sheetTgl.value = false; }
// Pindah ke tab Belum Disetujui -> rentang tanggal tidak berlaku
watch(() => filters.kategori, (k) => { if (k !== "disetujui") { filters.start = ""; filters.end = ""; } });
onMounted(load);
</script>

<template>
  <AppShell :title="title" :subtitle="subtitle">
    <div class="ma-seg" role="tablist" :data-mode="mode">
      <button type="button" role="tab" :class="{ on: filters.kategori === 'belumDisetujui' }" :aria-selected="filters.kategori === 'belumDisetujui'" data-test="seg-belum" @click="filters.kategori = 'belumDisetujui'">Belum Disetujui</button>
      <button type="button" role="tab" :class="{ on: filters.kategori === 'disetujui' }" :aria-selected="filters.kategori === 'disetujui'" data-test="seg-sudah" @click="filters.kategori = 'disetujui'">Disetujui</button>
    </div>
    <div class="ma-search">
      <input v-model="filters.q" type="search" placeholder="Cari ID, keperluan, pengaju..." aria-label="Cari" />
      <button v-if="bisaFilterTgl" type="button" class="ma-filter" :class="{ on: adaFilterTgl }" data-test="buka-filter-tgl" @click="bukaFilterTgl">Tanggal<i v-if="adaFilterTgl"></i></button>
    </div>
    <p v-if="bisaFilterTgl && adaFilterTgl" class="ma-rentang" data-test="rentang-aktif">
      <span>Disetujui: {{ labelRentang }}</span>
      <button type="button" aria-label="Hapus filter tanggal" data-test="hapus-rentang" @click="resetTgl">✕</button>
    </p>

    <p class="ma-count" data-test="jumlah">{{ result.total }} dokumen</p>
    <p v-if="loading && !result.items.length" class="ma-empty">Memuat data...</p>
    <p v-else-if="error" class="ma-empty err">{{ error }}</p>
    <p v-else-if="!result.items.length" class="ma-empty">Tidak ada dokumen.</p>
    <div class="ma-list">
      <DocCard v-for="item in result.items" :key="item.id" :item="item" variant="approval" :link="formLink(item)" />
    </div>

    <div v-if="result.totalPages > 1" class="ma-pager">
      <button type="button" :disabled="paging.page <= 1" @click="goToPage(paging.page - 1)">‹ Sebelumnya</button>
      <span>{{ paging.page }} / {{ result.totalPages }}</span>
      <button type="button" :disabled="paging.page >= result.totalPages" @click="goToPage(paging.page + 1)">Berikutnya ›</button>
    </div>

    <BottomSheet v-if="sheetTgl" title="Filter tanggal disetujui" @close="sheetTgl = false">
      <label class="ma-lbl">Dari tanggal<input v-model="draf.start" type="date" class="fm-input" :max="draf.end || undefined" data-test="tgl-dari" /></label>
      <label class="ma-lbl">Sampai tanggal<input v-model="draf.end" type="date" class="fm-input" :min="draf.start || undefined" data-test="tgl-sampai" /></label>
      <p v-if="drafSalah" class="fm-err">Tanggal "dari" tidak boleh setelah tanggal "sampai".</p>
      <template #footer><div class="fm-row"><button type="button" class="fm-btn" data-test="reset-tgl" @click="resetTgl">Reset</button><button type="button" class="fm-btn primary" :disabled="drafSalah" data-test="terapkan-tgl" @click="terapkanTgl">Terapkan</button></div></template>
    </BottomSheet>
  </AppShell>
</template>
