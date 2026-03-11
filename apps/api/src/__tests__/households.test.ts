import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";

// Mock @myapp/auth
vi.mock("@myapp/auth", () => ({
  getSession: vi.fn(),
}));

// Mock @myapp/db
vi.mock("@myapp/db", () => ({
  householdRepository: {
    create: vi.fn(),
    findByUserId: vi.fn(),
    findById: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addMember: vi.fn(),
    removeMember: vi.fn(),
    updateMemberRole: vi.fn(),
    getMemberRole: vi.fn(),
    getMembers: vi.fn(),
    transferOwnership: vi.fn(),
    findUserByEmail: vi.fn(),
    createInvitation: vi.fn(),
    deleteInvitationsByEmail: vi.fn(),
  },
}));

import { getSession } from "@myapp/auth";
import { householdRepository } from "@myapp/db";
import { householdRoutes } from "../routes/households";

const mockGetSession = vi.mocked(getSession);
const mockRepo = vi.mocked(householdRepository);

function createApp(): Hono {
  const app = new Hono();
  app.route("/households", householdRoutes);
  return app;
}

function authenticatedSession() {
  mockGetSession.mockResolvedValue({
    user: {
      id: "user-1",
      email: "test@example.com",
      name: "Test User",
      image: null,
    },
    expires: "2026-12-31T00:00:00.000Z",
  });
  // Default: user has a household
  mockRepo.findByUserId.mockResolvedValue([
    { id: "hh-1", name: "Personal", createdAt: new Date(), updatedAt: new Date() },
  ]);
}

describe("household routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // --- Auth required ---
  describe("authentication", () => {
    it("should return 401 when not authenticated", async () => {
      mockGetSession.mockResolvedValue(null);
      const app = createApp();

      const res = await app.request("/households", { method: "GET" });
      expect(res.status).toBe(401);
    });
  });

  // --- POST /households ---
  describe("POST /households", () => {
    it("should create a household and return 201", async () => {
      authenticatedSession();
      const mockHousehold = {
        id: "hh-new",
        name: "Family",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockRepo.create.mockResolvedValue(mockHousehold);

      const app = createApp();
      const res = await app.request("/households", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Family" }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.data.name).toBe("Family");
    });

    it("should return 400 for invalid input", async () => {
      authenticatedSession();
      const app = createApp();

      const res = await app.request("/households", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "" }),
      });

      expect(res.status).toBe(400);
    });
  });

  // --- GET /households ---
  describe("GET /households", () => {
    it("should list user households and return 200", async () => {
      authenticatedSession();
      const app = createApp();

      const res = await app.request("/households", { method: "GET" });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveLength(1);
      expect(body.data[0].name).toBe("Personal");
    });
  });

  // --- PATCH /households/:id ---
  describe("PATCH /households/:id", () => {
    it("should update household name when owner", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("owner");
      mockRepo.update.mockResolvedValue({
        id: "hh-1",
        name: "Updated",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const app = createApp();
      const res = await app.request("/households/hh-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Updated" }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.name).toBe("Updated");
    });

    it("should return 403 when not owner", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("member");

      const app = createApp();
      const res = await app.request("/households/hh-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Updated" }),
      });

      expect(res.status).toBe(403);
    });

    it("should return 404 when not a member", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue(null);

      const app = createApp();
      const res = await app.request("/households/hh-other", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Updated" }),
      });

      expect(res.status).toBe(404);
    });
  });

  // --- DELETE /households/:id ---
  describe("DELETE /households/:id", () => {
    it("should delete household when owner and return 204", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("owner");
      mockRepo.remove.mockResolvedValue(undefined);

      const app = createApp();
      const res = await app.request("/households/hh-1", { method: "DELETE" });

      expect(res.status).toBe(204);
    });

    it("should return 403 when not owner", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("viewer");

      const app = createApp();
      const res = await app.request("/households/hh-1", { method: "DELETE" });

      expect(res.status).toBe(403);
    });
  });

  // --- POST /households/:id/members ---
  describe("POST /households/:id/members", () => {
    it("should add existing user as member and return 201", async () => {
      authenticatedSession();
      mockRepo.getMemberRole
        .mockResolvedValueOnce("owner") // caller is owner
        .mockResolvedValueOnce(null);   // target is not already a member
      mockRepo.findUserByEmail.mockResolvedValue({ id: "user-2" });
      mockRepo.addMember.mockResolvedValue(undefined);
      mockRepo.deleteInvitationsByEmail.mockResolvedValue(undefined);

      const app = createApp();
      const res = await app.request("/households/hh-1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "new@example.com", role: "member" }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.data.added).toBe(true);
    });

    it("should create invitation when user doesn't exist and return 201", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("owner");
      mockRepo.findUserByEmail.mockResolvedValue(null);
      mockRepo.createInvitation.mockResolvedValue({
        id: "inv-1",
        householdId: "hh-1",
        email: "newuser@example.com",
        role: "member",
        invitedBy: "user-1",
        createdAt: new Date(),
        expiresAt: new Date(),
      });

      const app = createApp();
      const res = await app.request("/households/hh-1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "newuser@example.com", role: "member" }),
      });

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.data.added).toBe(false);
      expect(body.data.invitationId).toBe("inv-1");
    });

    it("should return 403 when not owner", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("member");

      const app = createApp();
      const res = await app.request("/households/hh-1/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "new@example.com", role: "member" }),
      });

      expect(res.status).toBe(403);
    });
  });

  // --- DELETE /households/:id/members/:userId ---
  describe("DELETE /households/:id/members/:userId", () => {
    it("should remove member when owner and return 204", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("owner");
      mockRepo.removeMember.mockResolvedValue(undefined);

      const app = createApp();
      const res = await app.request("/households/hh-1/members/user-2", {
        method: "DELETE",
      });

      expect(res.status).toBe(204);
    });

    it("should return 400 when trying to remove self as owner", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("owner");

      const app = createApp();
      const res = await app.request("/households/hh-1/members/user-1", {
        method: "DELETE",
      });

      expect(res.status).toBe(400);
    });
  });

  // --- POST /households/:id/transfer-ownership ---
  describe("POST /households/:id/transfer-ownership", () => {
    it("should transfer ownership and return 200", async () => {
      authenticatedSession();
      mockRepo.getMemberRole
        .mockResolvedValueOnce("owner")    // caller is owner
        .mockResolvedValueOnce("member");  // target is a member
      mockRepo.transferOwnership.mockResolvedValue(undefined);

      const app = createApp();
      const res = await app.request("/households/hh-1/transfer-ownership", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newOwnerUserId: "550e8400-e29b-41d4-a716-446655440000" }),
      });

      expect(res.status).toBe(200);
    });
  });

  // --- POST /households/:id/switch ---
  describe("POST /households/:id/switch", () => {
    it("should return household data when user is a member", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("member");
      mockRepo.findById.mockResolvedValue({
        id: "hh-1",
        name: "Personal",
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const app = createApp();
      const res = await app.request("/households/hh-1/switch", {
        method: "POST",
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.household.name).toBe("Personal");
      expect(body.data.role).toBe("member");
    });

    it("should return 403 when not a member", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue(null);

      const app = createApp();
      const res = await app.request("/households/hh-other/switch", {
        method: "POST",
      });

      expect(res.status).toBe(403);
    });
  });

  // --- GET /households/:id/members ---
  describe("GET /households/:id/members", () => {
    it("should list members when user is a member", async () => {
      authenticatedSession();
      mockRepo.getMemberRole.mockResolvedValue("member");
      mockRepo.getMembers.mockResolvedValue([
        {
          id: "m-1",
          userId: "user-1",
          role: "owner",
          createdAt: new Date(),
          userName: "Test User",
          userEmail: "test@example.com",
        },
      ]);

      const app = createApp();
      const res = await app.request("/households/hh-1/members", {
        method: "GET",
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toHaveLength(1);
    });
  });
});
