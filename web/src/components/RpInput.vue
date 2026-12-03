<script setup>
import { computed } from "vue";
const props = defineProps({ modelValue: { type: Number, default: 0 }, placeholder: { type: String, default: "0" } });
const emit = defineEmits(["update:modelValue"]);
const shown = computed(() => (props.modelValue ? new Intl.NumberFormat("id-ID").format(props.modelValue) : ""));
function onInput(e) {
  const n = Number(String(e.target.value).replace(/\D/g, "")) || 0;
  emit("update:modelValue", n);
  e.target.value = n ? new Intl.NumberFormat("id-ID").format(n) : "";
}
</script>

<template>
  <div class="fm-prefix"><span>Rp.</span><input :value="shown" class="fm-input" inputmode="numeric" :placeholder="placeholder" @input="onInput" /></div>
</template>
