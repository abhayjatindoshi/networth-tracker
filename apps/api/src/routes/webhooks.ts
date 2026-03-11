import { Hono } from "hono";
import { inngest } from "../inngest/index";
import { emailConnectionRepository } from "@myapp/db";

export const webhookRoutes = new Hono();

/**
 * POST /webhooks/gmail — receives Gmail Pub/Sub push notifications.
 *
 * Gmail push notification payload:
 * { "message": { "data": "<base64>", "messageId": "..." }, "subscription": "..." }
 *
 * The base64 data decodes to: { "emailAddress": "...", "historyId": 12345 }
 */
webhookRoutes.post("/gmail", async (c) => {
  try {
    const body = (await c.req.json()) as {
      message?: { data?: string; messageId?: string };
      subscription?: string;
    };

    if (!body.message?.data) {
      return c.json({ error: { message: "Missing message data", code: "BAD_REQUEST" } }, 400);
    }

    const decoded = Buffer.from(body.message.data, "base64").toString("utf-8");
    let notificationData: { emailAddress?: string; historyId?: number };

    try {
      notificationData = JSON.parse(decoded) as { emailAddress?: string; historyId?: number };
    } catch {
      return c.json({ error: { message: "Invalid notification data", code: "BAD_REQUEST" } }, 400);
    }

    if (!notificationData.emailAddress) {
      return c.json({ error: { message: "Missing emailAddress in notification", code: "BAD_REQUEST" } }, 400);
    }

    // Find the connection for this email address
    const connections = await emailConnectionRepository.findActiveConnections();
    const matching = connections.filter(
      (c) => c.provider === "gmail" && c.emailAddress === notificationData.emailAddress,
    );

    // Send Inngest event for each matching connection
    for (const connection of matching) {
      await inngest.send({
        name: "email/new-messages",
        data: {
          connectionId: connection.id,
          householdId: connection.householdId,
        },
      });
    }

    return c.json({ received: true }, 200);
  } catch (err) {
    console.error("[POST /webhooks/gmail] Error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});

/**
 * POST /webhooks/outlook — receives Outlook webhook notifications.
 *
 * Validation: POST with ?validationToken=xxx — must return the token as plain text.
 * Notification: POST with { "value": [{ "resourceData": {...}, "changeType": "created" }] }
 */
webhookRoutes.post("/outlook", async (c) => {
  try {
    // Handle subscription validation
    const validationToken = c.req.query("validationToken");
    if (validationToken) {
      return c.text(validationToken, 200);
    }

    const body = (await c.req.json()) as {
      value?: {
        subscriptionId?: string;
        changeType?: string;
        resource?: string;
        resourceData?: {
          id?: string;
          "@odata.type"?: string;
        };
        clientState?: string;
      }[];
    };

    if (!body.value || body.value.length === 0) {
      return c.json({ received: true }, 200);
    }

    // Find connections that match the subscription
    const connections = await emailConnectionRepository.findActiveConnections();
    const outlookConnections = connections.filter((c) => c.provider === "outlook");

    // For each notification, trigger processing for all outlook connections
    // In production, you'd match by subscription ID stored in the connection
    for (const connection of outlookConnections) {
      await inngest.send({
        name: "email/new-messages",
        data: {
          connectionId: connection.id,
          householdId: connection.householdId,
        },
      });
    }

    return c.json({ received: true }, 200);
  } catch (err) {
    console.error("[POST /webhooks/outlook] Error:", err);
    return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
  }
});
