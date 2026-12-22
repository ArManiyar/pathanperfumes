const toBytes = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

/** Encrypts a password with the server's public key (GET /api/auth/password-key), so it is never sent as readable text. */
export async function encryptPassword(password, { publicKey, issuedAt }) {
  // Browsers only offer encryption on https:// and localhost. Refuse rather than fall back to plain text.
  if (!globalThis.crypto?.subtle) throw new Error("A secure (https) connection is needed to send your password.");
  const algorithm = { name: "RSA-OAEP", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("spki", toBytes(publicKey), algorithm, false, ["encrypt"]);
  const data = new TextEncoder().encode(JSON.stringify({ password, issuedAt }));
  if (data.length > 190) throw new Error("Password is too long"); // most that RSA-2048 with SHA-256 can hold
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(algorithm, key, data));
  return btoa(String.fromCharCode(...encrypted));
}
