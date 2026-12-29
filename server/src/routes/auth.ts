import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { createInvite, findInvite, redeemInvite } from "../auth/invites";
import { isOwner } from "../auth/owner";
import { MAX_PASSWORD, MIN_PASSWORD, verifyPassword } from "../auth/passwords";
import { createSession, currentUser, endSession, removeExpired, setSessionCookie } from "../auth/sessions";
import { clearAttempts, registerAttempt } from "../auth/throttle";
import { db } from "../db";
import { accounts, schoolEntries } from "../db/schema";
import { readJson, reply } from "../http";

const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(1).max(MAX_PASSWORD),
});
const token = z.string().min(20).max(100);
const lookup = z.object({ token });
const activation = z.object({ token, password: z.string().min(MIN_PASSWORD).max(MAX_PASSWORD) });
const invitation = z.object({ memberId: z.string().uuid() });

const expiredInvite = "Este link expirou ou já foi usado. Peça um novo à administração da escola.";

export const auth = new Hono();

auth.get("/session", async (c) => {
  const user = await currentUser(c);
  if (!user) return reply(c, { error: "Entre com seu e-mail e senha." }, 401);
  return reply(c, { name: user.name, email: user.email });
});

auth.post("/login", async (c) => {
  const parsed = credentials.safeParse(await readJson(c));
  if (!parsed.success) return reply(c, { error: "Informe um e-mail válido e a senha." }, 400);
  const { email, password } = parsed.data;
  if (!(await registerAttempt(email)))
    return reply(c, { error: "Muitas tentativas de acesso. Aguarde 15 minutos e tente novamente." }, 429);
  const [account] = await db.select().from(accounts).where(eq(accounts.email, email));
  if (!(await verifyPassword(password, account?.passwordHash)))
    return reply(c, { error: "E-mail ou senha incorretos." }, 401);
  await clearAttempts(email);
  await removeExpired();
  setSessionCookie(c, await createSession(db, account.id));
  return reply(c, { name: account.name, email: account.email });
});

auth.post("/logout", async (c) => {
  await endSession(c);
  return reply(c, { ok: true });
});

auth.post("/invite/lookup", async (c) => {
  const parsed = lookup.safeParse(await readJson(c));
  const invite = parsed.success ? await findInvite(parsed.data.token) : null;
  return invite ? reply(c, invite) : reply(c, { error: expiredInvite }, 404);
});

auth.post("/activate", async (c) => {
  const parsed = activation.safeParse(await readJson(c));
  if (!parsed.success)
    return reply(c, { error: `Use uma senha de ${MIN_PASSWORD} a ${MAX_PASSWORD} caracteres.` }, 400);
  const activated = await redeemInvite(parsed.data.token, parsed.data.password);
  if (!activated) return reply(c, { error: expiredInvite }, 404);
  setSessionCookie(c, activated.session);
  return reply(c, { name: activated.name });
});

auth.post("/invite", async (c) => {
  const user = await currentUser(c);
  if (!user) return reply(c, { error: "Sua sessão terminou. Entre novamente." }, 401);
  if (!isOwner(user.email)) return reply(c, { error: "Apenas a administração pode gerar links de acesso." }, 403);
  const parsed = invitation.safeParse(await readJson(c));
  if (!parsed.success) return reply(c, { error: "Acesso inválido." }, 400);
  const [entry] = await db
    .select({ body: schoolEntries.body })
    .from(schoolEntries)
    .where(and(eq(schoolEntries.kind, "members"), eq(schoolEntries.key, `members:${parsed.data.memberId}`)));
  const member = entry ? (JSON.parse(entry.body) as { name: string; email: string; active: boolean }) : null;
  if (!member?.active) return reply(c, { error: "Ative este acesso antes de gerar o link." }, 404);
  const invite = await createInvite(member.email, member.name);
  return reply(c, { token: invite.token, expiresAt: invite.expiresAt.toISOString() });
});
