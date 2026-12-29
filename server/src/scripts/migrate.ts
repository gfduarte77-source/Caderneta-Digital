import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "../db";

async function main() {
  await migrate(db, { migrationsFolder: "drizzle" });
  console.log("Banco atualizado.");
}

main()
  .catch((error) => {
    console.error("Não foi possível atualizar o banco.", error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
