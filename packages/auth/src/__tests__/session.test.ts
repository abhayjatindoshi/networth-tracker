import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AuthUser } from "../session";

// Mock @auth/core
vi.mock("@auth/core", () => ({
  Auth: vi.fn(),
}));

// Mock the auth config
vi.mock("../config", () => ({
  authConfig: {},
}));

import { Auth } from "@auth/core";
import { getCurrentUser, requireAuth, getSession } from "../session";

const mockAuth = vi.mocked(Auth);

function createMockRequest(url = "http://localhost:3001"): Request {
  return new Request(url, {
    headers: new Headers({ cookie: "authjs.session-token=test-token" }),
  });
}

describe("getSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return session when valid session exists", async () => {
    const mockSession = {
      user: {
        id: "user-123",
        email: "test@example.com",
        name: "Test User",
        image: null,
      },
      expires: "2026-12-31T00:00:00.000Z",
    };

    mockAuth.mockResolvedValue(
      new Response(JSON.stringify(mockSession), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const session = await getSession(createMockRequest());
    expect(session).not.toBeNull();
    expect(session!.user.id).toBe("user-123");
    expect(session!.user.email).toBe("test@example.com");
  });

  it("should return null when no session exists", async () => {
    mockAuth.mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const session = await getSession(createMockRequest());
    expect(session).toBeNull();
  });
});

describe("getCurrentUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return user when authenticated", async () => {
    mockAuth.mockResolvedValue(
      new Response(
        JSON.stringify({
          user: {
            id: "user-456",
            email: "user@example.com",
            name: "Another User",
            image: "https://example.com/avatar.jpg",
          },
          expires: "2026-12-31T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const user = await getCurrentUser(createMockRequest());
    expect(user).not.toBeNull();
    expect(user!.id).toBe("user-456");
    expect(user!.email).toBe("user@example.com");
  });

  it("should return null when not authenticated", async () => {
    mockAuth.mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const user = await getCurrentUser(createMockRequest());
    expect(user).toBeNull();
  });
});

describe("requireAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return user when authenticated", async () => {
    mockAuth.mockResolvedValue(
      new Response(
        JSON.stringify({
          user: {
            id: "user-789",
            email: "auth@example.com",
            name: "Auth User",
            image: null,
          },
          expires: "2026-12-31T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const user: AuthUser = await requireAuth(createMockRequest());
    expect(user.id).toBe("user-789");
    expect(user.email).toBe("auth@example.com");
  });

  it("should throw when not authenticated", async () => {
    mockAuth.mockResolvedValue(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await expect(requireAuth(createMockRequest())).rejects.toThrow(
      "UNAUTHORIZED",
    );
  });
});
