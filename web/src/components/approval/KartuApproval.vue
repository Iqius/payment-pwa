<script setup>
// Kartu daftar Approval gaya baru: avatar inisial, label status, label jenis, garis warna di kiri
import { computed } from "vue";
import { formatRupiah, formatTanggal } from "../../composables/format";
import Ikon from "./Ikon.vue";

const props = defineProps({ item: { type: Object, required: true }, link: { type: Object, required: true } });
const nama = computed(() => (props.item.pengaju || "-").replace(/\.$/, ""));
const inisial = computed(() => nama.value.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?");
const WARNA = ["#7dd3fc", "#93c5fd", "#a5b4fc", "#86efac", "#fcd34d", "#f9a8d4", "#5eead4"];
const warna = computed(() => WARNA[[...nama.value].reduce((a, c) => a + c.charCodeAt(0), 0) % WARNA.length]);
const disetujui = computed(() => !!props.item.tanggalDisetujui || /approved/i.test(props.item.status || ""));
const tgl = computed(() => props.item.tanggalDisetujui || props.item.tanggal);
</script>

<template>
  <router-link :to="link" class="ax-card" :class="{ ok: disetujui }" data-test="doc-card">
    <span class="ax-av" :style="{ background: warna }" aria-hidden="true">{{ inisial }}</span>
    <span class="ax-card-isi">
      <span class="ax-card-r1">
        <em class="ax-stat" :class="{ ok: disetujui }"><Ikon :n="disetujui ? 'cek' : 'jam'" :s="13" />{{ disetujui ? "Disetujui" : "Menunggu Persetujuan" }}</em>
        <em class="ax-jenis"><Ikon n="dokumen" :s="13" />{{ item.jenis || "Pencairan" }}</em>
      </span>
      <span class="ax-card-r2">
        <strong class="ax-nama">Pengaju: {{ nama }}</strong>
        <small class="ax-tgl" :data-test="disetujui ? 'tgl-setuju' : null">{{ formatTanggal(tgl) }}</small>
      </span>
      <span class="ax-card-r3">
        <small class="ax-sub">{{ item.kantor ? `Unit Kerja ${item.kantor}` : "-" }} · {{ (item.metode || "").replace(/\s+/g, " ").trim() || "-" }}</small>
      </span>
      <small class="ax-no">No. {{ item.id }}</small>
      <strong class="ax-judul">{{ item.keperluan || "-" }}</strong>
      <span class="ax-card-r4">
        <small>{{ disetujui ? `Disetujui oleh ${item.diprosesOleh || "-"}` : `Verifikator: ${item.verifikator || "-"}` }}</small>
        <b>{{ formatRupiah(item.nominal) }}</b>
      </span>
    </span>
  </router-link>
</template>
