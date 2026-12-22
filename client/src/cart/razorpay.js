// Loads Razorpay Checkout on demand and wraps it in a promise.
const SRC = "https://checkout.razorpay.com/v1/checkout.js";
let loading;

function load() {
  if (window.Razorpay) return Promise.resolve();
  loading ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; s.remove(); reject(new Error("Could not load the payment window. Check your connection and try again.")); };
    document.head.appendChild(s);
  });
  return loading;
}

// The shopper's choice at checkout opens Razorpay on that method only; "other" shows every method Razorpay offers.
const ONLY = {
  upi: { name: "Pay by UPI", instruments: [{ method: "upi" }] },
  card: { name: "Pay by card", instruments: [{ method: "card" }] },
};
const displayFor = (method) => ONLY[method]
  ? { display: { blocks: { only: ONLY[method] }, sequence: ["block.only"], preferences: { show_default_blocks: false } } }
  : undefined;

/**
 * Opens the payment window. Resolves { paid: true, response } when Razorpay reports success,
 * or { paid: false, error } when the customer closes it (error holds the last failure, if any).
 */
export async function openCheckout({ keyId, orderId, amount, currency, orderNo, prefill, method }) {
  await load();
  return new Promise((resolve) => {
    let lastError = "";
    const rzp = new window.Razorpay({
      key: keyId,
      order_id: orderId,
      amount,
      currency,
      name: "Pathan Perfumes",
      description: `Order ${orderNo}`,
      prefill,
      notes: { order_no: orderNo },
      theme: { color: "#9A5428" },
      config: displayFor(method),
      handler: (response) => resolve({ paid: true, response }),
      modal: { ondismiss: () => resolve({ paid: false, error: lastError }), confirm_close: true },
    });
    rzp.on("payment.failed", (r) => { lastError = r?.error?.description || "The payment failed."; });
    rzp.open();
  });
}
