import { useEffect } from "react";

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * A modal's housekeeping: focus moves in (to [data-autofocus] or the close button), Tab stays inside, Escape closes,
 * the page behind stops scrolling, and focus goes back to whatever opened it.
 */
export function useDialog(ref, onClose) {
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const before = document.activeElement;
    const t = setTimeout(() => (el.querySelector("[data-autofocus]") || el.querySelector(".xbtn") || el.querySelector(FOCUSABLE))?.focus({ preventScroll: true }), 40);
    const onKey = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
      if (e.key !== "Tab") return;
      const list = [...el.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("locked");
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      if (!document.querySelector("[aria-modal='true']:not([hidden])") || document.querySelectorAll("[aria-modal='true']").length <= 1) document.body.classList.remove("locked");
      if (before && before.isConnected) before.focus?.({ preventScroll: true });
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
