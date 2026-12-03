<script setup>
// Detail satu penerima: identitas, rekening, total, dan daftar kuitansi (badan usaha) / komponen biaya (perorangan).
// Dipakai di form (editable) dan halaman detail approval/verifikasi (hanya lihat).
import { computed, ref } from "vue";
import { KELOMPOK_BIAYA, tipeLabel } from "../../composables/formConfig.js";
import { hitungKuitansi, hitungKomponen, ringkasPenerima, rupiah, namaKelompok, rekeningAktif } from "../../composables/rincian.js";
import { formatTanggal } from "../../composables/format.js";

const props = defineProps({ r: Object, perjalanan: { type: Object, default: null }, editable: Boolean, scanning: Boolean, kunci: Boolean });
const emit = defineEmits(["ganti-rekening", "add-kuitansi", "scan-kuitansi", "scan-kamera", "edit-kuitansi", "add-komponen", "edit-komponen", "hapus"]);

const badan = computed(() => props.r.tipe === "badan_usaha");
const sum = computed(() => ringkasPenerima(props.r));
const open = ref({});
const grup = computed(() =>
  KELOMPOK_BIAYA.map((g) => {
    const items = (props.r.komponen || []).filter((c) => c.kelompok === g.v);
    return { ...g, items, total: items.reduce((s, c) => s + hitungKomponen(c).nominal, 0), pph: items.reduce((s, c) => s + hitungKomponen(c).pph, 0) };
  }).filter((g) => g.items.length),
);
const belumRek = computed(() => props.editable && !props.r.rekTujuan);
const rek = computed(() => rekeningAktif(props.r));
const SUMBER = { terdaftar: "Rekening terdaftar", referensi: "Referensi rekening tujuan", baru: "Rekening tujuan baru" };
const durasi = computed(() => {
  const p = props.perjalanan;
  if (!p?.tglBerangkat || !p?.tglKembali) return "";
  const d = Math.round((new Date(p.tglKembali) - new Date(p.tglBerangkat)) / 86400000) + 1;
  return d > 0 ? `${d} Hari` : "";
});
</script>

<template>
  <div class="rb" :class="[badan ? 'badan' : 'orang', 't-' + r.tipe]" data-test="penerima-detail">
    <div class="rb-banner">
      <div class="rb-banner-top">
        <div class="rb-name"><strong>{{ r.nama }}</strong><span>{{ r.sub }}</span></div>
        <span class="rb-tag">{{ tipeLabel(r.tipe) }}</span>
      </div>
      <dl class="rb-id">
        <div><dt>NPWP <i :class="r.npwpOk ? 'ok' : 'no'">{{ r.npwpOk ? "✓" : "✕" }}</i></dt><dd>{{ r.npwp }}</dd></div>
        <div><dt>KTP <i :class="r.ktpOk ? 'ok' : 'no'">{{ r.ktpOk ? "✓" : "✕" }}</i></dt><dd>{{ r.ktp }}</dd></div>
        <div><dt>PTKP</dt><dd>{{ r.ptkp }}</dd></div>
        <div><dt>Unit Kerja</dt><dd>{{ r.unit }}</dd></div>
      </dl>
    </div>

    <div class="rb-bank" data-test="rekening">
      <div v-if="belumRek" class="rb-bank-main"><span class="rb-bank-empty" data-test="rek-kosong">Rekening tujuan belum dipilih</span><span class="rb-bank-name">Pilih rekening terdaftar, referensi, atau rekening baru.</span></div>
      <div v-else class="rb-bank-main">
        <span class="rb-bank-owner">{{ rek.namaRek }}</span>
        <strong>{{ rek.noRek }} <i class="ok">✓</i></strong>
        <span class="rb-bank-name">{{ rek.bank }}</span>
        <span class="rb-bank-src" :class="{ diganti: rek.diganti }" data-test="rek-sumber">{{ SUMBER[rek.sumber] }}</span>
      </div>
      <button v-if="editable" type="button" class="fm-btn ghost sm" data-test="ganti-rekening" @click="emit('ganti-rekening')">{{ belumRek ? "Pilih Rekening" : "Ganti Rekening" }}</button>
    </div>

    <div class="rb-total">
      <div class="rb-total-main"><span>Total Biaya</span><strong data-test="total-penerima">{{ rupiah(sum.total) }}</strong></div>
      <div class="rb-total-sub"><span>Estimasi Potongan PPh</span><strong class="red">{{ rupiah(sum.pph) }}</strong></div>
      <div class="rb-total-sub"><span>Nilai Transfer (Estimasi)</span><strong>{{ rupiah(sum.transfer) }}</strong></div>
    </div>

    <div v-if="perjalanan && !badan" class="rb-trip">
      <h4>Detil perjalanan dinas</h4>
      <dl>
        <div><dt>Jenis Perjalanan</dt><dd>{{ perjalanan.kategori === "dalam_kota" ? "Dalam kota" : "Luar kota" }}</dd></div>
        <div><dt>Transportasi</dt><dd>{{ perjalanan.transportasi || "-" }}</dd></div>
        <div><dt>Tanggal Berangkat</dt><dd>{{ formatTanggal(perjalanan.tglBerangkat, true) }}</dd></div>
        <div><dt>Tanggal Kembali</dt><dd>{{ formatTanggal(perjalanan.tglKembali, true) }}</dd></div>
        <div v-if="durasi"><dt>Durasi</dt><dd>{{ durasi }}</dd></div>
        <div><dt>Kota Asal</dt><dd>{{ perjalanan.kotaAsal || "-" }}</dd></div>
        <div><dt>Kota Tujuan</dt><dd>{{ perjalanan.kotaTujuan || "-" }}</dd></div>
        <div><dt>Kota Kembali</dt><dd>{{ perjalanan.kotaKembali || "-" }}</dd></div>
      </dl>
    </div>

    <!-- BADAN USAHA: kuitansi / invoice -->
    <template v-if="badan">
      <div class="rb-list-head">
        <h4>Kuitansi / Invoice <span class="rb-count">{{ sum.jumlah }}</span></h4>
        <span v-if="editable" class="rb-list-actions">
          <button type="button" class="fm-btn sm" :disabled="scanning" data-test="scan-kamera" @click="emit('scan-kamera')">{{ scanning ? "Membaca..." : "📷 Foto" }}</button>
          <button type="button" class="fm-btn sm" :disabled="scanning" data-test="scan-kuitansi" @click="emit('scan-kuitansi')">🖼 File</button>
          <button type="button" class="fm-btn primary sm" data-test="tambah-kuitansi" @click="emit('add-kuitansi')">+ Tambah</button>
        </span>
      </div>
      <p v-if="!r.kuitansi?.length" class="fm-empty">Belum ada kuitansi / invoice.</p>
      <component :is="editable ? 'button' : 'div'" v-for="k in r.kuitansi" :key="k.id" type="button" class="rb-kw" data-test="kuitansi" @click="editable && emit('edit-kuitansi', k.id)">
        <div class="rb-kw-top"><strong>{{ k.no || "(tanpa nomor)" }}</strong><span>{{ formatTanggal(k.tanggal) }}</span></div>
        <div class="rb-kw-grid">
          <div><span>Nominal + PPN</span><strong>{{ rupiah(hitungKuitansi(k).nominal) }}</strong></div>
          <div><span>PPN</span><strong>{{ rupiah(hitungKuitansi(k).ppn) }}</strong></div>
          <div><span>Potongan PPh</span><strong class="red">{{ rupiah(hitungKuitansi(k).pph) }}</strong></div>
        </div>
        <div class="rb-kw-obj">{{ k.objek ? `${k.objek.kode} · ${k.objek.nama} · ${k.objek.tarif}%` : "Objek pajak belum dipilih" }}<template v-if="k.adaPpn && k.noFaktur"> · Faktur {{ k.noFaktur }}</template></div>
      </component>
    </template>

    <!-- PERORANGAN: komponen biaya per kelompok -->
    <template v-else>
      <div class="rb-list-head">
        <h4>Rincian Biaya <span class="rb-count">{{ sum.jumlah }}</span></h4>
        <button v-if="editable" type="button" class="fm-btn primary sm" data-test="tambah-komponen" @click="emit('add-komponen')">+ Komponen</button>
      </div>
      <p v-if="!grup.length" class="fm-empty">Belum ada komponen biaya.</p>
      <div v-for="g in grup" :key="g.v" class="rb-grp">
        <button type="button" class="rb-grp-head" :aria-expanded="open[g.v] !== false" @click="open[g.v] = open[g.v] === false">
          <span class="rb-chev" :class="{ off: open[g.v] === false }">▾</span>
          <strong>{{ g.t }}</strong>
          <span class="rb-grp-sum">{{ rupiah(g.total) }}<small class="red">PPh {{ rupiah(g.pph) }}</small></span>
        </button>
        <div v-show="open[g.v] !== false" class="rb-grp-body">
          <component :is="editable ? 'button' : 'div'" v-for="c in g.items" :key="c.id" type="button" class="rb-comp" data-test="komponen" @click="editable && emit('edit-komponen', c.id)">
            <div><strong>{{ c.nama || "(tanpa nama)" }}</strong><small>{{ c.volume }} {{ c.satuan }} × {{ rupiah(c.harga) }}</small></div>
            <div class="rb-comp-n"><strong>{{ rupiah(hitungKomponen(c).nominal) }}</strong><small class="red">PPh {{ c.tarif }}% · {{ rupiah(hitungKomponen(c).pph) }}</small></div>
          </component>
        </div>
      </div>
    </template>

    <button v-if="editable && !kunci" type="button" class="fm-btn danger block" data-test="hapus-penerima" @click="emit('hapus')">Hapus penerima</button>
  </div>
</template>
