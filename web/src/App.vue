<script setup>
import { usePwa } from "./composables/usePwa";
const { online, needRefresh, updateApp } = usePwa();
</script>

<template>
  <div v-if="!online" class="offline-banner">
    Anda sedang offline. Data yang tampil berasal dari cache terakhir.
  </div>
  <router-view />
  <div v-if="needRefresh" class="update-banner">
    Versi baru tersedia.
    <button type="button" @click="updateApp">Perbarui</button>
  </div>
</template>
