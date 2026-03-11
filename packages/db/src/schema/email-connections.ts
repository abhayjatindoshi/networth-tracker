import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { households } from "./households";
import { users } from "./users";

export const emailConnections = pgTable(
  "email_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 20 }).notNull(),
    emailAddress: varchar("email_address", { length: 255 }).notNull(),
    encryptedAccessToken: text("encrypted_access_token").notNull(),
    encryptedRefreshToken: text("encrypted_refresh_token"),
    tokenExpiresAt: timestamp("token_expires_at"),
    scopes: varchar("scopes", { length: 1024 }),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    lastSyncedAt: timestamp("last_synced_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("email_connections_household_idx").on(table.householdId),
    index("email_connections_user_idx").on(table.userId),
    index("email_connections_status_idx").on(table.status),
  ],
);
