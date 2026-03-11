import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock @myapp/db
vi.mock("@myapp/db", () => ({
  financialAccountRepository: {
    findByHousehold: vi.fn(),
  },
  balanceSnapshotRepository: {
    findByAccountAndDateRange: vi.fn(),
  },
}));

import { financialAccountRepository, balanceSnapshotRepository } from "@myapp/db";
import { getNetWorthSummary, getNetWorthTrend } from "../dashboard-service";

const mockAccountRepo = vi.mocked(financialAccountRepository);
const mockSnapshotRepo = vi.mocked(balanceSnapshotRepository);

function makeMockAccount(overrides: Partial<any> = {}): any {
  return {
    id: "acc-1",
    householdId: "hh-1",
    institutionName: "Chase",
    accountName: "Checking",
    accountType: "checking",
    accountIdentifierHash: "hash1",
    accountNumberLast4: "4567",
    currentBalance: "5000.00",
    availableBalance: null,
    currency: "USD",
    isActive: true,
    micr: null,
    swift: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("dashboard-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // --- getNetWorthSummary ---
  describe("getNetWorthSummary", () => {
    it("should calculate net worth as assets minus liabilities", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "a1", accountType: "checking", currentBalance: "10000.00" }),
        makeMockAccount({ id: "a2", accountType: "savings", currentBalance: "20000.00" }),
        makeMockAccount({ id: "a3", accountType: "credit_card", currentBalance: "5000.00" }),
        makeMockAccount({ id: "a4", accountType: "loan", currentBalance: "15000.00" }),
      ]);

      const result = await getNetWorthSummary("hh-1");

      expect(result.totalAssets).toBe(30000);
      expect(result.totalLiabilities).toBe(20000);
      expect(result.totalNetWorth).toBe(10000);
      expect(result.accountCount).toBe(4);
    });

    it("should classify checking, savings, investment as assets", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "a1", accountType: "checking", currentBalance: "1000.00" }),
        makeMockAccount({ id: "a2", accountType: "savings", currentBalance: "2000.00" }),
        makeMockAccount({ id: "a3", accountType: "investment", currentBalance: "3000.00" }),
      ]);

      const result = await getNetWorthSummary("hh-1");

      expect(result.assetAccounts).toHaveLength(3);
      expect(result.liabilityAccounts).toHaveLength(0);
      expect(result.totalAssets).toBe(6000);
    });

    it("should classify credit_card and loan as liabilities", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "a1", accountType: "credit_card", currentBalance: "3000.00" }),
        makeMockAccount({ id: "a2", accountType: "loan", currentBalance: "7000.00" }),
      ]);

      const result = await getNetWorthSummary("hh-1");

      expect(result.assetAccounts).toHaveLength(0);
      expect(result.liabilityAccounts).toHaveLength(2);
      expect(result.totalLiabilities).toBe(10000);
    });

    it("should classify 'other' as asset", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "a1", accountType: "other", currentBalance: "1234.56" }),
      ]);

      const result = await getNetWorthSummary("hh-1");

      expect(result.assetAccounts).toHaveLength(1);
      expect(result.totalAssets).toBeCloseTo(1234.56);
    });

    it("should group by category correctly", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "a1", accountType: "checking", currentBalance: "1000.00" }),
        makeMockAccount({ id: "a2", accountType: "checking", currentBalance: "2000.00" }),
        makeMockAccount({ id: "a3", accountType: "savings", currentBalance: "5000.00" }),
      ]);

      const result = await getNetWorthSummary("hh-1");

      const checkingCategory = result.byCategory.find(
        (c) => c.category === "checking",
      );
      expect(checkingCategory?.total).toBe(3000);
      expect(checkingCategory?.count).toBe(2);

      const savingsCategory = result.byCategory.find(
        (c) => c.category === "savings",
      );
      expect(savingsCategory?.total).toBe(5000);
      expect(savingsCategory?.count).toBe(1);
    });

    it("should return zeros when no accounts exist", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([]);

      const result = await getNetWorthSummary("hh-1");

      expect(result.totalNetWorth).toBe(0);
      expect(result.totalAssets).toBe(0);
      expect(result.totalLiabilities).toBe(0);
      expect(result.accountCount).toBe(0);
      expect(result.assetAccounts).toHaveLength(0);
      expect(result.liabilityAccounts).toHaveLength(0);
      expect(result.byCategory).toHaveLength(0);
    });

    it("should sort accounts by balance descending", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "a1", accountType: "checking", currentBalance: "1000.00" }),
        makeMockAccount({ id: "a2", accountType: "savings", currentBalance: "5000.00" }),
        makeMockAccount({ id: "a3", accountType: "investment", currentBalance: "3000.00" }),
      ]);

      const result = await getNetWorthSummary("hh-1");

      expect(result.assetAccounts[0]!.balance).toBe(5000);
      expect(result.assetAccounts[1]!.balance).toBe(3000);
      expect(result.assetAccounts[2]!.balance).toBe(1000);
    });
  });

  // --- getNetWorthTrend ---
  describe("getNetWorthTrend", () => {
    it("should aggregate snapshots by date", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "a1", accountType: "checking" }),
        makeMockAccount({ id: "a2", accountType: "credit_card" }),
      ]);

      mockSnapshotRepo.findByAccountAndDateRange
        .mockResolvedValueOnce([
          { id: "s1", householdId: "hh-1", financialAccountId: "a1", balance: "10000.00", snapshotDate: "2026-01-01", createdAt: new Date() },
          { id: "s2", householdId: "hh-1", financialAccountId: "a1", balance: "11000.00", snapshotDate: "2026-02-01", createdAt: new Date() },
        ])
        .mockResolvedValueOnce([
          { id: "s3", householdId: "hh-1", financialAccountId: "a2", balance: "3000.00", snapshotDate: "2026-01-01", createdAt: new Date() },
          { id: "s4", householdId: "hh-1", financialAccountId: "a2", balance: "2500.00", snapshotDate: "2026-02-01", createdAt: new Date() },
        ]);

      const result = await getNetWorthTrend("hh-1", "3M");

      expect(result.dates).toEqual(["2026-01-01", "2026-02-01"]);
      expect(result.assets).toEqual([10000, 11000]);
      expect(result.liabilities).toEqual([3000, 2500]);
      expect(result.netWorth).toEqual([7000, 8500]);
    });

    it("should return empty when no accounts", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([]);

      const result = await getNetWorthTrend("hh-1", "1M");

      expect(result.dates).toHaveLength(0);
      expect(result.netWorth).toHaveLength(0);
    });

    it("should handle ALL range", async () => {
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "a1", accountType: "checking" }),
      ]);
      mockSnapshotRepo.findByAccountAndDateRange.mockResolvedValue([
        { id: "s1", householdId: "hh-1", financialAccountId: "a1", balance: "5000.00", snapshotDate: "2020-01-01", createdAt: new Date() },
      ]);

      const result = await getNetWorthTrend("hh-1", "ALL");

      expect(result.dates).toHaveLength(1);
      expect(result.assets[0]).toBe(5000);
    });
  });
});
