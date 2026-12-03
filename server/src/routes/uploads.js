import { Router } from "express";
import multer from "multer";
import { mkdirSync, existsSync, unlinkSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { HttpError } from "../services/documents.js";
import { analyzeFile, ocrEnabled } from "../services/ocr.js";

const here = dirname(fileURLToPath(import.meta.url));
export const DOKUMEN_DIR = join(here, "../../uploads/dokumen");
mkdirSync(DOKUMEN_DIR, { recursive: true });

const EXT = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const upload = multer({
  storage: multer.diskStorage({
    destination: DOKUMEN_DIR,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${randomBytes(4).toString("hex")}${EXT[file.mimetype]}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(new HttpError(415, "Format harus PDF, JPG, PNG, atau WEBP")),
});

const router = Router();

// Unggah dokumen pendukung (foto kamera atau file), maks 10 MB
router.post("/", (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) return next(err);
    if (!req.file) return next(new HttpError(400, "File belum dipilih"));
    const nama = Buffer.from(req.file.originalname, "latin1").toString("utf8").slice(0, 150);
    res.status(201).json({
      url: `/uploads/dokumen/${req.file.filename}`,
      nama,
      ukuran: req.file.size,
      tipe: req.file.mimetype,
    });
  });
});

// Status fitur AI (agar tampilan tahu perlu memanggil analisis atau tidak)
router.get("/ai-status", (_req, res) => res.json({ enabled: ocrEnabled() }));

// Analisis file yang sudah diunggah: tulis tangan / mesin / digital + data kuitansi
router.post("/:name/analyze", async (req, res, next) => {
  try {
    const name = req.params.name;
    if (!/^[\w.-]+$/.test(name)) throw new HttpError(400, "Nama file tidak valid");
    const file = join(DOKUMEN_DIR, name);
    if (!existsSync(file)) throw new HttpError(404, "File tidak ditemukan");
    res.json(await analyzeFile(file));
  } catch (e) {
    next(e);
  }
});

router.delete("/:name", (req, res) => {
  const name = req.params.name;
  if (!/^[\w.-]+$/.test(name)) throw new HttpError(400, "Nama file tidak valid");
  const file = join(DOKUMEN_DIR, name);
  if (existsSync(file)) unlinkSync(file);
  res.json({ ok: true });
});

export default router;
