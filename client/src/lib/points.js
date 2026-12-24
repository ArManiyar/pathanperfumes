/** Loyalty points in words. The server does all the counting (server/src/repositories/pointsRepo.js); one point is always worth ₹1. */
export const pts = (n) => `${Number(n).toLocaleString("en-IN")} ${Math.abs(Number(n)) === 1 ? "point" : "points"}`;

/** The rules a customer should know, from the owner's settings: the same words in the account and in the terms. */
export const pointRules = ({ earn, share }) => [
  `You get ${pts(earn)} for every ₹100 you pay for perfumes. They arrive when your order is delivered.`,
  `Each point takes ₹1 off a later order. Points can pay for up to ${share}% of an order’s perfumes, after any coupon. Delivery and gift wrapping are paid as usual, and using points never costs you free delivery.`,
  "If an order is cancelled or returned, the points you used on it come back, and the points it brought are taken back.",
  "Your points don’t run out while you have an account. They can’t be exchanged for cash.",
];
