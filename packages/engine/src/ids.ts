import { randomBytes } from "node:crypto";
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
/** Unguessable, URL-safe id (default 160 bits of entropy). */
export function newId(len = 32): string {
  const bytes = randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += ALPHABET[bytes[i]! % ALPHABET.length];
  return s;
}
