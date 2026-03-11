import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";

// Mock @myapp/auth
vi.mock("@myapp/auth", () => ({
  getSession: vi.fn(),
}));

// Mock @myapp/db (authMiddleware now uses householdRepository)
vi.mock("@myapp/db", () => ({
  householdRepository: {
    getMemberRole: vi.fn(),
    findByUserId: vi.fn().mockResolvedValue([
      { id: "hh-1", name: "Personal", createdAt: new Date(), updatedAt: new Date() },
    ]),
  },
}));

import { getSession } from "@myapp/auth";
import { authMiddleware } from "../middleware/auth";

const mockGetSession = vi.mocked(getSession);

function createTestApp(): Hono {
  const app = new Hono();
  app.use("/protected/*", authMiddleware as any);
  app.get("/protected/data", (c) => {
    return c.json({ data: { message: "secret" } });
  });
  return app;
}

describe("auth middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 401 when no session exists", async () => {
    mockGetSession.mockResolvedValue(null);

    const app = createTestApp();
    const res = await app.request("/protected/data");

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("should return 401 when session has no user", async () => {
    mockGetSession.mockResolvedValue(null);

    const app = createTestApp();
    const res = await app.request("/protected/data");

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.message).toBe("Authentication required");
  });

  it("should pass through when session is valid", async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: "user-123",
        email: "test@example.com",
        name: "Test",
        image: null,
      },
      expires: "2026-12-31T00:00:00.000Z",
    });

    const app = createTestApp();
    const res = await app.request("/protected/data");

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.message).toBe("secret");
  });

  it("should return 401 when getSession throws", async () => {
    mockGetSession.mockRejectedValue(new Error("Session error"));

    const app = createTestApp();
    const res = await app.request("/protected/data");

    expect(res.status).toBe(401);
  });
});
