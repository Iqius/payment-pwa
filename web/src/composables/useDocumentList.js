import { reactive, ref, watch, onUnmounted } from "vue";
import { api } from "./api";

// Daftar dokumen dari API: filter + pagination, dengan debounce untuk pencarian
export function useDocumentList(baseParams = {}, pageSizeDefault = 20) {
  const filters = reactive({ q: "", status: "all", jenis: "", kategori: "belumDisetujui", start: "", end: "" });
  const paging = reactive({ page: 1, pageSize: pageSizeDefault });
  const result = reactive({ items: [], total: 0, totalPages: 1 });
  const loading = ref(false);
  const error = ref("");

  let timer = null;
  let seq = 0;

  async function load() {
    const mine = ++seq;
    loading.value = true;
    error.value = "";
    try {
      const data = await api.list({ ...baseParams, ...filters, ...paging });
      if (mine !== seq) return; // abaikan respons lama
      result.items = data.items;
      result.total = data.total;
      result.totalPages = data.totalPages;
      paging.page = data.page;
    } catch (e) {
      if (mine === seq) error.value = e.message;
    } finally {
      if (mine === seq) loading.value = false;
    }
  }

  function goToPage(p) {
    paging.page = Math.min(Math.max(p, 1), result.totalPages);
    load();
  }

  // Filter berubah -> kembali ke halaman 1
  watch(
    () => [filters.status, filters.jenis, filters.kategori, filters.start, filters.end, paging.pageSize],
    () => {
      paging.page = 1;
      load();
    },
  );
  watch(
    () => filters.q,
    () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        paging.page = 1;
        load();
      }, 250);
    },
  );
  onUnmounted(() => clearTimeout(timer));

  return { filters, paging, result, loading, error, load, goToPage };
}
