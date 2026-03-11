import { eq, and, sql, gte, lte, count, desc } from "drizzle-orm";
import { createHash } from "node:crypto";
import { db } from "../client";
import { transactions } from "../schema/transactions";
import type { InferSelectModel } from "drizzle-orm";

export type Transaction = InferSelectModel<typeof transactions>;

function dedupHash(date: string, amount: number, description: string): string {
  return createHash("sha256")
    .update(`${date}|${amount}|${description}`)
    .digest("hex");
}

interface InsertTransactionData {
  date: string;
  description: string;
  amount: number;
  type: string;
}

interface FindByAccountOpts {
  dateFrom?: string;
  dateTo?: string;
  type?: string;
  limit?: number;
  offset?: number;
}

export const transactionRepository = {
  async insertBatch(
    householdId: string,
    financialAccountId: string,
    txns: InsertTransactionData[],
  ): Promise<{ inserted: number; duplicates: number }> {
    if (txns.length === 0) {
      return { inserted: 0, duplicates: 0 };
    }

    const values = txns.map((t) => ({
      householdId,
      financialAccountId,
      date: t.date,
      description: t.description,
      amount: t.amount.toString(),
      type: t.type,
      dedupHash: dedupHash(t.date, t.amount, t.description),
    }));

    const result = await db
      .insert(transactions)
      .values(values)
      .onConflictDoNothing({
        target: [transactions.financialAccountId, transactions.dedupHash],
      })
      .returning({ id: transactions.id });

    const inserted = result.length;
    return { inserted, duplicates: txns.length - inserted };
  },

  async findByAccount(
    financialAccountId: string,
    householdId: string,
    opts?: FindByAccountOpts,
  ): Promise<{ transactions: Transaction[]; total: number }> {
    const limit = opts?.limit ?? 50;
    const offset = opts?.offset ?? 0;

    const conditions = [
      eq(transactions.financialAccountId, financialAccountId),
      eq(transactions.householdId, householdId),
    ];

    if (opts?.dateFrom) {
      conditions.push(gte(transactions.date, opts.dateFrom));
    }
    if (opts?.dateTo) {
      conditions.push(lte(transactions.date, opts.dateTo));
    }
    if (opts?.type) {
      conditions.push(eq(transactions.type, opts.type));
    }

    const whereClause = and(...conditions);

    const [totalResult, rows] = await Promise.all([
      db.select({ count: count() }).from(transactions).where(whereClause),
      db
        .select()
        .from(transactions)
        .where(whereClause)
        .orderBy(desc(transactions.date), desc(transactions.createdAt))
        .limit(limit)
        .offset(offset),
    ]);

    return {
      transactions: rows,
      total: Number(totalResult[0]?.count ?? 0),
    };
  },
};
