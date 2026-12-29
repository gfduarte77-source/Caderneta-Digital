import { and, eq, gt } from "drizzle-orm";
import { db } from "../db";
import { accounts, invites, loginAttempts, sessions } from "../db/schema";
import { hashPassword } from "./passwords";
import { createSession } from "./sessions";
import { createToken, hashToken } from "./tokens";

const DURATION = 7 * 24 * 60 * 60 * 1000;

export async function createInvite(email: string, name: string) {
  const token = createToken();
  const expiresAt = new Date(Date.now() + DURATION);
  await db.transaction(async (tx) => {
    await tx.delete(invites).where(eq(invites.email, email));
    await tx.insert(invites).values({ tokenHash: hashToken(token), email, name, expiresAt });
  });
  return { token, expiresAt };
}

const valid = (token: string) => and(eq(invites.tokenHash, hashToken(token)), gt(invites.expiresAt, new Date()));

export async function findInvite(token: string) {
  const [invite] = await db.select({ email: invites.email, name: invites.name }).from(invites).where(valid(token));
  return invite ?? null;
}

export async function redeemInvite(token: string, password: string) {
  if (!(await findInvite(token))) return null;
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const [invite] = await tx.delete(invites).where(valid(token)).returning();
    if (!invite) return null;
    const { email, name } = invite;
    const [account] = await tx
      .insert(accounts)
      .values({ email, name, passwordHash })
      .onConflictDoUpdate({ target: accounts.email, set: { name, passwordHash, updatedAt: new Date() } })
      .returning({ id: accounts.id });
    await tx.delete(sessions).where(eq(sessions.accountId, account.id));
    await tx.delete(loginAttempts).where(eq(loginAttempts.email, email));
    return { name, session: await createSession(tx, account.id) };
  });
}
