import { HttpError } from "../utils/errors.js";

/**
 * Sends a one-time code by email (SMTP) or SMS. Configure in .env (see .env.example).
 * In development, with nothing configured, the code is printed in the server terminal instead.
 */

const isProd = () => process.env.NODE_ENV === "production";

const text = ({ code, purpose, ttlMinutes }) =>
  purpose === "delete"
    ? `Your Pathan Perfumes code to confirm deleting your account is ${code}. It expires in ${ttlMinutes} minutes. If you did not ask for this, do not share the code and change your password.`
    : `Your Pathan Perfumes verification code is ${code}. It expires in ${ttlMinutes} minutes. Do not share it with anyone.`;

const notConfigured = (what) =>
  new HttpError(503, `${what} is not set up on this server yet`, "DELIVERY_NOT_CONFIGURED");

function devLog(channel, destination, message) {
  console.log(`\n[DEV ${channel.toUpperCase()}] to ${destination}\n  ${message}\n`);
}

// ---------- Email (SMTP, e.g. your Hostinger mailbox) ----------
let transporter;

/** Send one email. Without SMTP_HOST it is printed in the terminal in development, and refused in production. */
export async function sendMail({ to, subject, text: body, html }) {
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
  await transporter.sendMail({ from: MAIL_FROM || SMTP_USER, to, subject, text: body, html });
}

async function sendEmail({ destination, code, purpose, ttlMinutes }) {
  const message = text({ code, purpose, ttlMinutes });
  const subject = purpose === "delete" ? "Confirm deleting your Pathan Perfumes account" : "Your Pathan Perfumes verification code";
  await sendMail({
    to: destination,
    subject,
    text: message,
    html: `<div style="font-family:Georgia,serif;max-width:420px;margin:auto;color:#2b1a1a">
      <h2 style="font-weight:500;letter-spacing:.08em">PATHAN PERFUMES</h2>
      <p>${purpose === "delete" ? "Use this code to confirm deleting your account:" : "Use this code to verify your account:"}</p>
      <p style="font-size:32px;letter-spacing:.3em;margin:18px 0"><b>${code}</b></p>
      <p style="color:#7b6b62;font-size:14px">It expires in ${ttlMinutes} minutes. If you did not request it, you can ignore this email.</p></div>`,
  });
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

export async function deliver({ channel, destination, code, purpose, ttlMinutes }) {
  const args = { destination, code, purpose, ttlMinutes };
  return channel === "email" ? sendEmail(args) : sendSms(args);
}
