<script setup>
import { computed, ref, watch, onMounted } from "vue";
import { apiForm } from "../../composables/api.js";
import { formatRupiah, formatTanggal } from "../../composables/format.js";
import { SKEMA, UNIT_AKUN, UNIT_SENTRALISASI } from "../../composables/formConfig.js";
import BottomSheet from "../BottomSheet.vue";
import { parseNominal, formatNominalInput } from "../../composables/useFormPencairan.js";

const props = defineProps({ f: Object, locked: Boolean });
const emit = defineEmits(["skema"]);

// Kepemilikan anggaran: default unit kerja akun login; Sentralisasi memilih unit kerja lain
const sheetSentral = ref(false);
const qSentral = ref("");
const unitHasil = computed(() => {
  const k = qSentral.value.toLowerCase().trim();
  return UNIT_SENTRALISASI.filter((u) => !k || `${u.kode} ${u.nama}`.toLowerCase().includes(k));
});
function pilihUnit() { props.f.kepemilikan = "unit"; props.f.unitSentral = null; }
function bukaSentral() { qSentral.value = ""; sheetSentral.value = true; }
function pilihSentral(u) { props.f.kepemilikan = "sentralisasi"; props.f.unitSentral = { kode: u.kode, nama: u.nama }; sheetSentral.value = false; }

const q = ref("");
const page = ref(1);
const res = ref({ items: [], total: 0, totalPages: 1 });
const loading = ref(false);
let timer;

async function load() {
  loading.value = true;
  try {
    res.value = await apiForm.anggaran({ kategori: props.f.kategori, q: q.value, page: page.value, pageSize: 4 });
    page.value = res.value.page;
  } finally {
    loading.value = false;
  }
}
function pickKategori(k) {
  if (props.locked) return;
  props.f.kategori = k;
  page.value = 1;
}
watch(() => props.f.kategori, load);
watch(q, () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    page.value = 1;
    load();
  }, 250);
});
watch(page, load);
onMounted(load);

const pick = (a) => !props.locked && (props.f.anggaran = a);
function formatNilai(e) {
  const n = parseNominal(e.target.value.replace(/[^\d.,]/g, ""));
  props.f.nilaiPersekot = n ? formatNominalInput(n) : "";
}
</script>

<template>
  <section class="fm-section">
    <h3 class="fm-h">Sumber Anggaran</h3>
    <div class="fm-grid2">
      <button type="button" class="fm-choice" :class="{ on: f.kategori === 'bpjs' }" :disabled="locked" @click="pickKategori('bpjs')">
        <strong>BPJS</strong><span>Anggaran BPJS</span>
      </button>
      <button type="button" class="fm-choice" :class="{ on: f.kategori === 'skp' }" :disabled="locked" @click="pickKategori('skp')">
        <strong>SKP</strong><span>Anggaran SKP</span>
      </button>
    </div>

    <h3 class="fm-h">Kepemilikan Anggaran</h3>
    <p class="fm-sub">Pilih pemilik anggaran yang akan digunakan</p>
    <div class="fm-grid2">
      <button type="button" class="fm-choice" :class="{ on: f.kepemilikan === 'unit' }" :disabled="locked" data-test="kepemilikan-unit" @click="pilihUnit">
        <strong>Unit Kerja</strong><span>{{ UNIT_AKUN.kode }} - {{ UNIT_AKUN.nama }}</span>
      </button>
      <button type="button" class="fm-choice" :class="{ on: f.kepemilikan === 'sentralisasi' }" :disabled="locked" data-test="kepemilikan-sentralisasi" @click="bukaSentral">
        <strong>Sentralisasi</strong>
        <span>{{ f.unitSentral ? `[${f.unitSentral.kode}] ${f.unitSentral.nama}` : "Unit Kerja Kantor Pusat" }}</span>
        <em class="fm-mini">Perlu Persetujuan Pemilik Anggaran</em>
      </button>
    </div>

    <BottomSheet v-if="sheetSentral" title="Sentralisasi Anggaran" @close="sheetSentral = false">
      <p class="fm-sub">Pilih unit kerja kantor yang anggarannya akan digunakan</p>
      <input v-model="qSentral" class="fm-input" type="search" placeholder="Cari kode, unit kerja, nama unit kerja" data-test="cari-sentral" />
      <button v-for="u in unitHasil" :key="u.kode" type="button" class="fm-item" data-test="unit-sentral" @click="pilihSentral(u)">
        <div class="fm-item-top"><strong>{{ u.kode }}</strong><span class="fm-badge bpjs">{{ u.no }} · {{ u.tipe }}</span></div>
        <div class="fm-item-title">{{ u.nama }}</div>
      </button>
      <p v-if="!unitHasil.length" class="fm-empty">Data tidak ditemukan</p>
      <template #footer><button type="button" class="fm-btn block" @click="sheetSentral = false">Tutup</button></template>
    </BottomSheet>

    <h3 class="fm-h">Anggaran Kegiatan</h3>
    <input v-model="q" class="fm-input" type="search" placeholder="Cari kode atau nama kegiatan..." :disabled="locked" />
    <div class="fm-list" :class="{ loading }">
      <button v-for="a in res.items" :key="a.idAnggaran" type="button" class="fm-item" :class="{ on: f.anggaran?.idAnggaran === a.idAnggaran }" :disabled="locked && f.anggaran?.idAnggaran !== a.idAnggaran" @click="pick(a)">
        <div class="fm-item-top">
          <span class="fm-code">{{ a.idAnggaran }}</span>
          <span class="fm-badge" :class="a.kategori === 'BPJS' ? 'bpjs' : 'skp'">{{ a.kategori }}</span>
        </div>
        <div class="fm-item-title">{{ a.judul }}</div>
        <div class="fm-item-saldo"><span>Saldo dapat digunakan</span><strong>{{ formatRupiah(a.saldo) }}</strong></div>
      </button>
      <p v-if="!loading && !res.items.length" class="fm-empty">Kegiatan anggaran tidak ditemukan.</p>
    </div>
    <div v-if="!locked" class="fm-pager">
      <button type="button" class="fm-btn ghost sm" :disabled="page <= 1" @click="page--">‹ Sebelumnya</button>
      <span>{{ page }} / {{ res.totalPages }} · {{ res.total }} kegiatan</span>
      <button type="button" class="fm-btn ghost sm" :disabled="page >= res.totalPages" @click="page++">Berikutnya ›</button>
    </div>

    <div v-if="f.anggaran" class="fm-summary">
      <div><span>Tahun Anggaran</span><strong>{{ f.anggaran.idAnggaran.slice(0, 4) }}</strong></div>
      <div><span>Unit Kerja</span><strong>33A - Deputi Bidang Keuangan</strong></div>
      <div><span>Kegiatan</span><strong>{{ f.anggaran.judul }}</strong></div>
      <div><span>Saldo</span><strong class="ok">{{ formatRupiah(f.anggaran.saldo) }}</strong></div>
    </div>

    <h3 class="fm-h">Skema Pencairan</h3>
    <template v-if="f.pertanggungjawaban">
      <div class="fm-choice on static"><strong>{{ SKEMA.pertanggungjawaban.nama }}</strong><span>{{ SKEMA.pertanggungjawaban.desc }}</span></div>
    </template>
    <div v-else class="fm-stack">
      <button type="button" class="fm-choice" :class="{ on: f.skema === 'pembayaran' }" @click="emit('skema', 'pembayaran')">
        <strong>{{ SKEMA.pembayaran.nama }}</strong><span>{{ SKEMA.pembayaran.desc }}</span>
      </button>
      <button type="button" class="fm-choice" :class="{ on: f.skema === 'persekot' }" @click="emit('skema', 'persekot')">
        <strong>{{ SKEMA.persekot.nama }}</strong><span>{{ SKEMA.persekot.desc }}</span>
      </button>
    </div>

    <div v-if="f.skema === 'persekot' || f.pertanggungjawaban" class="fm-fields">
      <label>Tanggal Kegiatan
        <input v-if="locked" :value="formatTanggal(f.tanggalKegiatan, true)" class="fm-input" type="text" readonly />
        <input v-else v-model="f.tanggalKegiatan" class="fm-input" type="date" />
      </label>
      <label>Nilai Pengajuan Persekot
        <div class="fm-prefix"><span>Rp.</span>
          <input :value="f.nilaiPersekot" class="fm-input" inputmode="numeric" placeholder="0,00" :readonly="locked" @change="formatNilai" @input="f.nilaiPersekot = $event.target.value" />
        </div>
      </label>
    </div>

    <h3 class="fm-h">Keperluan Pencairan</h3>
    <textarea v-model="f.keperluan" class="fm-input" rows="4" maxlength="1000" placeholder="Masukkan keperluan pencairan..." :readonly="locked"></textarea>
  </section>
</template>
