import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";

// Mock @myapp/auth
vi.mock("@myapp/auth", () => ({
  getSession: vi.fn(),
}));

// Mock @myapp/db
vi.mock("@myapp/db", () => ({
  householdRepository: {
    findByUserId: vi.fn(),
    getMemberRole: vi.fn(),
  },
  financialAccountRepository: {
    findByHousehold: vi.fn(),
  },
  balanceSnapshotRepository: {
    findByAccountAndDateRange: vi.fn(),
  },
}));

import { getSession } from "@myapp/auth";
import {
  householdRepository,
  financialAccountRepository,
  balanceSnapshotRepository,
} from "@myapp/db";
import { dashboardRoutes } from "../routes/dashboard";

const mockGetSession = vi.mocked(getSession);
const mockHouseholdRepo = vi.mocked(householdRepository);
const mockAccountRepo = vi.mocked(financialAccountRepository);
const mockSnapshotRepo = vi.mocked(balanceSnapshotRepository);

function createApp(): Hono {
  const app = new Hono();
  app.route("/dashboard", dashboardRoutes);
  return app;
}

function authenticatedSession(): void {
  mockGetSession.mockResolvedValue({
    user: {
      id: "user-1",
      email: "test@example.com",
      name: "Test User",
      image: null,
    },
    expires: "2026-12-31T00:00:00.000Z",
  });
  mockHouseholdRepo.findByUserId.mockResolvedValue([
    { id: "hh-1", name: "Personal", createdAt: new Date(), updatedAt: new Date() },
  ]);
}

function makeMockAccount(overrides: Partial<any> = {}): any {
  return {
    id: "acc-1",
    householdId: "hh-1",
    institutionName: "Chase",
    accountName: "Checking",
    accountType: "checking",
    accountIdentifierHash: "hash1",
    accountNumberLast4: "4567",
    currentBalance: "1500.00",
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

describe("dashboard routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // --- Authentication ---
  describe("authentication", () => {
    it("should return 401 when not authenticated", async () => {
      mockGetSession.mockResolvedValue(null);
      const app = createApp();

      const res = await app.request("/dashboard/summary", { method: "GET" });
      expect(res.status).toBe(401);
    });

    it("should return 400 when no active household", async () => {
      mockGetSession.mockResolvedValue({
        user: { id: "user-1", email: "test@example.com", name: "Test", image: null },
        expires: "2026-12-31T00:00:00.000Z",
      });
      mockHouseholdRepo.findByUserId.mockResolvedValue([]);

      const app = createApp();
      const res = await app.request("/dashboard/summary", { method: "GET" });
      expect(res.status).toBe(400);
    });
  });

  // --- GET /dashboard/summary ---
  describe("GET /dashboard/summary", () => {
    it("should return net worth summary with assets and liabilities", async () => {
      authenticatedSession();
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "acc-1", accountType: "checking", currentBalance: "5000.00" }),
        makeMockAccount({ id: "acc-2", accountType: "savings", currentBalance: "10000.00" }),
        makeMockAccount({ id: "acc-3", accountType: "credit_card", currentBalance: "2000.00" }),
      ]);

      const app = createApp();
      const res = await app.request("/dashboard/summary", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.totalAssets).toBe(15000);
      expect(body.data.totalLiabilities).toBe(2000);
      expect(body.data.totalNetWorth).toBe(13000);
      expect(body.data.accountCount).toBe(3);
      expect(body.data.assetAccounts).toHaveLength(2);
      expect(body.data.liabilityAccounts).toHaveLength(1);
      expect(body.data.byCategory).toHaveLength(3);
    });

    it("should return empty state when no accounts", async () => {
      authenticatedSession();
      mockAccountRepo.findByHousehold.mockResolvedValue([]);

      const app = createApp();
      const res = await app.request("/dashboard/summary", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.totalNetWorth).toBe(0);
      expect(body.data.accountCount).toBe(0);
      expect(body.data.assetAccounts).toHaveLength(0);
      expect(body.data.liabilityAccounts).toHaveLength(0);
    });

    it("should classify 'other' accounts as assets", async () => {
      authenticatedSession();
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "acc-1", accountType: "other", currentBalance: "3000.00" }),
      ]);

      const app = createApp();
      const res = await app.request("/dashboard/summary", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.totalAssets).toBe(3000);
      expect(body.data.assetAccounts).toHaveLength(1);
    });
  });

  // --- GET /dashboard/trend ---
  describe("GET /dashboard/trend", () => {
    it("should return trend data for default 3M range", async () => {
      authenticatedSession();
      mockAccountRepo.findByHousehold.mockResolvedValue([
        makeMockAccount({ id: "acc-1", accountType: "checking" }),
      ]);
      mockSnapshotRepo.findByAccountAndDateRange.mockResolvedValue([
        {
          id: "snap-1",
          householdId: "hh-1",
          financialAccountId: "acc-1",
          balance: "1500.00",
          snapshotDate: "2026-01-15",
          createdAt: new Date(),
        },
        {
          id: "snap-2",
          householdId: "hh-1",
          financialAccountId: "acc-1",
          balance: "1600.00",
          snapshotDate: "2026-02-15",
          createdAt: new Date(),
        },
      ]);

      const app = createApp();
      const res = await app.request("/dashboard/trend?range=3M", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.dates).toHaveLength(2);
      expect(body.data.netWorth).toHaveLength(2);
      expect(body.data.assets).toHaveLength(2);
      expect(body.data.liabilities).toHaveLength(2);
    });

    it("should return empty arrays when no accounts", async () => {
      authenticatedSession();
      mockAccountRepo.findByHousehold.mockResolvedValue([]);

      const app = createApp();
      const res = await app.request("/dashboard/trend?range=1M", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.dates).toHaveLength(0);
    });

    it("should reject invalid range parameter", async () => {
      authenticatedSession();

      const app = createApp();
      const res = await app.request("/dashboard/trend?range=INVALID", { method: "GET" });

      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });
  });
});
