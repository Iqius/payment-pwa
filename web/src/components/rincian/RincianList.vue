<script setup>
// Daftar penerima (ringkas) yang bisa dibuka untuk melihat rinciannya. Hanya lihat.
import { ref } from "vue";
import { tipeLabel } from "../../composables/formConfig.js";
import PenerimaDetail from "./PenerimaDetail.vue";
import { ringkasPenerima, rupiah } from "../../composables/rincian.js";
const props = defineProps({
  rincian: { type: Array, default: () => [] },
  perjalanan: { type: Object, default: null },
  marks: { type: Object, default: null }, // {index: "warning"|"success"|"error"} bila pemeriksa boleh menandai
  ringkas: { type: Boolean, default: false }, // true: hanya baris ringkas per penerima, tidak bisa dibuka (pratinjau dokumen)
});
const emit = defineEmits(["update:marks"]);
const NEXT = { warning: "success", success: "error", error: "warning" };
const LABEL = { warning: "?", success: "✓", error: "✕" };
const TITLE = { warning: "Belum diperiksa", success: "Sesuai", error: "Tidak sesuai" };
const mark = (i) => props.marks?.[i] || "warning";
const ganti = (i) => emit("update:marks", { ...props.marks, [i]: NEXT[mark(i)] });
const buka = ref(null);
</script>

<template>
  <p v-if="!rincian.length" class="fm-empty">Belum ada rincian biaya.</p>
  <div v-else class="fm-stack">
    <div v-for="(r, i) in rincian" :key="r.uid || i" class="rl-item" :class="['t-' + r.tipe, { withmark: marks }]" data-test="rl-item">
      <button v-if="marks" type="button" class="rl-mark" :class="mark(i)" :title="TITLE[mark(i)]" :aria-label="TITLE[mark(i)] + ' - ubah'" data-test="rl-mark" @click="ganti(i)">{{ LABEL[mark(i)] }}</button>
      <component :is="ringkas ? 'div' : 'button'" :type="ringkas ? undefined : 'button'" class="rl-head" :class="{ tetap: ringkas }" :aria-expanded="ringkas ? undefined : buka === i" @click="!ringkas && (buka = buka === i ? null : i)">
        <span v-if="!ringkas" class="rb-chev" :class="{ off: buka !== i }">▾</span>
        <span class="rl-name"><strong>{{ r.nama }}</strong><small>{{ tipeLabel(r.tipe) }} · {{ ringkasPenerima(r).jumlah }} rincian</small></span>
        <span class="rl-sum"><strong>{{ rupiah(ringkasPenerima(r).total) }}</strong><small class="red">PPh {{ rupiah(ringkasPenerima(r).pph) }}</small></span>
      </component>
      <div v-if="!ringkas && buka === i" class="rl-body"><PenerimaDetail :r="r" :perjalanan="perjalanan" /></div>
    </div>
  </div>
</template>
