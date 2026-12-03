<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { api } from "../composables/api";
import { useDocumentList } from "../composables/useDocumentList";
import { statusClass } from "../composables/format";
import { useToast } from "../composables/useToast";
import AppShell from "../components/AppShell.vue";
import BottomSheet from "../components/BottomSheet.vue";
import DocCard from "../components/DocCard.vue";

const router = useRouter();
const { message: toast, show } = useToast();
const { filters, paging, result, loading, error, load, goToPage } = useDocumentList({ view: "pengajuan" }, 10);

const STATUS = [
  ["all", "Semua"], ["draft", "Draft"], ["submitted", "Submitted"], ["approved", "Approved"],
  ["revise", "Revisi"], ["unrealized", "Unrealized"], ["realized", "Realized"], ["done", "Selesai"],
];
const JENIS = [
  { key: "operasional", tab: "Operasional", icon: "🏢", title: "Operasional Rutin", desc: "Kebutuhan operasional rutin dan non-rutin: barang, jasa, utilitas, administrasi perkantoran." },
  { key: "perjalanan_dinas", tab: "Perjalanan Dinas", icon: "🧳", title: "Perjalanan Dinas", desc: "Biaya perjalanan dinas dalam/luar negeri: transportasi, akomodasi, uang saku." },
  { key: "pengadaan", tab: "Pengadaan", icon: "🤝", title: "Pengadaan Barang / Jasa", desc: "Pengadaan barang dan/atau jasa melalui penyedia atau swakelola." },
  { key: "remunerasi", tab: "Remunerasi", icon: "💳", title: "Remunerasi", desc: "Honorarium, insentif, penghargaan, dan pembayaran hak penerima lainnya." },
  { key: "pelatihan", tab: "Pelatihan", icon: "🎓", title: "Pelatihan & Pengembangan", desc: "Pelatihan, sertifikasi, seminar, workshop, dan pengembangan SDM." },
];

// Persekot kerja + pertanggungjawabannya dikelompokkan (server sudah mengurutkan: induk lalu anak)
const groups = computed(() => {
  const out = [];
  for (const it of result.items) {
    const head = out.find((g) => g[0].id === it.refId);
    if (it.refId && head) head.push(it);
    else out.push([it]);
  }
  return out;
});
const selected = ref([]);
const sheetJenis = ref(false);
const sheetFilter = ref(false);
const adaFilter = computed(() => !!(filters.start || filters.end || filters.status !== "all"));

// Link ID dokumen: Submitted -> verifikasi; Approved/Done -> approval (lihat saja); lainnya tidak ada
function docLink(item) {
  const s = statusClass(item.status);
  if (s === "submitted") return { name: "form-verifikasi", params: { id: item.id } };
  if (s === "draft" || s === "revise") return { name: "form-operasional", query: { edit: item.id } };
  if (s === "approved" || s === "done" || s === "realized") return { name: "form-approval", params: { id: item.id }, query: { mode: "view" } };
  return null;
}
const unrealizedLink = (item) => ({ name: "form-operasional", query: { id: item.id, idAnggaran: item.idAnggaran } });

async function hapus() {
  if (!confirm(`Hapus ${selected.value.length} dokumen draft?`)) return;
  try {
    const { deleted } = await api.remove(selected.value);
    selected.value = [];
    show(`${deleted} dokumen dihapus`);
    await load();
  } catch (e) {
    show(e.message);
  }
}
function pilihJenis(key) {
  if (key === "operasional" || key === "perjalanan_dinas") router.push({ name: "form-operasional", query: { type: key } });
  else { sheetJenis.value = false; show("Form untuk jenis ini belum tersedia"); }
}
function resetFilter() { filters.start = ""; filters.end = ""; filters.status = "all"; sheetFilter.value = false; }
filters.jenis = "operasional";
onMounted(load);
</script>

<template>
  <AppShell title="Pencairan Anggaran" subtitle="Pengajuan saya">
    <div class="ma-search">
      <input v-model="filters.q" type="search" placeholder="Cari ID, keperluan, anggaran..." aria-label="Cari" />
      <button type="button" class="ma-filter" :class="{ on: adaFilter }" data-test="buka-filter" @click="sheetFilter = true">Filter<i v-if="adaFilter"></i></button>
    </div>
    <div class="ma-chips" role="tablist" aria-label="Jenis pencairan">
      <button v-for="j in JENIS" :key="j.key" type="button" role="tab" :class="{ on: filters.jenis === j.key }" :aria-selected="filters.jenis === j.key" :data-test="'tab-' + j.key" @click="filters.jenis = j.key">{{ j.tab }}</button>
    </div>

    <p class="ma-count" data-test="jumlah">{{ result.total }} dokumen</p>
    <p v-if="loading && !result.items.length" class="ma-empty">Memuat data...</p>
    <p v-else-if="error" class="ma-empty err">{{ error }}</p>
    <p v-else-if="!result.items.length" class="ma-empty">Tidak ada dokumen.</p>
    <div class="ma-list">
      <template v-for="g in groups" :key="g[0].id">
        <div v-if="g.length > 1" class="ma-group" data-test="grup-persekot">
          <DocCard v-for="item in g" :key="item.id" v-model="selected" :item="item" selectable :link="docLink(item)"
            :badge-link="statusClass(item.status) === 'unrealized' ? unrealizedLink(item) : null" />
        </div>
        <DocCard v-else v-model="selected" :item="g[0]" selectable :link="docLink(g[0])"
          :badge-link="statusClass(g[0].status) === 'unrealized' ? unrealizedLink(g[0]) : null" />
      </template>
    </div>

    <div v-if="result.totalPages > 1" class="ma-pager">
      <button type="button" :disabled="paging.page <= 1" @click="goToPage(paging.page - 1)">‹ Sebelumnya</button>
      <span>{{ paging.page }} / {{ result.totalPages }}</span>
      <button type="button" :disabled="paging.page >= result.totalPages" @click="goToPage(paging.page + 1)">Berikutnya ›</button>
    </div>

    <template #overlay>
      <div v-if="selected.length" class="ma-selbar" data-test="selbar">
        <span>{{ selected.length }} draft dipilih</span>
        <button type="button" class="ghost" @click="selected = []">Batal</button>
        <button type="button" class="danger" data-test="hapus" @click="hapus">Hapus</button>
      </div>
      <!-- Pencairan Baru dipertahankan hanya untuk uji (membuat draft dari HP) -->
      <button v-else type="button" class="ma-fab" data-test="baru" @click="sheetJenis = true">＋ Pencairan Baru <small class="ma-uji">uji</small></button>

      <BottomSheet v-if="sheetJenis" title="Pilih Jenis Pencairan" @close="sheetJenis = false">
        <button v-for="j in JENIS" :key="j.key" type="button" class="ma-jenis" :data-test="'jenis-' + j.key" @click="pilihJenis(j.key)">
          <b>{{ j.icon }}</b><span><strong>{{ j.title }}</strong><small>{{ j.desc }}</small></span><i>›</i>
        </button>
      </BottomSheet>

      <BottomSheet v-if="sheetFilter" title="Filter" @close="sheetFilter = false">
        <div class="ma-lbl">Status
          <div class="ma-statuses">
            <button v-for="[v, l] in STATUS" :key="v" type="button" :class="{ on: filters.status === v }" :data-test="'status-' + v" @click="filters.status = v">{{ l }}</button>
          </div>
        </div>
        <label class="ma-lbl">Dari tanggal<input v-model="filters.start" type="date" class="fm-input" /></label>
        <label class="ma-lbl">Sampai tanggal<input v-model="filters.end" type="date" class="fm-input" /></label>
        <template #footer><div class="fm-row"><button type="button" class="fm-btn" @click="resetFilter">Reset</button><button type="button" class="fm-btn primary" @click="sheetFilter = false">Terapkan</button></div></template>
      </BottomSheet>

      <div v-if="toast" class="toast show ma-toast" role="status">{{ toast }}</div>
    </template>
  </AppShell>
</template>
