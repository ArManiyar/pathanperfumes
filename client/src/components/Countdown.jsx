import { useEffect, useState } from "react";

/** Whole seconds until `to`, counted every second; 0 once it has passed. */
export function useSecondsTo(to) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return Math.max(0, Math.floor((new Date(to) - now) / 1000));
}

/** Days, hours, minutes and seconds in four boxes, for the sale slide and the page shown before the store opens. `label` starts the spoken version ("Starts in"). */
export function Countdown({ left, label }) {
  const parts = [[Math.floor(left / 86400), "days"], [Math.floor(left / 3600) % 24, "hours"], [Math.floor(left / 60) % 60, "min"], [left % 60, "sec"]];
  const [d, h, m] = parts.map(([n]) => n);
  return (
    <div className="cd" role="timer" aria-label={`${label} ${d} days, ${h} hours and ${m} minutes`}>
      {parts.map(([n, l]) => <div key={l}><b>{String(n).padStart(2, "0")}</b><span>{l}</span></div>)}
    </div>
  );
}
