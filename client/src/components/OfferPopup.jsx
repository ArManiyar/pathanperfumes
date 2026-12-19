import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { imgUrl } from "../lib/media.js";

const SEEN = "pp_offer_seen";
const seenVersion = () => { try { return localStorage.getItem(SEEN); } catch { return null; } };
const markSeen = (v) => { try { localStorage.setItem(SEEN, v); } catch { /* storage unavailable */ } };

/**
 * The owner's offer, in a copper card over the store. Its photo arrives the way the split picture changes perfume:
 * the two halves close in from opposite directions. Esc, the close button, "Maybe later" or a tap outside closes it.
 * open/onClose are controlled by the caller, so the admin panel can show the same card as a preview.
 */
export function OfferPopup({ popup, open, onClose }) {
  const ref = useRef(null);
  const [closing, setClosing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setClosing(false);
      if (d.showModal) d.showModal(); else d.setAttribute("open", "");
      d.querySelector(".offer-card")?.focus(); // the card, not the close button, so nothing looks pressed on arrival; Tab reaches every control
    }
  }, [open]);

  const close = () => {
    if (closing) return;
    const instant = window.getComputedStyle(ref.current).animationName === "none" || document.documentElement.dataset.motion === "off";
    if (instant) finish(); else setClosing(true);
  };
  const finish = () => {
    setClosing(false); setCopied(false);
    const d = ref.current;
    if (d?.open) { if (d.close) d.close(); else d.removeAttribute("open"); }
    onClose();
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(popup.code); setCopied(true); } catch { setCopied(false); }
  };

  if (!popup) return null;
  const link = popup.ctaLink || "#shop";
  const away = /^https?:/i.test(link) ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const pic = popup.image ? imgUrl(popup.image) : "";

  return (
    <dialog ref={ref} className={`offer${closing ? " is-closing" : ""}${pic ? "" : " offer--plain"}`} aria-labelledby="offer-title"
      onCancel={(e) => { e.preventDefault(); close(); }}
      onClick={(e) => e.target === e.currentTarget && close()}
      onAnimationEnd={(e) => e.target === e.currentTarget && closing && finish()}>
      {open && (
        <div className="offer-card" tabIndex={-1}>
          {pic && (
            <div className="offer-pic" aria-hidden="true">
              <div className="offer-half offer-half--l"><img src={pic} alt="" /></div>
              <div className="offer-half offer-half--r"><img src={pic} alt="" /></div>
            </div>
          )}
          <div className="offer-copy">
            <button type="button" className="offer-x" onClick={close} aria-label="Close offer"><Icon name="close" size={20} /></button>
            <h2 id="offer-title">{popup.lead && <small>{popup.lead}</small>}{popup.title}</h2>
            {popup.text && <p className="offer-text">{popup.text}</p>}
            {popup.code && (
              <div className="offer-code">
                <span>Use code <b>{popup.code}</b></span>
                <button type="button" onClick={copy} aria-live="polite">{copied ? "Copied" : "Copy code"}</button>
              </div>
            )}
            <div className="offer-actions">
              <a className="btn btn-light" href={link} {...away} onClick={close}>{popup.ctaLabel || "Shop now"}</a>
              <button type="button" className="offer-later" onClick={close}>Maybe later</button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

/**
 * Opens the popup once per visitor, after the owner's delay, and only once the shop has loaded.
 * It waits while the bag or the account dialog is open. Editing the popup's words gives it a new version, so it shows once again.
 */
export function OfferPopupGate({ popup, ready, blocked }) {
  const [open, setOpen] = useState(false);
  const busy = useRef(blocked);
  busy.current = blocked;

  useEffect(() => {
    if (!popup || !ready || seenVersion() === popup.version) return;
    let t;
    const attempt = () => { if (busy.current) t = setTimeout(attempt, 4000); else setOpen(true); };
    t = setTimeout(attempt, Math.max(0, popup.delay ?? 6) * 1000);
    return () => clearTimeout(t);
  }, [popup?.version, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!popup) return null;
  return <OfferPopup popup={popup} open={open} onClose={() => { markSeen(popup.version); setOpen(false); }} />;
}
