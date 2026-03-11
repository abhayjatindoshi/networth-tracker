import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";

// Mock @myapp/auth
vi.mock("@myapp/auth", () => ({
  getSession: vi.fn(),
}));

// Mock @myapp/db
vi.mock("@myapp/db", () => ({
  householdRepository: {
    getMemberRole: vi.fn(),
    findByUserId: vi.fn().mockResolvedValue([
      { id: "hh-1", name: "Personal", createdAt: new Date(), updatedAt: new Date() },
    ]),
  },
  emailConnectionRepository: {
    create: vi.fn(),
    findByHousehold: vi.fn(),
    findById: vi.fn(),
    findActiveConnections: vi.fn(),
    updateTokens: vi.fn(),
    updateStatus: vi.fn(),
    updateLastSynced: vi.fn(),
    remove: vi.fn(),
  },
}));

// Mock @myapp/utils
vi.mock("@myapp/utils", () => ({
  encrypt: vi.fn().mockReturnValue("encrypted-value"),
  decrypt: vi.fn().mockReturnValue("decrypted-value"),
}));

// Mock email providers
vi.mock("@myapp/email/providers/gmail", () => ({
  createGmailAdapter: vi.fn(),
}));

vi.mock("@myapp/email/providers/outlook", () => ({
  createOutlookAdapter: vi.fn(),
}));

import { getSession } from "@myapp/auth";
import { emailConnectionRepository } from "@myapp/db";
import { emailRoutes } from "../routes/email";

const mockGetSession = vi.mocked(getSession);
const mockEmailRepo = vi.mocked(emailConnectionRepository);

function createApp(): Hono {
  const app = new Hono();
  app.route("/email", emailRoutes);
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
}

describe("email routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // --- Auth required ---
  describe("authentication", () => {
    it("should return 401 for /email/connections when not authenticated", async () => {
      mockGetSession.mockResolvedValue(null);
      const app = createApp();

      const res = await app.request("/email/connections", { method: "GET" });
      expect(res.status).toBe(401);
    });

    it("should return 401 for /email/connect when not authenticated", async () => {
      mockGetSession.mockResolvedValue(null);
      const app = createApp();

      const res = await app.request("/email/connect?provider=gmail", { method: "GET" });
      expect(res.status).toBe(401);
    });
  });

  // --- GET /email/connections ---
  describe("GET /email/connections", () => {
    it("should return list of connections for household", async () => {
      authenticatedSession();
      const mockConnections = [
        {
          id: "conn-1",
          householdId: "hh-1",
          userId: "user-1",
          provider: "gmail",
          emailAddress: "user@gmail.com",
          encryptedAccessToken: "enc-token",
          encryptedRefreshToken: "enc-refresh",
          tokenExpiresAt: new Date(),
          scopes: "gmail.readonly",
          status: "active",
          lastSyncedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      mockEmailRepo.findByHousehold.mockResolvedValue(mockConnections);

      const app = createApp();
      const res = await app.request("/email/connections", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveLength(1);
      expect(body.data[0].emailAddress).toBe("user@gmail.com");
      // Should not expose encrypted tokens
      expect(body.data[0].encryptedAccessToken).toBeUndefined();
      expect(body.data[0].encryptedRefreshToken).toBeUndefined();
    });
  });

  // --- DELETE /email/connections/:id ---
  describe("DELETE /email/connections/:id", () => {
    it("should delete a connection and return 204", async () => {
      authenticatedSession();
      mockEmailRepo.findById.mockResolvedValue({
        id: "conn-1",
        householdId: "hh-1",
        userId: "user-1",
        provider: "gmail",
        emailAddress: "user@gmail.com",
        encryptedAccessToken: "enc",
        encryptedRefreshToken: "enc",
        tokenExpiresAt: new Date(),
        scopes: "gmail.readonly",
        status: "active",
        lastSyncedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      mockEmailRepo.remove.mockResolvedValue(undefined);

      const app = createApp();
      const res = await app.request("/email/connections/conn-1", {
        method: "DELETE",
      });

      expect(res.status).toBe(204);
      expect(mockEmailRepo.remove).toHaveBeenCalledWith("conn-1", "hh-1");
    });

    it("should return 404 when connection not found", async () => {
      authenticatedSession();
      mockEmailRepo.findById.mockResolvedValue(null);

      const app = createApp();
      const res = await app.request("/email/connections/nonexistent", {
        method: "DELETE",
      });

      expect(res.status).toBe(404);
    });
  });
});
