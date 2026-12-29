import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { reply, requireSameSite } from "./http";
import { auth } from "./routes/auth";
import { caderneta } from "./routes/caderneta";
import { escola } from "./routes/escola";

export const app = new Hono();

app.get("/healthz", (c) => c.text("ok"));

app.use(
  "/api/*",
  bodyLimit({
    maxSize: 8 * 1024 * 1024,
    onError: (c) => reply(c, { error: "O envio ultrapassa o tamanho permitido." }, 413),
  }),
);
app.use("/api/*", requireSameSite);

app.route("/api/auth", auth);
app.route("/api/escola", escola);
app.route("/api/caderneta", caderneta);

app.notFound((c) => reply(c, { error: "Endereço não encontrado." }, 404));
app.onError((error, c) => {
  console.error(error);
  return reply(c, { error: "Ocorreu um erro no servidor. Tente novamente." }, 500);
});
