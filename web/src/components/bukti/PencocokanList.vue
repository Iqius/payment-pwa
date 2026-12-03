<script setup>
// Ringkasan + daftar hasil pencocokan (dipakai di Review pengaju dan di halaman verifikator)
import { computed } from "vue";
import { STATUS_BUKTI, URUTAN_STATUS, ringkasBeda, urutkan } from "../../composables/bukti.js";
import { rupiah } from "../../composables/rincian.js";

const props = defineProps({
  pencocokan: { type: Object, default: null },
  filter: { type: String, default: "" }, // "" = semua
});
const emit = defineEmits(["open", "update:filter"]);
const rk = computed(() => props.pencocokan?.ringkasan || { cocok: 0, berbeda: 0, cek_manual: 0, belum_foto: 0, total: 0 });
const items = computed(() => urutkan(props.pencocokan?.items || []).filter((it) => !props.filter || it.status === props.filter));
const pilih = (s) => emit("update:filter", props.filter === s ? "" : s);
</script>

<template>
  <div class="bk-ringkas" data-test="ringkasan-bukti">
    <button v-for="s in URUTAN_STATUS" :key="s" type="button" class="bk-count" :class="[STATUS_BUKTI[s].cls, { on: filter === s, nol: !rk[s] }]" :data-test="'jumlah-' + s" @click="pilih(s)">
      <strong>{{ rk[s] }}</strong><span>{{ STATUS_BUKTI[s].label }}</span>
    </button>
  </div>
  <p v-if="pencocokan?.tanpaTarget" class="fm-note warn">{{ pencocokan.tanpaTarget }} foto belum dipasangkan ke nota/komponen mana pun.</p>
  <p v-if="!items.length" class="fm-empty">Tidak ada data.</p>
  <button v-for="it in items" :key="it.targetId" type="button" class="bk-item" :class="STATUS_BUKTI[it.status].cls" data-test="hasil-bukti" @click="emit('open', it)">
    <img v-if="it.url" :src="it.url" alt="" class="fm-thumb" />
    <span v-else class="fm-thumb bk-kosong">📷</span>
    <span class="bk-item-info">
      <strong>{{ it.label }}</strong>
      <small>{{ it.penerima }} · {{ rupiah(it.rincian.nominal) }}</small>
      <small class="bk-beda">{{ ringkasBeda(it) }}</small>
    </span>
    <span class="bk-chip" :class="STATUS_BUKTI[it.status].cls">{{ STATUS_BUKTI[it.status].icon }} {{ STATUS_BUKTI[it.status].label }}</span>
  </button>
</template>
