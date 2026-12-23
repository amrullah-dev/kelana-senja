# Kelana Senja

Website travel bus satu halaman dengan dunia 3D yang berjalan mengikuti scroll. Bus berangkat dari kota saat golden hour, melewati sawah dan jembatan, lalu tiba di pantai saat senja.

![Bus Kelana Senja berjalan dari kota sampai pantai saat halaman di-scroll](docs/demo.webp)

## Tampilan

| Beranda | Rute dan jadwal |
| --- | --- |
| ![Halaman beranda dengan bus di jalan kota](docs/beranda.webp) | ![Daftar rute, jam, dan harga di atas pemandangan sawah](docs/rute.webp) |

| Fasilitas | Pemesanan |
| --- | --- |
| ![Daftar fasilitas saat bus melewati jembatan](docs/fasilitas.webp) | ![Form pemesanan dengan latar pantai saat senja](docs/pesan.webp) |

Di layar HP:

<img src="docs/hp.webp" alt="Beranda, rute, dan form pemesanan di layar HP" width="720">

## Fitur

- **Scene 3D mengikuti scroll.** Bus, kamera, cahaya, dan suasana bergerak bersama posisi halaman.
- **Visual bergaya film anime.** Awan lukisan, matahari rendah, kaca bus yang memantulkan langit, bayangan kontak, bloom, dan color grading.
- **Tanpa file model atau gambar 3D.** Bus, jalan, pohon, kota, dan awan semuanya dibuat dari kode.
- **Form pemesanan ke WhatsApp.** Input divalidasi, total harga dihitung otomatis, lalu pesan terisi siap kirim.
- **Tetap berfungsi tanpa WebGL.** Isi halaman dan form tetap tampil dengan latar sederhana.

## Teknologi

Next.js (App Router), React, TypeScript, three.js, dan React Three Fiber.

## Menjalankan

Butuh Node.js 20.9 atau lebih baru.

```bash
git clone https://github.com/amrullah-dev/kelana-senja.git
cd kelana-senja
npm install
npm run dev
```

Buka http://localhost:3000. Untuk produksi, jalankan `npm run build` lalu `npm run start`.

## Mengisi data travel

Semua isi website ada di [`src/content/travel.ts`](src/content/travel.ts): nama travel, judul, rute, jam, harga, fasilitas, alamat, dan nomor WhatsApp.

Rute, harga, dan fasilitas yang ada sekarang hanya contoh. Form baru bisa mengirim pesanan setelah `whatsapp` diisi dengan format internasional tanpa tanda `+`, misalnya `6281234567890`.

## Mengganti suasana

| `afternoon` | `golden` | `twilight` |
| --- | --- | --- |
| ![Suasana siang dengan langit biru](docs/suasana-afternoon.webp) | ![Suasana golden hour](docs/suasana-golden.webp) | ![Suasana senja ungu dan jingga](docs/suasana-twilight.webp) |

Ubah `MOOD` di [`moods.ts`](src/components/scene/moods.ts) ke salah satu nama di atas, atau `journey` agar suasana berubah mengikuti scroll (bawaan). Warna langit, tinggi matahari, kabut, exposure, bloom, dan lampu juga diatur di file itu.

Untuk mencoba tanpa mengubah kode, tambahkan `?mood=twilight` di alamat halaman.

## Letak file

| Yang ingin diubah | File |
| --- | --- |
| Isi website | [`src/content/travel.ts`](src/content/travel.ts) |
| Font, warna, tombol, panel | [`src/app/globals.css`](src/app/globals.css), [`src/app/layout.tsx`](src/app/layout.tsx) |
| Validasi dan pesan pemesanan | [`src/lib/booking.ts`](src/lib/booking.ts) |
| Posisi kamera dan bus | [`src/lib/journey.ts`](src/lib/journey.ts) |
| Bentuk jalan dan medan | [`src/lib/landscape.ts`](src/lib/landscape.ts) |
| Model bus | [`src/components/scene/Bus.tsx`](src/components/scene/Bus.tsx) |
| Warna dan tulisan di badan bus | [`src/components/scene/busPaint.ts`](src/components/scene/busPaint.ts) |
| Awan dan langit | [`Sky.tsx`](src/components/scene/Sky.tsx), [`skyShader.ts`](src/components/scene/skyShader.ts) |
| Cat, kaca, logam, aspal | [`src/components/scene/surface.ts`](src/components/scene/surface.ts) |
| Bloom dan color grading | [`src/components/scene/Effects.tsx`](src/components/scene/Effects.tsx) |
