import { createElement as h, useState } from "react";
import { Icon } from "./Icons.jsx";
import { bagCap, bagKey, useBag } from "../cart/BagContext.js";

/**
 * Size choice, price, stock and the bag control for one perfume. Shared by the showcase and the shop.
 * `control(className)` is "Add to bag" until the chosen size is in the bag, then a − count + stepper in its place.
 */
export function useBuy(p, onAdd) {
  const bag = useBag();
  const vs = p.variants || [];
  const [picked, setPicked] = useState(null);
  const v = vs.find((x) => x.id === picked) || vs.find((x) => x.stock > 0) || vs[0];
  const soldOut = vs.length > 0 && v.stock < 1;
  const key = bagKey(p, v);
  const inBag = soldOut ? 0 : bag.qtyOf(key);
  const cap = bagCap(v);
  const add = () => onAdd(p, v || null);
  const size = v && vs.length > 1 ? `, ${v.sizeMl} ml` : "";

  const sizes = vs.length < 2 ? null : h("div", { className: "sizes", role: "group", "aria-label": `Size for ${p.name}` },
    vs.map((x) => h("button", { key: x.id, type: "button", "aria-pressed": x.id === v.id, disabled: x.stock < 1, onClick: () => setPicked(x.id),
      ...(x.stock < 1 && { "aria-label": `${x.sizeMl} ml, sold out` }) }, `${x.sizeMl} ml`)));

  const control = (className) => {
    if (!inBag) {
      const label = soldOut ? "Sold out" : "Add to bag";
      return h("button", { type: "button", className: `btn ${className}`, onClick: add, disabled: soldOut, "aria-label": `${label}: ${p.name}${size}` }, label);
    }
    return h("div", { className: `btn ${className} qty-step`, role: "group", "aria-label": `${p.name}${size} in your bag` },
      h("button", { type: "button", onClick: () => bag.setQty(key, inBag - 1), "aria-label": inBag === 1 ? `Remove ${p.name}${size} from bag` : `One fewer ${p.name}${size}` },
        h(Icon, { name: "minus", size: 18 })),
      h("output", { "aria-live": "polite" }, inBag, h("span", null, " in bag")),
      h("button", { type: "button", onClick: add, disabled: inBag >= cap, "aria-label": `One more ${p.name}${size}` },
        h(Icon, { name: "plus", size: 18 })));
  };

  return { control, soldOut, sizes, price: v ? v.price : p.price, single: vs.length === 1 ? v.sizeMl : null };
}
