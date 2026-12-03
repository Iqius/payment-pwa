import { networkInterfaces } from "node:os";
import express from "express";
import cors from "cors";
import compression from "compression";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import documentsRouter from "./routes/documents.js";
import uploadsRouter, { DOKUMEN_DIR } from "./routes/uploads.js";
import { listAnggaran } from "./services/anggaran.js";
import { HttpError, UPLOAD_DIR, cekTte } from "./services/documents.js";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "../../web/dist");
const PORT = process.env.PORT || 3000;

const app = express();
app.use(cors());
app.use(compression());
app.use(express.json());

// File struk yang diunggah
app.use("/uploads/struk", express.static(UPLOAD_DIR, { maxAge: "1h" }));
app.use("/uploads/dokumen", express.static(DOKUMEN_DIR, { maxAge: "1h" }));
// File upload yang tidak ada harus 404, jangan jatuh ke fallback SPA (index.html)
app.use("/uploads", (_req, res) => res.status(404).json({ message: "File tidak ditemukan" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.get("/api/anggaran", (req, res) => res.json(listAnggaran(req.query)));
app.use("/api/documents", documentsRouter);
app.use("/api/uploads", uploadsRouter);
// Cek keaslian Tanda Tangan Elektronik (dibuka dari scan QR)
app.get("/api/tte/:kode", (req, res) => res.json(cekTte(req.params.kode)));
app.use("/api", (_req, res) => res.status(404).json({ message: "Endpoint tidak ditemukan" }));

// Produksi: sajikan hasil build PWA (SPA fallback ke index.html)
if (existsSync(dist)) {
  app.use(
    express.static(dist, {
      setHeaders(res, file) {
        // Service worker & manifest tidak boleh di-cache lama, supaya update PWA cepat terbaca
        if (/(sw\.js|workbox-.*\.js|manifest\.webmanifest|index\.html)$/.test(file)) {
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    }),
  );
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(join(dist, "index.html")));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  let status = err instanceof HttpError ? err.status : 500;
  if (err?.code === "LIMIT_FILE_SIZE") {
    status = 413;
    err.message = "Ukuran file melebihi batas maksimal";
  }
  if (status === 500) console.error(err);
  res.status(status).json({ message: err.message || "Terjadi kesalahan server" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server siap di http://localhost:${PORT}`);
  // Alamat untuk dibuka dari HP (WiFi yang sama)
  for (const list of Object.values(networkInterfaces()))
    for (const n of list || [])
      if (n.family === "IPv4" && !n.internal) console.log(`Dari HP: http://${n.address}:${PORT}`);
});
