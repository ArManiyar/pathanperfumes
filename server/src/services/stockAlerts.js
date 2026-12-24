import * as alerts from "../repositories/stockAlertRepo.js";
import { sendMail } from "./notify.js";
import { emailContext, photoUrl } from "./emailContext.js";
import { backInStockEmail } from "./emailTemplates.js";

/**
 * "Email me when it is back". Stock returns in many ways (the owner's edits, a cancelled order, a payment that never came), so rather
 * than hooking into each one, the 5-minute sweep in index.js looks for alerts whose size can be bought again.
 */

const PER_SWEEP = 50; // a popular perfume's queue goes out over a few sweeps, within what a mailbox may send
const TRIES = 5;      // for an address the mail server refuses

export async function sendStockAlerts() {
  await alerts.forgetOld();
  const due = await alerts.due(PER_SWEEP);
  if (!due.length) return;
  const ctx = await emailContext();
  for (const a of due) {
    if (!(await alerts.claim(a.id))) continue;
    try {
      await sendMail({ to: a.email, ...backInStockEmail({ name: a.name, brand: a.brand, slug: a.slug, sizeMl: a.size_ml, price: a.price, photo: photoUrl(a.image), ctx }) });
    } catch (e) {
      const refused = e.code === "EENVELOPE"; // this address, not the mail server as a whole
      if (refused && a.attempts + 1 >= TRIES) await alerts.remove(a.id);
      else await alerts.release(a.id);
      console.error("Back in stock email failed:", e.message);
      if (refused) continue;
      return; // the next would most likely fail too; the next sweep tries again
    }
    await alerts.remove(a.id);
  }
}
