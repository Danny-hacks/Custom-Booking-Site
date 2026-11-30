import { Icon } from "@/components/Icon";
import { ForgotForm } from "@/components/admin/PasswordForms";

export const metadata = { title: "Forgot password" };

export default function Forgot() {
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-paper p-7">
        <span className="grid h-11 w-11 place-items-center rounded-t-full rounded-b-md bg-brand text-white"><Icon name="lock" weight="fill" /></span>
        <h1 className="text-3xl">Forgot password</h1>
        <p className="text-ink-soft">Enter the owner email. We’ll send a link to choose a new password.</p>
        <ForgotForm />
      </div>
    </main>
  );
}
