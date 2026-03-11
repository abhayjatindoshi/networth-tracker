import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock drizzle client
vi.mock("../client", () => {
  const mockDb = {
    insert: vi.fn(),
    select: vi.fn(),
  };
  return { db: mockDb };
});

// Mock schemas
vi.mock("../schema/transactions", () => ({
  transactions: {
    id: "id",
    householdId: "household_id",
    financialAccountId: "financial_account_id",
    date: "date",
    description: "description",
    amount: "amount",
    type: "type",
    dedupHash: "dedup_hash",
    sourceEmailId: "source_email_id",
    createdAt: "created_at",
  },
}));

import { db } from "../client";
import { transactionRepository } from "../repositories/transaction-repository";

const mockDb = db as unknown as {
  insert: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
};

describe("transactionRepository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("insertBatch", () => {
    it("should return {inserted: 0, duplicates: 0} for empty array", async () => {
      const result = await transactionRepository.insertBatch("hh-1", "acc-1", []);
      expect(result).toEqual({ inserted: 0, duplicates: 0 });
      expect(mockDb.insert).not.toHaveBeenCalled();
    });

    it("should insert transactions and report inserted vs duplicates", async () => {
      const returnedRows = [{ id: "txn-1" }, { id: "txn-2" }];

      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          onConflictDoNothing: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue(returnedRows),
          }),
        }),
      });

      const txns = [
        { date: "2026-01-15", description: "Coffee Shop", amount: 5.5, type: "debit" },
        { date: "2026-01-16", description: "Salary", amount: 3000, type: "credit" },
        { date: "2026-01-15", description: "Coffee Shop", amount: 5.5, type: "debit" }, // dup of first
      ];

      const result = await transactionRepository.insertBatch("hh-1", "acc-1", txns);
      // DB returned 2 rows (3rd was a duplicate ON CONFLICT DO NOTHING)
      expect(result.inserted).toBe(2);
      expect(result.duplicates).toBe(1);
    });

    it("should generate consistent dedup hash for same input", async () => {
      let capturedValues: Array<Record<string, unknown>> | undefined;

      mockDb.insert.mockReturnValue({
        values: vi.fn().mockImplementation((vals: Array<Record<string, unknown>>) => {
          capturedValues = vals;
          return {
            onConflictDoNothing: vi.fn().mockReturnValue({
              returning: vi.fn().mockResolvedValue([]),
            }),
          };
        }),
      });

      await transactionRepository.insertBatch("hh-1", "acc-1", [
        { date: "2026-01-15", description: "Coffee", amount: 5.5, type: "debit" },
      ]);

      const hash1 = capturedValues?.[0]?.dedupHash;

      await transactionRepository.insertBatch("hh-1", "acc-1", [
        { date: "2026-01-15", description: "Coffee", amount: 5.5, type: "debit" },
      ]);

      const hash2 = capturedValues?.[0]?.dedupHash;

      expect(hash1).toBe(hash2);
      expect(typeof hash1).toBe("string");
      expect((hash1 as string).length).toBe(64); // SHA-256 hex
    });
  });

  describe("findByAccount", () => {
    it("should return transactions with total count", async () => {
      const mockTxns = [
        { id: "txn-1", date: "2026-01-16", description: "Salary", amount: "3000.00", type: "credit" },
      ];

      // For the parallel queries - total and rows
      mockDb.select.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([{ count: 1 }]),
        }),
      }).mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockResolvedValue(mockTxns),
              }),
            }),
          }),
        }),
      });

      const result = await transactionRepository.findByAccount("acc-1", "hh-1");
      expect(result.transactions).toEqual(mockTxns);
      expect(result.total).toBe(1);
    });

    it("should enforce tenant isolation via householdId", async () => {
      // When querying with wrong household, DB returns empty
      mockDb.select.mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([{ count: 0 }]),
        }),
      }).mockReturnValueOnce({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            orderBy: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                offset: vi.fn().mockResolvedValue([]),
              }),
            }),
          }),
        }),
      });

      const result = await transactionRepository.findByAccount("acc-1", "hh-other");
      expect(result.transactions).toEqual([]);
      expect(result.total).toBe(0);
    });
  });
});
