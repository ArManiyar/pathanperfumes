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

/**
 * Opens the payment window. Resolves { paid: true, response } when Razorpay reports success,
 * or { paid: false, error } when the customer closes it (error holds the last failure, if any).
 */
export async function openCheckout({ keyId, orderId, amount, currency, orderNo, prefill }) {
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
      theme: { color: "#7c4b35" },
      handler: (response) => resolve({ paid: true, response }),
      modal: { ondismiss: () => resolve({ paid: false, error: lastError }), confirm_close: true },
    });
    rzp.on("payment.failed", (r) => { lastError = r?.error?.description || "The payment failed."; });
    rzp.open();
  });
}
