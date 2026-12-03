<script setup>
// Menu bawah gaya baru (Approval): Pengajuan / Verifikasi / Approval + badge jumlah yang menunggu
import { onMounted, reactive } from "vue";
import { api } from "../../composables/api";
import Ikon from "./Ikon.vue";

const props = defineProps({ aktif: { type: String, default: "approval" } });
const badge = reactive({ verifikasi: 0, approval: 0 });
const MENU = [
  { k: "pengajuan", t: "Pengajuan", to: "/", ikon: "dokumen" },
  { k: "verifikasi", t: "Verifikasi", to: "/verifikasi", ikon: "verif" },
  { k: "approval", t: "Approval", to: "/approval", ikon: "pena" },
];
async function muat() {
  await Promise.all(["verifikasi", "approval"].map(async (v) => {
    try { badge[v] = (await api.list({ view: v, kategori: "belumDisetujui", page: 1, pageSize: 1 })).total; } catch { /* abaikan */ }
  }));
}
onMounted(muat);
defineExpose({ muat });
</script>

<template>
  <nav class="ax-nav" aria-label="Menu utama">
    <router-link v-for="m in MENU" :key="m.k" :to="m.to" class="ax-nav-i" :class="{ on: props.aktif === m.k }" :data-test="'nav-' + m.k">
      <span class="ax-nav-ik"><Ikon :n="m.ikon" :s="22" /><em v-if="badge[m.k]" class="ax-badge" :data-test="'badge-' + m.k">{{ badge[m.k] > 99 ? "99+" : badge[m.k] }}</em></span>
      <span>{{ m.t }}</span>
    </router-link>
  </nav>
</template>
