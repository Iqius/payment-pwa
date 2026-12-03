<script setup>
import { ref } from "vue";
import { TRANSAKSI, KATEGORI_PERJALANAN, TUJUAN, TRANSPORTASI } from "../../composables/formConfig.js";

const props = defineProps({ f: Object });
const p = props.f.perjalanan;
const kode = ref("");
function setKelompok(k) {
  p.kelompok = k;
  p.tujuan = TUJUAN[k][0];
}
function addSppd() {
  if (!kode.value.trim()) return;
  const d = new Date();
  p.sppd.push({ kode: kode.value.trim(), tgl: d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) });
  kode.value = "";
}
</script>

<template>
  <section class="fm-section">
    <h3 class="fm-h">Kelompok Transaksi</h3>
    <div class="fm-stack">
      <button v-for="(t, k) in TRANSAKSI" :key="k" type="button" class="fm-choice" :class="{ on: p.kelompok === k }" @click="setKelompok(k)"><strong>{{ t }}</strong></button>
    </div>

    <h3 class="fm-h">Daftar SPPD <small>{{ p.sppd.length }} dokumen</small></h3>
    <div class="fm-stack">
      <div v-for="(s, i) in p.sppd" :key="s.kode + i" class="fm-pill"><strong>{{ s.kode }}</strong><span>{{ s.tgl }}</span>
        <button type="button" class="fm-x" aria-label="Hapus SPPD" @click="p.sppd.splice(i, 1)">✕</button></div>
    </div>
    <div class="fm-row">
      <input v-model="kode" class="fm-input" placeholder="Nomor SPPD, mis. ST-054/KEU/2026" @keyup.enter="addSppd" />
      <button type="button" class="fm-btn ghost" @click="addSppd">+ Tambah</button>
    </div>

    <template v-if="p.kelompok === 'dalam_negeri'">
      <h3 class="fm-h">Kategori Perjalanan</h3>
      <div class="fm-stack">
        <button v-for="k in KATEGORI_PERJALANAN" :key="k.v" type="button" class="fm-choice" :class="{ on: p.kategori === k.v }" @click="p.kategori = k.v"><strong>{{ k.t }}</strong><span>{{ k.d }}</span></button>
      </div>
    </template>

    <h3 class="fm-h">Tujuan Perjalanan</h3>
    <div class="fm-stack">
      <button v-for="t in TUJUAN[p.kelompok]" :key="t" type="button" class="fm-radio" :class="{ on: p.tujuan === t }" @click="p.tujuan = t"><i></i>{{ t }}</button>
    </div>

    <h3 class="fm-h">Jadwal & Rute</h3>
    <div class="fm-grid2">
      <label class="fm-lbl">Tanggal berangkat<input v-model="p.tglBerangkat" type="date" class="fm-input" data-test="tgl-berangkat" /></label>
      <label class="fm-lbl">Tanggal kembali<input v-model="p.tglKembali" type="date" class="fm-input" :min="p.tglBerangkat" /></label>
    </div>
    <label class="fm-lbl">Transportasi<select v-model="p.transportasi" class="fm-input"><option v-for="t in TRANSPORTASI" :key="t">{{ t }}</option></select></label>
    <div class="fm-grid2">
      <label class="fm-lbl">Kota asal<input v-model="p.kotaAsal" class="fm-input" /></label>
      <label class="fm-lbl">Kota tujuan<input v-model="p.kotaTujuan" class="fm-input" data-test="kota-tujuan" /></label>
    </div>
    <label class="fm-lbl">Kota kembali<input v-model="p.kotaKembali" class="fm-input" /></label>

    <template v-if="p.kelompok === 'dalam_negeri'">
      <h3 class="fm-h">Kebutuhan Transport</h3>
      <div class="fm-grid2">
        <button type="button" class="fm-choice" :class="{ on: p.transport }" @click="p.transport = true"><strong>Ada transport utama</strong></button>
        <button type="button" class="fm-choice" :class="{ on: !p.transport }" @click="p.transport = false"><strong>Tidak ada transport</strong></button>
      </div>
    </template>
  </section>
</template>
