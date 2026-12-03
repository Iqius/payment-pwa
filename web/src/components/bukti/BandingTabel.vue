<script setup>
// Tabel "di rincian" vs "terbaca di foto" untuk satu nota / komponen
import { computed } from "vue";
import { barisBanding, HASIL_CEK, STATUS_BUKTI } from "../../composables/bukti.js";
const props = defineProps({ item: { type: Object, required: true } });
const rows = computed(() => barisBanding(props.item));
const st = computed(() => STATUS_BUKTI[props.item.status]);
</script>

<template>
  <div class="bk-banding" data-test="banding">
    <p class="bk-status-line"><span class="bk-chip" :class="st.cls">{{ st.icon }} {{ st.label }}</span><small v-if="item.catatan">{{ item.catatan }}</small></p>
    <table>
      <thead><tr><th></th><th>Di rincian</th><th>Terbaca di foto</th></tr></thead>
      <tbody>
        <tr v-for="r in rows" :key="r.k" :class="r.cek && HASIL_CEK[r.cek]?.cls">
          <th>{{ r.k }}</th>
          <td>{{ r.rincian }}</td>
          <td>{{ r.terbaca }}<em v-if="r.cek && HASIL_CEK[r.cek]" class="bk-cek" :class="HASIL_CEK[r.cek].cls">{{ HASIL_CEK[r.cek].label }}</em></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
