import { requireAdmin } from "@/lib/session";
import { MIN_PASSWORD } from "@/lib/password-reset";
import { ChangePasswordForm } from "@/components/admin/PasswordForms";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireAdmin();
  return (
    <div className="max-w-xl">
      <h1 className="text-3xl">Account</h1>
      <p className="mt-1 text-ink-soft">Logged in as <strong className="text-ink">{user.email}</strong>.</p>
      <section className="mt-6 rounded-2xl border border-line bg-paper p-6">
        <h2 className="text-xl">Change password</h2>
        <div className="mt-4"><ChangePasswordForm min={MIN_PASSWORD} /></div>
      </section>
      <p className="mt-4 text-sm text-ink-soft">Forgot it? Log out and use “Forgot password?” on the login page: a reset link is emailed to this address.</p>
    </div>
  );
}
