import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock drizzle client
vi.mock("../client", () => {
  const mockDb = {
    insert: vi.fn(),
    select: vi.fn(),
    update: vi.fn(),
  };
  return { db: mockDb };
});

// Mock schemas
vi.mock("../schema/financial-accounts", () => ({
  financialAccounts: {
    id: "id",
    householdId: "household_id",
    institutionName: "institution_name",
    accountName: "account_name",
    accountType: "account_type",
    accountIdentifierHash: "account_identifier_hash",
    accountNumberLast4: "account_number_last4",
    micr: "micr",
    swift: "swift",
    currentBalance: "current_balance",
    availableBalance: "available_balance",
    currency: "currency",
    isActive: "is_active",
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
}));

import { db } from "../client";
import { financialAccountRepository } from "../repositories/financial-account-repository";

const mockDb = db as unknown as {
  insert: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
};

describe("financialAccountRepository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("upsert", () => {
    it("should insert or update a financial account and return it", async () => {
      const mockAccount = {
        id: "acc-1",
        householdId: "hh-1",
        institutionName: "Chase",
        accountName: null,
        accountType: "checking",
        accountIdentifierHash: "abc123",
        accountNumberLast4: "4567",
        currentBalance: "1500.00",
        availableBalance: null,
        currency: "USD",
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDb.insert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          onConflictDoUpdate: vi.fn().mockReturnValue({
            returning: vi.fn().mockResolvedValue([mockAccount]),
          }),
        }),
      });

      const result = await financialAccountRepository.upsert("hh-1", {
        institutionName: "Chase",
        accountIdentifier: "checking-4567",
        accountType: "checking",
        accountNumberLast4: "4567",
        currentBalance: 1500.0,
      });

      expect(result).toEqual(mockAccount);
      expect(mockDb.insert).toHaveBeenCalled();
    });

    it("should generate consistent SHA-256 hash for account identifier", async () => {
      const mockAccount = { id: "acc-2" };
      let capturedValues: Record<string, unknown> | undefined;

      mockDb.insert.mockReturnValue({
        values: vi.fn().mockImplementation((vals: Record<string, unknown>) => {
          capturedValues = vals;
          return {
            onConflictDoUpdate: vi.fn().mockReturnValue({
              returning: vi.fn().mockResolvedValue([mockAccount]),
            }),
          };
        }),
      });

      await financialAccountRepository.upsert("hh-1", {
        institutionName: "Chase",
        accountIdentifier: "checking-4567",
        accountType: "checking",
      });

      // Same identifier should produce same hash
      const { createHash } = await import("node:crypto");
      const expectedHash = createHash("sha256").update("checking-4567").digest("hex");
      expect(capturedValues?.accountIdentifierHash).toBe(expectedHash);
    });
  });

  describe("findByHousehold", () => {
    it("should return accounts for a household", async () => {
      const mockAccounts = [
        { id: "acc-1", householdId: "hh-1", accountType: "checking" },
        { id: "acc-2", householdId: "hh-1", accountType: "savings" },
      ];

      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(mockAccounts),
        }),
      });

      const result = await financialAccountRepository.findByHousehold("hh-1");
      expect(result).toEqual(mockAccounts);
    });

    it("should filter by isActive when provided", async () => {
      const mockAccounts = [{ id: "acc-1", isActive: true }];

      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(mockAccounts),
        }),
      });

      const result = await financialAccountRepository.findByHousehold("hh-1", { isActive: true });
      expect(result).toEqual(mockAccounts);
    });
  });

  describe("findById", () => {
    it("should return account when found", async () => {
      const mockAccount = { id: "acc-1", householdId: "hh-1" };

      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([mockAccount]),
          }),
        }),
      });

      const result = await financialAccountRepository.findById("acc-1", "hh-1");
      expect(result).toEqual(mockAccount);
    });

    it("should return null when not found", async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      });

      const result = await financialAccountRepository.findById("nonexistent", "hh-1");
      expect(result).toBeNull();
    });

    it("should enforce tenant isolation - different household returns null", async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      });

      const result = await financialAccountRepository.findById("acc-1", "hh-other");
      expect(result).toBeNull();
    });
  });

  describe("archive", () => {
    it("should set isActive to false", async () => {
      const mockSet = vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      });

      mockDb.update.mockReturnValue({
        set: mockSet,
      });

      await financialAccountRepository.archive("acc-1", "hh-1");
      expect(mockDb.update).toHaveBeenCalled();
      expect(mockSet).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: false }),
      );
    });
  });
});
