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
    findById: vi.fn(),
    update: vi.fn(),
    archive: vi.fn(),
  },
  transactionRepository: {
    findByAccount: vi.fn(),
  },
}));

import { getSession } from "@myapp/auth";
import { householdRepository, financialAccountRepository, transactionRepository } from "@myapp/db";
import { accountRoutes } from "../routes/accounts";

const mockGetSession = vi.mocked(getSession);
const mockHouseholdRepo = vi.mocked(householdRepository);
const mockAccountRepo = vi.mocked(financialAccountRepository);
const mockTxnRepo = vi.mocked(transactionRepository);

function createApp(): Hono {
  const app = new Hono();
  app.route("/accounts", accountRoutes);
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

describe("account routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // --- Auth required ---
  describe("authentication", () => {
    it("should return 401 when not authenticated", async () => {
      mockGetSession.mockResolvedValue(null);
      const app = createApp();

      const res = await app.request("/accounts", { method: "GET" });
      expect(res.status).toBe(401);
    });
  });

  // --- GET /accounts ---
  describe("GET /accounts", () => {
    it("should return accounts grouped by type", async () => {
      authenticatedSession();
      const mockAccounts = [
        {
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
        },
      ];
      mockAccountRepo.findByHousehold.mockResolvedValue(mockAccounts);

      const app = createApp();
      const res = await app.request("/accounts", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.accounts).toHaveLength(1);
      expect(body.data.grouped.checking).toHaveLength(1);
    });
  });

  // --- GET /accounts/:id ---
  describe("GET /accounts/:id", () => {
    it("should return a single account", async () => {
      authenticatedSession();
      const mockAccount = {
        id: "acc-1",
        householdId: "hh-1",
        institutionName: "Chase",
        accountType: "checking",
        currentBalance: "1500.00",
      };
      mockAccountRepo.findById.mockResolvedValue(mockAccount as any);

      const app = createApp();
      const res = await app.request("/accounts/acc-1", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.id).toBe("acc-1");
    });

    it("should return 404 for non-existent account", async () => {
      authenticatedSession();
      mockAccountRepo.findById.mockResolvedValue(null);

      const app = createApp();
      const res = await app.request("/accounts/nonexistent", { method: "GET" });

      expect(res.status).toBe(404);
    });

    it("should enforce household scoping", async () => {
      authenticatedSession();
      mockAccountRepo.findById.mockResolvedValue(null); // account belongs to another household

      const app = createApp();
      const res = await app.request("/accounts/acc-from-other-hh", { method: "GET" });

      expect(res.status).toBe(404);
      expect(mockAccountRepo.findById).toHaveBeenCalledWith("acc-from-other-hh", "hh-1");
    });
  });

  // --- PATCH /accounts/:id ---
  describe("PATCH /accounts/:id", () => {
    it("should update account name", async () => {
      authenticatedSession();
      const existing = { id: "acc-1", householdId: "hh-1", accountName: "Old" };
      const updated = { ...existing, accountName: "New Name" };

      mockAccountRepo.findById.mockResolvedValue(existing as any);
      mockAccountRepo.update.mockResolvedValue(updated as any);

      const app = createApp();
      const res = await app.request("/accounts/acc-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountName: "New Name" }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.accountName).toBe("New Name");
    });

    it("should return 400 for invalid input", async () => {
      authenticatedSession();
      mockAccountRepo.findById.mockResolvedValue({ id: "acc-1" } as any);

      const app = createApp();
      const res = await app.request("/accounts/acc-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountType: "invalid_type" }),
      });

      expect(res.status).toBe(400);
    });
  });

  // --- POST /accounts/:id/archive ---
  describe("POST /accounts/:id/archive", () => {
    it("should archive an account", async () => {
      authenticatedSession();
      mockAccountRepo.findById.mockResolvedValue({ id: "acc-1" } as any);
      mockAccountRepo.archive.mockResolvedValue(undefined);

      const app = createApp();
      const res = await app.request("/accounts/acc-1/archive", { method: "POST" });

      expect(res.status).toBe(200);
      expect(mockAccountRepo.archive).toHaveBeenCalledWith("acc-1", "hh-1");
    });

    it("should return 404 for non-existent account", async () => {
      authenticatedSession();
      mockAccountRepo.findById.mockResolvedValue(null);

      const app = createApp();
      const res = await app.request("/accounts/nonexistent/archive", { method: "POST" });

      expect(res.status).toBe(404);
    });
  });

  // --- GET /accounts/:id/transactions ---
  describe("GET /accounts/:id/transactions", () => {
    it("should return paginated transactions", async () => {
      authenticatedSession();
      mockAccountRepo.findById.mockResolvedValue({ id: "acc-1" } as any);
      mockTxnRepo.findByAccount.mockResolvedValue({
        transactions: [
          { id: "txn-1", date: "2026-01-15", description: "Coffee", amount: "5.50", type: "debit" },
        ] as any,
        total: 1,
      });

      const app = createApp();
      const res = await app.request("/accounts/acc-1/transactions?limit=20&offset=0", {
        method: "GET",
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.transactions).toHaveLength(1);
      expect(body.data.total).toBe(1);
      expect(body.data.limit).toBe(20);
      expect(body.data.offset).toBe(0);
    });

    it("should return 404 when account not found", async () => {
      authenticatedSession();
      mockAccountRepo.findById.mockResolvedValue(null);

      const app = createApp();
      const res = await app.request("/accounts/nonexistent/transactions", { method: "GET" });

      expect(res.status).toBe(404);
    });
  });
});
