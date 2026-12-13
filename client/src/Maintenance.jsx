import "./Maintenance.css";
import { Logo } from "./components/Logo.jsx";

export default function Maintenance() {
  return (
    <main className="maintenance">
      <picture className="room-bg">
        <source media="(max-width: 760px)" srcSet="/art/room-tall.webp" />
        <img src="/art/room.webp" alt="" />
      </picture>
      <div className="wrap maintenance-inner">
        <Logo />
        <div>
          <h1><small>Something</small>beyond ordinary is on its way</h1>
          <p>We are working on the store and will be back soon.</p>
        </div>
      </div>
    </main>
  );
}
