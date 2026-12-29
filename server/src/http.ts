import type { Context, Next } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export function reply(c: Context, body: unknown, status: number = 200) {
  c.header("Cache-Control", "private, no-store");
  c.header("X-Content-Type-Options", "nosniff");
  return c.json(body as object, status as ContentfulStatusCode);
}

export async function requireSameSite(c: Context, next: Next) {
  if (c.req.method === "GET" || c.req.method === "HEAD") return next();
  const trusted =
    c.req.header("x-caderneta") === "1" &&
    c.req.header("sec-fetch-site") !== "cross-site" &&
    !!c.req.header("content-type")?.startsWith("application/json");
  if (!trusted) return reply(c, { error: "Solicitação inválida." }, 403);
  return next();
}

export async function readJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return null;
  }
}
