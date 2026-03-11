import {
  pgTable,
  uuid,
  varchar,
  integer,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { emailConnections } from "./email-connections";
import { households } from "./households";

export const emailSyncLog = pgTable(
  "email_sync_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    emailConnectionId: uuid("email_connection_id")
      .notNull()
      .references(() => emailConnections.id, { onDelete: "cascade" }),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 20 }).notNull(),
    emailsFetched: integer("emails_fetched").default(0).notNull(),
    emailsParsed: integer("emails_parsed").default(0).notNull(),
    errors: text("errors"),
    startedAt: timestamp("started_at").notNull(),
    completedAt: timestamp("completed_at"),
  },
  (table) => [
    index("email_sync_log_connection_idx").on(table.emailConnectionId),
    index("email_sync_log_household_idx").on(table.householdId),
  ],
);
