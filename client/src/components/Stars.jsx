import { useId } from "react";

const STAR = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z";
const one = (n) => (Math.round(n * 10) / 10).toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const ratingText = (r) => `${one(r.avg)} out of 5, from ${r.count} ${r.count === 1 ? "review" : "reviews"}`;
export const avgText = (avg) => one(avg);

/** Five stars filled to `value` (0–5), for reading. Screen readers get the number instead. */
export function Stars({ value, size = 16, label }) {
  const clip = useId();
  const pct = Math.max(0, Math.min(5, value)) / 5;
  return (
    <span className="stars" role="img" aria-label={label || `${one(value)} out of 5 stars`}>
      <svg width={size * 5} height={size} viewBox="0 0 120 24" aria-hidden="true">
        <defs><clipPath id={clip}><rect width={120 * pct} height="24" /></clipPath></defs>
        {[0, 1, 2, 3, 4].map((i) => <path key={`o${i}`} d={STAR} transform={`translate(${i * 24} 0)`} className="stars-off" />)}
        <g clipPath={`url(#${clip})`}>{[0, 1, 2, 3, 4].map((i) => <path key={`f${i}`} d={STAR} transform={`translate(${i * 24} 0)`} className="stars-on" />)}</g>
      </svg>
    </span>
  );
}

const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];
/** Picking 1–5 stars: a radio group, so arrow keys work and each choice is announced. */
export function StarInput({ value, onChange, name }) {
  return (
    <fieldset className="star-in">
      <legend className="sr-only">Your rating</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= value ? "on" : undefined}>
          <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
          <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} /></svg>
          <span className="sr-only">{n} {n === 1 ? "star" : "stars"}, {WORDS[n]}</span>
        </label>
      ))}
      <span className="star-word" aria-hidden="true">{WORDS[value] || "Tap a star"}</span>
    </fieldset>
  );
}
