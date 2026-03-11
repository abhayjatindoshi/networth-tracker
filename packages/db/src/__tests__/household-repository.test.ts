import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock drizzle client - factory must not reference outer variables
vi.mock("../client", () => {
  const mockDb = {
    transaction: vi.fn(),
    insert: vi.fn(),
    select: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  return { db: mockDb };
});

// Mock schemas
vi.mock("../schema/households", () => ({
  households: { id: "id", name: "name", createdAt: "created_at", updatedAt: "updated_at" },
}));
vi.mock("../schema/household-members", () => ({
  householdMembers: {
    id: "id",
    householdId: "household_id",
    userId: "user_id",
    role: "role",
    createdAt: "created_at",
  },
}));
vi.mock("../schema/household-invitations", () => ({
  householdInvitations: {
    id: "id",
    householdId: "household_id",
    email: "email",
    role: "role",
    invitedBy: "invited_by",
    createdAt: "created_at",
    expiresAt: "expires_at",
  },
}));
vi.mock("../schema/users", () => ({
  users: { id: "id", name: "name", email: "email" },
}));

// Must import after mocks
import { db } from "../client";
import { householdRepository } from "../repositories/household-repository";

const mockDb = db as unknown as {
  transaction: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
};

describe("householdRepository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("create", () => {
    it("should create household and add owner in a transaction", async () => {
      const mockHousehold = {
        id: "hh-1",
        name: "Test Household",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDb.transaction.mockImplementation(async (fn) => {
        const tx = {
          insert: vi.fn().mockReturnValue({
            values: vi.fn().mockReturnValue({
              returning: vi.fn()
                .mockResolvedValueOnce([mockHousehold]) // first insert: household
                .mockResolvedValueOnce([{}]), // second insert: member
            }),
          }),
        };
        return fn(tx);
      });

      const result = await householdRepository.create("Test Household", "user-1");
      expect(result).toEqual(mockHousehold);
      expect(mockDb.transaction).toHaveBeenCalledOnce();
    });
  });

  describe("findByUserId", () => {
    it("should return all households for a user", async () => {
      const mockHouseholds = [
        { id: "hh-1", name: "Personal", createdAt: new Date(), updatedAt: new Date() },
        { id: "hh-2", name: "Family", createdAt: new Date(), updatedAt: new Date() },
      ];

      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue(mockHouseholds),
          }),
        }),
      });

      const result = await householdRepository.findByUserId("user-1");
      expect(result).toEqual(mockHouseholds);
      expect(result).toHaveLength(2);
    });

    it("should return empty array when user has no households", async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          innerJoin: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([]),
          }),
        }),
      });

      const result = await householdRepository.findByUserId("user-no-household");
      expect(result).toEqual([]);
    });
  });

  describe("findById", () => {
    it("should return household by id", async () => {
      const mockHousehold = {
        id: "hh-1",
        name: "Personal",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([mockHousehold]),
          }),
        }),
      });

      const result = await householdRepository.findById("hh-1");
      expect(result).toEqual(mockHousehold);
    });

    it("should return null when household not found", async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      });

      const result = await householdRepository.findById("nonexistent");
      expect(result).toBeNull();
    });
  });

  describe("getMemberRole", () => {
    it("should return role when user is a member", async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([{ role: "owner" }]),
          }),
        }),
      });

      const result = await householdRepository.getMemberRole("hh-1", "user-1");
      expect(result).toBe("owner");
    });

    it("should return null when user is not a member (tenant isolation)", async () => {
      mockDb.select.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValue([]),
          }),
        }),
      });

      const result = await householdRepository.getMemberRole("hh-1", "other-user");
      expect(result).toBeNull();
    });
  });

  describe("addMember", () => {
    it("should add a member with specified role", async () => {
      mockDb.insert.mockReturnValue({
        values: vi.fn().mockResolvedValue(undefined),
      });

      await expect(
        householdRepository.addMember("hh-1", "user-2", "member"),
      ).resolves.toBeUndefined();
      expect(mockDb.insert).toHaveBeenCalled();
    });
  });

  describe("removeMember", () => {
    it("should remove a member", async () => {
      mockDb.delete.mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      });

      await expect(
        householdRepository.removeMember("hh-1", "user-2"),
      ).resolves.toBeUndefined();
      expect(mockDb.delete).toHaveBeenCalled();
    });
  });

  describe("transferOwnership", () => {
    it("should swap roles in a transaction", async () => {
      mockDb.transaction.mockImplementation(async (fn) => {
        const tx = {
          update: vi.fn().mockReturnValue({
            set: vi.fn().mockReturnValue({
              where: vi.fn().mockResolvedValue(undefined),
            }),
          }),
        };
        return fn(tx);
      });

      await expect(
        householdRepository.transferOwnership("hh-1", "user-1", "user-2"),
      ).resolves.toBeUndefined();
      expect(mockDb.transaction).toHaveBeenCalledOnce();
    });
  });
});
