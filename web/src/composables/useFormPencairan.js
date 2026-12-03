import { computed, reactive, ref, watch } from "vue";
import { FLOWS, DOKUMEN_WAJIB, PENGAJU } from "./formConfig.js";
import { ringkasPenerima, totalSemua } from "./rincian.js";

// State & aturan form pencairan. Menggantikan manipulasi DOM di script-form.js.
export function useFormPencairan(type = "operasional") {
  const f = reactive({
    flow: FLOWS[type] ? type : "operasional",
    pertanggungjawaban: false, // dibuka dari badge Unrealized -> langkah 1 dihilangkan
    refId: null, // id dokumen persekot yang dipertanggungjawabkan
    docId: null, // id draft yang sudah tersimpan
    docDate: null,
    kepemilikan: "unit", // "unit" = unit kerja akun login (default) | "sentralisasi"
    unitSentral: null, // { kode, nama } bila sentralisasi
    catatanRevisi: "", // catatan dari verifikator/penyetuju saat dokumen dikembalikan (status Revise)
    kategori: "bpjs",
    anggaran: null,
    skema: "pembayaran",
    tanggalKegiatan: "",
    nilaiPersekot: "",
    keperluan: "",
    dokumen: [], // { uid, nama, ukuran, jenis }
    perjalanan: {
      kelompok: "dalam_negeri",
      kategori: "luar_kota",
      tujuan: "Tugas kedinasan luar kantor",
      transport: true,
      kotaAsal: "Jakarta",
      kotaTujuan: "",
      kotaKembali: "Jakarta",
      tglBerangkat: "",
      tglKembali: "",
      transportasi: "Pesawat",
      sppd: [
        { kode: "ST-052/KEU/2026", tgl: "08 Jul 2026" },
        { kode: "ST-053/KEU/2026", tgl: "08 Jul 2026" },
      ],
    },
    rincian: [],
  });
  const index = ref(0);

  const steps = computed(() => {
    const flow = FLOWS[f.flow];
    if (f.pertanggungjawaban) return flow.filter((s) => s.key !== "anggaran");
    return flow;
  });
  const current = computed(() => steps.value[index.value]);
  const isLast = computed(() => index.value === steps.value.length - 1);

  const nilaiPersekotAngka = computed(() => parseNominal(f.nilaiPersekot));
  const totalRincian = computed(() => totalSemua(f.rincian));
  const totalPengajuan = computed(() =>
    f.skema === "persekot" ? nilaiPersekotAngka.value : totalRincian.value,
  );

  // Persekot kerja: rincian otomatis = pengaju (akun saat ini), kelompok Honor dan Jasa Perorangan,
  // satu komponen senilai pengajuan persekot. Tidak diedit manual.
  function syncPersekot() {
    if (f.skema !== "persekot") return;
    const lama = f.rincian[0];
    const r = lama?.kode === PENGAJU.kode ? lama : { uid: "pengaju-" + PENGAJU.kode, ...PENGAJU, kuitansi: [], komponen: [] };
    r.rekTujuan = { sumber: "terdaftar", bank: r.bank, kodeBank: "", swift: "", noRek: r.rekening, namaRek: r.nama };
    r.komponen = [{ id: "persekot-1", kelompok: "honor", nama: "Persekot Kerja", volume: 1, satuan: "Paket", harga: nilaiPersekotAngka.value, tarif: 5 }];
    f.rincian = [r];
  }
  watch(() => [f.skema, nilaiPersekotAngka.value], syncPersekot, { immediate: true });

  const jenisTerisi = computed(() => new Set(f.dokumen.map((d) => d.jenis).filter(Boolean)));
  const wajibLengkap = computed(() => DOKUMEN_WAJIB.filter((j) => jenisTerisi.value.has(j)).length);
  const breadcrumb = computed(() => `Pengajuan - ${f.pertanggungjawaban ? "Pertanggungjawaban Persekot Kerja" : f.skema === "persekot" ? "Persekot Kerja" : "Klaim Langsung"}`);

  // Validasi per langkah: kembalikan pesan error atau "" bila lolos
  function validate(key) {
    if (key === "anggaran") {
      if (f.kepemilikan === "sentralisasi" && !f.unitSentral) return "Pilih unit kerja untuk sentralisasi anggaran";
      if (!f.anggaran) return "Pilih anggaran kegiatan terlebih dahulu";
      if (f.skema === "persekot" && (!f.tanggalKegiatan || nilaiPersekotAngka.value <= 0))
        return "Isi tanggal kegiatan dan nilai persekot";
      if (!f.keperluan.trim()) return "Keperluan pencairan wajib diisi";
    }
    if (key === "dokumen" && f.dokumen.some((d) => d.status === "uploading" || d.ai === "loading")) return "Tunggu unggahan dokumen selesai";
    if (key === "rincian" && f.skema === "persekot" && nilaiPersekotAngka.value <= 0) return "Isi nilai persekot pada langkah pertama";
    if (key === "rincian") {
      if (!f.rincian.length) return "Tambahkan minimal satu penerima";
      const kosong = f.rincian.find((r) => ringkasPenerima(r).total <= 0);
      if (kosong) return `Rincian biaya ${kosong.nama} belum diisi`;
      const tanpaRek = f.rincian.find((r) => !r.rekTujuan);
      if (tanpaRek) return `Rekening tujuan ${tanpaRek.nama} belum dipilih`;
    }
    return "";
  }

  function next() {
    const err = validate(current.value.key);
    if (err) return err;
    if (!isLast.value) index.value++;
    return "";
  }
  const prev = () => index.value > 0 && index.value--;

  function setSkema(s) {
    if (f.pertanggungjawaban) return;
    if (f.skema !== s) f.rincian = []; // rincian persekot (pengaju) berbeda dengan klaim langsung
    f.skema = s;
  }

  function payload() {
    return {
      flow: f.flow,
      skema: f.skema,
      idAnggaran: f.anggaran?.idAnggaran,
      kepemilikan: f.kepemilikan,
      unitSentral: f.kepemilikan === "sentralisasi" ? f.unitSentral : null,
      keperluan: f.keperluan,
      tanggalKegiatan: f.tanggalKegiatan || null,
      nilaiPersekot: nilaiPersekotAngka.value,
      dokumen: f.dokumen.map(({ nama, ukuran, jenis, tipe, url, ocr, targetId }) => ({ nama, ukuran, jenis, tipe, url, ocr, targetId: targetId || null })),
      perjalanan: f.flow === "perjalanan_dinas" ? f.perjalanan : null,
      rincian: f.rincian,
      refId: f.refId,
    };
  }

  return { f, index, steps, current, isLast, next, prev, validate, setSkema, payload, totalRincian, totalPengajuan, nilaiPersekotAngka, wajibLengkap, breadcrumb };
}

export const parseNominal = (v) => Number(String(v || "").replace(/\./g, "").replace(",", ".")) || 0;
export const formatNominalInput = (n) => new Intl.NumberFormat("id-ID").format(n || 0) + ",00";
