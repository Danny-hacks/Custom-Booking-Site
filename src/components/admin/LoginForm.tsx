"use client";
import Link from "next/link";
import { useActionState } from "react";
import { login, type FormState } from "@/app/actions";
import { Icon } from "@/components/Icon";

export function LoginForm({ reset }: { reset: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(login, {});
  return (
    <form action={action} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-paper p-7">
      <span className="grid h-11 w-11 place-items-center rounded-t-full rounded-b-md bg-brand text-white"><Icon name="house" weight="fill" /></span>
      <h1 className="text-3xl">Owner login</h1>
      {reset && <p role="status" className="rounded-lg bg-[#e6ecd9] px-3 py-2 text-sm text-leaf">Password changed. Log in with the new one.</p>}
      <input type="hidden" name="admin" value="1" />
      <input type="hidden" name="locale" value="en" />
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="field" /></div>
      <div>
        <div className="flex items-baseline justify-between"><label className="label" htmlFor="pw">Password</label><Link href="/admin/forgot" className="text-sm font-semibold text-brand hover:underline">Forgot password?</Link></div>
        <input id="pw" name="password" type="password" required autoComplete="current-password" className="field" />
      </div>
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>Log in</button>
    </form>
  );
}
