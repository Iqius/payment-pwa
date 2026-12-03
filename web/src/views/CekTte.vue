<script setup>
// Cek keaslian Tanda Tangan Elektronik (halaman yang dibuka dari scan QR)
import { onMounted, ref } from "vue";
import { api } from "../composables/api";
import { formatRupiah } from "../composables/format";
import Ikon from "../components/approval/Ikon.vue";

const props = defineProps({ kode: { type: String, required: true } });
const hasil = ref(null);
const gagal = ref("");
onMounted(async () => {
  try { hasil.value = await api.cekTte(props.kode); } catch (e) { gagal.value = e.message; }
});
const fmtWaktu = (iso) => new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
</script>

<template>
  <div class="ax-page ax-cek">
    <header class="ax-top"><div class="ax-bar"><router-link to="/approval" class="ax-bulat isi" aria-label="Ke Approval"><Ikon n="panah" :s="20" /></router-link><h1 class="ax-h1">Cek Tanda Tangan Elektronik</h1></div></header>
    <main class="ax-main">
      <p v-if="gagal" class="ax-kosong err">{{ gagal }}</p>
      <p v-else-if="!hasil" class="ax-kosong">Memeriksa...</p>
      <template v-else>
        <div class="ax-hasil" :class="!hasil.valid ? 'buruk' : hasil.utuh ? 'baik' : 'waspada'" data-test="hasil-tte">
          <span class="ax-hasil-ik"><Ikon :n="hasil.valid && hasil.utuh ? 'perisai' : 'silang'" :s="30" /></span>
          <strong v-if="!hasil.valid">Tanda tangan tidak ditemukan</strong>
          <strong v-else-if="hasil.utuh">Tanda tangan sah</strong>
          <strong v-else>Dokumen berubah setelah ditandatangani</strong>
          <small>Kode {{ hasil.kode }}</small>
        </div>
        <div v-if="hasil.valid" class="ax-kartu">
          <h3>Detail</h3>
          <dl class="ma-kv">
            <dt>Ditandatangani oleh</dt><dd>{{ hasil.nama }}</dd>
            <dt>Jabatan</dt><dd>{{ hasil.jabatan }}</dd>
            <dt>Waktu</dt><dd>{{ fmtWaktu(hasil.waktu) }}</dd>
            <dt>ID Dokumen</dt><dd>{{ hasil.id }}</dd>
            <dt>Jenis Pencairan</dt><dd>{{ hasil.jenis || "-" }}</dd>
            <dt>Pengaju</dt><dd>{{ (hasil.pengaju || "-").replace(/\.$/, "") }}</dd>
            <dt>Keperluan</dt><dd>{{ hasil.keperluan || "-" }}</dd>
            <dt>Total</dt><dd>{{ formatRupiah(hasil.nominal) }}</dd>
          </dl>
        </div>
        <p class="ax-catatan">Penanda persetujuan di aplikasi ini, bukan sertifikat elektronik resmi.</p>
      </template>
    </main>
  </div>
</template>
