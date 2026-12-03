<script setup>
// Ringkasan sumber anggaran & skema yang dipilih di langkah 1 (hanya baca). Ditampilkan di langkah Dokumen Pendukung.
import { computed } from "vue";
import { SKEMA, UNIT_AKUN } from "../../composables/formConfig.js";
import { formatRupiah, formatTanggal } from "../../composables/format.js";

const props = defineProps({ f: Object });
const skema = computed(() => SKEMA[props.f.pertanggungjawaban ? "pertanggungjawaban" : props.f.skema] || SKEMA.pembayaran);
const tahun = computed(() => (String(props.f.anggaran?.idAnggaran || "").match(/^(\d{4})/) || [])[1] || "-");
const unit = computed(() =>
  props.f.kepemilikan === "sentralisasi" && props.f.unitSentral
    ? `Sentralisasi - [${props.f.unitSentral.kode}] ${props.f.unitSentral.nama}`
    : `${UNIT_AKUN.kode} - ${UNIT_AKUN.nama}`,
);
const adaPersekot = computed(() => props.f.skema === "persekot" || props.f.pertanggungjawaban);
</script>

<template>
  <div class="fm-info" data-test="info-pengajuan">
    <section class="fm-info-card">
      <h4>Anggaran Kegiatan dipilih</h4>
      <dl>
        <dt>Tahun Anggaran</dt><dd>{{ tahun }}</dd>
        <dt>Unit Kerja Pemilik Anggaran</dt><dd>{{ unit }}</dd>
        <dt>Anggaran Kegiatan Dipilih</dt><dd>{{ f.anggaran?.judul || "-" }}</dd>
      </dl>
      <div class="fm-info-saldo"><span>Saldo Dapat Digunakan</span><strong>{{ formatRupiah(f.anggaran?.saldo || 0) }}</strong></div>
    </section>

    <section class="fm-info-card">
      <h4>Skema Pencairan dipilih</h4>
      <div class="fm-info-skema"><strong>{{ skema.nama }}</strong><span>{{ skema.desc }}</span></div>
      <dl>
        <template v-if="adaPersekot">
          <dt>Tanggal Kegiatan</dt><dd>{{ formatTanggal(f.tanggalKegiatan, true) }}</dd>
          <dt>Nilai Pengajuan Persekot</dt><dd>{{ f.nilaiPersekot ? "Rp. " + f.nilaiPersekot : "-" }}</dd>
        </template>
        <dt>Keperluan Pencairan</dt><dd>{{ f.keperluan || "-" }}</dd>
      </dl>
    </section>
  </div>
</template>
