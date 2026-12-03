<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { api } from "../composables/api";
import { formatRupiah, formatTanggal, statusClass } from "../composables/format";
import { useToast } from "../composables/useToast";
import { DOKUMEN_WAJIB, TULISAN } from "../composables/formConfig";
import { ringkasPenerima, rupiah } from "../composables/rincian";
import BottomSheet from "../components/BottomSheet.vue";
import RincianList from "../components/rincian/RincianList.vue";
import BandingTabel from "../components/bukti/BandingTabel.vue";
import PencocokanList from "../components/bukti/PencocokanList.vue";
import { STATUS_BUKTI, URUTAN_STATUS, perluPerhatian } from "../composables/bukti";
import DokViewer from "../components/approval/DokViewer.vue";
import PdfHalaman from "../components/approval/PdfHalaman.vue";
import QrTte from "../components/approval/QrTte.vue";
import Ikon from "../components/approval/Ikon.vue";

const props = defineProps({
  mode: { type: String, required: true }, // "approval" | "verifikasi"
  id: { type: String, required: true },
  readonly: { type: Boolean, default: false }, // dibuka dari grid -> tanpa aksi
});

const router = useRouter();
const { message: toast, show } = useToast();

const doc = ref(null);
const loadError = ref("");
const isVerifikasi = computed(() => props.mode === "verifikasi");
const gridRoute = computed(() => (isVerifikasi.value ? "grid-verifikasi" : "grid-approval"));
const sc = computed(() => statusClass(doc.value?.status));

const files = reactive([]); // lampiran + status periksa (hanya di sisi klien)
const marks = ref({}); // tanda periksa per penerima (hanya di sisi klien)

async function load() {
  doc.value = null;
  loadError.value = "";
  try {
    const d = await api.get(props.id);
    doc.value = d;
    files.splice(0, files.length, ...(d.dokumen || []).map((f) => ({ ...f, needsRevision: false, note: "" })));
    marks.value = {};
    muatDibaca();
  } catch (e) {
    loadError.value = e.message;
  }
}

// Tombol aksi hanya untuk dokumen yang memang sedang menunggu giliran halaman ini
const canAct = computed(() => {
  const d = doc.value;
  if (!d || props.readonly) return false;
  if (String(d.status).toLowerCase() !== "submitted") return false;
  return isVerifikasi.value ? !d.verified : d.verified === true;
});

// ---------- Tab ----------
const tab = ref("ringkasan");
const rincian = computed(() => doc.value?.rincian || []);
const ringkas = computed(() =>
  rincian.value.reduce((a, r) => { const s = ringkasPenerima(r); return { total: a.total + s.total, pph: a.pph + s.pph, transfer: a.transfer + s.transfer }; }, { total: 0, pph: 0, transfer: 0 }),
);
// ---------- Bukti foto (OCR) dari versi mobile: hasil pencocokan disimpan server saat submit ----------
const pc = computed(() => (doc.value?.pencocokan?.items?.length ? doc.value.pencocokan : null));
const rkBukti = computed(() => pc.value?.ringkasan || null);
const filterBukti = ref("");
const buktiAktif = ref(null);
const waktuCocok = computed(() => (pc.value?.waktu ? new Date(pc.value.waktu).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : ""));

const tabs = computed(() => [
  { k: "ringkasan", t: "Ringkasan" },
  ...(pc.value ? [{ k: "bukti", t: perluPerhatian(rkBukti.value) ? `Bukti ⚠${perluPerhatian(rkBukti.value)}` : "Bukti ✓" }] : []),
  { k: "dokumen", t: `Dokumen (${files.length})` },
  { k: "rincian", t: `Rincian (${rincian.value.length})` },
  { k: "struk", t: "Struk" },
]);

const pengaju = computed(() => (doc.value?.pengaju || "-").replace(/\.$/, ""));
const wajibLengkap = computed(() => DOKUMEN_WAJIB.filter((j) => files.some((f) => f.jenis === j)).length);
const perjalanan = computed(() => (doc.value?.flow === "perjalanan_dinas" ? doc.value.perjalanan : null));
const tglProses = (d) => (d ? formatTanggal(d, true) : "-");
const alur = computed(() => {
  const d = doc.value;
  if (!d) return [];
  const approved = ["approved", "done"].includes(sc.value);
  return [
    { peran: "Pengaju", nama: pengaju.value, ket: `Diajukan ${tglProses(d.tanggal)}`, ok: true },
    { peran: "Verifikator", nama: d.verifikator || "-", ket: d.verified || approved ? "Sudah diverifikasi" : "Menunggu verifikasi", ok: d.verified || approved },
    { peran: "Penyetuju", nama: d.penyetuju || "-", ket: approved ? `Disetujui${d.statusDate ? " " + tglProses(d.statusDate) : ""}` : "Menunggu persetujuan", ok: approved },
  ];
});

// ---------- Approval: satu halaman + card Dokumen (dibuka berurutan sebelum approve; dibuka = dianggap dibaca) ----------
// 1. Dokumen Pengajuan = informasi + total + rincian biaya (tanpa hasil OCR)
// 2. Dokumen Pelengkap = semua dokumen pendukung + struk, digabung server jadi 1 PDF
const dibaca = reactive({ pengajuan: false, pencairan: false });
// Kunci berisi penanda pengajuan: setelah dikembalikan lalu disubmit ulang, status baca lama tidak berlaku lagi
const kunciBaca = () => `approval-dibaca:${props.id}:${doc.value?.diajukanPada || doc.value?.statusDate || ""}`;
function hapusDibaca() {
  try {
    Object.keys(sessionStorage).filter((k) => k.startsWith(`approval-dibaca:${props.id}:`) || k === `approval-dibaca:${props.id}`).forEach((k) => sessionStorage.removeItem(k));
  } catch { /* abaikan */ }
}
function muatDibaca() {
  // Dokumen yang sudah disetujui pasti sudah dibaca: langsung hijau, tidak perlu dibuka lagi
  const selesai = ["approved", "done"].includes(statusClass(doc.value?.status));
  dibaca.pengajuan = selesai;
  dibaca.pencairan = selesai;
  if (selesai) return;
  try {
    const v = JSON.parse(sessionStorage.getItem(kunciBaca()) || "{}");
    dibaca.pengajuan = !!v.pengajuan;
    dibaca.pencairan = !!v.pengajuan && !!v.pencairan;
  } catch { /* penyimpanan browser tidak tersedia: mulai dari awal */ }
}
function tandaiDibaca(k) {
  dibaca[k] = true;
  try { sessionStorage.setItem(kunciBaca(), JSON.stringify({ ...dibaca })); } catch { /* abaikan */ }
}
const viewer = ref(null); // "pengajuan" | "pencairan" | null
const pdfSiap = ref(false);
const pdfGagal = ref("");
// Dokumen yang sudah disetujui: kedua dokumen bisa langsung dibuka (tanpa urutan)
const sudahTtd = computed(() => ["approved", "done"].includes(sc.value));
const terkunci = computed(() => !sudahTtd.value && !dibaca.pengajuan);
function bukaDok(k) {
  if (k === "pencairan" && terkunci.value) return show("Buka Dokumen Pengajuan dulu");
  pdfSiap.value = false;
  pdfGagal.value = "";
  viewer.value = k;
  tandaiDibaca(k); // cukup dibuka, tidak perlu digulir sampai akhir
}
const urlPdf = computed(() => `/api/documents/${encodeURIComponent(props.id)}/pencairan.pdf`);
const jumlahPencairan = computed(() => files.length + (doc.value?.strukUrl ? 1 : 0));
const bolehApprove = computed(() => dibaca.pengajuan && dibaca.pencairan);

// Kembalikan (Approval): catatan untuk pengaju
const sheetKembali = ref(false);
const catatanKembali = ref("");
const kembalikanApproval = () => run(async () => { const r = await api.returnDoc(props.id, catatanKembali.value.trim()); hapusDibaca(); return r; }, "Dokumen dikembalikan");

// ---------- Pratinjau & catatan perbaikan per dokumen ----------
const aktif = ref(null);
const fileAktif = computed(() => (aktif.value === null ? null : files[aktif.value]));
const isImg = (f) => f?.tipe?.startsWith("image/");
const mb = (n) => (n / 1048576 >= 0.1 ? (n / 1048576).toFixed(1) + " Mb" : Math.ceil(n / 1024) + " Kb");

function mintaPerbaikan() {
  const f = fileAktif.value;
  if (!(f.note || "").trim()) return show("Catatan perbaikan wajib diisi");
  f.needsRevision = true;
  aktif.value = null;
  show("Ditandai perlu perbaikan");
}
function hapusPerbaikan() {
  const f = fileAktif.value;
  f.needsRevision = false;
  f.note = "";
  aktif.value = null;
}

// ---------- Struk pembayaran ----------
const MAX_STRUK = 5 * 1024 * 1024;
const TIPE_STRUK = ["image/png", "image/jpeg", "image/webp"];
const uploading = ref(false);

async function uploadStruk(file) {
  if (!file) return;
  if (!TIPE_STRUK.includes(file.type)) return show("Format harus PNG, JPG, atau WEBP");
  if (file.size > MAX_STRUK) return show("Ukuran file maksimal 5 MB");
  uploading.value = true;
  try {
    doc.value = { ...(await api.uploadStruk(props.id, file)) };
    show("Struk berhasil diunggah");
  } catch (e) {
    show(e.message);
  } finally {
    uploading.value = false;
  }
}
function onPickStruk(e) {
  uploadStruk(e.target.files[0]);
  e.target.value = "";
}
async function hapusStruk() {
  if (!confirm("Hapus struk pembayaran ini?")) return;
  try {
    doc.value = await api.deleteStruk(props.id);
  } catch (e) {
    show(e.message);
  }
}

// ---------- Aksi dokumen ----------
const busy = ref(false);
async function run(action, okMessage) {
  if (busy.value) return;
  busy.value = true;
  try {
    await action();
    show(okMessage);
    setTimeout(() => router.push({ name: gridRoute.value }), 600);
  } catch (e) {
    show(e.message);
  } finally {
    busy.value = false;
  }
}
const onApprove = () => run(() => api.verify(props.id), "Dokumen terverifikasi");
// ---------- Approval: Tanda Tangan Elektronik (QR) ----------
const sheetTte = ref(false);
// Langkah 1: masukkan password (diperiksa server). Langkah 2: pratinjau QR lalu Tanda Tangan.
const tte = ref(null); // pratinjau {kode, nama, jabatan}; null = masih di langkah password
const passwordTte = ref("");
const lihatPassword = ref(false);
const errPassword = ref("");
function bukaTte() {
  if (!bolehApprove.value) return show("Buka kedua dokumen dulu");
  tte.value = null;
  passwordTte.value = "";
  errPassword.value = "";
  lihatPassword.value = false;
  sheetTte.value = true;
}
function tutupTte() {
  sheetTte.value = false;
  tte.value = null;
  passwordTte.value = "";
}
async function cekPasswordTte() {
  if (busy.value) return;
  if (!passwordTte.value) return (errPassword.value = "Password wajib diisi");
  errPassword.value = "";
  busy.value = true;
  try {
    tte.value = await api.pratinjauTte(props.id, passwordTte.value);
  } catch (e) {
    errPassword.value = e.message;
    passwordTte.value = "";
  } finally {
    busy.value = false;
  }
}
async function tandaTangan() {
  if (busy.value || !tte.value) return;
  busy.value = true;
  try {
    doc.value = await api.approve(props.id, tte.value?.kode, passwordTte.value);
    passwordTte.value = "";
    sheetTte.value = false;
    hapusDibaca();
    show("Dokumen disetujui & ditandatangani");
    setTimeout(() => router.push({ name: gridRoute.value }), 600);
  } catch (e) {
    show(e.message);
  } finally {
    busy.value = false;
  }
}
const disetujui = sudahTtd;

const onReturn = () => {
  if (!confirm("Kembalikan dokumen ke pengaju untuk diperbaiki?")) return;
  const catatan = files.filter((f) => f.needsRevision && f.note).map((f) => `${f.nama}: ${f.note}`).join("\n");
  return run(() => api.returnDoc(props.id, catatan), "Dokumen dikembalikan");
};

function goBack() {
  if (window.history.state?.back) router.back();
  else router.push({ name: gridRoute.value });
}

onMounted(load);
watch(() => props.id, load);
</script>

<template>
  <div class="ma-page dd" :class="{ 'ax-detail': !isVerifikasi }" :data-mode="mode">
    <header class="ma-top dd-top">
      <button type="button" class="dd-back" aria-label="Kembali" data-test="kembali" @click="goBack"><Ikon v-if="!isVerifikasi" n="panah" :s="22" /><template v-else>‹</template></button>
      <div class="ma-top-text" style="flex:1;min-width:0">
        <h1 data-test="doc-id">{{ doc?.id || id }}</h1>
        <p>{{ doc ? (doc.metode || "").replace(/\s+/g, " ").trim() : "Memuat..." }}</p>
      </div>
      <span v-if="doc" class="st" :class="sc" data-test="status">{{ doc.status }}</span>
    </header>

    <p v-if="loadError" class="ma-empty err">{{ loadError }} <button type="button" class="fm-link" @click="goBack">Kembali</button></p>
    <p v-else-if="!doc" class="ma-empty">Memuat dokumen...</p>

    <template v-else>
      <div v-if="readonly" class="dd-ro" data-test="mode-lihat">Mode lihat · tidak ada aksi</div>
      <div v-if="isVerifikasi" class="ma-seg dd-tabs" role="tablist">
        <button v-for="t in tabs" :key="t.k" type="button" role="tab" :class="{ on: tab === t.k }" :aria-selected="tab === t.k" :data-test="'tab-' + t.k" @click="tab = t.k">{{ t.t }}</button>
      </div>

      <main class="ma-main dd-main" :class="{ withbar: canAct, 'dd-approval': !isVerifikasi }">
        <!-- ===== APPROVAL: satu halaman ===== -->
        <template v-if="!isVerifikasi">
          <!-- Tanda Tangan Elektronik (dokumen yang sudah disetujui) -->
          <div v-if="disetujui" class="ma-card ax-tte" data-test="kartu-tte">
            <h3><Ikon n="perisai" :s="18" />Tanda Tangan Elektronik</h3>
            <template v-if="doc.tte">
              <QrTte :kode="doc.tte.kode" :nama="doc.tte.nama" :jabatan="doc.tte.jabatan" :waktu="doc.tte.waktu" />
              <router-link :to="{ name: 'cek-tte', params: { kode: doc.tte.kode } }" class="ax-link" data-test="cek-tte">Cek keaslian ›</router-link>
            </template>
            <p v-else class="ax-catatan" data-test="tanpa-tte">Disetujui {{ doc.penyetuju ? `oleh ${doc.penyetuju} ` : "" }}sebelum fitur tanda tangan elektronik tersedia.</p>
          </div>
          <div class="rb-total" data-test="ringkasan-total">
            <div class="rb-total-main"><span>Total Pengajuan</span><strong>{{ formatRupiah(doc.nominal) }}</strong></div>
            <div v-if="rincian.length" class="rb-total-sub"><span>Estimasi Potongan PPh</span><strong class="red">{{ rupiah(ringkas.pph) }}</strong></div>
            <div v-if="rincian.length" class="rb-total-sub"><span>Nilai Transfer (Estimasi)</span><strong>{{ rupiah(ringkas.transfer) }}</strong></div>
          </div>

          <div class="ma-card" data-test="informasi">
            <h3>Informasi Pengajuan</h3>
            <dl class="ma-kv">
              <dt>ID Dokumen</dt><dd>{{ doc.id }}</dd>
              <dt>Tanggal</dt><dd>{{ formatTanggal(doc.tanggal, true) }}</dd>
              <dt>Nama Pengaju</dt><dd>{{ pengaju }}</dd>
              <dt>Sub Unit Kerja</dt><dd>Asisten Deputi Bidang Treasury</dd>
              <dt>Unit Kerja</dt><dd>{{ doc.kantor || "-" }}</dd>
              <dt>Jenis Pencairan</dt><dd>{{ doc.jenis || "-" }}</dd>
              <dt>Pemilik Anggaran</dt><dd>{{ doc.kepemilikan === "sentralisasi" && doc.unitSentral ? `Sentralisasi - [${doc.unitSentral.kode}] ${doc.unitSentral.nama}` : "Unit Kerja 33A" }}</dd>
              <dt>Kegiatan</dt><dd>{{ doc.anggaran || "-" }}</dd>
              <dt>Keperluan</dt><dd>{{ doc.keperluan || "-" }}</dd>
              <dt>Verifikator</dt><dd data-test="verifikator">{{ doc.verifikator || "-" }}</dd>
            </dl>
          </div>

          <div class="ma-card dd-dok" data-test="kartu-dokumen">
            <h3>Dokumen</h3>
            <p class="dd-dok-hint">{{ sudahTtd ? "Dokumen sudah disetujui. Tanda tangan elektronik ada di bagian bawah setiap dokumen." : "Buka kedua dokumen secara berurutan sebelum menyetujui." }}</p>
            <button type="button" class="dd-dok-item" :class="{ done: dibaca.pengajuan }" data-test="dok-pengajuan" @click="bukaDok('pengajuan')">
              <i class="dd-dok-no">{{ "1" }}</i>
              <span class="dd-dok-info"><strong>Dokumen Pengajuan</strong><small>Rincian biaya {{ rincian.length }} penerima</small></span>
              <em v-if="sudahTtd" class="bk-chip ok">Ditandatangani</em>
              <em v-else class="bk-chip" :class="dibaca.pengajuan ? 'ok' : 'none'">{{ dibaca.pengajuan ? "Sudah dilihat" : "Belum dilihat" }}</em>
            </button>
            <button type="button" class="dd-dok-item" :class="{ done: dibaca.pencairan, kunci: terkunci }" :aria-disabled="terkunci" data-test="dok-pencairan" @click="bukaDok('pencairan')">
              <i class="dd-dok-no">{{ terkunci ? "🔒" : "2" }}</i>
              <span class="dd-dok-info"><strong>Dokumen Pelengkap</strong><small>{{ jumlahPencairan }} dokumen digabung jadi 1 PDF</small></span>
              <em v-if="sudahTtd" class="bk-chip ok">Ditandatangani</em>
              <em v-else class="bk-chip" :class="dibaca.pencairan ? 'ok' : 'none'">{{ dibaca.pencairan ? "Sudah dilihat" : terkunci ? "Terkunci" : "Belum dilihat" }}</em>
            </button>
          </div>

          <div v-if="doc.catatanRevisi" class="ma-card dd-catatan"><h3>Catatan Revisi</h3><p>{{ doc.catatanRevisi }}</p></div>
        </template>

        <!-- ===== VERIFIKASI: tab seperti sebelumnya ===== -->
        <template v-else-if="tab === 'ringkasan'">
          <div class="rb-total" data-test="ringkasan-total">
            <div class="rb-total-main"><span>Total Pengajuan</span><strong>{{ formatRupiah(doc.nominal) }}</strong></div>
            <div v-if="rincian.length" class="rb-total-sub"><span>Estimasi Potongan PPh</span><strong class="red">{{ rupiah(ringkas.pph) }}</strong></div>
            <div v-if="rincian.length" class="rb-total-sub"><span>Nilai Transfer (Estimasi)</span><strong>{{ rupiah(ringkas.transfer) }}</strong></div>
          </div>

          <div class="ma-card">
            <h3>Informasi Pengajuan</h3>
            <dl class="ma-kv">
              <dt>ID Dokumen</dt><dd>{{ doc.id }}</dd>
              <dt>Tanggal</dt><dd>{{ formatTanggal(doc.tanggal, true) }}</dd>
              <dt>Nama Pengaju</dt><dd>{{ pengaju }}</dd>
              <dt>Sub Unit Kerja</dt><dd>Asisten Deputi Bidang Treasury</dd>
              <dt>Unit Kerja</dt><dd>{{ doc.kantor || "-" }}</dd>
              <dt>Jenis Pencairan</dt><dd>{{ doc.jenis || "-" }}</dd>
              <dt>Pemilik Anggaran</dt><dd>{{ doc.kepemilikan === "sentralisasi" && doc.unitSentral ? `Sentralisasi - [${doc.unitSentral.kode}] ${doc.unitSentral.nama}` : "Unit Kerja 33A" }}</dd>
              <dt>Kegiatan</dt><dd>{{ doc.anggaran || "-" }}</dd>
              <dt>Keperluan</dt><dd>{{ doc.keperluan || "-" }}</dd>
            </dl>
          </div>

          <div class="ma-card">
            <h3>Alur Persetujuan</h3>
            <ol class="dd-alur">
              <li v-for="a in alur" :key="a.peran" :class="{ ok: a.ok }">
                <i>{{ a.ok ? "✓" : "•" }}</i>
                <div><strong>{{ a.peran }}</strong><span>{{ a.nama }}</span><small>{{ a.ket }}</small></div>
              </li>
            </ol>
          </div>

          <button v-if="pc" type="button" class="ma-card dd-bukti-card" data-test="kartu-bukti" @click="tab = 'bukti'">
            <h3>Pencocokan Bukti dengan Rincian</h3>
            <span class="dd-bukti-ring">
              <template v-for="s in URUTAN_STATUS" :key="s"><span v-if="rkBukti[s]" class="bk-chip" :class="STATUS_BUKTI[s].cls">{{ rkBukti[s] }} {{ STATUS_BUKTI[s].label }}</span></template>
            </span>
            <span v-if="doc.alasanPengaju" class="bk-alasan"><strong>Keterangan pengaju</strong>{{ doc.alasanPengaju }}</span>
          </button>

          <div v-if="doc.catatanRevisi" class="ma-card dd-catatan"><h3>Catatan Revisi</h3><p>{{ doc.catatanRevisi }}</p></div>
        </template>

        <!-- BUKTI (OCR) -->
        <template v-else-if="tab === 'bukti'">
          <p class="fm-note info">Hasil pembacaan otomatis foto nota/kuitansi dibandingkan dengan rincian. Hanya penanda bantu; periksa foto aslinya sebelum memutuskan.</p>
          <p v-if="doc.alasanPengaju" class="bk-alasan" data-test="alasan-pengaju"><strong>Keterangan pengaju</strong>{{ doc.alasanPengaju }}</p>
          <PencocokanList v-model:filter="filterBukti" :pencocokan="pc" @open="buktiAktif = $event" />
          <p v-if="waktuCocok" class="bk-waktu">Dicocokkan {{ waktuCocok }} (saat dokumen dikirim)</p>
        </template>

        <!-- DOKUMEN -->
        <template v-else-if="tab === 'dokumen'">
          <div class="fm-progress">
            <div class="fm-progress-text"><strong>{{ files.length }}</strong> dokumen · <strong>{{ wajibLengkap }}/{{ DOKUMEN_WAJIB.length }}</strong> wajib lengkap</div>
            <div class="fm-bar"><i :style="{ width: (wajibLengkap / DOKUMEN_WAJIB.length) * 100 + '%' }"></i></div>
          </div>
          <p v-if="!files.length" class="ma-empty">Tidak ada dokumen pendukung.</p>
          <button v-for="(f, i) in files" :key="i" type="button" class="dd-file" :class="{ rev: f.needsRevision }" data-test="dokumen" @click="aktif = i">
            <img v-if="isImg(f) && f.url" :src="f.url" alt="" class="fm-thumb" />
            <span v-else class="fm-thumb doc">{{ isImg(f) ? "🖼" : "PDF" }}</span>
            <span class="dd-file-info">
              <strong>{{ f.nama }}</strong>
              <small>{{ f.jenis || "Jenis belum dipilih" }} · {{ mb(f.ukuran) }}</small>
              <span class="dd-tags">
                <em v-if="f.ocr?.jenisTulisan && TULISAN[f.ocr.jenisTulisan]" class="fm-tag" :class="TULISAN[f.ocr.jenisTulisan].cls">{{ TULISAN[f.ocr.jenisTulisan].icon }} {{ TULISAN[f.ocr.jenisTulisan].label }}</em>
                <em v-if="f.needsRevision" class="fm-tag bad">Perlu perbaikan</em>
              </span>
            </span>
            <i class="dd-chev">›</i>
          </button>
        </template>

        <!-- RINCIAN -->
        <template v-else-if="tab === 'rincian'">
          <p v-if="canAct" class="fm-note" style="text-align:left">Ketuk lingkaran di sebelah kiri untuk menandai penerima: ? belum diperiksa, ✓ sesuai, ✕ tidak sesuai.</p>
          <RincianList :rincian="rincian" :perjalanan="perjalanan" :marks="canAct ? marks : null" @update:marks="marks = $event" />
        </template>

        <!-- STRUK -->
        <template v-else>
          <div class="ma-card">
            <h3>Struk Pembayaran</h3>
            <img v-if="doc.strukUrl" :src="doc.strukUrl" alt="Struk Pembayaran" class="dd-struk" data-test="struk-img" />
            <label v-else class="fm-drop" :class="{ busy: uploading }" data-test="struk-upload">
              <input type="file" accept="image/png,image/jpeg,image/webp" @change="onPickStruk" />
              <strong>{{ uploading ? "Mengunggah..." : "📷 Unggah struk pembayaran" }}</strong>
              <span>PNG, JPG, atau WEBP · maks. 5 MB</span>
            </label>
            <div v-if="doc.strukUrl" class="fm-row">
              <label class="fm-btn ghost" style="display:flex;align-items:center;justify-content:center;flex:1">Ganti struk<input type="file" accept="image/png,image/jpeg,image/webp" hidden @change="onPickStruk" /></label>
              <button type="button" class="fm-btn danger" data-test="struk-hapus" @click="hapusStruk">Hapus</button>
            </div>
          </div>
        </template>
      </main>

      <footer v-if="canAct" class="dd-bar" data-test="aksi">
        <template v-if="isVerifikasi">
          <button type="button" class="fm-btn" :disabled="busy" data-test="kembalikan" @click="onReturn">Kembalikan</button>
          <button type="button" class="fm-btn primary" :disabled="busy" data-test="setujui" @click="onApprove">Verifikasi</button>
        </template>
        <template v-else>
          <p v-if="!bolehApprove" class="dd-bar-hint" data-test="hint-approve">Buka Dokumen Pengajuan dan Dokumen Pelengkap untuk mengaktifkan Approve</p>
          <button type="button" class="ax-btn garis" :disabled="busy" data-test="kembalikan" @click="sheetKembali = true"><Ikon n="kembalikan" :s="17" />Kembalikan</button>
          <button type="button" class="ax-btn" :disabled="busy || !bolehApprove" data-test="setujui" @click="bukaTte"><Ikon n="pena" :s="17" />Approve</button>
        </template>
      </footer>

      <!-- Approval: penampil dokumen -->
      <DokViewer v-if="viewer === 'pengajuan'" title="Dokumen Pengajuan" :sub="`${doc.id} · ${rincian.length} penerima`" :lanjut="sudahTtd ? '' : 'Dokumen Pelengkap'" @lanjut="bukaDok('pencairan')" @close="viewer = null">
        <div class="dp" data-test="isi-pengajuan">
          <div class="dp-kop"><h3>DOKUMEN PENGAJUAN</h3><p>{{ doc.jenis || "-" }} · {{ (doc.metode || "").replace(/\s+/g, " ").trim() }}</p></div>
          <dl class="ma-kv">
            <dt>ID Dokumen</dt><dd>{{ doc.id }}</dd>
            <dt>Tanggal</dt><dd>{{ formatTanggal(doc.tanggal, true) }}</dd>
            <dt>Nama Pengaju</dt><dd>{{ pengaju }}</dd>
            <dt>Verifikator</dt><dd>{{ doc.verifikator || "-" }}</dd>
            <dt>Kegiatan</dt><dd>{{ doc.anggaran || "-" }}</dd>
            <dt>Keperluan</dt><dd>{{ doc.keperluan || "-" }}</dd>
          </dl>
          <div class="rb-total">
            <div class="rb-total-main"><span>Total Pengajuan</span><strong>{{ formatRupiah(doc.nominal) }}</strong></div>
            <div v-if="rincian.length" class="rb-total-sub"><span>Estimasi Potongan PPh</span><strong class="red">{{ rupiah(ringkas.pph) }}</strong></div>
            <div v-if="rincian.length" class="rb-total-sub"><span>Nilai Transfer (Estimasi)</span><strong>{{ rupiah(ringkas.transfer) }}</strong></div>
          </div>
          <h4 class="dp-h">Rincian Biaya</h4>
          <RincianList :rincian="rincian" :perjalanan="perjalanan" ringkas />
          <!-- Hasil OCR (pencocokan bukti) tidak ditampilkan di Approval; hanya di Verifikasi -->
          <div class="dp-ttd" data-test="ttd-pengajuan">
            <p class="dp-ttd-judul">Tanda Tangan Elektronik</p>
            <template v-if="doc.tte">
              <div class="ax-qr-bingkai"><QrTte :kode="doc.tte.kode" :nama="doc.tte.nama" :jabatan="doc.tte.jabatan" :waktu="doc.tte.waktu" /></div>
              <router-link :to="{ name: 'cek-tte', params: { kode: doc.tte.kode } }" class="ax-link">Cek keaslian ›</router-link>
            </template>
            <p v-else-if="sudahTtd" class="ax-catatan">Disetujui {{ doc.penyetuju ? `oleh ${doc.penyetuju} ` : "" }}sebelum fitur tanda tangan elektronik tersedia.</p>
            <p v-else class="dp-ttd-kosong">Belum ditandatangani</p>
          </div>
          <p class="dp-akhir" data-test="akhir-pengajuan">— Akhir Dokumen Pengajuan —</p>
        </div>
      </DokViewer>
      <DokViewer v-if="viewer === 'pencairan'" title="Dokumen Pelengkap" :sub="`${doc.id} · ${jumlahPencairan} dokumen`" @close="viewer = null">
        <PdfHalaman :url="urlPdf" @siap="pdfSiap = true" @gagal="pdfGagal = $event" />
        <template v-if="pdfSiap || pdfGagal">
          <div class="dp-ttd" data-test="ttd-pencairan">
              <p class="dp-ttd-judul">Tanda Tangan Elektronik</p>
              <template v-if="doc.tte">
                <div class="ax-qr-bingkai"><QrTte :kode="doc.tte.kode" :nama="doc.tte.nama" :jabatan="doc.tte.jabatan" :waktu="doc.tte.waktu" /></div>
                <router-link :to="{ name: 'cek-tte', params: { kode: doc.tte.kode } }" class="ax-link">Cek keaslian ›</router-link>
              </template>
              <p v-else-if="sudahTtd" class="ax-catatan">Disetujui {{ doc.penyetuju ? `oleh ${doc.penyetuju} ` : "" }}sebelum fitur tanda tangan elektronik tersedia.</p>
              <p v-else class="dp-ttd-kosong">Belum ditandatangani</p>
            </div>
          <p class="dp-akhir" data-test="akhir-pencairan">— Akhir Dokumen Pelengkap —</p>
        </template>
      </DokViewer>

      <BottomSheet v-if="sheetTte" title="Tanda Tangan Elektronik" @close="tutupTte">
        <!-- Langkah 2: pratinjau QR setelah password benar -->
        <template v-if="tte">
          <p class="ax-lbl">Preview QR TTE</p>
          <div class="ax-qr-bingkai"><QrTte :kode="tte.kode" :nama="tte.nama" :jabatan="tte.jabatan" /></div>
          <p class="ax-catatan">Dengan menandatangani, Anda menyetujui pengajuan {{ doc.id }} sebesar {{ formatRupiah(doc.nominal) }}.</p>
        </template>
        <!-- Langkah 1: password dulu -->
        <form v-else class="ax-pw" @submit.prevent="cekPasswordTte">
          <p class="ax-lbl">Masukkan password Anda untuk melanjutkan tanda tangan pengajuan {{ doc.id }}.</p>
          <label class="fm-lbl" for="pw-tte">Password</label>
          <div class="ax-pw-isi">
            <input id="pw-tte" v-model="passwordTte" autofocus :type="lihatPassword ? 'text' : 'password'" class="fm-input" autocomplete="current-password" placeholder="Masukkan password untuk tanda tangan" :aria-invalid="!!errPassword" data-test="password-tte" @input="errPassword = ''" />
            <button type="button" class="ax-pw-lihat" :aria-label="lihatPassword ? 'Sembunyikan password' : 'Tampilkan password'" @click="lihatPassword = !lihatPassword"><Ikon :n="lihatPassword ? 'mataTutup' : 'mata'" :s="20" /></button>
          </div>
          <p v-if="errPassword" class="ax-pw-err" role="alert" data-test="password-err">{{ errPassword }}</p>
        </form>
        <template #footer>
          <button v-if="!tte" type="button" class="ax-btn penuh" :disabled="busy || !passwordTte" data-test="cek-password" @click="cekPasswordTte">{{ busy ? "Memeriksa..." : "Lanjut" }}</button>
          <button v-else type="button" class="ax-btn penuh" :disabled="busy" data-test="tanda-tangan" @click="tandaTangan"><Ikon n="pena" :s="18" />{{ busy ? "Memproses..." : "Tanda Tangan" }}</button>
        </template>
      </BottomSheet>

      <BottomSheet v-if="sheetKembali" title="Kembalikan ke pengaju?" @close="sheetKembali = false">
        <label class="fm-lbl">Catatan untuk pengaju (opsional)<textarea v-model="catatanKembali" class="fm-input" rows="3" maxlength="500" placeholder="Mis. nota sewa sound system tidak sesuai rincian" data-test="catatan-kembali"></textarea></label>
        <template #footer>
          <div class="fm-row"><button type="button" class="fm-btn" @click="sheetKembali = false">Batal</button><button type="button" class="ax-btn merah" :disabled="busy" data-test="kirim-kembali" @click="kembalikanApproval">Kembalikan</button></div>
        </template>
      </BottomSheet>
    </template>

    <BottomSheet v-if="fileAktif" :title="fileAktif.nama" @close="aktif = null">
      <img v-if="isImg(fileAktif) && fileAktif.url" :src="fileAktif.url" alt="Pratinjau" class="dd-preview" />
      <a v-else-if="fileAktif.url" :href="fileAktif.url" target="_blank" rel="noopener" class="fm-btn ghost" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Buka PDF di tab baru</a>
      <p v-else class="fm-note">Pratinjau tidak tersedia (data contoh).</p>
      <dl class="ma-kv">
        <dt>Jenis dokumen</dt><dd>{{ fileAktif.jenis || "-" }}</dd>
        <dt>Ukuran</dt><dd>{{ mb(fileAktif.ukuran) }}</dd>
        <template v-if="fileAktif.ocr">
          <dt>Jenis tulisan</dt><dd>{{ TULISAN[fileAktif.ocr.jenisTulisan]?.label || "-" }}</dd>
          <dt v-if="fileAktif.ocr.nominal">Nominal terbaca</dt><dd v-if="fileAktif.ocr.nominal">{{ formatRupiah(fileAktif.ocr.nominal) }}</dd>
          <dt v-if="fileAktif.ocr.tanggal">Tanggal terbaca</dt><dd v-if="fileAktif.ocr.tanggal">{{ formatTanggal(fileAktif.ocr.tanggal, true) }}</dd>
        </template>
      </dl>
      <template v-if="canAct">
        <label class="fm-lbl">Catatan perbaikan<textarea v-model="fileAktif.note" class="fm-input" rows="3" placeholder="Mis. nomor dan tanggal tidak terbaca" data-test="catatan"></textarea></label>
      </template>
      <template v-if="canAct" #footer>
        <div class="fm-row">
          <button v-if="fileAktif.needsRevision" type="button" class="fm-btn danger" @click="hapusPerbaikan">Hapus tanda</button>
          <button type="button" class="fm-btn primary" data-test="minta-perbaikan" @click="mintaPerbaikan">Minta perbaikan</button>
        </div>
      </template>
    </BottomSheet>

    <BottomSheet v-if="buktiAktif" :title="buktiAktif.label" :z="90" @close="buktiAktif = null">
      <p class="bk-sub">{{ buktiAktif.penerima }}</p>
      <a v-if="buktiAktif.url" :href="buktiAktif.url" target="_blank" rel="noopener"><img :src="buktiAktif.url" alt="Foto bukti" class="dd-preview" /></a>
      <BandingTabel :item="buktiAktif" />
    </BottomSheet>

    <div v-if="toast" class="toast show ma-toast" role="status" style="bottom:100px">{{ toast }}</div>
  </div>
</template>
