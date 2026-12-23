/**
 * Semua isi website ada di file ini. Jadwal, harga, dan fasilitas di bawah hanya contoh.
 */

export interface Route {
  id: string;
  from: string;
  to: string;
  /** Jam berangkat, format 24 jam. */
  departures: readonly string[];
  duration: string;
  /** Harga per kursi dalam rupiah. */
  price: number;
}

export const company = {
  name: "Kelana Senja",
  /** Teks papan tujuan di atas kaca depan bus. */
  busSign: "PARIWISATA",
  headline: "Duduk saja, kami yang menyetir",
  intro: "Travel bus antarkota dengan kursi yang bisa kamu pesan lewat WhatsApp.",
  /** Format internasional tanpa tanda +, misalnya 6281234567890. Form pesan aktif setelah ini diisi. */
  whatsapp: "",
  address: "Tulis alamat pool atau terminal keberangkatan di sini",
} as const;

export const routes: readonly Route[] = [
  { id: "jkt-bdg", from: "Jakarta", to: "Bandung", departures: ["06.00", "13.00", "19.00"], duration: "3 jam", price: 120000 },
  { id: "bdg-jog", from: "Bandung", to: "Yogyakarta", departures: ["07.00", "19.00"], duration: "8 jam", price: 220000 },
  { id: "jog-sby", from: "Yogyakarta", to: "Surabaya", departures: ["08.00", "20.00"], duration: "5 jam", price: 180000 },
  { id: "sby-mlg", from: "Surabaya", to: "Malang", departures: ["07.00", "12.00", "17.00"], duration: "2 jam", price: 75000 },
];

export const facilities: readonly { name: string; detail: string }[] = [
  { name: "Kursi rebah", detail: "Susunan 2-2 dengan sandaran kaki" },
  { name: "Colokan listrik", detail: "Satu di setiap kursi" },
  { name: "Bagasi 20 kg", detail: "Sudah termasuk dalam harga tiket" },
  { name: "AC dan selimut", detail: "Selimut untuk perjalanan malam" },
];
