import { constants, createPrivateKey, createPublicKey, generateKeyPairSync, privateDecrypt } from "crypto";
import { HttpError } from "./errors.js";

/**
 * Passwords arrive RSA-encrypted, so the readable password never appears in a request body (browser dev tools,
 * proxy or request logs). This is an extra layer on top of HTTPS, not a replacement for it.
 *
 * The key pair is created at startup. If the API runs as several processes, they must share one key:
 * set PASSWORD_PRIVATE_KEY (PEM text, \n for line breaks).
 */
const MAX_AGE_MS = 2 * 60_000;

const pem = process.env.PASSWORD_PRIVATE_KEY?.replace(/\\n/g, "\n");
const privateKey = pem ? createPrivateKey(pem) : generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
const publicKey = createPublicKey(privateKey).export({ type: "spki", format: "der" }).toString("base64");

/** `issuedAt` is encrypted along with the password, so a copied request body stops working after MAX_AGE_MS. */
export const passwordKey = () => ({ publicKey, issuedAt: Date.now() });

function decryptPassword(encrypted) {
  if (typeof encrypted !== "string" || !encrypted) throw new HttpError(400, "Password is required");
  let data;
  try {
    const plain = privateDecrypt(
      { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" },
      Buffer.from(encrypted, "base64")
    );
    data = JSON.parse(plain.toString("utf8"));
  } catch {
    data = null;
  }
  const age = Date.now() - data?.issuedAt;
  if (typeof data?.password !== "string" || !(age >= -MAX_AGE_MS && age <= MAX_AGE_MS)) {
    throw new HttpError(400, "Could not read the password securely. Please try again", "PASSWORD_ENCRYPTION");
  }
  return data.password;
}

/** Express middleware: turns body.encryptedPassword into body.password. A plain-text password is never accepted. */
export function readEncryptedPassword(req, res, next) {
  try {
    const { encryptedPassword, ...body } = req.body || {};
    req.body = { ...body, password: decryptPassword(encryptedPassword) };
    next();
  } catch (err) {
    next(err);
  }
}
