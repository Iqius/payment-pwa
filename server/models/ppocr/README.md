# Model PaddleOCR (PP-OCRv3)

Model OCR lokal yang dipakai `server/src/services/ocr.js` lewat `ppu-paddle-ocr` + `onnxruntime-node`.
Disimpan di proyek supaya server tidak perlu mengunduh apa pun saat berjalan (bisa offline).

| File | Isi |
|---|---|
| `det.onnx` | PP-OCRv3 text detection (ch_PP-OCRv3_det_infer) |
| `rec.onnx` | PP-OCRv3 text recognition (ch_PP-OCRv3_rec_infer, latin + CJK) |
| `dict.txt` | kamus karakter untuk `rec.onnx` (diambil dari metadata model) |

Sumber: model PaddleOCR (PaddlePaddle), versi ONNX dari paket RapidOCR. Lisensi Apache-2.0.
Dipilih v3 karena pada uji kuitansi foto HP membaca nominal paling konsisten (lihat README utama).
Untuk mencoba model lain, ganti ketiga file ini (format ONNX + kamus yang sesuai).
