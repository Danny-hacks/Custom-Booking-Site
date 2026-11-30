import { LoginForm } from "@/components/admin/LoginForm";

export default async function AdminLogin({ searchParams }: PageProps<"/admin/login">) {
  const reset = (await searchParams).reset === "1";
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <LoginForm reset={reset} />
    </main>
  );
}
