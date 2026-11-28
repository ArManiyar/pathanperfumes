import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";

export const hashPassword = (plain) => bcrypt.hash(plain, 12);

// Compared against when the account doesn't exist, so "unknown email" takes as long as "wrong password"
// and login timing doesn't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync(randomBytes(12).toString("hex"), 12);

/** `hash` may be null/undefined (no such account): always returns false in that case. */
export const checkPassword = async (plain, hash) => {
  const ok = await bcrypt.compare(plain, hash || DUMMY_HASH);
  return Boolean(hash) && ok;
};
