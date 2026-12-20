import { createContext, useContext } from "react";

/** The bag line a perfume and size land in. v is null only for the offline demo products. */
export const bagKey = (p, v) => (v ? v.id : `demo:${p.id}`);
/** How many of one size the bag may hold: the stock, and never more than 10. */
export const bagCap = (v) => Math.min(v ? v.stock : 10, 10);

/** Lets a product card see how many of a size are in the bag, and change that count in place. */
export const BagContext = createContext({ qtyOf: () => 0, setQty: () => {} });
export const useBag = () => useContext(BagContext);
