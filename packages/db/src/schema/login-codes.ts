import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * One-time sign-in codes emailed to a user (passwordless sign-in / sign-up).
 * Keyed by email rather than user id: a sign-up code exists before its user.
 * Only a hash of the 6-digit code is stored; `attempts` caps guessing.
 */
export const loginCodes = pgTable(
  "login_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** Lowercased email the code was sent to. */
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    /** Display name from the sign-up form; null for sign-in codes. */
    name: text("name"),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("login_codes_email_idx").on(table.email)]
);
