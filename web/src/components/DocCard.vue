<script setup>
// Kartu dokumen (daftar pengajuan / approval / verifikasi)
import { computed } from "vue";
import { formatRupiah, formatTanggal, statusClass } from "../composables/format";

const props = defineProps({
  item: { type: Object, required: true },
  variant: { type: String, default: "pengajuan" }, // "pengajuan" | "approval"
  link: { type: [Object, null], default: null },
  badgeLink: { type: [Object, null], default: null }, // badge Unrealized -> form pertanggungjawaban
  selectable: { type: Boolean, default: false },
  modelValue: { type: Array, default: () => [] },
});
const emit = defineEmits(["update:modelValue"]);

const checked = computed({
  get: () => props.modelValue.includes(props.item.id),
  set: (v) => emit("update:modelValue", v ? [...props.modelValue, props.item.id] : props.modelValue.filter((id) => id !== props.item.id)),
});
const sc = computed(() => statusClass(props.item.status));
// Unrealized / Realized: tampilkan tanggal kegiatan persekot (yang diisi di langkah 1), bukan tanggal pengajuan
const tglPersekot = computed(() => (["unrealized", "realized"].includes(sc.value) ? props.item.tanggalKegiatan || props.item.statusDate || null : null));
</script>

<template>
  <article class="dc" :data-status="sc" data-test="doc-card">
    <header class="dc-head">
      <label v-if="selectable" class="dc-check" :class="{ off: sc !== 'draft' }">
        <input v-model="checked" type="checkbox" :disabled="sc !== 'draft'" :aria-label="'Pilih ' + item.id" />
      </label>
      <router-link v-if="link" :to="link" class="dc-id">{{ item.id }}</router-link>
      <span v-else class="dc-id plain">{{ item.id }}</span>
      <span v-if="variant === 'pengajuan'" class="dc-stat">
        <router-link v-if="badgeLink" :to="badgeLink" class="st" :class="sc">{{ item.status }} ›</router-link>
        <span v-else class="st" :class="sc">{{ item.status }}</span>
        <small v-if="tglPersekot" class="dc-stat-date" data-test="tgl-persekot">{{ formatTanggal(tglPersekot) }}</small>
      </span>
    </header>

    <p class="dc-title">{{ item.keperluan || "-" }}</p>

    <dl class="dc-meta">
      <template v-if="variant === 'pengajuan'">
        <div><dt>Tanggal</dt><dd>{{ formatTanggal(item.tanggal) }}</dd></div>
        <div><dt>Kantor</dt><dd>{{ item.kantor || "-" }}</dd></div>
        <div class="wide"><dt>Anggaran</dt><dd>{{ item.anggaran || "-" }}</dd></div>
        <div><dt>Metode</dt><dd>{{ item.metode || "-" }}</dd></div>
        <div><dt>Verifikator</dt><dd>{{ item.verifikator || "-" }}</dd></div>
      </template>
      <template v-else>
        <div v-if="item.tanggalDisetujui"><dt>Tanggal disetujui</dt><dd data-test="tgl-setuju">{{ formatTanggal(item.tanggalDisetujui) }}</dd></div>
        <div v-else><dt>Tanggal proses</dt><dd>{{ formatTanggal(item.tanggal) }}</dd></div>
        <div><dt>Kantor</dt><dd>{{ item.kantor || "-" }}</dd></div>
        <div><dt>Metode</dt><dd>{{ item.metode || "-" }}</dd></div>
        <div><dt>Jenis</dt><dd>{{ item.jenis || "-" }}</dd></div>
        <div class="wide"><dt>Diproses oleh</dt><dd>{{ item.diprosesOleh }}</dd></div>
      </template>
    </dl>

    <footer class="dc-foot">
      <strong>{{ formatRupiah(item.nominal) }}</strong>
      <router-link v-if="link" :to="link" class="dc-open">Buka ›</router-link>
    </footer>
  </article>
</template>
