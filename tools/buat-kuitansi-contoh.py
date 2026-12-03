"""Membuat gambar kuitansi contoh untuk menguji OCR + pencocokan (draft [UJI OCR] di server).

Jalankan:  python tools/buat-kuitansi-contoh.py
Hasil   :  contoh-kuitansi/*.jpg  (buka di laptop lalu foto dari HP, atau kirim ke HP dan unggah)

Sengaja dibuat bervariasi: ada yang cocok, ada yang nominal / nomor / tanggal berbeda, dan ada yang buram.
Butuh: pip install pillow
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parent.parent / "contoh-kuitansi"
OUT.mkdir(exist_ok=True)


def font(size, bold=False):
    for nama in (["DejaVuSans-Bold.ttf", "arialbd.ttf"] if bold else ["DejaVuSans.ttf", "arial.ttf"]):
        for d in ["/usr/share/fonts/truetype/dejavu/", "C:/Windows/Fonts/", ""]:
            try:
                return ImageFont.truetype(d + nama, size)
            except OSError:
                pass
    return ImageFont.load_default()


def rp(n):
    return "Rp " + f"{n:,}".replace(",", ".")


BULAN = ["", "Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]


def tgl(iso):
    y, m, d = iso.split("-")
    return f"{int(d)} {BULAN[int(m)]} {y}"


def nota(file, penjual, alamat, no, tanggal, pembeli, baris, ppn=False, buram=False):
    W, H = 1240, 1500
    im = Image.new("RGB", (W, H), "white")
    g = ImageDraw.Draw(im)
    g.text((80, 70), penjual, font=font(52, True), fill="black")
    g.text((80, 140), alamat, font=font(28), fill="black")
    g.line((80, 200, W - 80, 200), fill="black", width=4)
    g.text((80, 240), "INVOICE", font=font(46, True), fill="black")
    g.text((80, 320), f"No. Invoice : {no}", font=font(34), fill="black")
    g.text((80, 370), f"Tanggal : {tgl(tanggal)}", font=font(34), fill="black")
    g.text((80, 420), f"Kepada : {pembeli}", font=font(34), fill="black")
    y = 520
    g.text((80, y), "Uraian", font=font(32, True), fill="black")
    g.text((850, y), "Jumlah", font=font(32, True), fill="black")
    g.line((80, y + 50, W - 80, y + 50), fill="black", width=2)
    y += 80
    subtotal = 0
    for uraian, jml in baris:
        g.text((80, y), uraian, font=font(32), fill="black")
        g.text((850, y), rp(jml), font=font(32), fill="black")
        subtotal += jml
        y += 60
    g.line((80, y + 10, W - 80, y + 10), fill="black", width=2)
    y += 40
    total = subtotal
    if ppn:
        nilai_ppn = round(subtotal * 0.11)
        total = subtotal + nilai_ppn
        g.text((520, y), "DPP", font=font(32), fill="black"); g.text((850, y), rp(subtotal), font=font(32), fill="black"); y += 55
        g.text((520, y), "PPN 11%", font=font(32), fill="black"); g.text((850, y), rp(nilai_ppn), font=font(32), fill="black"); y += 55
    g.text((520, y + 10), "TOTAL", font=font(38, True), fill="black")
    g.text((850, y + 10), rp(total), font=font(38, True), fill="black")
    g.text((80, H - 260), "Hormat kami,", font=font(30), fill="black")
    g.text((80, H - 120), penjual, font=font(30, True), fill="black")
    if buram:
        im = im.filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * 0.45))
    im.save(OUT / file, quality=88)
    return total


def kuitansi_honor(file, nama, uraian, jumlah, tanggal, buram=False):
    W, H = 1400, 900
    im = Image.new("RGB", (W, H), "white")
    g = ImageDraw.Draw(im)
    g.rectangle((30, 30, W - 30, H - 30), outline="black", width=4)
    g.text((80, 70), "KUITANSI", font=font(56, True), fill="black")
    g.text((80, 170), "Sudah terima dari : BPJS Ketenagakerjaan", font=font(34), fill="black")
    g.text((80, 230), f"Nama penerima     : {nama}", font=font(34), fill="black")
    g.text((80, 290), f"Untuk pembayaran  : {uraian}", font=font(34), fill="black")
    g.text((80, 400), f"Jumlah : {rp(jumlah)}", font=font(48, True), fill="black")
    g.text((800, 560), f"Jakarta, {tgl(tanggal)}", font=font(32), fill="black")
    g.text((800, 760), nama, font=font(32, True), fill="black")
    if buram:
        im = im.filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * 0.45))
    im.save(OUT / file, quality=88)


PEMBELI = "BPJS Ketenagakerjaan"
# ---- Draft 26112300000101 : CV Sinar Abadi Mandiri (3 nota) + Rina Kartika Sari (2 komponen) ----
SAM = ("CV Sinar Abadi Mandiri", "Jl. Salemba Raya No. 21, Jakarta Pusat")
nota("A1-nota-0112-COCOK.jpg", *SAM, "INV/SAM/2026/0112", "2026-11-10", PEMBELI, [("Sewa ruang workshop", 1_800_000), ("Konsumsi peserta", 700_000)], ppn=True)
nota("A2-nota-0118-NOMINAL-BEDA.jpg", *SAM, "INV/SAM/2026/0118", "2026-11-12", PEMBELI, [("Sewa sound system", 1_520_000)])
nota("A3-nota-0125-BURAM.jpg", *SAM, "INV/SAM/2026/0125", "2026-11-14", PEMBELI, [("Cetak modul", 640_000)], buram=True)
kuitansi_honor("A4-honor-Rina-COCOK.jpg", "Rina Kartika Sari", "Honor narasumber workshop", 1_500_000, "2026-11-14")
kuitansi_honor("A5-transport-Rina-COCOK.jpg", "Rina Kartika Sari", "Transport narasumber", 350_000, "2026-11-14")

# ---- Draft 26112300000102 : PT Cahaya Media Nusantara (2 nota) + Budi Hartono (1 komponen) ----
CMN = ("PT Cahaya Media Nusantara", "Jl. Kebon Sirih No. 8, Jakarta Pusat")
nota("B1-nota-0451-COCOK.jpg", *CMN, "CMN-2026-0451", "2026-11-15", PEMBELI, [("Desain & publikasi media sosial", 4_000_000)], ppn=True)
nota("B2-nota-0459-NOMOR-TANGGAL-BEDA.jpg", *CMN, "CMN-2026-0495", "2026-11-19", PEMBELI, [("Cetak banner", 980_000)])
kuitansi_honor("B3-honor-Budi-NOMINAL-BEDA.jpg", "Budi Hartono", "Honor moderator", 1_050_000, "2026-11-17")

print("Selesai:", ", ".join(sorted(p.name for p in OUT.glob("*.jpg"))))
