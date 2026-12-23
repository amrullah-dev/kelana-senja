# Kelana Senja

Website travel satu halaman: scroll menjalankan bus dari kota, lewat sawah dan jembatan, sampai pantai saat senja.

Dibuat dengan Next.js, React, TypeScript, dan three.js.

## Menjalankan

```bash
npm install
npm run dev
```

Untuk produksi: `npm run build`, lalu `npm run start`.

## Letak file

- Nama travel, rute, harga, fasilitas, nomor WhatsApp: `src/content/travel.ts`
- Posisi kamera dan bus: `src/lib/journey.ts`
- Bentuk jalan dan medan: `src/lib/landscape.ts`
- Model bus dan warnanya: `src/components/scene/Bus.tsx`
- Lukisan di badan bus: `src/components/scene/busPaint.ts`
- **Suasana (warna langit, matahari, kabut, exposure, bloom, lampu): `src/components/scene/moods.ts`**
- Bentuk awan: `src/components/scene/Sky.tsx`, warna langit dan pantulannya: `src/components/scene/skyShader.ts`
- Cat, kaca, logam, aspal: `src/components/scene/surface.ts`
- Bayangan kontak dan cahaya lampu di jalan: `src/components/scene/contact.ts`
- Bloom, tone mapping, color grading: `src/components/scene/Effects.tsx`
- Debu yang melayang: `src/components/scene/Dust.tsx`
- Orang di pinggir jalan: `src/components/scene/Travellers.tsx`
- Bayangan cel-shading dan angin: `src/components/scene/toon.ts`
- Font, warna, tombol, panel: `src/app/globals.css` dan `src/app/layout.tsx` (font di badan bus terpisah, jadi aman diganti)
- Validasi dan pesan pemesanan: `src/lib/booking.ts`

## Mengganti suasana

Ubah `MOOD` di `moods.ts` menjadi `"afternoon"`, `"golden"`, `"twilight"`, atau `"journey"` (berubah mengikuti scroll).
Untuk mencoba tanpa mengubah kode, buka `/?mood=afternoon`, `/?mood=golden`, atau `/?mood=twilight`.
