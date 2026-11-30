import Link from "next/link";
import { Icon } from "@/components/Icon";
import { MIN_PASSWORD, readResetToken } from "@/lib/password-reset";
import { ResetForm } from "@/components/admin/PasswordForms";

export const metadata = { title: "Choose a new password" };

export default async function Reset({ searchParams }: PageProps<"/admin/reset">) {
  const token = String((await searchParams).token ?? "");
  const user = token ? await readResetToken(token) : null;
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-paper p-7">
        <span className="grid h-11 w-11 place-items-center rounded-t-full rounded-b-md bg-brand text-white"><Icon name="lock" weight="fill" /></span>
        <h1 className="text-3xl">New password</h1>
        {user ? (
          <>
            <p className="text-ink-soft">For <strong className="text-ink">{user.email}</strong>.</p>
            <ResetForm token={token} min={MIN_PASSWORD} />
          </>
        ) : (
          <>
            <p role="alert" className="text-ink-soft">This link has expired or was already used. Links work once, for 1 hour.</p>
            <Link href="/admin/forgot" className="btn w-full">Ask for a new link</Link>
          </>
        )}
      </div>
    </main>
  );
}
