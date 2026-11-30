// Called by scripts/reset-admin.mjs (which prepares the Prisma client for the target database). Do not run directly.
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const email = process.env.RESET_EMAIL!;
const password = process.env.RESET_PASSWORD!;
try {
  const hash = await bcrypt.hash(password, 10);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    await db.user.update({ where: { email }, data: { passwordHash: hash, role: "admin" } });
    console.log(`Password changed for ${email}.`);
  } else {
    await db.user.create({ data: { email, name: "Owner", role: "admin", passwordHash: hash } });
    console.log(`No account for ${email} existed, so an admin account was created.`);
  }
  // the demo guest's password is public in the code: lock it on a live database
  if (!process.env.DATABASE_URL?.startsWith("file:")) {
    const locked = await db.user.updateMany({ where: { email: "guest@example.com" }, data: { passwordHash: await bcrypt.hash(crypto.randomUUID(), 10) } });
    if (locked.count) console.log("The demo guest account (guest@example.com) was locked with a random password.");
  }
} finally {
  await db.$disconnect();
}
