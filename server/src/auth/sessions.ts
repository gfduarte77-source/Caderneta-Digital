import { and, eq, gt, lt } from "drizzle-orm";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { db, type Database, type Transaction } from "../db";
import { accounts, invites, loginAttempts, sessions } from "../db/schema";
import { isProduction } from "../env";
import { createToken, hashToken } from "./tokens";

const COOKIE = "caderneta_session";
const DURATION = 7 * 24 * 60 * 60;
const cookieOptions = { path: "/", httpOnly: true, secure: isProduction, sameSite: "Lax" } as const;

export type User = { id: string; email: string; name: string };

export async function createSession(connection: Database | Transaction, accountId: string) {
  const token = createToken();
  await connection.insert(sessions).values({
    tokenHash: hashToken(token),
    accountId,
    expiresAt: new Date(Date.now() + DURATION * 1000),
  });
  return token;
}

export function setSessionCookie(c: Context, token: string) {
  setCookie(c, COOKIE, token, { ...cookieOptions, maxAge: DURATION });
}

export async function currentUser(c: Context): Promise<User | null> {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  const [user] = await db
    .select({ id: accounts.id, email: accounts.email, name: accounts.name })
    .from(sessions)
    .innerJoin(accounts, eq(accounts.id, sessions.accountId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  return user ?? null;
}

export async function endSession(c: Context) {
  const token = getCookie(c, COOKIE);
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  deleteCookie(c, COOKIE, cookieOptions);
}

export async function removeExpired() {
  const now = new Date();
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.delete(invites).where(lt(invites.expiresAt, now));
  await db.delete(loginAttempts).where(lt(loginAttempts.resetAt, now));
}
