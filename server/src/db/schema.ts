import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const cadernetas = pgTable("cadernetas", {
  owner: text("owner").primaryKey(),
  payload: text("payload").notNull(),
  revision: integer("revision").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
});

export const auditoria = pgTable(
  "auditoria",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    category: text("category").notNull(),
    details: text("details").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("auditoria_owner_created_idx").on(table.owner, table.createdAt)],
);

export const schoolEntries = pgTable("school_entries", {
  key: text("key").primaryKey(),
  kind: text("kind").notNull(),
  body: text("body").notNull(),
  version: text("version").notNull(),
});

export const schoolHistory = pgTable(
  "school_history",
  {
    id: text("id").primaryKey(),
    actor: text("actor").notNull(),
    course: text("course").notNull(),
    detail: text("detail").notNull(),
    created: text("created").notNull(),
  },
  (table) => [index("school_history_created_idx").on(table.created)],
);

export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("sessions_account_idx").on(table.accountId)],
);

export const invites = pgTable(
  "invites",
  {
    tokenHash: text("token_hash").primaryKey(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("invites_email_idx").on(table.email)],
);

export const loginAttempts = pgTable("login_attempts", {
  email: text("email").primaryKey(),
  count: integer("count").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});
