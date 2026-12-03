<script setup>
import { onMounted, onUnmounted } from "vue";
defineProps({ title: String, z: { type: Number, default: 50 } });
const emit = defineEmits(["close"]);
const onKey = (e) => e.key === "Escape" && emit("close");
onMounted(() => { window.addEventListener("keydown", onKey); document.body.style.overflow = "hidden"; });
onUnmounted(() => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; });
</script>

<template>
  <Teleport to="body">
    <div class="fm-sheet-bg" :style="{ zIndex: z }" @click.self="emit('close')">
      <div class="fm-sheet" role="dialog" :aria-label="title">
        <header><h3>{{ title }}</h3><button type="button" class="fm-x" aria-label="Tutup" @click="emit('close')">✕</button></header>
        <div class="fm-sheet-body"><slot /></div>
        <footer v-if="$slots.footer"><slot name="footer" /></footer>
      </div>
    </div>
  </Teleport>
</template>
