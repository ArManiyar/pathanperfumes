import { useState } from "react";

/** Opening splash: the wordmark fades in, then the whole layer fades out to reveal the page. Plays on every load. */
export default function Intro() {
  const [done, setDone] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  if (done) return null;
  return (
    <div className="intro" aria-hidden="true" onAnimationEnd={(e) => e.animationName === "intro-in" && setDone(true)}>
      <span className="intro-mark">PATHAN PERFUMES</span>
    </div>
  );
}
