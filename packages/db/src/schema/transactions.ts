import {
  pgTable,
  uuid,
  varchar,
  numeric,
  date,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { households } from "./households";
import { financialAccounts } from "./financial-accounts";

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    financialAccountId: uuid("financial_account_id")
      .notNull()
      .references(() => financialAccounts.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    description: varchar("description", { length: 1024 }).notNull(),
    amount: numeric("amount", { precision: 15, scale: 2 }).notNull(),
    type: varchar("type", { length: 10 }).notNull(),
    dedupHash: varchar("dedup_hash", { length: 64 }).notNull(),
    sourceEmailId: varchar("source_email_id", { length: 255 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    unique("transactions_account_dedup_uniq").on(
      table.financialAccountId,
      table.dedupHash,
    ),
    index("transactions_household_idx").on(table.householdId),
    index("transactions_account_date_idx").on(
      table.financialAccountId,
      table.date,
    ),
  ],
);
