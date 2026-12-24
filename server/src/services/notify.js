import { HttpError } from "../utils/errors.js";
import { emailContext } from "./emailContext.js";
import { deleteCodeEmail, resetCodeEmail, welcomeEmail } from "./emailTemplates.js";

/**
 * Sends a one-time code by email (SMTP), or to a phone by WhatsApp (Meta Cloud API) with SMS as a backup. Configure in .env.
 * In development, with nothing configured, the code is printed in the server terminal instead.
 */

const isProd = () => process.env.NODE_ENV === "production";

const TEXT = {
  delete: (code, ttl) => `Your Pathan Perfumes code to confirm deleting your account is ${code}. It expires in ${ttl} minutes. If you did not ask for this, do not share the code and change your password.`,
  reset: (code, ttl) => `Your Pathan Perfumes password reset code is ${code}. It expires in ${ttl} minutes. If you did not ask for this, ignore this message and do not share the code.`,
  register: (code, ttl) => `Your Pathan Perfumes verification code is ${code}. It expires in ${ttl} minutes. Do not share it with anyone.`,
};
const text = ({ code, purpose, ttlMinutes }) => (TEXT[purpose] || TEXT.register)(code, ttlMinutes);

const notConfigured = (what) =>
  new HttpError(503, `${what} is not set up on this server yet`, "DELIVERY_NOT_CONFIGURED");

function devLog(channel, destination, message) {
  console.log(`\n[DEV ${channel.toUpperCase()}] to ${destination}\n  ${message}\n`);
}

// ---------- Email (SMTP, e.g. your Hostinger mailbox) ----------
let transporter;

/** Whether an email can be sent at all (SMTP, or the terminal in development). */
export const emailWorks = () => Boolean(process.env.SMTP_HOST) || !isProd();

/** Send one email. Without SMTP_HOST it is printed in the terminal in development, and refused in production. */
export async function sendMail({ to, replyTo, subject, text: body, html, attachments }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM } = process.env;
  if (!SMTP_HOST) {
    if (isProd()) throw notConfigured("Email sending");
    return devLog("email", to, `${subject}\n  ${body.replace(/\n/g, "\n  ")}`);
  }
  if (!transporter) {
    const { default: nodemailer } = await import("nodemailer");
    const port = Number(SMTP_PORT) || 465;
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465, // 465 = TLS from the start; 587 = STARTTLS
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
      connectionTimeout: 10_000,
    });
  }
  await transporter.sendMail({ from: MAIL_FROM || SMTP_USER, to, replyTo, subject, text: body, html, attachments });
}

async function sendEmail({ destination, name, code, purpose, ttlMinutes }) {
  const template = { delete: deleteCodeEmail, reset: resetCodeEmail }[purpose] || welcomeEmail;
  await sendMail({ to: destination, ...template({ name, code, ttlMinutes, ctx: await emailContext() }) });
}

// ---------- SMS ----------
async function postWithTimeout(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(10_000) });
  const body = await res.text();
  if (!res.ok) throw new Error(`SMS provider answered ${res.status}: ${body.slice(0, 200)}`);
  return body;
}

async function sendSms({ destination, code, purpose, ttlMinutes }) {
  const provider = (process.env.SMS_PROVIDER || "console").toLowerCase();
  const message = text({ code, purpose, ttlMinutes });

  if (provider === "console") {
    if (isProd()) throw notConfigured("SMS sending");
    return devLog("sms", destination, message);
  }

  if (provider === "twilio") {
    const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from } = process.env;
    if (!sid || !token || !from) throw notConfigured("Twilio");
    await postWithTimeout(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: destination, From: from, Body: message }),
    });
    return;
  }

  if (provider === "msg91") {
    // MSG91 sends your DLT-approved template and fills the ##OTP## variable with the code we pass.
    const { MSG91_AUTH_KEY: key, MSG91_TEMPLATE_ID: template } = process.env;
    if (!key || !template) throw notConfigured("MSG91");
    const mobile = destination.replace(/^\+/, ""); // MSG91 wants the country code without "+"
    const url = `https://control.msg91.com/api/v5/otp?${new URLSearchParams({ template_id: template, mobile, authkey: key, otp: code })}`;
    const body = await postWithTimeout(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    let parsed = {};
    try { parsed = JSON.parse(body); } catch { /* keep {} */ }
    if (parsed.type && parsed.type !== "success") throw new Error(`MSG91: ${body.slice(0, 200)}`);
    return;
  }

  throw new HttpError(500, `Unknown SMS_PROVIDER "${provider}" (use console, twilio or msg91)`);
}

// ---------- WhatsApp (Meta WhatsApp Cloud API) ----------
// Sends an approved *Authentication* template with a copy-code button; Meta fixes its wording, we only fill in the code.

/** WhatsApp sending is on once the phone number id, access token and template name are all set. */
export const whatsappConfigured = () => {
  const { WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN, WHATSAPP_OTP_TEMPLATE } = process.env;
  return Boolean(WHATSAPP_PHONE_NUMBER_ID && WHATSAPP_ACCESS_TOKEN && WHATSAPP_OTP_TEMPLATE);
};

const smsProviderConfigured = () => ["twilio", "msg91"].includes((process.env.SMS_PROVIDER || "").toLowerCase());

async function sendWhatsApp({ destination, code }) {
  const { WHATSAPP_PHONE_NUMBER_ID: numberId, WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_OTP_TEMPLATE: template } = process.env;
  const version = process.env.WHATSAPP_API_VERSION || "v23.0";
  const language = process.env.WHATSAPP_OTP_LANGUAGE || "en";
  const res = await fetch(`https://graph.facebook.com/${version}/${numberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: destination.replace(/^\+/, ""), // international format without "+"
      type: "template",
      template: {
        name: template,
        language: { code: language },
        components: [
          { type: "body", parameters: [{ type: "text", text: code }] },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
        ],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await res.text();
  let parsed = {};
  try { parsed = JSON.parse(body); } catch { /* keep {} */ }
  if (!res.ok || parsed.error) throw new Error(`WhatsApp answered ${res.status}: ${body.slice(0, 200)}`);
}

/** A code for a phone number: WhatsApp first, then SMS if WhatsApp fails and an SMS provider is set up. */
async function sendPhone(args) {
  if (whatsappConfigured()) {
    try {
      await sendWhatsApp(args);
      return { via: "whatsapp" };
    } catch (err) {
      if (!smsProviderConfigured()) throw err;
      console.error("WhatsApp code failed, sending by SMS instead:", err.message);
      await sendSms(args);
      return { via: "sms" };
    }
  }
  if (!smsProviderConfigured() && !isProd()) {
    // Development with nothing set up: show the code in the terminal, as WhatsApp is what the site promises.
    devLog("whatsapp", args.destination, text(args));
    return { via: "whatsapp" };
  }
  await sendSms(args);
  return { via: "sms" };
}

/** How a code for this channel will normally travel ("email", "whatsapp" or "sms"), for answers that must not depend on the account. */
/** Whether a code can reach a phone at all (WhatsApp, an SMS provider, or the terminal in development). */
export const phoneCodesWork = () => whatsappConfigured() || smsProviderConfigured() || !isProd();
export const phoneVia = () => (whatsappConfigured() || (!smsProviderConfigured() && !isProd()) ? "whatsapp" : "sms");

/** Sends a code and returns { via }: "email", "whatsapp" or "sms". */
export async function deliver({ channel, destination, name, code, purpose, ttlMinutes }) {
  const args = { destination, name, code, purpose, ttlMinutes };
  if (channel === "email") {
    await sendEmail(args);
    return { via: "email" };
  }
  return sendPhone(args);
}
