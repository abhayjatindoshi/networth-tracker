import { eq, and, sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { db } from "../client";
import { financialAccounts } from "../schema/financial-accounts";
import type { InferSelectModel } from "drizzle-orm";

export type FinancialAccount = InferSelectModel<typeof financialAccounts>;

function hashAccountIdentifier(identifier: string): string {
  return createHash("sha256").update(identifier).digest("hex");
}

interface UpsertAccountData {
  institutionName: string;
  accountIdentifier: string;
  accountType: string;
  accountName?: string;
  accountNumberLast4?: string;
  micr?: string;
  swift?: string;
  currentBalance?: number;
  availableBalance?: number;
  currency?: string;
}

export const financialAccountRepository = {
  async upsert(
    householdId: string,
    data: UpsertAccountData,
  ): Promise<FinancialAccount> {
    const identifierHash = hashAccountIdentifier(data.accountIdentifier);

    const [account] = await db
      .insert(financialAccounts)
      .values({
        householdId,
        institutionName: data.institutionName,
        accountName: data.accountName ?? null,
        accountType: data.accountType,
        accountIdentifierHash: identifierHash,
        accountNumberLast4: data.accountNumberLast4 ?? null,
        micr: data.micr ?? null,
        swift: data.swift ?? null,
        currentBalance: data.currentBalance?.toString() ?? null,
        availableBalance: data.availableBalance?.toString() ?? null,
        currency: data.currency ?? "USD",
      })
      .onConflictDoUpdate({
        target: [financialAccounts.householdId, financialAccounts.accountIdentifierHash],
        set: {
          institutionName: sql`excluded.institution_name`,
          accountType: sql`excluded.account_type`,
          accountNumberLast4: sql`COALESCE(excluded.account_number_last4, ${financialAccounts.accountNumberLast4})`,
          micr: sql`COALESCE(excluded.micr, ${financialAccounts.micr})`,
          swift: sql`COALESCE(excluded.swift, ${financialAccounts.swift})`,
          currentBalance: sql`COALESCE(excluded.current_balance, ${financialAccounts.currentBalance})`,
          availableBalance: sql`COALESCE(excluded.available_balance, ${financialAccounts.availableBalance})`,
          updatedAt: new Date(),
        },
      })
      .returning();

    return account;
  },

  async findByHousehold(
    householdId: string,
    opts?: { isActive?: boolean },
  ): Promise<FinancialAccount[]> {
    const conditions = [eq(financialAccounts.householdId, householdId)];

    if (opts?.isActive !== undefined) {
      conditions.push(eq(financialAccounts.isActive, opts.isActive));
    }

    return db
      .select()
      .from(financialAccounts)
      .where(and(...conditions));
  },

  async findById(
    id: string,
    householdId: string,
  ): Promise<FinancialAccount | null> {
    const [account] = await db
      .select()
      .from(financialAccounts)
      .where(
        and(
          eq(financialAccounts.id, id),
          eq(financialAccounts.householdId, householdId),
        ),
      )
      .limit(1);
    return account ?? null;
  },

  async update(
    id: string,
    householdId: string,
    data: Partial<{ accountName: string; accountType: string; isActive: boolean }>,
  ): Promise<FinancialAccount> {
    const [updated] = await db
      .update(financialAccounts)
      .set({ ...data, updatedAt: new Date() })
      .where(
        and(
          eq(financialAccounts.id, id),
          eq(financialAccounts.householdId, householdId),
        ),
      )
      .returning();
    return updated;
  },

  async archive(id: string, householdId: string): Promise<void> {
    await db
      .update(financialAccounts)
      .set({ isActive: false, updatedAt: new Date() })
      .where(
        and(
          eq(financialAccounts.id, id),
          eq(financialAccounts.householdId, householdId),
        ),
      );
  },
};
