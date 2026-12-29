import { createInvite } from "../auth/invites";
import { pool } from "../db";
import { env } from "../env";

async function main() {
  const name = process.argv.slice(2).join(" ").trim() || "Administração";
  const { token, expiresAt } = await createInvite(env.OWNER_EMAIL, name);
  console.log(`Link para ${env.OWNER_EMAIL} criar a senha de administrador:`);
  console.log(`${env.APP_URL}/ativar#${token}`);
  console.log(`Uso único. Vale até ${expiresAt.toLocaleString("pt-BR", { timeZone: "America/Fortaleza" })}.`);
}

main()
  .catch((error) => {
    console.error("Não foi possível gerar o link.", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
