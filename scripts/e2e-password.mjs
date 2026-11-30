// Owner password: change it from Admin → Account, ask for a reset link, use the link once, log in with the new one.
// Restores the original password (ADMIN_PASSWORD) at the end. Dev server on :3000.
//   node --env-file=.env scripts/e2e-password.mjs
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { SignJWT } from "jose";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const key = new TextEncoder().encode(process.env.SESSION_SECRET ?? "dev-secret");
const EMAIL = process.env.ADMIN_EMAIL, ORIGINAL = process.env.ADMIN_PASSWORD;
const admin = await db.user.findUniqueOrThrow({ where: { email: EMAIL } });
const original = admin.passwordHash;
const session = await new SignJWT({ uid: admin.id }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(key);
// same shape as src/lib/password-reset.ts makes (that file is server-only, so the test signs its own)
const resetToken = async (u) =>
  new SignJWT({ uid: u.id, purpose: "admin-reset", fp: createHash("sha256").update(u.passwordHash).digest("hex").slice(0, 24) })
    .setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(key);

const port = 9356;
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", "--disable-gpu", `--remote-debugging-port=${port}`, "--user-data-dir=" + process.env.TEMP + "/lb-pw-profile", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target; for (let i = 0; i < 40 && !target; i++) { try { target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json(); } catch { await sleep(300); } }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result ?? d.error); pend.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
const step = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"} ${msg}`); if (!ok) process.exitCode = 1; };
const go = async (url, loggedIn) => {
  await send("Network.clearBrowserCookies");
  if (loggedIn) await send("Network.setCookie", { name: "lb_session", value: session, url: "http://localhost:3000" });
  await send("Page.navigate", { url }); await sleep(6000);
};
const fill = (vals) => ev(`(()=>{const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set;${Object.entries(vals).map(([k, v]) => `{const i=document.querySelector("main input[name=${k}]");set.call(i,${JSON.stringify(v)});i.dispatchEvent(new Event("input",{bubbles:true}))}`).join(";")}})()`);
const submit = async () => { await ev(`document.querySelector("main form button.btn").click()`); await sleep(3500); };
const text = () => ev(`document.querySelector("main").innerText`);
const hashNow = async () => (await db.user.findUniqueOrThrow({ where: { email: EMAIL } })).passwordHash;
const NEW1 = "harvest-moon-over-the-valley", NEW2 = "stone-walls-and-oak-beams";
await send("Page.enable"); await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

try {
  // 1. change while logged in
  await go("http://localhost:3000/admin/account", true);
  step((await ev(`!!document.querySelector("input[name=current]")`)) && (await ev(`!!document.querySelector('aside a[href="/admin/account"]')`)), "Account page has the change-password form and a sidebar link");
  await fill({ current: "wrong-password-123", password: NEW1, confirm: NEW1 }); await submit();
  step((await text()).includes("current password is not right") && (await hashNow()) === original, "a wrong current password is refused and nothing changes");
  await fill({ current: ORIGINAL, password: NEW1, confirm: NEW1 + "x" }); await submit();
  step((await text()).includes("do not match"), "mismatched new passwords are refused");
  await ev(`document.querySelectorAll("input[minlength]").forEach(i=>i.removeAttribute("minlength"))`);
  await fill({ current: ORIGINAL, password: "short", confirm: "short" }); await submit();
  step((await text()).includes("at least 10"), "a short password is refused by the server too");
  await fill({ current: ORIGINAL, password: NEW1, confirm: NEW1 }); await submit();
  step((await text()).includes("Password changed") && (await bcrypt.compare(NEW1, await hashNow())), "the right current password changes it");

  // 2. forgot password: same answer for any address (no way to probe which emails exist)
  await go("http://localhost:3000/admin/login");
  step(await ev(`!!document.querySelector('a[href="/admin/forgot"]')`), "login page has a Forgot password link");
  await go("http://localhost:3000/admin/forgot");
  await fill({ email: "nobody@example.com" }); await submit();
  const unknown = await text();
  await go("http://localhost:3000/admin/forgot");
  await fill({ email: EMAIL }); await submit();
  step(unknown.includes("If that address belongs") && (await text()) === unknown, "the reply is identical for a real and an unknown address");

  // 3. the emailed link
  const link = await resetToken(await db.user.findUniqueOrThrow({ where: { email: EMAIL } }));
  await go(`http://localhost:3000/admin/reset?token=${encodeURIComponent(link)}`);
  step((await text()).includes(EMAIL), "a valid link opens the new-password form for the owner");
  await fill({ password: NEW2, confirm: NEW2 }); await submit();
  step((await ev("location.pathname + location.search")) === "/admin/login?reset=1" && (await text()).includes("Password changed"), "setting it returns to the login with a confirmation");
  step(await bcrypt.compare(NEW2, await hashNow()), "the new password is saved");
  await go(`http://localhost:3000/admin/reset?token=${encodeURIComponent(link)}`);
  step((await text()).includes("expired or was already used"), "the same link cannot be used twice");
  await go("http://localhost:3000/admin/reset?token=garbage");
  step((await text()).includes("expired or was already used"), "a broken link is refused");
  const guest = await db.user.findFirst({ where: { role: "guest" } });
  if (guest) {
    await go(`http://localhost:3000/admin/reset?token=${encodeURIComponent(await resetToken(guest))}`);
    step((await text()).includes("expired or was already used"), "a link made for a guest account is refused (owners only)");
  }

  // 4. log in with the new password through the real form
  await go("http://localhost:3000/admin/login");
  await fill({ email: EMAIL, password: NEW2 }); await submit(); await sleep(2500);
  step((await ev("location.pathname")) === "/admin", "logging in with the new password works");
} finally {
  await db.user.update({ where: { email: EMAIL }, data: { passwordHash: original } });
  console.log("original password restored");
  ws.close(); edge.kill(); await db.$disconnect();
}
process.exit(process.exitCode ?? 0);
