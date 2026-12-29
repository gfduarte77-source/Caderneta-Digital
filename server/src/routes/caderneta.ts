import { and, desc, eq } from "drizzle-orm";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { isOwner } from "../auth/owner";
import { currentUser } from "../auth/sessions";
import { db } from "../db";
import { auditoria, cadernetas } from "../db/schema";
import { readJson, reply } from "../http";

const MAX_PAYLOAD = 1_800_000;

const str = z.string().max(5000);
const id = z.string().min(1).max(100);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const year = z.number().int().min(2000).max(2200);

const stateSchema = z.object({
  settings: z.object({
    teacher: str,
    school: str,
    year,
    minGrade: z.number().min(0).max(10),
    minAttendance: z.number().min(0).max(100),
    recovery: z.enum(["replace", "average", "best"]),
    justified: z.enum(["absent", "present"]),
    stage: str,
    defaults2027: z.boolean().optional(),
  }),
  classes: z.array(z.object({ id, name: str, series: str, shift: str, subject: str, year })).max(500),
  students: z
    .array(
      z.object({
        id,
        name: str,
        registration: str,
        birth: z.string().max(10),
        classId: id,
        status: z.enum(["Ativo", "Transferido", "Inativo"]),
        notes: str,
      }),
    )
    .max(15000),
  lessons: z
    .array(
      z.object({
        id,
        classId: id,
        date,
        topic: str,
        notes: str,
        count: z.number().int().min(1).max(20),
        attendance: z.record(z.string(), z.enum(["P", "F", "FJ", "A"])),
      }),
    )
    .max(20000),
  evaluations: z
    .array(
      z.object({
        id,
        classId: id,
        name: str,
        date,
        type: str,
        max: z.number().positive().max(10000),
        weight: z.number().positive().max(10000),
        grades: z.record(z.string(), z.number().min(0)),
        recovery: z.boolean(),
      }),
    )
    .max(10000),
  notes: z
    .array(z.object({ id, classId: id, studentId: z.string().max(100), date, category: str, body: str }))
    .max(30000),
  events: z
    .array(z.object({ id, classId: z.string().max(100), date, name: str, type: str, notes: str }))
    .max(10000),
});
const requestSchema = z.object({ data: stateSchema, revision: z.number().int().min(0) });

type Notebook = z.infer<typeof stateSchema>;
type Audit = { category: string; details: string };

function consistent(data: Notebook) {
  const classes = new Set(data.classes.map((item) => item.id));
  const students = new Map(data.students.map((item) => [item.id, item]));
  const enrolled = (studentId: string, classId: string) => students.get(studentId)?.classId === classId;
  const unique = (items: { id: string }[]) => new Set(items.map((item) => item.id)).size === items.length;
  return (
    [data.classes, data.students, data.lessons, data.evaluations, data.notes, data.events].every(unique) &&
    data.students.every((item) => classes.has(item.classId)) &&
    data.lessons.every(
      (item) => classes.has(item.classId) && Object.keys(item.attendance).every((key) => enrolled(key, item.classId)),
    ) &&
    data.evaluations.every(
      (item) =>
        classes.has(item.classId) &&
        Object.entries(item.grades).every(([key, grade]) => enrolled(key, item.classId) && grade <= item.max),
    ) &&
    data.notes.every((item) => classes.has(item.classId) && (!item.studentId || enrolled(item.studentId, item.classId))) &&
    data.events.every((item) => !item.classId || classes.has(item.classId))
  );
}

function changes(previous: Notebook | null, data: Notebook) {
  const audit: Audit[] = [];
  const compare = (category: string, before: any[], after: any[], field: "attendance" | "grades") => {
    const prior = new Map(before.map((item) => [item.id, item]));
    const describe = (item: any) => ({
      recordId: item.id,
      classId: item.classId,
      date: item.date,
      name: item.name || item.topic || "Chamada",
    });
    for (const item of after) {
      const old = prior.get(item.id)?.[field] || {};
      if (JSON.stringify(old) !== JSON.stringify(item[field]))
        audit.push({ category, details: JSON.stringify({ ...describe(item), before: old, after: item[field] }) });
      prior.delete(item.id);
    }
    for (const item of prior.values())
      audit.push({
        category,
        details: JSON.stringify({ ...describe(item), before: item[field], after: {}, deleted: true }),
      });
  };
  compare("Frequência", previous?.lessons || [], data.lessons, "attendance");
  compare("Notas", previous?.evaluations || [], data.evaluations, "grades");
  return audit.slice(0, 1000);
}

async function owner(c: Context) {
  const user = await currentUser(c);
  return user && isOwner(user.email) ? user : null;
}

export const caderneta = new Hono();

caderneta.get("/", async (c) => {
  try {
    const user = await owner(c);
    if (!user) return reply(c, { error: "Acesso não autorizado." }, 401);
    const [row] = await db.select().from(cadernetas).where(eq(cadernetas.owner, user.id));
    const history = await db
      .select({ category: auditoria.category, details: auditoria.details, created_at: auditoria.createdAt })
      .from(auditoria)
      .where(eq(auditoria.owner, user.id))
      .orderBy(desc(auditoria.createdAt))
      .limit(250);
    return reply(c, {
      data: row ? JSON.parse(row.payload) : null,
      revision: row?.revision || 0,
      updatedAt: row?.updatedAt,
      history,
    });
  } catch (error) {
    console.error(error);
    return reply(c, { error: "Não foi possível carregar a caderneta." }, 500);
  }
});

caderneta.put("/", async (c) => {
  try {
    const user = await owner(c);
    if (!user) return reply(c, { error: "Acesso não autorizado." }, 401);
    const parsed = requestSchema.safeParse(await readJson(c));
    if (!parsed.success) return reply(c, { error: "Dados inválidos." }, 400);
    const { data, revision } = parsed.data;
    const payload = JSON.stringify(data);
    if (payload.length > MAX_PAYLOAD)
      return reply(c, { error: "Limite de armazenamento por caderneta atingido. Exporte um backup." }, 413);
    if (!consistent(data))
      return reply(c, { error: "Há registros incompatíveis com a turma ou a avaliação." }, 400);
    const now = new Date().toISOString();
    const next = revision + 1;
    const saved = await db.transaction(async (tx) => {
      const [row] = await tx.select().from(cadernetas).where(eq(cadernetas.owner, user.id));
      if ((row?.revision || 0) !== revision) return false;
      const written = row
        ? await tx
            .update(cadernetas)
            .set({ payload, revision: next, updatedAt: now })
            .where(and(eq(cadernetas.owner, user.id), eq(cadernetas.revision, revision)))
            .returning({ owner: cadernetas.owner })
        : await tx
            .insert(cadernetas)
            .values({ owner: user.id, payload, revision: next, updatedAt: now })
            .onConflictDoNothing()
            .returning({ owner: cadernetas.owner });
      if (!written.length) return false;
      const audit = changes(row ? JSON.parse(row.payload) : null, data);
      if (audit.length)
        await tx
          .insert(auditoria)
          .values(audit.map((item) => ({ id: crypto.randomUUID(), owner: user.id, ...item, createdAt: now })));
      return true;
    });
    if (!saved)
      return reply(c, { error: "A caderneta foi alterada em outro dispositivo. Recarregue antes de continuar." }, 409);
    return reply(c, { revision: next, updatedAt: now });
  } catch (error) {
    console.error(error);
    return reply(c, { error: "Ocorreu um erro ao salvar. Tente novamente." }, 500);
  }
});
