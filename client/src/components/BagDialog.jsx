import { useRef } from "react";
import { Icon } from "./Icons.jsx";
import { Picture } from "./Bottle.jsx";
import { useStore, useQuote } from "../store/Store.jsx";
import { useDialog } from "./useDialog.js";
import { inr, kindOf } from "../lib/catalog.js";

export default function BagDialog() {
  const { bagOpen, closeBag } = useStore();
  if (!bagOpen) return null;
  return <Bag onClose={closeBag} />;
}

/** The bag: what is in it, gift wrapping when the owner offers it, the server's subtotal, and the way to checkout. */
function Bag({ onClose }) {
  const { cart, count, setQty, extras, setExtras, settings, demo } = useStore();
  const ref = useRef(null);
  useDialog(ref, onClose);
  const gift = settings.checkout?.giftWrap;
  const { quote, error } = useQuote({ cart, coupon: "", extras: { ...extras, delivery: "standard" }, enabled: !demo });
  const subtotal = quote ? quote.subtotal : cart.reduce((s, i) => s + i.price * i.qty, 0);
  const std = settings.checkout?.standard || {};
  const toFree = std.freeOver ? std.freeOver - subtotal : 0;
  const go = () => { onClose(); window.location.hash = "checkout"; };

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
            <p>Your bag is empty.</p>
            <a className="cbtn" href="#shop" onClick={onClose}>See all perfumes</a>
          </div>
        ) : (
          <>
            <ul className="bag-list">
              {cart.map((i) => {
                const max = Math.min(i.stock ?? 10, 10);
                return (
                  <li key={i.key}>
                    <span className="bthumb" data-panel={i.category === "attar" ? "clay" : "stone"}><Picture p={i} /></span>
                    <div className="binfo">
                      <b>{i.name}</b>
                      <span className="bsub">{[i.sizeMl && `${i.sizeMl} ml`, kindOf(i)].filter(Boolean).join(" · ")}{i.qty > 1 && ` · ${inr(i.price)} each`}</span>
                      <div className="brow">
                        <div className="qty qty--s" role="group" aria-label={`Quantity of ${i.name}`}>
                          <button type="button" onClick={() => setQty(i.key, i.qty - 1)} aria-label={i.qty === 1 ? `Remove ${i.name}` : `Fewer ${i.name}`}><Icon name="minus" size={16} /></button>
                          <span aria-live="polite">{i.qty}</span>
                          <button type="button" onClick={() => setQty(i.key, i.qty + 1)} disabled={i.qty >= max} aria-label={`More ${i.name}`}><Icon name="plus" size={16} /></button>
                        </div>
                        <button type="button" className="linkbtn" onClick={() => setQty(i.key, 0)}>Remove</button>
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
                {extras.giftWrap && gift ? `Includes gift wrapping. ` : ""}Delivery and coupons at checkout.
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
