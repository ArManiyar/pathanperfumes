import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons.jsx";
import { Picture } from "./Bottle.jsx";
import { useStore, useQuote } from "../store/Store.jsx";
import { useDialog } from "./useDialog.js";
import EmptyHelp from "./EmptyHelp.jsx";
import { inr, kindOf, panelOf } from "../lib/catalog.js";
import { pts } from "../lib/points.js";

export default function BagDialog() {
  const { bagOpen, closeBag } = useStore();
  if (!bagOpen) return null;
  return <Bag onClose={closeBag} />;
}

/** The bag: what is in it, gift wrapping when the owner offers it, the server's subtotal, and the way to checkout. */
function Bag({ onClose }) {
  const { cart, count, setQty, restoreLine, extras, setExtras, settings, demo, leaveBag, finderPick } = useStore();
  // A line just removed stays as a short "removed · Undo" row, so a slip of the thumb on − or Remove costs nothing.
  const [gone, setGone] = useState(null);
  const drop = (i) => { setGone({ item: i, at: cart.findIndex((x) => x.key === i.key) }); setQty(i.key, 0); };
  useEffect(() => { if (!gone) return undefined; const t = setTimeout(() => setGone(null), 8000); return () => clearTimeout(t); }, [gone]);
  const undo = () => { restoreLine(gone.item, gone.at); setGone(null); };
  const goneRow = gone && (
    <p className="bag-gone" role="status"><span>{gone.item.name} removed.</span> <button type="button" className="linkbtn" onClick={undo}>Undo</button></p>
  );
  const ref = useRef(null);
  useDialog(ref, onClose);
  const gift = settings.checkout?.giftWrap;
  const { quote, error } = useQuote({ cart, coupon: "", extras: { ...extras, delivery: "standard" }, enabled: !demo });
  const subtotal = quote ? quote.subtotal : cart.reduce((s, i) => s + i.price * i.qty, 0);
  const std = settings.checkout?.standard || {};
  const toFree = std.freeOver ? std.freeOver - subtotal : 0;
  const go = () => leaveBag("#checkout");

  return (
    <>
      <button type="button" className="scrim" aria-label="Close bag" tabIndex={-1} onClick={onClose} />
      <section id="bag" ref={ref} role="dialog" aria-modal="true" aria-labelledby="bag-h">
        <div className="bag-head">
          <h2 id="bag-h">Your bag{count > 0 && <span className="cnt"> · {count} {count === 1 ? "item" : "items"}</span>}</h2>
          <button type="button" className="xbtn" onClick={onClose} aria-label="Close bag"><Icon name="close" /></button>
        </div>
        {!cart.length ? (
          <div className="bag-empty">
            {goneRow}
            <p>Your bag is empty.</p>
            <a className="cbtn" href="#shop" onClick={(e) => { e.preventDefault(); leaveBag("#shop"); }}>See all perfumes</a>
            <EmptyHelp onPick={finderPick} />
          </div>
        ) : (
          <>
            {goneRow}
            <ul className="bag-list">
              {cart.map((i) => {
                const max = Math.min(i.stock ?? 10, 10);
                return (
                  <li key={i.key}>
                    <button type="button" className="bthumb bopen" data-panel={panelOf(i)} onClick={() => finderPick(i.productId, i.sizeMl)} tabIndex={-1} aria-hidden="true"><Picture p={i} /></button>
                    <div className="binfo">
                      <button type="button" className="bname" onClick={() => finderPick(i.productId, i.sizeMl)} aria-label={`${i.name}, ${i.sizeMl} ml: see this perfume`}>{i.name}</button>
                      <span className="bsub">{[i.sizeMl && `${i.sizeMl} ml`, kindOf(i)].filter(Boolean).join(" · ")}{i.qty > 1 && ` · ${inr(i.price)} each`}</span>
                      <div className="brow">
                        <div className="qty qty--s" role="group" aria-label={`Quantity of ${i.name}`}>
                          <button type="button" onClick={() => (i.qty === 1 ? drop(i) : setQty(i.key, i.qty - 1))} aria-label={i.qty === 1 ? `Remove ${i.name}` : `Fewer ${i.name}`}><Icon name="minus" size={16} /></button>
                          <span aria-live="polite">{i.qty}</span>
                          <button type="button" onClick={() => setQty(i.key, i.qty + 1)} disabled={i.qty >= max} aria-label={`More ${i.name}`}><Icon name="plus" size={16} /></button>
                        </div>
                        <button type="button" className="linkbtn" onClick={() => drop(i)}>Remove</button>
                      </div>
                    </div>
                    <b className="bprice">{inr(i.price * i.qty)}</b>
                  </li>
                );
              })}
            </ul>
            {gift && (
              <div className={`giftrow${extras.giftWrap ? " on" : ""}`}>
                <label className="gift-toggle">
                  <input type="checkbox" checked={extras.giftWrap} onChange={(e) => setExtras((x) => ({ ...x, giftWrap: e.target.checked }))} />
                  <span className="gico"><Icon name="gift" size={20} /></span>
                  <span><b>Gift wrap it</b><small>Wrapped by hand, with a card in your words. {inr(gift.price)}</small></span>
                  <span className="sw" aria-hidden="true" />
                </label>
                {extras.giftWrap && (
                  <label className="gift-note">
                    <span className="sr">Message on the card (optional)</span>
                    <textarea rows={2} maxLength={200} placeholder="Message on the card (optional)" value={extras.giftNote}
                      onChange={(e) => setExtras((x) => ({ ...x, giftNote: e.target.value }))} />
                  </label>
                )}
              </div>
            )}
            {error && <p className="err" role="alert">{error}</p>}
            {demo && <p className="err" role="alert">The store is offline right now, so these items cannot be ordered yet. Please try again shortly.</p>}
            <div className="bag-foot">
              <div className="bag-sum">
                <span>Subtotal</span><b>{inr(subtotal + (extras.giftWrap && gift ? gift.price : 0))}</b>
              </div>
              <p className="bag-note">
                {toFree > 0 ? <>Add <b>{inr(toFree)}</b> more for free delivery. </> : std.freeOver ? "Delivery is free. " : ""}
                {extras.giftWrap && gift ? `Includes gift wrapping. ` : ""}
                Pay cash on delivery{quote?.paymentMethods?.includes("online") ? " or online" : ""}. Coupons and delivery options at checkout.
                {quote?.points?.earn > 0 && ` This order brings you ${pts(quote.points.earn)}, worth ${inr(quote.points.earn)} off a later one.`}
              </p>
              <button type="button" className="goldbuy goldbuy--wide" onClick={go} disabled={demo || Boolean(error)}>Checkout <Icon name="arrow" size={18} /></button>
              <button type="button" className="linkbtn more" onClick={onClose}>Continue shopping</button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
