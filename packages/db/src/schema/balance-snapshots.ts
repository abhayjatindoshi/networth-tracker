import {
  pgTable,
  uuid,
  numeric,
  date,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { households } from "./households";
import { financialAccounts } from "./financial-accounts";

export const balanceSnapshots = pgTable(
  "balance_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    financialAccountId: uuid("financial_account_id")
      .notNull()
      .references(() => financialAccounts.id, { onDelete: "cascade" }),
    balance: numeric("balance", { precision: 15, scale: 2 }).notNull(),
    snapshotDate: date("snapshot_date").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    unique("balance_snapshots_account_date_uniq").on(
      table.financialAccountId,
      table.snapshotDate,
    ),
    index("balance_snapshots_household_idx").on(table.householdId),
    index("balance_snapshots_account_date_idx").on(
      table.financialAccountId,
      table.snapshotDate,
    ),
  ],
);
