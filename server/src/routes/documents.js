import { Router } from "express";
import multer from "multer";
import { mkdirSync, unlinkSync } from "node:fs";
import { extname } from "node:path";
import * as svc from "../services/documents.js";
import { getAnggaran } from "../services/anggaran.js";
import { buatPdfPencairan } from "../services/pdfPencairan.js";

const router = Router();

// Unggah struk: hanya gambar, maks 5 MB, disimpan di server/uploads/struk
mkdirSync(svc.UPLOAD_DIR, { recursive: true });
const EXT = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp" };
const upload = multer({
  storage: multer.diskStorage({
    destination: svc.UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${req.params.id.replace(/\W/g, "")}-${Date.now()}${EXT[file.mimetype] || extname(file.originalname)}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    EXT[file.mimetype] ? cb(null, true) : cb(new svc.HttpError(415, "Format harus PNG, JPG, atau WEBP")),
});

router.post("/", (req, res) => res.status(201).json(svc.createDocument(req.body, getAnggaran)));
// Langkah Review: pasangkan foto kuitansi (dokumen pendukung) dengan rincian & bandingkan, tanpa menyimpan
router.post("/cocokkan", (req, res) => res.json(svc.pratinjauPencocokan(req.body)));
router.put("/:id", (req, res) => res.json(svc.updateDocument(req.params.id, req.body, getAnggaran)));
router.post("/:id/submit", (req, res) => res.json(svc.submitDocument(req.params.id, { alasan: req.body?.alasan })));

router.get("/", (req, res) => res.json(svc.listDocuments(req.query)));
router.get("/:id", (req, res) => res.json(svc.getDocument(req.params.id)));
// Dokumen Pencairan: semua dokumen pendukung + struk digabung jadi 1 PDF (?unduh=1 -> diunduh, selain itu dibuka)
router.get("/:id/pencairan.pdf", async (req, res, next) => {
  try {
    const doc = svc.getDocument(req.params.id);
    const pdf = await buatPdfPencairan(doc);
    const nama = `Dokumen-Pelengkap-${doc.id}.pdf`;
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `${req.query.unduh ? "attachment" : "inline"}; filename="${nama}"`,
      "Cache-Control": "no-store",
    });
    res.send(pdf);
  } catch (e) {
    next(e);
  }
});

router.post("/:id/verify", (req, res) => res.json(svc.verifyDocument(req.params.id)));
router.post("/:id/tte", (req, res) => res.json(svc.pratinjauTte(req.params.id, { password: req.body?.password })));
router.post("/:id/approve", (req, res) => res.json(svc.approveDocument(req.params.id, { kode: req.body?.kode, password: req.body?.password })));
router.post("/:id/return", (req, res) => res.json(svc.returnDocument(req.params.id, req.body?.note)));

router.post("/:id/struk", (req, res, next) => {
  svc.getDocument(req.params.id); // 404 sebelum menerima file
  upload.single("file")(req, res, (err) => {
    if (err) return next(err);
    if (!req.file) return next(new svc.HttpError(400, "File struk belum dipilih"));
    try {
      res.json(svc.setStruk(req.params.id, req.file.filename));
    } catch (e) {
      unlinkSync(req.file.path);
      next(e);
    }
  });
});
router.delete("/:id/struk", (req, res) => res.json(svc.clearStruk(req.params.id)));

router.delete("/", (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
  res.json({ deleted: svc.deleteDrafts(ids) });
});

export default router;
