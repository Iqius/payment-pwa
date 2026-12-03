<script setup>
import { computed, ref } from "vue";
import { formatRupiah, formatTanggal } from "../../composables/format.js";
import RincianList from "../rincian/RincianList.vue";
import BottomSheet from "../BottomSheet.vue";
import BandingTabel from "../bukti/BandingTabel.vue";
import PencocokanList from "../bukti/PencocokanList.vue";
import { SKEMA, DOKUMEN_WAJIB, TRANSAKSI, TULISAN } from "../../composables/formConfig.js";
import { perluPerhatian } from "../../composables/bukti.js";
import { rupiah } from "../../composables/rincian.js";

const props = defineProps({
  f: Object,
  total: Number,
  wajibLengkap: Number,
  cocok: { type: Object, default: null }, // hasil pencocokan foto kuitansi vs rincian (dari server)
  cocokMemuat: { type: Boolean, default: false },
  cocokError: { type: String, default: "" },
});
const emit = defineEmits(["muat-ulang"]);

// ---------- pencocokan foto kuitansi (langkah 2) dengan rincian (langkah 3) ----------
const JENIS_BUKTI = "Kuitansi / Invoice";
const pakaiBukti = computed(() => props.f.skema !== "persekot");
const rk = computed(() => props.cocok?.ringkasan || null);
const perlu = computed(() => perluPerhatian(rk.value));
const filter = ref("");
const fotoKuitansi = computed(() => props.f.dokumen.filter((d) => d.jenis === JENIS_BUKTI && d.url && d.tipe?.startsWith("image/")));
const jumlahFoto = computed(() => fotoKuitansi.value.length);

const aktifId = ref(null);
const aktif = computed(() => props.cocok?.items.find((it) => it.targetId === aktifId.value) || null);
const lepasUrl = ref(null);
const lepas = computed(() => (lepasUrl.value ? props.f.dokumen.find((d) => d.url === lepasUrl.value) : null));

// Pengaju mengoreksi pasangan: disimpan di dokumen.targetId (null = otomatis, "-" = bukan bukti)
function setPasangan(targetId, url) {
  // Kunci dulu pasangan otomatis yang sekarang tampil, supaya foto lain tidak ikut berpindah
  // saat pengaju mengoreksi satu pasangan.
  for (const it of props.cocok?.items || []) {
    const d = it.url && props.f.dokumen.find((x) => x.url === it.url);
    if (d && !d.targetId) d.targetId = it.targetId;
  }
  for (const d of props.f.dokumen) {
    if (d.targetId === targetId) d.targetId = null; // foto lain yang sebelumnya dipilih untuk nota ini
  }
  if (url === "-") {
    const lama = props.f.dokumen.find((d) => d.url === aktif.value?.url);
    if (lama) lama.targetId = "-";
  } else if (url) {
    const d = props.f.dokumen.find((x) => x.url === url);
    if (d) d.targetId = targetId;
  }
  aktifId.value = null;
  lepasUrl.value = null;
  emit("muat-ulang");
}
const labelFoto = (d) => `${d.nama}${d.ocr?.nominal ? " · " + rupiah(d.ocr.nominal) : ""}`;
</script>

<template>
  <section class="fm-section">
    <div class="fm-total"><span>Total Pengajuan</span><strong>{{ formatRupiah(total) }}</strong></div>

    <div class="fm-card">
      <h4>Informasi Pengajuan</h4>
      <dl>
        <dt>Nama Pengaju</dt><dd>Satria Arindra</dd>
        <dt>Sub Unit Kerja</dt><dd>Asisten Deputi Bidang Treasury</dd>
        <dt>Pemilik Anggaran</dt><dd>{{ f.kepemilikan === "sentralisasi" && f.unitSentral ? `Sentralisasi - [${f.unitSentral.kode}] ${f.unitSentral.nama}` : "Unit Kerja 33A - Deputi Bidang Keuangan" }}</dd>
        <dt>Kegiatan</dt><dd>{{ f.anggaran?.judul || "-" }}</dd>
        <dt>Skema</dt><dd>{{ SKEMA[f.pertanggungjawaban ? "pertanggungjawaban" : f.skema].nama }}</dd>
        <template v-if="f.skema === 'persekot' || f.pertanggungjawaban">
          <dt>Tanggal Kegiatan</dt><dd>{{ formatTanggal(f.tanggalKegiatan, true) }}</dd>
          <dt>Nilai Persekot</dt><dd>Rp. {{ f.nilaiPersekot || "0,00" }}</dd>
        </template>
        <dt>Keperluan</dt><dd>{{ f.keperluan || "-" }}</dd>
      </dl>
    </div>

    <div v-if="f.skema === 'persekot'" class="fm-card">
      <h4>Status setelah submit</h4>
      <p>Persekot langsung berstatus <strong>Unrealized</strong> tanpa verifikasi. Setelah pertanggungjawaban diajukan, statusnya menjadi <strong>Realized</strong>.</p>
    </div>
    <div class="fm-card">
      <h4>Dokumen Pendukung</h4>
      <p>{{ f.dokumen.length }} dokumen · {{ wajibLengkap }}/{{ DOKUMEN_WAJIB.length }} wajib lengkap</p>
      <div class="fm-bar"><i :style="{ width: (wajibLengkap / DOKUMEN_WAJIB.length) * 100 + '%' }"></i></div>
      <ul class="fm-plain"><li v-for="d in f.dokumen" :key="d.uid">{{ d.nama }} <small>{{ d.jenis || "jenis belum dipilih" }}<template v-if="d.ocr"> · {{ TULISAN[d.ocr.jenisTulisan]?.label }}</template></small></li></ul>
    </div>

    <!-- Pencocokan foto kuitansi dengan rincian: hanya penanda, submit tetap bisa -->
    <div v-if="pakaiBukti" class="fm-card bk-review" data-test="cocok-review">
      <h4>Pencocokan Kuitansi dengan Rincian</h4>
      <p v-if="cocokMemuat && !cocok" class="bk-proses"><i class="bk-spin"></i>Mencocokkan foto kuitansi...</p>
      <p v-else-if="cocokError" class="fm-err">{{ cocokError }} <button type="button" class="fm-link" @click="emit('muat-ulang')">Coba lagi</button></p>
      <template v-else-if="cocok">
        <p v-if="!jumlahFoto" class="fm-note warn">Belum ada foto berjenis <strong>Kuitansi / Invoice</strong> di Dokumen Pendukung, jadi rincian belum bisa dicocokkan. Pengajuan tetap bisa dikirim.</p>
        <p v-else-if="!perlu" class="bk-semua-ok" data-test="semua-cocok">✓ Semua kuitansi cocok dengan rincian.</p>
        <p v-else>{{ perlu }} dari {{ rk.total }} perlu perhatian. Pengajuan tetap bisa dikirim; verifikator akan memeriksanya.</p>
        <p class="bk-sub">Foto dipasangkan otomatis ke nota / komponen yang paling cocok. Ketuk untuk melihat atau mengganti pasangannya.</p>
      </template>
    </div>
    <template v-if="pakaiBukti && cocok">
      <PencocokanList v-model:filter="filter" :pencocokan="cocok" @open="(it) => (aktifId = it.targetId)" />
      <div v-if="cocok.lepas?.length" class="fm-card bk-lepas" data-test="tanpa-pasangan">
        <h4>Foto kuitansi belum terpasang</h4>
        <button v-for="l in cocok.lepas" :key="l.url" type="button" class="bk-target warn" data-test="foto-lepas" @click="lepasUrl = l.url">
          <img :src="l.url" alt="" class="fm-thumb" />
          <span class="bk-item-info"><strong>{{ l.nama }}</strong><small>{{ l.nominal ? "Terbaca " + rupiah(l.nominal) : "Nominal tidak terbaca" }}</small></span>
          <span class="bk-chip warn">Pilih nota ›</span>
        </button>
      </div>
    </template>

    <div v-if="f.flow === 'perjalanan_dinas'" class="fm-card">
      <h4>Detil Perjalanan</h4>
      <dl><dt>Kelompok</dt><dd>{{ TRANSAKSI[f.perjalanan.kelompok] }}</dd><dt>Tujuan</dt><dd>{{ f.perjalanan.tujuan }}</dd><dt>SPPD</dt><dd>{{ f.perjalanan.sppd.map((s) => s.kode).join(", ") || "-" }}</dd></dl>
    </div>

    <div class="fm-card">
      <h4>Rincian Biaya</h4>
      <RincianList :rincian="f.rincian" :perjalanan="f.flow === 'perjalanan_dinas' ? f.perjalanan : null" />
    </div>

    <!-- detail satu nota / komponen + ganti foto pasangannya -->
    <BottomSheet v-if="aktif" :title="aktif.label" @close="aktifId = null">
      <p class="bk-sub">{{ aktif.penerima }}<template v-if="aktif.url && aktif.otomatis"> · dipasangkan otomatis</template></p>
      <img v-if="aktif.url" :src="aktif.url" alt="Foto kuitansi" class="dd-preview" />
      <BandingTabel :item="aktif" />
      <label class="fm-lbl">Foto kuitansi untuk {{ aktif.jenis === "nota" ? "nota" : "komponen" }} ini
        <select class="fm-input" :value="aktif.url || ''" data-test="ganti-pasangan" @change="setPasangan(aktif.targetId, $event.target.value)">
          <option value="" disabled>{{ fotoKuitansi.length ? "Pilih foto..." : "Belum ada foto Kuitansi / Invoice" }}</option>
          <option v-for="d in fotoKuitansi" :key="d.url" :value="d.url">{{ labelFoto(d) }}</option>
          <option v-if="aktif.url" value="-">Lepaskan (foto ini bukan bukti rincian)</option>
        </select>
      </label>
      <p v-if="!fotoKuitansi.length" class="bk-sub">Tambahkan foto di langkah Dokumen Pendukung dan pilih jenis "Kuitansi / Invoice".</p>
    </BottomSheet>

    <!-- foto yang belum terpasang: pilih notanya -->
    <BottomSheet v-if="lepas" title="Foto ini untuk..." :z="60" @close="lepasUrl = null">
      <img :src="lepas.url" alt="Foto kuitansi" class="dd-preview bk-preview-kecil" />
      <p class="bk-sub">{{ lepas.ocr?.nominal ? "Terbaca " + rupiah(lepas.ocr.nominal) : "Nominal tidak terbaca" }}<template v-if="lepas.ocr?.nomor"> · No. {{ lepas.ocr.nomor }}</template></p>
      <button v-for="t in cocok.items" :key="t.targetId" type="button" class="bk-target" data-test="pilih-target" @click="setPasangan(t.targetId, lepas.url)">
        <span class="bk-item-info"><strong>{{ t.label }}</strong><small>{{ t.penerima }} · {{ rupiah(t.rincian.nominal) }}</small></span>
        <span v-if="t.url" class="bk-chip none">Sudah ada foto</span>
      </button>
    </BottomSheet>
  </section>
</template>
