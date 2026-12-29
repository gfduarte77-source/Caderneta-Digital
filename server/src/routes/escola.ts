import { blank, type Kind, type Row } from "@caderneta/shared";
import { and, desc, eq, inArray } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { isOwner } from "../auth/owner";
import { currentUser } from "../auth/sessions";
import { db } from "../db";
import { accounts, schoolEntries, schoolHistory } from "../db/schema";
import { readJson, reply } from "../http";
import { Denied, identity, scope, studentContacts, validate } from "../policy";

type Change = { kind: Kind; row: Row; remove?: boolean };

const CLOCK = "clock";

async function readState(kinds?: Kind[]) {
  const entries = await db
    .select()
    .from(schoolEntries)
    .where(kinds ? inArray(schoolEntries.kind, kinds) : undefined);
  const state = blank();
  let clock = "";
  for (const entry of entries) {
    if (entry.key === CLOCK) clock = entry.version;
    else state[entry.kind as Kind].push({ ...JSON.parse(entry.body), version: entry.version });
  }
  return { state, clock };
}

async function persist(change: { kind: Kind; row: Row; remove: boolean; prior?: Row }, actor: Row, clock: string) {
  const { kind, row, remove, prior } = change;
  const version = crypto.randomUUID();
  const key = `${kind}:${row.id}`;
  const detail = {
    kind,
    stage: row.stage,
    action: remove ? "Exclusão" : prior ? "Alteração" : "Cadastro",
    id: row.id,
    studentId: row.studentId,
    date: row.date,
    before: prior?.values ?? prior?.attendance,
    after: remove ? undefined : (row.values ?? row.attendance),
    waived: remove ? undefined : row.waived,
    previousWaived: prior?.waived,
    count: row.count,
    previousCount: prior?.count,
  };
  return db.transaction(async (tx) => {
    const locked = clock
      ? await tx
          .update(schoolEntries)
          .set({ version })
          .where(and(eq(schoolEntries.key, CLOCK), eq(schoolEntries.version, clock)))
          .returning({ key: schoolEntries.key })
      : await tx
          .insert(schoolEntries)
          .values({ key: CLOCK, kind: CLOCK, body: "{}", version })
          .onConflictDoNothing()
          .returning({ key: schoolEntries.key });
    if (!locked.length) return null;
    if (remove) await tx.delete(schoolEntries).where(eq(schoolEntries.key, key));
    else {
      const body = JSON.stringify(row);
      await tx
        .insert(schoolEntries)
        .values({ key, kind, body, version })
        .onConflictDoUpdate({ target: schoolEntries.key, set: { kind, body, version } });
    }
    if (kind === "members" && !remove)
      await tx.update(accounts).set({ name: row.name }).where(eq(accounts.email, row.email));
    await tx.insert(schoolHistory).values({
      id: version,
      actor: `${actor.name} · ${actor.email}`,
      course: row.classId || "",
      detail: JSON.stringify(detail),
      created: new Date().toISOString(),
    });
    return version;
  });
}

function failure(c: Context, error: unknown) {
  if (error instanceof Denied) return reply(c, { error: error.message }, error.status);
  console.error(error);
  return reply(c, { error: "Não foi possível concluir a operação. Tente novamente." }, 500);
}

export const escola = new Hono();

escola.get("/", async (c) => {
  try {
    const user = await currentUser(c);
    if (!user) return reply(c, { error: "Sua sessão terminou. Entre novamente." }, 401);
    const notesOnly = c.req.query("observations") !== undefined;
    const contactId = c.req.query("contact");
    const { state } = await readState(notesOnly ? ["members", "classes", "notes", "students"] : undefined);
    const actor = identity(state, isOwner(user.email), user.email, user.name);
    if (contactId !== undefined) return reply(c, { contacts: studentContacts(state, actor, contactId) });
    const view = scope(state, actor);
    if (notesOnly) {
      if (!view.data) throw new Denied("Acesso restrito.", 403);
      const versions = (rows: Row[]) => rows.map((row) => [row.id, row.version]);
      return reply(c, {
        role: view.role,
        notes: view.data.notes,
        classes: versions(view.data.classes),
        students: versions(view.data.students),
      });
    }
    if (view.data && c.req.query("history") !== undefined) {
      if (actor.role !== "owner" && actor.role !== "coord") throw new Denied("Acesso restrito.", 403);
      const logs = await db
        .select({
          actor: schoolHistory.actor,
          course: schoolHistory.course,
          detail: schoolHistory.detail,
          created: schoolHistory.created,
        })
        .from(schoolHistory)
        .orderBy(desc(schoolHistory.created))
        .limit(300);
      return reply(c, { logs });
    }
    return reply(c, view);
  } catch (error) {
    return failure(c, error);
  }
});

escola.put("/", async (c) => {
  try {
    const user = await currentUser(c);
    if (!user) return reply(c, { error: "Sua sessão terminou. Entre novamente." }, 401);
    const change = (await readJson(c)) as Change | null;
    if (!change) throw new Denied("Registro incompleto.");
    const remove = !!change.remove;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { state, clock } = await readState();
      const actor = identity(state, isOwner(user.email), user.email, user.name);
      const row = validate(state, actor, change.kind, change.row, remove);
      const prior = state[change.kind].find((item) => item.id === row.id);
      const version = await persist({ kind: change.kind, row, remove, prior }, actor, clock);
      if (version) return reply(c, { row: { ...row, version } });
    }
    return reply(c, { error: "Houve outra alteração. Tente salvar novamente." }, 409);
  } catch (error) {
    return failure(c, error);
  }
});
