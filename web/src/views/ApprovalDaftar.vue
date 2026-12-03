<script setup>
// Daftar Approval (tampilan baru): bar cari + tombol bulat, tab pill berangka, kartu avatar, menu bawah ber-badge.
// Verifikasi tetap memakai GridApproval.vue (tampilan lama).
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { api } from "../composables/api";
import { useDocumentList } from "../composables/useDocumentList";
import { formatTanggal } from "../composables/format";
import BottomSheet from "../components/BottomSheet.vue";
import KartuApproval from "../components/approval/KartuApproval.vue";
import NavBawah from "../components/approval/NavBawah.vue";
import Ikon from "../components/approval/Ikon.vue";

const router = useRouter();
const { filters, paging, result, loading, error, load, goToPage } = useDocumentList({ view: "approval" }, 10);
const link = (item) => ({ name: "form-approval", params: { id: item.id } });

// Jumlah per tab (ikut kata pencarian; rentang tanggal hanya untuk tab Disetujui)
const jumlah = reactive({ belumDisetujui: 0, disetujui: 0 });
async function muatJumlah() {
  await Promise.all(["belumDisetujui", "disetujui"].map(async (k) => {
    if (k === filters.kategori) { jumlah[k] = result.total; return; }
    try { jumlah[k] = (await api.list({ view: "approval", kategori: k, q: filters.q, page: 1, pageSize: 1 })).total; } catch { /* abaikan */ }
  }));
}
// Dihitung ulang setiap kali daftar selesai dimuat (items selalu array baru), bukan hanya saat total berubah:
// bila total tetap (mis. 0 -> 0 setelah dokumen terakhir disetujui), angka tab lain tetap diperbarui.
watch(() => result.items, muatJumlah);

const TAB = [
  { k: "belumDisetujui", t: "Belum Disetujui", ikon: "jam", test: "seg-belum" },
  { k: "disetujui", t: "Disetujui", ikon: "cek", test: "seg-sudah" },
];

// Filter rentang tanggal disetujui (tombol ☰, hanya tab Disetujui)
const bisaFilterTgl = computed(() => filters.kategori === "disetujui");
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
watch(() => filters.kategori, (k) => { if (k !== "disetujui") { filters.start = ""; filters.end = ""; } });

const kembali = () => (window.history.state?.back ? router.back() : router.push("/"));
onMounted(load);
</script>

<template>
  <div class="ax-page">
    <header class="ax-top">
      <div class="ax-bar">
        <button type="button" class="ax-bulat isi" aria-label="Kembali" @click="kembali"><Ikon n="panah" :s="20" /></button>
        <label class="ax-cari"><Ikon n="cari" :s="18" /><input v-model="filters.q" type="search" placeholder="Cari ID, keperluan, pengaju..." aria-label="Cari" /></label>
        <button v-if="bisaFilterTgl" type="button" class="ax-bulat" :class="{ on: adaFilterTgl }" aria-label="Filter tanggal disetujui" data-test="buka-filter-tgl" @click="bukaFilterTgl"><Ikon n="menu" :s="20" /><i v-if="adaFilterTgl"></i></button>
      </div>
      <div class="ax-tabs" role="tablist">
        <button v-for="t in TAB" :key="t.k" type="button" role="tab" class="ax-tab" :class="{ on: filters.kategori === t.k }" :aria-selected="filters.kategori === t.k" :data-test="t.test" @click="filters.kategori = t.k">
          <Ikon :n="t.ikon" :s="16" />{{ t.t }}<b>{{ jumlah[t.k] }}</b>
        </button>
      </div>
    </header>

    <main class="ax-main">
      <p v-if="bisaFilterTgl && adaFilterTgl" class="ax-rentang" data-test="rentang-aktif">
        <Ikon n="kalender" :s="15" /><span>Disetujui: {{ labelRentang }}</span>
        <button type="button" aria-label="Hapus filter tanggal" data-test="hapus-rentang" @click="resetTgl"><Ikon n="silang" :s="14" /></button>
      </p>
      <p class="ax-jumlah" data-test="jumlah">{{ result.total }} dokumen</p>
      <p v-if="loading && !result.items.length" class="ax-kosong">Memuat data...</p>
      <p v-else-if="error" class="ax-kosong err">{{ error }}</p>
      <p v-else-if="!result.items.length" class="ax-kosong">Tidak ada dokumen.</p>
      <KartuApproval v-for="item in result.items" :key="item.id" :item="item" :link="link(item)" />

      <div v-if="result.totalPages > 1" class="ax-pager">
        <button type="button" :disabled="paging.page <= 1" @click="goToPage(paging.page - 1)">‹ Sebelumnya</button>
        <span>{{ paging.page }} / {{ result.totalPages }}</span>
        <button type="button" :disabled="paging.page >= result.totalPages" @click="goToPage(paging.page + 1)">Berikutnya ›</button>
      </div>
    </main>

    <NavBawah aktif="approval" />

    <BottomSheet v-if="sheetTgl" title="Filter tanggal disetujui" @close="sheetTgl = false">
      <label class="ma-lbl">Dari tanggal<input v-model="draf.start" type="date" class="fm-input" :max="draf.end || undefined" data-test="tgl-dari" /></label>
      <label class="ma-lbl">Sampai tanggal<input v-model="draf.end" type="date" class="fm-input" :min="draf.start || undefined" data-test="tgl-sampai" /></label>
      <p v-if="drafSalah" class="fm-err">Tanggal "dari" tidak boleh setelah tanggal "sampai".</p>
      <template #footer><div class="fm-row"><button type="button" class="fm-btn" data-test="reset-tgl" @click="resetTgl">Reset</button><button type="button" class="ax-btn" :disabled="drafSalah" data-test="terapkan-tgl" @click="terapkanTgl">Terapkan</button></div></template>
    </BottomSheet>
  </div>
</template>
