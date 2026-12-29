import { eq, sql } from "drizzle-orm";
import { db } from "../db";
import { loginAttempts } from "../db/schema";

const LIMIT = 10;
const WINDOW = 15 * 60 * 1000;

export async function registerAttempt(email: string) {
  const now = new Date();
  const resetAt = new Date(now.getTime() + WINDOW);
  const expired = sql`${loginAttempts.resetAt} <= ${now.toISOString()}::timestamptz`;
  const [attempt] = await db
    .insert(loginAttempts)
    .values({ email, count: 1, resetAt })
    .onConflictDoUpdate({
      target: loginAttempts.email,
      set: {
        count: sql`case when ${expired} then 1 else ${loginAttempts.count} + 1 end`,
        resetAt: sql`case when ${expired} then ${resetAt.toISOString()}::timestamptz else ${loginAttempts.resetAt} end`,
      },
    })
    .returning({ count: loginAttempts.count });
  return attempt.count <= LIMIT;
}

export async function clearAttempts(email: string) {
  await db.delete(loginAttempts).where(eq(loginAttempts.email, email));
}
