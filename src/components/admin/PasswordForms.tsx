"use client";
import Link from "next/link";
import { useActionState } from "react";
import { changePassword, requestReset, resetPassword, type PwState } from "@/app/admin/password-actions";

const Msg = ({ s }: { s: PwState }) =>
  s.error ? <p role="alert" className="text-sm text-danger">{s.error}</p> : s.ok ? <p role="status" className="rounded-lg bg-[#e6ecd9] px-3 py-2 text-sm text-leaf">{s.ok}</p> : null;

const NewPw = ({ min }: { min: number }) => (
  <>
    <div><label className="label" htmlFor="password">New password</label><input id="password" name="password" type="password" required minLength={min} autoComplete="new-password" className="field" /><p className="mt-1 text-xs text-ink-soft">At least {min} characters. A short sentence is easy to remember and hard to guess.</p></div>
    <div><label className="label" htmlFor="confirm">New password again</label><input id="confirm" name="confirm" type="password" required minLength={min} autoComplete="new-password" className="field" /></div>
  </>
);

/** Admin → Account. The form clears itself after a successful change. */
export function ChangePasswordForm({ min }: { min: number }) {
  const [state, action, pending] = useActionState<PwState, FormData>(changePassword, {});
  return (
    <form key={state.ok ?? "form"} action={action} className="space-y-4">
      <div><label className="label" htmlFor="current">Current password</label><input id="current" name="current" type="password" required autoComplete="current-password" className="field" /></div>
      <NewPw min={min} />
      <Msg s={state} />
      <button className="btn" disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState<PwState, FormData>(requestReset, {});
  return state.ok ? (
    <div className="space-y-4"><Msg s={state} /><Link href="/admin/login" className="btn-ghost w-full">Back to login</Link></div>
  ) : (
    <form action={action} className="space-y-4">
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="field" /></div>
      <Msg s={state} />
      <button className="btn w-full" disabled={pending}>{pending ? "Sending…" : "Email me a reset link"}</button>
      <Link href="/admin/login" className="block text-center text-sm font-semibold text-brand hover:underline">Back to login</Link>
    </form>
  );
}

export function ResetForm({ token, min }: { token: string; min: number }) {
  const [state, action, pending] = useActionState<PwState, FormData>(resetPassword, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <NewPw min={min} />
      <Msg s={state} />
      <button className="btn w-full" disabled={pending}>{pending ? "Saving…" : "Set new password"}</button>
    </form>
  );
}
