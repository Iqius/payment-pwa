import { createRouter, createWebHistory } from "vue-router";

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "pengajuan", component: () => import("../views/GridPengajuan.vue") },
    {
      path: "/approval",
      name: "grid-approval",
      component: () => import("../views/ApprovalDaftar.vue"), // tampilan baru (Approval saja)
    },
    {
      path: "/verifikasi",
      name: "grid-verifikasi",
      component: () => import("../views/GridApproval.vue"),
      props: { mode: "verifikasi" },
    },
    {
      path: "/approval/:id",
      name: "form-approval",
      component: () => import("../views/DetailDokumen.vue"),
      props: (r) => ({ mode: "approval", id: r.params.id, readonly: r.query.mode === "view" }),
    },
    {
      path: "/verifikasi/:id",
      name: "form-verifikasi",
      component: () => import("../views/DetailDokumen.vue"),
      props: (r) => ({ mode: "verifikasi", id: r.params.id, readonly: r.query.mode === "view" }),
    },
    {
      path: "/pencairan/form",
      name: "form-operasional",
      component: () => import("../views/FormOperasional.vue"),
    },
    // Cek keaslian Tanda Tangan Elektronik (dibuka dari scan QR)
    { path: "/tte/:kode", name: "cek-tte", component: () => import("../views/CekTte.vue"), props: true },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});
