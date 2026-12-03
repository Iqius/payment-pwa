<script setup>
// Kerangka halaman daftar: judul di atas, menu bawah (Pengajuan / Verifikasi / Approval)
// Menu bawah memakai komponen yang sama dengan Approval (ikon garis, penanda cyan, badge jumlah menunggu).
import { computed } from "vue";
import { useRoute } from "vue-router";
import NavBawah from "./approval/NavBawah.vue";

defineProps({ title: String, subtitle: String });
const route = useRoute();
const aktif = computed(() => ({ pengajuan: "pengajuan", "grid-verifikasi": "verifikasi", "grid-approval": "approval" })[route.name] || "");
</script>

<template>
  <div class="ma-page">
    <header class="ma-top">
      <div class="ma-top-text"><h1>{{ title }}</h1><p v-if="subtitle">{{ subtitle }}</p></div>
      <slot name="action" />
    </header>
    <main class="ma-main"><slot /></main>
    <slot name="overlay" />
    <NavBawah :aktif="aktif" />
  </div>
</template>
