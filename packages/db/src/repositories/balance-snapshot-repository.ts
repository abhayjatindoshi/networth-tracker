import { eq, and, gte, lte, sql, desc } from "drizzle-orm";
import { db } from "../client";
import { balanceSnapshots } from "../schema/balance-snapshots";
import { financialAccounts } from "../schema/financial-accounts";
import type { InferSelectModel } from "drizzle-orm";

export type BalanceSnapshot = InferSelectModel<typeof balanceSnapshots>;

export interface LatestBalance {
  financialAccountId: string;
  institutionName: string;
  accountName: string | null;
  accountType: string;
  balance: string;
  snapshotDate: string;
}

export const balanceSnapshotRepository = {
  async insert(
    householdId: string,
    financialAccountId: string,
    balance: number,
    snapshotDate: Date,
  ): Promise<void> {
    const dateStr = snapshotDate.toISOString().split("T")[0]!;

    await db
      .insert(balanceSnapshots)
      .values({
        householdId,
        financialAccountId,
        balance: balance.toString(),
        snapshotDate: dateStr,
      })
      .onConflictDoUpdate({
        target: [balanceSnapshots.financialAccountId, balanceSnapshots.snapshotDate],
        set: {
          balance: sql`excluded.balance`,
        },
      });
  },

  async findByAccountAndDateRange(
    financialAccountId: string,
    householdId: string,
    from: string,
    to: string,
  ): Promise<BalanceSnapshot[]> {
    return db
      .select()
      .from(balanceSnapshots)
      .where(
        and(
          eq(balanceSnapshots.financialAccountId, financialAccountId),
          eq(balanceSnapshots.householdId, householdId),
          gte(balanceSnapshots.snapshotDate, from),
          lte(balanceSnapshots.snapshotDate, to),
        ),
      )
      .orderBy(balanceSnapshots.snapshotDate);
  },

  async findLatestByHousehold(householdId: string): Promise<LatestBalance[]> {
    const result = await db.execute<LatestBalance>(sql`
      SELECT DISTINCT ON (bs.financial_account_id)
        bs.financial_account_id AS "financialAccountId",
        fa.institution_name AS "institutionName",
        fa.account_name AS "accountName",
        fa.account_type AS "accountType",
        bs.balance,
        bs.snapshot_date AS "snapshotDate"
      FROM balance_snapshots bs
      INNER JOIN financial_accounts fa ON fa.id = bs.financial_account_id
      WHERE bs.household_id = ${householdId}
        AND fa.is_active = true
      ORDER BY bs.financial_account_id, bs.snapshot_date DESC
    `);

    return result.rows;
  },
};
