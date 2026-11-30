// Resets the admin password on ANY database (local SQLite or the live Postgres), without putting anything in git.
//
//   Live site (PowerShell):
//     $env:DATABASE_URL="postgresql://…"; npm run admin:reset
//   Live site (Git Bash):
//     DATABASE_URL="postgresql://…" npm run admin:reset
//
// Optional: ADMIN_EMAIL (default: the email in .env, else admin@lestrebaldie.example) and NEW_PASSWORD
// (default: a strong random one, printed once in YOUR terminal). Stop `npm run dev` first on Windows
// (Prisma's engine file is locked while the dev server runs). Afterwards the local setup is switched back.
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const cwd = new URL(".", root);
const localEnv = existsSync(new URL(".env", root)) ? readFileSync(new URL(".env", root), "utf8") : "";
const fromEnvFile = (k) => localEnv.match(new RegExp(`^${k}\\s*=\\s*"?([^"\\r\\n]+)"?`, "m"))?.[1];

const target = process.env.DATABASE_URL;
if (!target) {
  console.error("Set DATABASE_URL to the database to change (the live Postgres URL from Vercel), then run again.");
  process.exit(1);
}
const email = (process.env.ADMIN_EMAIL || fromEnvFile("ADMIN_EMAIL") || "admin@lestrebaldie.example").toLowerCase();
const password = process.env.NEW_PASSWORD || randomBytes(12).toString("base64url");
if (password.length < 10) {
  console.error("NEW_PASSWORD must be at least 10 characters.");
  process.exit(1);
}

const run = (cmd, env) => execSync(cmd, { stdio: "inherit", cwd, env: { ...process.env, ...env } });
try {
  // point the Prisma client at the target database's provider
  run("node scripts/prisma-provider.mjs", { DATABASE_URL: target });
  run("npx tsx scripts/reset-admin-run.mts", { DATABASE_URL: target, RESET_EMAIL: email, RESET_PASSWORD: password });
  console.log(`\nDone. Admin login for that database:\n  email:    ${email}\n  password: ${password}\nStore it in a password manager; it is not saved anywhere else.`);
} catch {
  console.error("\nThe reset did not complete (see the error above). Nothing was changed if the update step did not run.");
  process.exitCode = 1;
} finally {
  // back to the local database's provider
  const local = fromEnvFile("DATABASE_URL");
  if (local) run("node scripts/prisma-provider.mjs", { DATABASE_URL: local });
}
