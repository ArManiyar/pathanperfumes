import { useEffect, useLayoutEffect, useRef } from "react";
import { Icon } from "./Icons.jsx";
import { useStore } from "../store/Store.jsx";
import { askUrl, hasNotes, kindOf } from "../lib/catalog.js";
import { goToPage, perfumePath, plainClick } from "../lib/address.js";
import { BackInStock, BuyBar, Pick, RatingLink, Reviews, Stage, TIERS, useBuying } from "./PerfumeParts.jsx";
import { useDialog } from "./useDialog.js";
import { growFrom, shrinkBack } from "../lib/motion.js";

/**
 * A perfume up close, in a window over the shop so the shelf keeps its place. The same perfume has a page of its own (pages/Perfume),
 * which its address opens. Size, quantity, price and Add to bag sit at the foot, always visible.
 */
export default function ProductDialog() {
  const { productId, byId, closeProduct, routeSize } = useStore();
  const p = productId && byId(productId);
  if (!p) return null;
  return <Sheet key={p.id} p={p} onClose={closeProduct} size={routeSize} />;
}

function Sheet({ p, onClose, size }) {
  const { demo, closeProduct } = useStore();
  const ref = useRef(null);
  useDialog(ref, onClose);
  // Its picture comes out of the card that was pressed, and goes back there.
  useLayoutEffect(() => { const el = ref.current, since = Date.now(); growFrom(el); return () => { if (Date.now() - since > 150) shrinkBack(el, p.id); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const buy = useBuying(p, size);
  const { v } = buy;
  useEffect(() => {
    const before = document.title;
    document.title = `${p.name}${p.brand ? ` by ${p.brand}` : ""} · Pathan Perfumes`;
    return () => { document.title = before; };
  }, [p.name, p.brand]);
  const text = p.description && p.description.toLowerCase() !== p.name.toLowerCase() ? p.description : "";
  const page = !demo && p.slug ? perfumePath(p, v && p.variants.length > 1 ? v.sizeMl : null) : "";

  return (
    <>
      <button type="button" className="scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <section id="pd" ref={ref} role="dialog" aria-modal="true" aria-labelledby="pd-name">
        <Stage p={p} />
        <div className="pdd">
          <div className="pdd-top"><span className="kicker">{kindOf(p)}{p.brand && ` · ${p.brand}`}</span>
            <span className="pdd-acts">
              {!demo && p.slug && <button type="button" className="xbtn" id="pd-share" onClick={buy.onShare} aria-label={`Share ${p.name}`} title="Share"><Icon name="share" /></button>}
              <button type="button" className="xbtn" id="pd-close" onClick={onClose} aria-label="Close" data-autofocus><Icon name="close" /></button>
            </span></div>
          <h2 id="pd-name">{p.name}</h2>
          {text && <p>{text}</p>}
          <RatingLink p={p} />
          <span className={`pdst${buy.out ? " is-out" : ""}`}>{buy.stockLine}</span>
          {!hasNotes(p) && !text && (
            <p className="pd-thin">We haven&rsquo;t written up how {p.name} smells yet.{" "}
              <a href={askUrl(`Hello Pathan Perfumes, how does ${p.name}${p.brand ? ` by ${p.brand}` : ""} smell?`)} target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a> and we&rsquo;ll tell you.</p>
          )}
          {hasNotes(p) && (
            <div className="pyr-wrap"><h3 className="pyr-h">What it smells of</h3>
              <span className="pyr-hint">Top is the first few minutes, heart the next hours, base what stays on skin.</span>
              {TIERS.filter((t) => p.notes[t].length).map((t) => <div className="pyr" key={t}><span>{t}</span><span>{p.notes[t].join(", ")}</span></div>)}
            </div>
          )}
          <Pick p={p} buy={buy} />
          <BackInStock p={p} buy={buy} />
          <BuyBar buy={buy} />
          <div className="pd-more">
            {(hasNotes(p) || text) && (
              <a className="pd-ask" href={askUrl(`Hello Pathan Perfumes, I'd like to know more about ${p.name}${v ? ` (${v.sizeMl} ml)` : ""}.`)} target="_blank" rel="noopener noreferrer">
                <Icon name="whatsapp" size={18} />Ask us about this perfume on WhatsApp</a>
            )}
            {page && (
              <a className="pd-ask" href={page} onClick={(e) => { if (!plainClick(e)) return; e.preventDefault(); closeProduct({ stay: true }); goToPage(page); }}>
                <Icon name="arrow" size={18} />See delivery, returns and similar perfumes</a>
            )}
          </div>
          {p.rating && <Reviews p={p} />}
        </div>
      </section>
    </>
  );
}
