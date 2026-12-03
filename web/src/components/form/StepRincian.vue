<script setup>
import { computed, nextTick, reactive, ref, watch } from "vue";
import BottomSheet from "../BottomSheet.vue";
import RpInput from "../RpInput.vue";
import PenerimaDetail from "../rincian/PenerimaDetail.vue";
import { PENERIMA, TIPE_PENGAJU, TIPE_PENERIMA, tipeLabel, BANK, infoBank, KELOMPOK_BIAYA, OBJEK_PAJAK, GRUP_PAJAK, SATUAN, TARIF_PPN } from "../../composables/formConfig.js";
import { apiUpload } from "../../composables/api.js";
import { compressImage } from "../../composables/image.js";
import { hitungKuitansi, hitungKomponen, ringkasPenerima, rupiah, uid, rekeningAktif } from "../../composables/rincian.js";

const props = defineProps({ f: Object, total: Number });
const nilaiPk = computed(() => props.f.nilaiPersekot ? Number(String(props.f.nilaiPersekot).replace(/\./g, "").replace(",", ".")) || 0 : 0);
const selisih = computed(() => props.total - nilaiPk.value);
const dampak = computed(() => (selisih.value === 0 ? "0" : selisih.value < 0 ? `+ ${rupiah(-selisih.value)}` : `M- ${rupiah(selisih.value)}`));
const persekot = computed(() => props.f.skema === "persekot");
// Persekot kerja: penerima hanya pengaju (akun saat ini), kelompok biaya hanya Honor dan Jasa Perorangan
const kelompokTersedia = computed(() => (persekot.value ? KELOMPOK_BIAYA.filter((g) => g.v === "honor") : KELOMPOK_BIAYA));

// ---- penerima terpilih ----
const aktif = ref(props.f.rincian[0]?.uid || null);
const rAktif = computed(() => props.f.rincian.find((r) => r.uid === aktif.value) || null);
watch(() => props.f.rincian.length, () => {
  if (!rAktif.value) aktif.value = props.f.rincian[0]?.uid || null;
});

// ---- sheet tambah penerima ----
const sheetPenerima = ref(false);
const q = ref("");
const tipe = ref("semua");
const hasil = computed(() =>
  PENERIMA.filter((p) => (tipe.value === "semua" || p.tipe === tipe.value) && p.nama.toLowerCase().includes(q.value.toLowerCase())),
);
const sudahAda = (p) => props.f.rincian.some((r) => r.kode === p.kode);
function tambahPenerima(p) {
  if (sudahAda(p)) { aktif.value = props.f.rincian.find((r) => r.kode === p.kode).uid; sheetPenerima.value = false; return; }
  const r = { uid: uid(), ...p, kuitansi: [], komponen: [] };
  props.f.rincian.push(r);
  aktif.value = r.uid;
  sheetPenerima.value = false;
  nextTick(bukaRekening); // rekening tujuan harus dipilih, tidak otomatis
}
function hapusPenerima() {
  const i = props.f.rincian.findIndex((r) => r.uid === aktif.value);
  if (i < 0 || !confirm(`Hapus penerima ${props.f.rincian[i].nama}?`)) return;
  props.f.rincian.splice(i, 1);
  aktif.value = props.f.rincian[Math.max(0, i - 1)]?.uid || null;
}

// ---- sheet kuitansi ----
const kw = reactive({ open: false, id: null, no: "", tanggal: "", nominal: 0, adaPpn: false, noFaktur: "", objek: null });
const kwHitung = computed(() => hitungKuitansi(kw));
function bukaKuitansi(id) {
  const k = id ? rAktif.value.kuitansi.find((x) => x.id === id) : null;
  kwInfo.value = "";
  Object.assign(kw, { open: true, id: k?.id || null, no: k?.no || "", tanggal: k?.tanggal || new Date().toISOString().slice(0, 10), nominal: k?.nominal || 0, adaPpn: !!k?.adaPpn, noFaktur: k?.noFaktur || "", objek: k?.objek || null });
}
// ---- scan kuitansi (OCR lokal) -> langsung membuka form kuitansi yang sudah terisi ----
const fileInput = ref(null);
const camInput = ref(null);
const scanning = ref(false);
const kwInfo = ref("");
async function scanDipilih(e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  scanning.value = true;
  try {
    const up = await apiUpload.file(await compressImage(file));
    let a = null, msg = "";
    try { a = await apiUpload.analyze(up.url); } catch (err) { msg = err.message || "Gagal membaca foto"; }
    bukaKuitansi();
    if (a) {
      if (a.nomor) kw.no = a.nomor;
      if (a.tanggal) kw.tanggal = a.tanggal;
      if (a.nominal) kw.nominal = a.nominal;
      if (a.adaPpn) { kw.adaPpn = true; if (a.noFaktur) kw.noFaktur = a.noFaktur; }
      const terisi = [a.nomor && "nomor", a.tanggal && "tanggal", a.nominal && "nominal"].filter(Boolean);
      msg = terisi.length ? `Terisi otomatis dari foto (${terisi.join(", ")}). Periksa kembali sebelum menyimpan.` : "Data tidak terbaca dari foto. Isi manual.";
      if (a.catatan) msg += " " + a.catatan;
    }
    kwInfo.value = msg;
  } catch (err) {
    bukaKuitansi();
    kwInfo.value = err.message || "Foto gagal diproses. Isi manual.";
  } finally {
    scanning.value = false;
  }
}
const kwError = computed(() => (!kw.no.trim() ? "Nomor kuitansi wajib diisi" : !(kw.nominal > 0) ? "Nominal harus lebih dari 0" : !kw.objek ? "Pilih objek pajak" : ""));
function simpanKuitansi() {
  if (kwError.value) return;
  const row = { id: kw.id || uid(), no: kw.no.trim(), tanggal: kw.tanggal, nominal: kw.nominal, adaPpn: kw.adaPpn, noFaktur: kw.adaPpn ? kw.noFaktur.trim() : "", objek: kw.objek };
  const list = rAktif.value.kuitansi;
  const i = list.findIndex((x) => x.id === row.id);
  if (i >= 0) list[i] = row; else list.push(row);
  kw.open = false;
}
function hapusKuitansi() {
  const list = rAktif.value.kuitansi;
  list.splice(list.findIndex((x) => x.id === kw.id), 1);
  kw.open = false;
}

// ---- sheet rekening tujuan: terdaftar / referensi / baru ----
const rk = reactive({ open: false, sumber: "terdaftar", ref: "", bank: "", kodeBank: "", swift: "", noRek: "", namaRek: "" });
const refKandidat = computed(() =>
  props.f.rincian.filter((x) => x.uid !== aktif.value).map((x) => ({ uid: x.uid, label: `${x.nama} • ${rekeningAktif(x).bank} • ${rekeningAktif(x).noRek}`, rek: rekeningAktif(x) })),
);
function isiRek(o) { Object.assign(rk, { bank: o.bank || "", kodeBank: o.kodeBank || infoBank(o.bank).kode, swift: o.swift || infoBank(o.bank).swift, noRek: o.noRek || "", namaRek: o.namaRek || "" }); }
function pilihSumber(v) {
  rk.sumber = v;
  const r = rAktif.value;
  if (v === "terdaftar") { rk.ref = ""; isiRek({ bank: r.bank, noRek: r.rekening, namaRek: r.nama }); }
  else if (v === "referensi") { rk.ref = ""; isiRek({}); }
  else { rk.ref = ""; isiRek({}); }
}
function pilihReferensi(uid) {
  rk.ref = uid;
  const k = refKandidat.value.find((x) => x.uid === uid);
  if (k) isiRek(k.rek);
}
function pilihBank() { const b = infoBank(rk.bank); rk.kodeBank = b.kode; rk.swift = b.swift; }
function bukaRekening() {
  rk.open = true;
  if (!rAktif.value.rekTujuan) { rk.sumber = ""; rk.ref = ""; isiRek({}); return; }
  const a = rekeningAktif(rAktif.value);
  pilihSumber(a.sumber);
  if (a.sumber !== "terdaftar") isiRek(a);
}
const rkBedaNama = computed(() => rk.sumber === "referensi" && rk.namaRek && rk.namaRek.trim().toLowerCase() !== rAktif.value?.nama.trim().toLowerCase());
const rkError = computed(() => {
  if (!rk.sumber) return "Pilih sumber rekening tujuan";
  if (rk.sumber === "terdaftar") return "";
  if (rk.sumber === "referensi" && !rk.ref) return "Pilih referensi rekening tujuan";
  return !rk.bank ? "Pilih bank" : !rk.noRek.trim() ? "Nomor rekening wajib diisi" : !rk.namaRek.trim() ? "Nama rekening wajib diisi" : "";
});
function simpanRekening() {
  if (rkError.value) return;
  rAktif.value.rekTujuan = { sumber: rk.sumber, bank: rk.bank, kodeBank: rk.kodeBank, swift: rk.swift, noRek: rk.noRek.trim(), namaRek: rk.namaRek.trim() };
  rk.open = false;
}

// ---- sheet objek pajak ----
const op = reactive({ open: false, q: "", grup: "all" });
const opList = computed(() =>
  OBJEK_PAJAK.filter((o) => (op.grup === "all" || o.grup === op.grup) && `${o.kode} ${o.nama}`.toLowerCase().includes(op.q.toLowerCase())),
);
const opCount = (g) => OBJEK_PAJAK.filter((o) => g === "all" || o.grup === g).length;
function pilihObjek(o) {
  kw.objek = { kode: o.kode, nama: o.nama, tarif: o.tarif, pasal: o.pasal };
  op.open = false;
}

// ---- sheet komponen biaya ----
const kp = reactive({ open: false, id: null, kelompok: "honor", nama: "", volume: 1, satuan: "Orang", harga: 0 });
const kpTarif = computed(() => KELOMPOK_BIAYA.find((g) => g.v === kp.kelompok)?.tarif ?? 0);
const kpHitung = computed(() => hitungKomponen({ ...kp, tarif: kpTarif.value }));
function bukaKomponen(id) {
  const c = id ? rAktif.value.komponen.find((x) => x.id === id) : null;
  Object.assign(kp, { open: true, id: c?.id || null, kelompok: c?.kelompok || "honor", nama: c?.nama || "", volume: c?.volume || 1, satuan: c?.satuan || "Orang", harga: c?.harga || 0 });
}
const kpError = computed(() => (!kp.nama.trim() ? "Nama komponen wajib diisi" : !(Number(kp.volume) > 0) ? "Volume harus lebih dari 0" : !(kp.harga > 0) ? "Harga satuan harus lebih dari 0" : ""));
function simpanKomponen() {
  if (kpError.value) return;
  const row = { id: kp.id || uid(), kelompok: kp.kelompok, nama: kp.nama.trim(), volume: Number(kp.volume), satuan: kp.satuan, harga: kp.harga, tarif: kpTarif.value };
  const list = rAktif.value.komponen;
  const i = list.findIndex((x) => x.id === row.id);
  if (i >= 0) list[i] = row; else list.push(row);
  kp.open = false;
}
function hapusKomponen() {
  const list = rAktif.value.komponen;
  list.splice(list.findIndex((x) => x.id === kp.id), 1);
  kp.open = false;
}
</script>

<template>
  <section class="fm-section">
    <div class="fm-summary">
      <div><span>Kegiatan</span><strong>{{ f.anggaran?.judul || "-" }}</strong></div>
      <div><span>Anggaran tersedia</span><strong class="ok">{{ rupiah(f.anggaran?.saldo || 0) }}</strong></div>
      <div><span>Total pengajuan</span><strong data-test="total-pengajuan">{{ rupiah(total) }}</strong></div>
    </div>

    <div v-if="f.pertanggungjawaban" class="fm-summary" data-test="selisih-persekot">
      <div><span>Nilai persekot kerja</span><strong>{{ rupiah(nilaiPk) }}</strong></div>
      <div><span>Realisasi (total rincian)</span><strong>{{ rupiah(total) }}</strong></div>
      <div><span>Dampak ke anggaran</span><strong :class="selisih < 0 ? 'ok' : selisih > 0 ? 'red' : ''">{{ dampak }}</strong></div>
    </div>
    <p v-if="persekot" class="fm-note info" data-test="persekot-note">Persekot Kerja: penerima adalah pengaju (akun Anda), kelompok biaya Honor dan Jasa Perorangan, dan jumlahnya otomatis sama dengan nilai persekot. Rincian tidak dapat diedit.</p>
    <template v-if="true">
      <button v-if="!persekot" type="button" class="fm-btn primary block" data-test="tambah-penerima" @click="sheetPenerima = true">+ Tambah Penerima</button>
      <label v-else-if="rAktif" class="fm-lbl">Kelompok penerima
        <select v-model="rAktif.tipe" class="fm-input" data-test="tipe-pengaju"><option v-for="t in TIPE_PENERIMA.filter((x) => TIPE_PENGAJU.includes(x.v))" :key="t.v" :value="t.v">{{ t.t }}</option></select>
      </label>

      <p v-if="!f.rincian.length" class="fm-empty">Belum ada data. Klik “Tambah Penerima” untuk mulai mengisi rincian.</p>
      <div v-else-if="!persekot" class="rb-chips" role="tablist" aria-label="Penerima">
        <button v-for="r in f.rincian" :key="r.uid" type="button" role="tab" class="rb-chip" :class="['t-' + r.tipe, { on: r.uid === aktif }]" :aria-selected="r.uid === aktif" data-test="chip-penerima" @click="aktif = r.uid">
          <strong>{{ r.nama }}</strong>
          <span>Total Biaya</span>
          <b>{{ rupiah(ringkasPenerima(r).total) }}</b>
        </button>
      </div>

      <input ref="fileInput" type="file" accept="image/*" hidden data-test="scan-input" @change="scanDipilih" />
      <input ref="camInput" type="file" accept="image/*" capture="environment" hidden data-test="scan-kamera-input" @change="scanDipilih" />
      <PenerimaDetail v-if="rAktif" :key="rAktif.uid" :r="rAktif" :scanning="scanning" :kunci="persekot" @scan-kuitansi="fileInput.click()" @scan-kamera="camInput.click()" @ganti-rekening="bukaRekening" :perjalanan="f.flow === 'perjalanan_dinas' ? f.perjalanan : null" :editable="!persekot"
        @add-kuitansi="bukaKuitansi()" @edit-kuitansi="bukaKuitansi" @add-komponen="bukaKomponen()" @edit-komponen="bukaKomponen" @hapus="hapusPenerima" />
    </template>

    <!-- Tambah penerima -->
    <BottomSheet v-if="sheetPenerima" title="Tambah Penerima" @close="sheetPenerima = false">
      <input v-model="q" class="fm-input" type="search" placeholder="Cari nama penerima..." />
      <select v-model="tipe" class="fm-input"><option value="semua">Semua</option><option v-for="t in TIPE_PENERIMA" :key="t.v" :value="t.v">{{ t.t }}</option></select>
      <button v-for="p in hasil" :key="p.kode" type="button" class="fm-item" :class="'t-' + p.tipe" data-test="pilih-penerima" @click="tambahPenerima(p)">
        <div class="fm-item-top"><strong>{{ p.nama }}</strong><span class="fm-badge" :class="'t-' + p.tipe">{{ tipeLabel(p.tipe) }}</span></div>
        <div class="fm-item-title">{{ p.sub }}</div>
        <div class="fm-recv-meta">{{ p.bank }} · {{ p.rekening }}<template v-if="sudahAda(p)"> · sudah ditambahkan</template></div>
      </button>
      <p v-if="!hasil.length" class="fm-empty">Penerima tidak ditemukan.</p>
    </BottomSheet>

    <!-- Rekening tujuan pembayaran -->
    <BottomSheet v-if="rk.open" title="Rekening Tujuan Pembayaran" @close="rk.open = false">
      <p class="fm-sub">Pilih sumber rekening tujuan pembayaran untuk <strong>{{ rAktif?.nama }}</strong>.</p>
      <button v-for="[v, t, d] in [['terdaftar','Rekening Terdaftar','Gunakan rekening yang tersimpan pada data penerima.'],['referensi','Referensi Rekening Tujuan','Gunakan rekening tujuan yang telah tersimpan pada pengajuan ini.'],['baru','Rekening Tujuan Baru','Isi rekening tujuan yang akan digunakan untuk transaksi ini.']]" :key="v" type="button" class="fm-radio col" :class="{ on: rk.sumber === v }" :data-test="'rek-' + v" @click="pilihSumber(v)">
        <strong>{{ t }}</strong><span>{{ d }}</span>
      </button>

      <template v-if="rk.sumber === 'referensi'">
        <label>Pilih rekening referensi
          <select :value="rk.ref" class="fm-input" data-test="rek-ref" @change="pilihReferensi($event.target.value)">
            <option value="">Pilih pihak pada pengajuan ini...</option>
            <option v-for="k in refKandidat" :key="k.uid" :value="k.uid">{{ k.label }}</option>
          </select>
        </label>
        <p v-if="!refKandidat.length" class="fm-note">Belum ada penerima lain pada pengajuan ini untuk dijadikan referensi.</p>
      </template>

      <div v-if="rk.sumber" class="fm-fields">
        <label>Bank
          <select v-if="rk.sumber === 'baru'" v-model="rk.bank" class="fm-input" data-test="rek-bank" @change="pilihBank"><option value="">Pilih Bank</option><option v-for="b in BANK" :key="b.kode" :value="b.nama">{{ b.nama }}</option></select>
          <input v-else :value="rk.bank" class="fm-input" placeholder="Nama Bank" readonly />
        </label>
        <div v-if="rk.sumber !== 'baru'" class="fm-grid2">
          <label>Kode Bank<input :value="rk.kodeBank" class="fm-input" readonly /></label>
          <label>Swiftcode<input :value="rk.swift" class="fm-input" readonly /></label>
        </div>
        <label>No. Rekening<input v-model="rk.noRek" class="fm-input" inputmode="numeric" placeholder="Masukkan Nomor Rekening" :readonly="rk.sumber !== 'baru'" data-test="rek-no" /></label>
        <label>Nama Rekening<input v-model="rk.namaRek" class="fm-input" placeholder="Masukkan Nama Rekening" :readonly="rk.sumber !== 'baru'" data-test="rek-nama" /></label>
        <span v-if="rk.sumber !== 'baru' && rk.bank" class="fm-badge bpjs">Metode Validasi: Online</span>
      </div>

      <p v-if="rkBedaNama" class="fm-note warn" data-test="rek-warning">Nama pemilik rekening berbeda dengan penerima pada rincian ini. Pastikan pembayaran memang ditujukan ke rekening tersebut.</p>
      <p v-if="rk.sumber === 'baru'" class="fm-note info">Silakan upload buku tabungan / rekening koran pada Dokumen Pendukung apabila terdapat perbedaan nama.</p>
      <p class="fm-note info">Perubahan rekening hanya berlaku untuk transaksi ini dan tidak memperbarui master data penerima.</p>
      <p v-if="rkError" class="fm-err" data-test="rek-error">{{ rkError }}</p>
      <template #footer>
        <div class="fm-row"><button type="button" class="fm-btn" @click="rk.open = false">Batal</button><button type="button" class="fm-btn primary" :disabled="!!rkError" data-test="simpan-rekening" @click="simpanRekening">Simpan</button></div>
      </template>
    </BottomSheet>

    <!-- Kuitansi / invoice -->
    <BottomSheet v-if="kw.open" :title="kw.id ? 'Ubah Kuitansi / Invoice' : 'Tambah Kuitansi / Invoice'" @close="kw.open = false">
      <p v-if="kwInfo" class="fm-note" data-test="kw-info">{{ kwInfo }}</p>
      <label>No. kuitansi / invoice<input v-model="kw.no" class="fm-input" placeholder="Masukkan nomor kuitansi..." data-test="kw-no" /></label>
      <label>Tanggal<input v-model="kw.tanggal" type="date" class="fm-input" /></label>
      <label>Nominal invoice (+ PPN)<RpInput v-model="kw.nominal" /></label>
      <label class="fm-check"><input v-model="kw.adaPpn" type="checkbox" data-test="kw-ppn" /> Kena PPN {{ TARIF_PPN }}% (nominal sudah termasuk PPN)</label>
      <label v-if="kw.adaPpn">No. faktur pajak<input v-model="kw.noFaktur" class="fm-input" placeholder="Opsional" /></label>
      <button type="button" class="fm-item" :class="{ on: kw.objek }" data-test="pilih-objek" @click="op.open = true">
        <span class="fm-recv-meta">Objek pajak</span>
        <strong v-if="kw.objek">{{ kw.objek.kode }} · {{ kw.objek.nama }}</strong>
        <span v-else class="fm-item-title">Pilih objek pajak ›</span>
        <span v-if="kw.objek" class="fm-recv-meta">{{ kw.objek.pasal }} · tarif {{ kw.objek.tarif }}%</span>
      </button>
      <div class="fm-summary">
        <div><span>DPP</span><strong>{{ rupiah(kwHitung.dpp) }}</strong></div>
        <div><span>PPN</span><strong>{{ rupiah(kwHitung.ppn) }}</strong></div>
        <div><span>Potongan PPh</span><strong class="red">{{ rupiah(kwHitung.pph) }}</strong></div>
      </div>
      <p v-if="kwError" class="fm-err" data-test="kw-error">{{ kwError }}</p>
      <template #footer>
        <div class="fm-row"><button v-if="kw.id" type="button" class="fm-btn danger" @click="hapusKuitansi">Hapus</button><button type="button" class="fm-btn primary" :disabled="!!kwError" data-test="simpan-kuitansi" @click="simpanKuitansi">Simpan</button></div>
      </template>
    </BottomSheet>

    <!-- Objek pajak (di atas sheet kuitansi) -->
    <BottomSheet v-if="op.open" title="Objek Pajak" :z="60" @close="op.open = false">
      <input v-model="op.q" class="fm-input" type="search" placeholder="Cari kode atau nama objek pajak" />
      <div class="rb-tabs"><button v-for="g in GRUP_PAJAK" :key="g.v" type="button" :class="{ on: op.grup === g.v }" @click="op.grup = g.v">{{ g.t }} ({{ opCount(g.v) }})</button></div>
      <button v-for="o in opList" :key="o.kode + o.nama" type="button" class="fm-item" data-test="objek" @click="pilihObjek(o)">
        <div class="fm-item-top"><strong>{{ o.kode }}</strong><span class="fm-badge bpjs">{{ o.tarif }}% · {{ o.pasal }}</span></div>
        <div class="fm-item-title">{{ o.nama }}</div>
      </button>
      <p v-if="!opList.length" class="fm-empty">Objek pajak tidak ditemukan.</p>
    </BottomSheet>

    <!-- Komponen biaya -->
    <BottomSheet v-if="kp.open" :title="kp.id ? 'Ubah Komponen Biaya' : 'Tambah Komponen Biaya'" @close="kp.open = false">
      <label>Kelompok biaya<select v-model="kp.kelompok" class="fm-input" data-test="kp-kelompok"><option v-for="g in kelompokTersedia" :key="g.v" :value="g.v">{{ g.t }}</option></select></label>
      <label>Nama komponen<input v-model="kp.nama" class="fm-input" placeholder="mis. Honor narasumber" data-test="kp-nama" /></label>
      <div class="fm-grid2">
        <label>Volume<input v-model.number="kp.volume" type="number" min="0" step="any" inputmode="decimal" class="fm-input" data-test="kp-volume" /></label>
        <label>Satuan<select v-model="kp.satuan" class="fm-input"><option v-for="s in SATUAN" :key="s">{{ s }}</option></select></label>
      </div>
      <label>Harga satuan<RpInput v-model="kp.harga" /></label>
      <div class="fm-summary">
        <div><span>Formula</span><strong>{{ kp.volume || 0 }} × {{ rupiah(kp.harga) }}</strong></div>
        <div><span>Nominal</span><strong>{{ rupiah(kpHitung.nominal) }}</strong></div>
        <div><span>Tarif PPh (estimasi)</span><strong>{{ kpTarif }}%</strong></div>
        <div><span>Potongan PPh</span><strong class="red">{{ rupiah(kpHitung.pph) }}</strong></div>
      </div>
      <p v-if="kpError" class="fm-err" data-test="kp-error">{{ kpError }}</p>
      <template #footer>
        <div class="fm-row"><button v-if="kp.id" type="button" class="fm-btn danger" @click="hapusKomponen">Hapus</button><button type="button" class="fm-btn primary" :disabled="!!kpError" data-test="simpan-komponen" @click="simpanKomponen">Simpan</button></div>
      </template>
    </BottomSheet>
  </section>
</template>
