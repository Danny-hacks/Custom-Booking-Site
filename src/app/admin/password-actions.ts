"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { sendMail, mailProvider } from "@/lib/mail";
import { siteBase } from "@/lib/site";
import { MIN_PASSWORD, makeResetToken, readResetToken } from "@/lib/password-reset";

export type PwState = { error?: string; ok?: string };
const s = (f: FormData, k: string) => String(f.get(k) ?? "");

function checkNew(pw: string, again: string): string | undefined {
  if (pw.length < MIN_PASSWORD) return `The new password needs at least ${MIN_PASSWORD} characters.`;
  if (pw !== again) return "The two new passwords do not match.";
}

/** Admin → Account: change the password while logged in (the current one is asked for again). */
export async function changePassword(_: PwState, f: FormData): Promise<PwState> {
  const user = await requireAdmin();
  if (!(await bcrypt.compare(s(f, "current"), user.passwordHash))) return { error: "Your current password is not right." };
  const err = checkNew(s(f, "password"), s(f, "confirm"));
  if (err) return { error: err };
  if (await bcrypt.compare(s(f, "password"), user.passwordHash)) return { error: "Choose a password different from the current one." };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(s(f, "password"), 10) } });
  return { ok: "Password changed. Use the new one next time you log in." };
}

/** Login → "Forgot password?": emails a 1-hour link. The answer is the same whether or not the address exists. */
export async function requestReset(_: PwState, f: FormData): Promise<PwState> {
  const email = s(f, "email").trim().toLowerCase();
  const done = { ok: "If that address belongs to an owner account, a reset link is on its way. It works for 1 hour." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter the email address you log in with." };
  const u = await db.user.findUnique({ where: { email } });
  if (!u || u.role !== "admin") return done;
  if (!mailProvider()) {
    console.error("[password reset] email is not set up (BREVO_API_KEY / RESEND_API_KEY), so no link could be sent");
    return done;
  }
  const link = `${siteBase()}/admin/reset?token=${encodeURIComponent(await makeResetToken(u))}`;
  // sent directly, not through the notifications outbox, so the link is not stored anywhere
  const sent = await sendMail(
    u.email,
    "Reset your owner password",
    `Someone asked to reset the password for the owner dashboard of La Bastide de Lestrebaldie.\n\nChoose a new password here (the link works once, for 1 hour):\n${link}\n\nIf this was not you, ignore this email: your password stays as it is.`,
  );
  if (!sent.ok) console.error(`[password reset] could not send the link: ${sent.error}`);
  return done;
}

/** The page the emailed link opens: sets the new password, then back to the login. */
export async function resetPassword(_: PwState, f: FormData): Promise<PwState> {
  const u = await readResetToken(s(f, "token"));
  if (!u) return { error: "This link has expired or was already used. Ask for a new one." };
  const err = checkNew(s(f, "password"), s(f, "confirm"));
  if (err) return { error: err };
  await db.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(s(f, "password"), 10) } });
  redirect("/admin/login?reset=1");
}
