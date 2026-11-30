import "server-only";
import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { User } from "@prisma/client";
import { db } from "./db";

/**
 * Password-reset links: a signed token that lasts 1 hour and names the user plus a fingerprint of their CURRENT
 * password hash. Once the password changes the fingerprint no longer matches, so each link works only once and an
 * older link dies as soon as a newer one is used. Nothing is stored in the database.
 */
const key = () => new TextEncoder().encode(process.env.SESSION_SECRET ?? "dev-secret");
const fingerprint = (u: Pick<User, "passwordHash">) => createHash("sha256").update(u.passwordHash).digest("hex").slice(0, 24);

export const MIN_PASSWORD = 10;

export async function makeResetToken(u: User) {
  return new SignJWT({ uid: u.id, purpose: "admin-reset", fp: fingerprint(u) })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("1h")
    .sign(key());
}

/** The admin the link belongs to, or null when it is expired, already used, tampered with or not an admin's. */
export async function readResetToken(token: string): Promise<User | null> {
  try {
    const { payload } = await jwtVerify(token, key());
    if (payload.purpose !== "admin-reset") return null;
    const u = await db.user.findUnique({ where: { id: String(payload.uid) } });
    if (!u || u.role !== "admin" || payload.fp !== fingerprint(u)) return null;
    return u;
  } catch {
    return null;
  }
}
