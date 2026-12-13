import { createElement as h, useEffect, useRef, useState } from "react";

/** Size choice, price, stock and "added" feedback for one perfume. Shared by the showcase and the shop. */
export function useBuy(p, onAdd) {
  const vs = p.variants || [];
  const [picked, setPicked] = useState(null);
  const [added, setAdded] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const v = vs.find((x) => x.id === picked) || vs.find((x) => x.stock > 0) || vs[0];
  const soldOut = vs.length > 0 && v.stock < 1;
  const add = () => {
    onAdd(p, v || null);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1600);
  };
  const sizes = vs.length < 2 ? null : h("div", { className: "sizes", role: "group", "aria-label": `Size for ${p.name}` },
    vs.map((x) => h("button", { key: x.id, type: "button", "aria-pressed": x.id === v.id, disabled: x.stock < 1, onClick: () => setPicked(x.id),
      ...(x.stock < 1 && { "aria-label": `${x.sizeMl} ml, sold out` }) }, `${x.sizeMl} ml`)));
  return { add, soldOut, sizes, price: v ? v.price : p.price, single: vs.length === 1 ? v.sizeMl : null, label: soldOut ? "Sold out" : added ? "Added to bag" : "Add to bag" };
}
