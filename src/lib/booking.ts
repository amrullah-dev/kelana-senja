import type { Route } from "@/content/travel";

export const MAX_SEATS = 10;

export interface BookingInput {
  routeId: string;
  time: string;
  date: string;
  seats: number;
  name: string;
}

export type BookingErrors = Partial<Record<keyof BookingInput, string>>;

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
export const formatPrice = (value: number) => rupiah.format(value);

/** Local calendar date as YYYY-MM-DD, the format date inputs use. */
export function toDateValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function validateBooking(input: BookingInput, routes: readonly Route[], today: string): BookingErrors {
  const errors: BookingErrors = {};
  const route = routes.find((r) => r.id === input.routeId);
  if (!route) errors.routeId = "Pilih rute dulu.";
  else if (!route.departures.includes(input.time)) errors.time = "Pilih jam yang tersedia untuk rute ini.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) errors.date = "Pilih tanggal berangkat.";
  else if (input.date < today) errors.date = "Tanggal sudah lewat. Pilih hari ini atau setelahnya.";
  if (!Number.isInteger(input.seats) || input.seats < 1 || input.seats > MAX_SEATS) {
    errors.seats = `Isi 1 sampai ${MAX_SEATS} kursi.`;
  }
  if (input.name.trim().length < 2) errors.name = "Isi nama pemesan.";
  return errors;
}

export function bookingLink(input: BookingInput, route: Route, phone: string): string {
  const [year, month, day] = input.date.split("-");
  const message = [
    "Halo, saya mau pesan kursi.",
    `Rute: ${route.from} ke ${route.to}`,
    `Berangkat: ${day}/${month}/${year} jam ${input.time}`,
    `Jumlah kursi: ${input.seats}`,
    `Nama: ${input.name.trim()}`,
    `Perkiraan total: ${formatPrice(route.price * input.seats)}`,
  ].join("\n");
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
