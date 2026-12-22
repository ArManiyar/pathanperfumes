import "./Maintenance.css";
import { Mark, UrduName } from "./components/Logo.jsx";

export default function Maintenance() {
  return (
    <main className="maint">
      <div className="maint-in">
        <Mark className="maint-mark" />
        <UrduName className="maint-urdu" />
        <p className="maint-eye">Pathan Perfumes</p>
        <h1>Something beyond ordinary is on its way</h1>
        <p className="maint-line">We are working on the store and will be back soon.</p>
      </div>
    </main>
  );
}
