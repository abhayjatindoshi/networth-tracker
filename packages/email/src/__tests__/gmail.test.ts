import { describe, it, expect, vi, beforeEach } from "vitest";
import { createGmailAdapter } from "../providers/gmail";

const CLIENT_ID = "test-client-id";
const CLIENT_SECRET = "test-client-secret";

describe("Gmail OAuth adapter", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("getAuthorizationUrl", () => {
    it("should generate correct authorization URL with expected params", () => {
      const adapter = createGmailAdapter(CLIENT_ID, CLIENT_SECRET);
      const url = adapter.getAuthorizationUrl("test-state", "http://localhost:3001/email/callback");

      const parsed = new URL(url);
      expect(parsed.origin).toBe("https://accounts.google.com");
      expect(parsed.pathname).toBe("/o/oauth2/v2/auth");
      expect(parsed.searchParams.get("client_id")).toBe(CLIENT_ID);
      expect(parsed.searchParams.get("redirect_uri")).toBe("http://localhost:3001/email/callback");
      expect(parsed.searchParams.get("response_type")).toBe("code");
      expect(parsed.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/gmail.readonly");
      expect(parsed.searchParams.get("access_type")).toBe("offline");
      expect(parsed.searchParams.get("prompt")).toBe("consent");
      expect(parsed.searchParams.get("state")).toBe("test-state");
    });
  });

  describe("exchangeCode", () => {
    it("should parse token response correctly", async () => {
      const mockTokenResponse = {
        access_token: "test-access-token",
        refresh_token: "test-refresh-token",
        expires_in: 3600,
        scope: "https://www.googleapis.com/auth/gmail.readonly",
      };

      const mockUserResponse = {
        email: "user@gmail.com",
      };

      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes("oauth2.googleapis.com/token")) {
          return new Response(JSON.stringify(mockTokenResponse), { status: 200 });
        }
        if (url.includes("googleapis.com/oauth2/v2/userinfo")) {
          return new Response(JSON.stringify(mockUserResponse), { status: 200 });
        }
        return new Response("Not found", { status: 404 });
      });

      const adapter = createGmailAdapter(CLIENT_ID, CLIENT_SECRET);
      const result = await adapter.exchangeCode("test-code", "http://localhost:3001/email/callback");

      expect(result.accessToken).toBe("test-access-token");
      expect(result.refreshToken).toBe("test-refresh-token");
      expect(result.email).toBe("user@gmail.com");
      expect(result.scopes).toBe("https://www.googleapis.com/auth/gmail.readonly");
      expect(result.expiresAt).toBeInstanceOf(Date);
      expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());

      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });

    it("should throw on token exchange failure", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response("Bad request", { status: 400 }),
      );

      const adapter = createGmailAdapter(CLIENT_ID, CLIENT_SECRET);
      await expect(
        adapter.exchangeCode("bad-code", "http://localhost:3001/email/callback"),
      ).rejects.toThrow("Gmail token exchange failed");
    });
  });

  describe("refreshAccessToken", () => {
    it("should refresh token successfully", async () => {
      const mockRefreshResponse = {
        access_token: "new-access-token",
        expires_in: 3600,
      };

      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify(mockRefreshResponse), { status: 200 }),
      );

      const adapter = createGmailAdapter(CLIENT_ID, CLIENT_SECRET);
      const result = await adapter.refreshAccessToken("test-refresh-token");

      expect(result.accessToken).toBe("new-access-token");
      expect(result.expiresAt).toBeInstanceOf(Date);
    });

    it("should throw on refresh failure", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response("Unauthorized", { status: 401 }),
      );

      const adapter = createGmailAdapter(CLIENT_ID, CLIENT_SECRET);
      await expect(
        adapter.refreshAccessToken("expired-token"),
      ).rejects.toThrow("Gmail token refresh failed");
    });
  });
});
