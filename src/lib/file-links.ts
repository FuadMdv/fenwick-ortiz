import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const LIFETIME = 5 * 60 * 1000;

const memory = globalThis as typeof globalThis & { fileLinkSecret?: string };
const secret = () => process.env.FILE_LINK_SECRET || (memory.fileLinkSecret ??= randomBytes(32).toString("hex"));
const sign = (documentId: string, expires: number) => createHmac("sha256", secret()).update(`${documentId}.${expires}`).digest("hex");

/** A link to one uploaded file that stops working after five minutes. */
export function fileLink(documentId: string, now = Date.now()) {
  const expires = now + LIFETIME;
  return `/api/files/${documentId}?expires=${expires}&signature=${sign(documentId, expires)}`;
}

export function isValidLink(documentId: string, expires: number, signature: string, now = Date.now()) {
  if (!Number.isFinite(expires) || expires < now) return false;
  const expected = Buffer.from(sign(documentId, expires));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
