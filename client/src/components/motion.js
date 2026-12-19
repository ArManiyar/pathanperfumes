import { useEffect, useRef } from "react";
import { motionLevel } from "../lib/storeSettings.js";

/**
 * Pieces marked data-reveal rise into place the first time they scroll into view.
 * Anything already on screen is shown at once. Without IntersectionObserver, or with motion off, nothing is hidden.
 * Prices and Add to bag are never marked, so they are never hidden or moved.
 */
export function useReveal(key) {
  useEffect(() => {
    const root = document.documentElement;
    if (!("IntersectionObserver" in window) || motionLevel() === "off") { root.classList.remove("rv"); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-seen");
      io.unobserve(e.target);
    }), { rootMargin: "0px 0px -6% 0px" });
    const fold = window.innerHeight * 0.94;
    document.querySelectorAll("[data-reveal]:not(.is-seen)").forEach((el) => {
      if (el.getBoundingClientRect().top < fold) el.classList.add("is-seen");
      else io.observe(el);
    });
    root.classList.add("rv");
    return () => io.disconnect();
  }, [key]);
}

/**
 * The picture of a product card leans toward the mouse, as if the bottle were picked up to look at.
 * Mouse only; skipped unless the owner chose full motion with hover effects and the visitor's device allows motion.
 */
export function useTilt() {
  const ref = useRef(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const on = () => motionLevel() === "full" && document.documentElement.dataset.hover !== "off";
  const onPointerMove = (e) => {
    if (e.pointerType !== "mouse" || !on() || !ref.current) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = ref.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, ((clientX - r.left) / r.width) * 2 - 1));
      const y = Math.max(-1, Math.min(1, ((clientY - r.top) / r.height) * 2 - 1));
      el.style.setProperty("--tx", `${(x * 7).toFixed(2)}deg`);
      el.style.setProperty("--ty", `${(-y * 6).toFixed(2)}deg`);
    });
  };
  const onPointerLeave = () => {
    cancelAnimationFrame(frame.current);
    ref.current?.style.removeProperty("--tx");
    ref.current?.style.removeProperty("--ty");
  };
  return { ref, handlers: { onPointerMove, onPointerLeave } };
}
