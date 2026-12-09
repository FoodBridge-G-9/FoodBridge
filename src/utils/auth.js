// Password hashing (SHA-256 + per-user salt) using the browser's Web Crypto API.
// This is a client-side hardening step: passwords are no longer stored as plain
// text. A real deployment should hash on a server with bcrypt/argon2.
const toHex = (buf) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export function makeSalt() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  return toHex(await globalThis.crypto.subtle.digest("SHA-256", data));
}

// Works for new (hashed) users and legacy (plain-text) users.
export async function verifyPassword(user, password) {
  if (user.passwordHash && user.salt) {
    return (await hashPassword(password, user.salt)) === user.passwordHash;
  }
  return user.password === password; // legacy account, upgraded on login
}

// Returns `{ salt, passwordHash }` for storing; never keep the raw password.
export async function createCredentials(password) {
  const salt = makeSalt();
  return { salt, passwordHash: await hashPassword(password, salt) };
}
