"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { company, routes } from "@/content/travel";
import {
  bookingLink,
  formatPrice,
  MAX_SEATS,
  toDateValue,
  validateBooking,
  type BookingErrors,
  type BookingInput,
} from "@/lib/booking";

const firstRoute = routes[0];

const EMPTY: BookingInput = {
  routeId: firstRoute?.id ?? "",
  time: firstRoute?.departures[0] ?? "",
  date: "",
  seats: 1,
  name: "",
};

interface FieldProps {
  id: keyof BookingInput;
  label: string;
  error: string | undefined;
  children: ReactNode;
}

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export function BookingForm() {
  const [input, setInput] = useState<BookingInput>(EMPTY);
  const [errors, setErrors] = useState<BookingErrors>({});
  const [notice, setNotice] = useState("");
  // The page is prerendered, so today's date is only known in the browser.
  const [today, setToday] = useState("");
  useEffect(() => setToday(toDateValue(new Date())), []);

  const route = routes.find((r) => r.id === input.routeId);
  const set = (change: Partial<BookingInput>) => setInput((current) => ({ ...current, ...change }));
  const describe = (id: keyof BookingInput) => ({
    id,
    name: id,
    "aria-invalid": errors[id] !== undefined,
    "aria-describedby": errors[id] ? `${id}-error` : undefined,
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateBooking(input, routes, toDateValue(new Date()));
    setErrors(found);
    setNotice("");
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus();
      return;
    }
    if (!route) return;
    if (!company.whatsapp) {
      setNotice("Nomor WhatsApp travel belum diatur, jadi pesanan belum bisa dikirim.");
      return;
    }
    window.open(bookingLink(input, route, company.whatsapp), "_blank", "noopener,noreferrer");
  };

  return (
    <form className="ticket" onSubmit={submit} noValidate>
      <Field id="routeId" label="Rute" error={errors.routeId}>
        <select
          {...describe("routeId")}
          value={input.routeId}
          onChange={(e) => {
            const next = routes.find((r) => r.id === e.target.value);
            set({ routeId: e.target.value, time: next?.departures[0] ?? "" });
          }}
        >
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.from} ke {r.to}
            </option>
          ))}
        </select>
      </Field>
      <div className="field-row">
        <Field id="date" label="Tanggal" error={errors.date}>
          <input {...describe("date")} type="date" min={today} value={input.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field id="time" label="Jam" error={errors.time}>
          <select {...describe("time")} value={input.time} onChange={(e) => set({ time: e.target.value })}>
            {route?.departures.map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </Field>
        <Field id="seats" label="Kursi" error={errors.seats}>
          <input
            {...describe("seats")}
            type="number"
            min={1}
            max={MAX_SEATS}
            value={input.seats || ""}
            onChange={(e) => set({ seats: Number(e.target.value) })}
          />
        </Field>
      </div>
      <Field id="name" label="Nama pemesan" error={errors.name}>
        <input {...describe("name")} type="text" autoComplete="name" value={input.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <div className="ticket-stub">
        <p>
          Perkiraan total <strong>{route ? formatPrice(route.price * Math.max(0, input.seats)) : "-"}</strong>
        </p>
        <button type="submit" className="button">
          Pesan lewat WhatsApp
        </button>
      </div>
      <p className="notice" role="status">
        {notice}
      </p>
    </form>
  );
}
