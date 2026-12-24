import { useStore } from "../store/Store.jsx";
import { inr, WHATSAPP_NUMBER } from "../lib/catalog.js";
import { pointRules } from "../lib/points.js";

/**
 * Privacy policy, terms and the shipping & returns page. The words come from docs/legal/*.draft.md; the business details
 * and rules are the owner's, entered in Admin › Store design › Business & policies (settings.business).
 */
export const LEGAL_PAGES = { privacy: "Privacy policy", terms: "Terms of service", returns: "Shipping and returns" };

const dateOf = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "");
const days = (n) => `${n} ${n === 1 ? "day" : "days"}`;

export default function Legal({ page }) {
  const { settings } = useStore();
  const b = settings.business;
  const title = LEGAL_PAGES[page];
  if (!b || !settings.legalReady) {
    return (
      <section className="page legal"><div className="narrow">
        <h1 className="ph"><span className="it">Pathan Perfumes</span><span className="big2">{title}</span></h1>
        <p>This page is being prepared. For any question, message us on WhatsApp {WHATSAPP_NUMBER}.</p>
        <a className="ghost" href="#">Back to the store</a>
      </div></section>
    );
  }
  const ctx = { b, points: settings.points, c: settings.checkout?.standard || { fee: 99, freeOver: 999, days: "3–5 working days" } };
  const Body = page === "privacy" ? Privacy : page === "terms" ? Terms : Returns;
  return (
    <article className="page legal">
      <div className="legal-in">
        <h1 className="ph"><span className="it">Pathan Perfumes</span><span className="big2">{title}</span></h1>
        {b.updatedOn && <p className="legal-date">Last updated {dateOf(b.updatedOn)}</p>}
        <Body {...ctx} />
        <nav className="legal-more" aria-label="Policies">
          {Object.entries(LEGAL_PAGES).filter(([k]) => k !== page).map(([k, t]) => <a key={k} href={`#${k}`}>{t}</a>)}
        </nav>
      </div>
    </article>
  );
}

const phoneOf = (b) => b.phone || WHATSAPP_NUMBER;
const Contact = ({ b }) => (
  <ul>
    <li>Name: {b.legalName}</li>
    <li>Email: <a href={`mailto:${b.email}`}>{b.email}</a></li>
    <li>Phone and WhatsApp: {phoneOf(b)}</li>
    <li>Address: {b.address}</li>
  </ul>
);

function Privacy({ b, points }) {
  return (
    <>
      <p>This policy explains what personal information Pathan Perfumes collects on pathanperfumes.com, why we collect it, and the choices you have.</p>
      <p>"We" means {b.legalName}, {b.address}, which runs Pathan Perfumes.</p>

      <h2>What we collect</h2>
      <p><b>When you create an account:</b> your name, your email address or mobile number, and a password. We store your password only in scrambled (hashed) form, so we cannot read it.</p>
      <p><b>When you place an order:</b> your name, mobile number, delivery address, what you bought, any coupon you used, and your email address if your account has one. We also keep the order's status, delivery details and any notes about a cancellation or return.{points && " If you have loyalty points, we keep a record of the points each order brought or used."}</p>
      <p><b>When you pay online:</b> payments are handled by Razorpay. Your card, UPI or bank details go straight to Razorpay and are never seen or stored by us. Razorpay tells us whether the payment succeeded and gives us a payment reference.</p>
      <p><b>When you write a review:</b> your rating, what you wrote, and your first name and the initial of your last name, which are shown with the review.</p>
      <p><b>When you join our newsletter:</b> your email address and the date you joined.</p>
      <p><b>When you ask us to tell you that a perfume is back in stock:</b> your email address, and the perfume and size.</p>
      <p><b>When you contact us:</b> whatever you choose to tell us by phone, WhatsApp, Instagram, Facebook or email.</p>
      <p><b>When you visit the site:</b> your internet (IP) address, which our servers use to load the site and to block repeated or abusive requests.</p>
      <p><b>To see how the shop is used:</b> we count visits: which perfumes were opened, how far towards an order a visit got, whether it was on a phone or a computer, and the site or link that led here. This count does not hold your name, your account, your order or your IP address, so it does not tell us who you are.</p>

      <h2>How we use it</h2>
      <ul>
        <li>To create your account, confirm that your email or mobile number is yours, and sign you in.</li>
        <li>To take payment, and to confirm, pack, deliver and support your orders, including returns and refunds.</li>
        <li>To answer your questions.</li>
        <li>To see which perfumes people look at and where they stop, so we can improve the shop.</li>
        <li>To send news and offers, only if you joined the newsletter.</li>
        <li>To send you the one email you asked for when a perfume is back in stock.</li>
        <li>To keep the site secure and prevent misuse.</li>
        <li>To meet our legal duties, such as keeping sales records.</li>
      </ul>
      <p>We do not sell your personal information.</p>

      <h2>Who we share it with</h2>
      <p>We share only what each of these needs to do its job:</p>
      <ul>
        <li><b>Razorpay,</b> our payment company, when you pay online.</li>
        <li><b>Delivery companies:</b> your name, mobile number, address and, for cash on delivery, the amount to collect.</li>
        <li><b>Hosting companies</b> that run our website and database.</li>
        <li><b>Message providers</b> that send verification codes and order updates by email, WhatsApp or SMS.</li>
        <li><b>Authorities,</b> when the law requires it.</li>
      </ul>
      <p>If you contact us on WhatsApp, Instagram or Facebook, Meta's own privacy policy also applies. Some of these companies may store information outside India.</p>

      <h2>What is stored in your browser</h2>
      <p>When you sign in, the site sets a secure cookie that keeps you signed in for up to 30 days after your last visit. Your browser's storage keeps the contents of your bag and a few display choices, such as whether you closed an offer. While a tab is open it also holds a random number, so that one visit is counted once; it goes when you close the tab. We do not use advertising trackers or any other company's analytics. Signing out removes the sign-in cookie, and you can clear the rest in your browser settings.</p>

      <h2>How long we keep it</h2>
      <ul>
        <li><b>Account details{points ? " and points" : ""}:</b> until you delete your account.</li>
        <li><b>Orders:</b> for as long as tax and accounting rules require, so we can also handle returns. Order records, including your name, mobile number and address, are kept for this time even if you delete your account.</li>
        <li><b>Newsletter email:</b> until you ask us to remove it. Deleting your account does not remove you from the newsletter.</li>
        <li><b>Back in stock requests:</b> until we have emailed you, or for one year.</li>
        <li><b>Visit counts:</b> about 13 months.</li>
      </ul>

      <h2>Your choices and rights</h2>
      <ul>
        <li><b>Delete your account</b> yourself at any time from your account page.</li>
        <li><b>Leave the newsletter</b> at any time by contacting us.</li>
        <li><b>Ask us</b> for a copy of the information we hold about you, or to correct or erase it. We will tell you if the law requires us to keep something.</li>
        <li><b>Complain</b> to our grievance officer if you are unhappy with how we handled your information.</li>
      </ul>

      <h2>Children</h2>
      <p>You must be {b.minAge} or older to create an account or place an order.</p>

      <h2>Security</h2>
      <p>The site uses an encrypted connection, and passwords are stored only in hashed form. No system is completely secure, so please use a password you do not use anywhere else.</p>

      <h2>Grievance officer and contact</h2>
      <Contact b={b} />
      <p>We will acknowledge your complaint within 48 hours and resolve it within one month of receiving it.</p>

      <h2>Changes to this policy</h2>
      <p>If we change this policy, we will post the new version here and update the date at the top.</p>
    </>
  );
}

function Terms({ b, c, points }) {
  return (
    <>
      <h2>Who we are</h2>
      <p>Pathan Perfumes is run by {b.legalName}, {b.address}.</p>
      <ul>
        {b.gstin && <li>GSTIN: {b.gstin}</li>}
        <li>Email: <a href={`mailto:${b.email}`}>{b.email}</a></li>
        <li>Phone: {phoneOf(b)}</li>
      </ul>

      <h2>Your account</h2>
      <p>You need an account to place an order. Please give accurate details, keep your password private, and tell us if you think someone else has used your account. You must be {b.minAge} or older.</p>

      <h2>Products</h2>
      <p>We sell our own perfumes as well as perfumes, attars and oud from other brands. Other brands' names and trademarks belong to their owners.</p>
      <p>Photos and illustrations are a guide, and packaging may differ slightly. How a fragrance smells and how long it lasts vary from person to person.</p>
      <p>Fragrances can irritate some skin. Check the ingredients if you have allergies, test a small amount first, and stop using a product if you react to it. Many perfumes are flammable, so keep them away from heat and flames.</p>

      <h2>Prices and delivery charges</h2>
      <p>Prices are in Indian rupees. Delivery is free when your order comes to {inr(c.freeOver)} or more after any discount. Below that, delivery costs {inr(c.fee)}. The full amount, including delivery and any extras you choose, is shown before you place your order.</p>

      <h2>Placing an order</h2>
      <p>After you order, we may contact you by phone or WhatsApp to confirm it. We may cancel an order if we cannot reach you, an item is unavailable, we cannot deliver to your address, or a price was clearly wrong. We will tell you if this happens, and refund anything you paid.</p>
      <p>You can order up to 10 of each item at a time. Coupons have their own conditions, such as a minimum order or an expiry date, and only one can be used per order.</p>

      {points && <>
        <h2>Loyalty points</h2>
        <ul>{pointRules(points).map((r) => <li key={r}>{r}</li>)}</ul>
      </>}

      <h2>Payment</h2>
      <p>You can pay cash on delivery, or online by card, UPI, net banking or wallet through Razorpay where it is offered at checkout. For cash on delivery, please have the full amount ready when your parcel arrives. An online order is placed only once Razorpay confirms the payment; an unpaid online order is cancelled automatically.</p>

      <h2>Delivery, cancelling and returns</h2>
      <p>See our <a href="#returns">shipping and returns page</a>, which forms part of these terms.</p>

      <h2>Reviews</h2>
      <p>Customers who received an order can review what they bought. Reviews appear once we have checked them. We may decline reviews that are abusive, off-topic or contain personal information, but we do not remove reviews just because they are critical.</p>

      <h2>Using our website</h2>
      <p>Please do not misuse the site, try to break into it, or place false orders. The Pathan Perfumes name, text and images on this site belong to us or to the people who license them to us, and may not be copied without permission.</p>

      <h2>Our responsibility</h2>
      <p>We are responsible for supplying products that match their description. We are not responsible for delays or losses caused by events outside our reasonable control. We do not limit our responsibility where the law does not allow it.</p>

      <h2>Complaints</h2>
      <p>If something has gone wrong, contact our grievance officer:</p>
      <Contact b={b} />
      <p>We will acknowledge your complaint within 48 hours and resolve it within one month of receiving it.</p>

      <h2>Law</h2>
      <p>These terms are governed by the laws of India. Disputes will be handled by the courts where our registered office is, without affecting your right to use a consumer commission where you live.</p>

      <h2>Changes to these terms</h2>
      <p>We may update these terms. The version on this page when you place an order is the one that applies to that order.</p>
    </>
  );
}

function Returns({ b, c }) {
  const start = b.phone || b.email
    ? <>contact us on WhatsApp at <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer">{WHATSAPP_NUMBER}</a>, by phone at {phoneOf(b)} or by email at <a href={`mailto:${b.email}`}>{b.email}</a></>
    : <>contact us on WhatsApp</>;
  return (
    <>
      <h2>Delivery</h2>
      <p>We deliver within India{b.deliveryAreas ? ` to ${b.deliveryAreas}` : ""}. Orders usually arrive within {c.days} of being confirmed. Express delivery, where it is offered at checkout, is quicker and costs extra. We will tell you if there is a delay.</p>
      <p>Delivery is free when your order comes to {inr(c.freeOver)} or more after any discount. Below that, delivery costs {inr(c.fee)}. You can follow your order's progress in your account.</p>

      <h2>Cancelling an order</h2>
      <p>You can cancel free of charge at any time before your order is shipped. Contact us with your order number. If you paid online, we refund you in full.</p>

      <h2>Returns</h2>
      {b.returnDays > 0
        ? <p>You can return a product within {days(b.returnDays)} of delivery.</p>
        : <p>We do not accept returns of products that arrive as described. Damaged, faulty or wrong items are covered below.</p>}
      <ul>
        <li><b>How to start:</b> {start}, with your order number.</li>
        {b.returnCondition && <li><b>Condition:</b> {b.returnCondition}</li>}
        <li><b>Items that cannot be returned:</b> {b.nonReturnable || "None."}</li>
        {b.returnShipping && <li><b>Return delivery:</b> {b.returnShipping}</li>}
      </ul>

      <h2>Refunds</h2>
      <p>We refund you within {days(b.refundDays)} of receiving the return.</p>
      <ul>
        <li><b>Paid online:</b> to the same card, UPI account or bank account, through Razorpay. Your bank may take a few more days to show it.</li>
        <li><b>Cash on delivery:</b> by {b.refundMethod || "UPI or bank transfer"}.</li>
      </ul>

      <h2>Damaged, faulty or wrong items</h2>
      <p>If an item arrives damaged, faulty or is not what you ordered, contact us within {days(b.damageReportDays)} of delivery, with a photo if you can. We will replace it or refund you in full, including any delivery charges.</p>

      <p>Nothing on this page takes away the rights you have under Indian consumer law.</p>
    </>
  );
}
