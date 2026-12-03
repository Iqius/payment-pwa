import { ref, onMounted, onUnmounted } from "vue";
import { useRegisterSW } from "virtual:pwa-register/vue";

// Status online/offline + prompt update service worker
export function usePwa() {
  const online = ref(navigator.onLine);
  const { needRefresh, updateServiceWorker } = useRegisterSW({ immediate: true });

  const on = () => (online.value = true);
  const off = () => (online.value = false);
  onMounted(() => {
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
  });
  onUnmounted(() => {
    window.removeEventListener("online", on);
    window.removeEventListener("offline", off);
  });

  return { online, needRefresh, updateApp: () => updateServiceWorker(true) };
}
