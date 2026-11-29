
import "./Maintenance.css";

export default function Maintenance() {
  return (
    <main className="maintenance">
      <div className="maintenance-grain" />
      <div className="maintenance-glow" />

      <div className="maintenance-content">

        <div className="maintenance-logo">
          <span className="logo-symbol">P</span>
          <span className="logo-name">PATHAN</span>
          <span className="logo-subtitle">PERFUMES</span>
        </div>

        <div className="maintenance-divider">
          <span />
          ✦
          <span />
        </div>

        <p className="eyebrow">A NEW SIGNATURE IS TAKING SHAPE</p>

        <h1>
          Beyond <br />
          <em>Ordinary.</em>
        </h1>

        <p className="maintenance-description">
          Something extraordinary is being crafted.
          A world of timeless fragrances, distinctive
          character and unforgettable impressions.
        </p>

        <div className="launch-status">
          <span className="status-dot" />
          SOMETHING SPECIAL IS ON ITS WAY
        </div>

        <div className="maintenance-footer">
          <span>CRAFTED WITH CHARACTER</span>
          <span>PATHAN PERFUMES © 2026</span>
        </div>

      </div>
    </main>
  );
}
