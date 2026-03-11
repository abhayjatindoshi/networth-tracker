import {
  pgTable,
  uuid,
  varchar,
  numeric,
  boolean,
  timestamp,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { households } from "./households";

export const financialAccounts = pgTable(
  "financial_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    institutionName: varchar("institution_name", { length: 255 }).notNull(),
    accountName: varchar("account_name", { length: 255 }),
    accountType: varchar("account_type", { length: 30 }).notNull(),
    accountIdentifierHash: varchar("account_identifier_hash", { length: 64 }).notNull(),
    accountNumberLast4: varchar("account_number_last4", { length: 4 }),
    micr: varchar("micr", { length: 50 }),
    swift: varchar("swift", { length: 20 }),
    currentBalance: numeric("current_balance", { precision: 15, scale: 2 }),
    availableBalance: numeric("available_balance", { precision: 15, scale: 2 }),
    currency: varchar("currency", { length: 3 }).notNull().default("USD"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    unique("financial_accounts_household_identifier_uniq").on(
      table.householdId,
      table.accountIdentifierHash,
    ),
    index("financial_accounts_household_idx").on(table.householdId),
  ],
);
