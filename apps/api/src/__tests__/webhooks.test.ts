import { describe, it, expect, vi, beforeEach } from "vitest";
import { Hono } from "hono";

// We test the webhook routes by importing them and mounting on a test app
// Since the routes use inngest.send and emailConnectionRepository, we mock those

// Mock modules
vi.mock("@myapp/db", () => ({
  emailConnectionRepository: {
    findActiveConnections: vi.fn(),
  },
}));

vi.mock("../inngest/index", () => ({
  inngest: {
    send: vi.fn(),
  },
}));

import { webhookRoutes } from "../routes/webhooks";
import { emailConnectionRepository } from "@myapp/db";
import { inngest } from "../inngest/index";

function createTestApp(): Hono {
  const app = new Hono();
  app.route("/webhooks", webhookRoutes);
  return app;
}

describe("Webhook Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /webhooks/gmail", () => {
    it("should process valid Gmail push notification", async () => {
      const notificationData = { emailAddress: "user@gmail.com", historyId: 12345 };
      const base64Data = Buffer.from(JSON.stringify(notificationData)).toString("base64");

      vi.mocked(emailConnectionRepository.findActiveConnections).mockResolvedValue([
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
          lastSyncedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      vi.mocked(inngest.send).mockResolvedValue(undefined as any);

      const app = createTestApp();
      const res = await app.request("/webhooks/gmail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: { data: base64Data, messageId: "123" },
          subscription: "projects/test/subscriptions/gmail-push",
        }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.received).toBe(true);
      expect(inngest.send).toHaveBeenCalledWith({
        name: "email/new-messages",
        data: { connectionId: "conn-1", householdId: "hh-1" },
      });
    });

    it("should return 400 for missing message data", async () => {
      const app = createTestApp();
      const res = await app.request("/webhooks/gmail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: {} }),
      });

      expect(res.status).toBe(400);
    });

    it("should return 400 for invalid base64 data", async () => {
      const app = createTestApp();
      const base64Data = Buffer.from("not json").toString("base64");
      const res = await app.request("/webhooks/gmail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: { data: base64Data },
        }),
      });

      // "not json" can't be parsed as JSON
      expect(res.status).toBe(400);
    });

    it("should not send events for non-matching email addresses", async () => {
      const notificationData = { emailAddress: "other@gmail.com", historyId: 12345 };
      const base64Data = Buffer.from(JSON.stringify(notificationData)).toString("base64");

      vi.mocked(emailConnectionRepository.findActiveConnections).mockResolvedValue([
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
          lastSyncedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const app = createTestApp();
      const res = await app.request("/webhooks/gmail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: { data: base64Data },
        }),
      });

      expect(res.status).toBe(200);
      expect(inngest.send).not.toHaveBeenCalled();
    });
  });

  describe("POST /webhooks/outlook", () => {
    it("should return validation token for subscription setup", async () => {
      const app = createTestApp();
      const res = await app.request(
        "/webhooks/outlook?validationToken=test-token-123",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );

      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toBe("test-token-123");
    });

    it("should process valid Outlook notification", async () => {
      vi.mocked(emailConnectionRepository.findActiveConnections).mockResolvedValue([
        {
          id: "conn-2",
          householdId: "hh-2",
          userId: "user-2",
          provider: "outlook",
          emailAddress: "user@outlook.com",
          encryptedAccessToken: "enc-token",
          encryptedRefreshToken: "enc-refresh",
          tokenExpiresAt: new Date(),
          scopes: "Mail.Read",
          status: "active",
          lastSyncedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      vi.mocked(inngest.send).mockResolvedValue(undefined as any);

      const app = createTestApp();
      const res = await app.request("/webhooks/outlook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          value: [
            {
              subscriptionId: "sub-1",
              changeType: "created",
              resource: "messages/123",
              resourceData: { id: "123", "@odata.type": "#Microsoft.Graph.Message" },
            },
          ],
        }),
      });

      expect(res.status).toBe(200);
      expect(inngest.send).toHaveBeenCalledWith({
        name: "email/new-messages",
        data: { connectionId: "conn-2", householdId: "hh-2" },
      });
    });

    it("should handle empty notification value", async () => {
      const app = createTestApp();
      const res = await app.request("/webhooks/outlook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: [] }),
      });

      expect(res.status).toBe(200);
      expect(inngest.send).not.toHaveBeenCalled();
    });
  });
});
