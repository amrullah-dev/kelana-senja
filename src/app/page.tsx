import { Backdrop } from "@/components/Backdrop";
import { BookingForm } from "@/components/BookingForm";
import { company, facilities, routes } from "@/content/travel";
import { formatPrice } from "@/lib/booking";

export default function Home() {
  return (
    <>
      <Backdrop />
      <header className="topbar">
        <a href="#berangkat" className="brand">
          {company.name}
        </a>
        <nav aria-label="Navigasi utama">
          <a href="#rute">Rute</a>
          <a href="#fasilitas">Fasilitas</a>
          <a href="#pesan" className="button button-small">
            Pesan
          </a>
        </nav>
      </header>

      <main>
        <section id="berangkat" data-stop="0" className="hero">
          <h1>{company.headline}</h1>
          <p className="lead">{company.intro}</p>
          <a className="button" href="#pesan">
            Pesan kursi
          </a>
        </section>

        <section id="rute" data-stop="0.333">
          <div className="panel">
            <h2>Rute dan jadwal</h2>
            <ul className="routes">
              {routes.map((route) => (
                <li key={route.id}>
                  <h3>
                    {route.from} ke {route.to}
                  </h3>
                  <p className="price">{formatPrice(route.price)}</p>
                  <p>
                    Jam {route.departures.join(", ")}. Sekitar {route.duration}.
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="fasilitas" data-stop="0.667">
          <div className="panel">
            <h2>Di dalam bus</h2>
            <dl className="facilities">
              {facilities.map((facility) => (
                <div key={facility.name}>
                  <dt>{facility.name}</dt>
                  <dd>{facility.detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="pesan" data-stop="1">
          <h2 className="booking-title">Pesan kursi</h2>
          <BookingForm />
          <p className="address">{company.address}</p>
        </section>
      </main>
    </>
  );
}
