import { Hono } from "hono";
import { z } from "zod/v4";
import { createHmac, timingSafeEqual } from "node:crypto";
import { emailConnectionRepository, emailSyncLogRepository } from "@myapp/db";
import { encrypt, decrypt } from "@myapp/utils";
import { createGmailAdapter } from "@myapp/email/providers/gmail";
import { createOutlookAdapter } from "@myapp/email/providers/outlook";
import type { EmailOAuthAdapter } from "@myapp/email/providers/types";
import { authMiddleware, householdMiddleware } from "../middleware/auth";
import type { AuthContext } from "../middleware/auth";
import { inngest } from "../inngest/index";

type Env = {
  Variables: {
    auth: AuthContext;
  };
};

export const emailRoutes = new Hono<Env>();

// All routes require auth
emailRoutes.use("*", authMiddleware as any);

// --- State token helpers (HMAC-signed, not a full JWT) ---

function signState(payload: Record<string, string>, secret: string): string {
  const data = JSON.stringify(payload);
  const encoded = Buffer.from(data).toString("base64url");
  const signature = createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

function verifyState(token: string, secret: string): Record<string, string> | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  const expected = createHmac("sha256", secret).update(encoded!).digest("base64url");

  if (!timingSafeEqual(Buffer.from(signature!), Buffer.from(expected))) {
    return null;
  }

  try {
    const data = Buffer.from(encoded!, "base64url").toString("utf8");
    return JSON.parse(data) as Record<string, string>;
  } catch {
    return null;
  }
}

function getAdapter(provider: string): EmailOAuthAdapter | null {
  if (provider === "gmail") {
    const clientId = process.env["GOOGLE_CLIENT_ID"];
    const clientSecret = process.env["GOOGLE_CLIENT_SECRET"];
    if (!clientId || !clientSecret) return null;
    return createGmailAdapter(clientId, clientSecret);
  }
  if (provider === "outlook") {
    const clientId = process.env["MICROSOFT_CLIENT_ID"];
    const clientSecret = process.env["MICROSOFT_CLIENT_SECRET"];
    if (!clientId || !clientSecret) return null;
    return createOutlookAdapter(clientId, clientSecret);
  }
  return null;
}

function getEncryptionKey(): string {
  const key = process.env["ENCRYPTION_KEY"];
  if (!key || key.length !== 64) {
    throw new Error("ENCRYPTION_KEY must be a 64-character hex string");
  }
  return key;
}

function getAuthSecret(): string {
  const secret = process.env["AUTH_SECRET"] ?? process.env["ENCRYPTION_KEY"];
  if (!secret) throw new Error("AUTH_SECRET or ENCRYPTION_KEY must be set");
  return secret;
}

function getRedirectUri(): string {
  const apiUrl = process.env["API_URL"] ?? "http://localhost:3001";
  return `${apiUrl}/email/callback`;
}

function getFrontendUrl(): string {
  return process.env["NEXT_PUBLIC_APP_URL"] ?? "http://localhost:3000";
}

const providerSchema = z.enum(["gmail", "outlook"]);

/** GET /email/connect?provider=gmail|outlook — redirects to OAuth provider */
emailRoutes.get("/connect", householdMiddleware as any, async (c) => {
  try {
    const provider = c.req.query("provider");
    const parsed = providerSchema.safeParse(provider);
    if (!parsed.success) {
      return c.json(
        { error: { message: "Invalid provider. Must be 'gmail' or 'outlook'.", code: "VALIDATION_ERROR" } },
        400,
      );
    }

    const auth = c.get("auth");
    const adapter = getAdapter(parsed.data);
    if (!adapter) {
      return c.json(
        { error: { message: "Provider not configured", code: "PROVIDER_NOT_CONFIGURED" } },
        500,
      );
    }

    const state = signState(
      {
        userId: auth.userId,
        householdId: auth.activeHouseholdId!,
        provider: parsed.data,
      },
      getAuthSecret(),
    );

    const authUrl = adapter.getAuthorizationUrl(state, getRedirectUri());
    return c.redirect(authUrl);
  } catch (err) {
    console.error("[GET /email/connect] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** GET /email/callback — handles OAuth callback, stores tokens */
emailRoutes.get("/callback", async (c) => {
  const frontendUrl = getFrontendUrl();

  try {
    const code = c.req.query("code");
    const stateParam = c.req.query("state");
    const error = c.req.query("error");

    if (error) {
      return c.redirect(`${frontendUrl}/email/connected?status=error&message=${encodeURIComponent(error)}`);
    }

    if (!code || !stateParam) {
      return c.redirect(`${frontendUrl}/email/connected?status=error&message=${encodeURIComponent("Missing code or state")}`);
    }

    const stateData = verifyState(stateParam, getAuthSecret());
    if (!stateData || !stateData["userId"] || !stateData["householdId"] || !stateData["provider"]) {
      return c.redirect(`${frontendUrl}/email/connected?status=error&message=${encodeURIComponent("Invalid state parameter")}`);
    }

    const { userId, householdId, provider } = stateData;
    const adapter = getAdapter(provider);
    if (!adapter) {
      return c.redirect(`${frontendUrl}/email/connected?status=error&message=${encodeURIComponent("Provider not configured")}`);
    }

    const tokens = await adapter.exchangeCode(code, getRedirectUri());
    const encryptionKey = getEncryptionKey();

    await emailConnectionRepository.create({
      householdId,
      userId,
      provider,
      emailAddress: tokens.email,
      encryptedAccessToken: encrypt(tokens.accessToken, encryptionKey),
      encryptedRefreshToken: encrypt(tokens.refreshToken, encryptionKey),
      tokenExpiresAt: tokens.expiresAt,
      scopes: tokens.scopes,
      status: "active",
    });

    return c.redirect(`${frontendUrl}/email/connected?status=success`);
  } catch (err) {
    console.error("[GET /email/callback] Error:", err);
    return c.redirect(`${frontendUrl}/email/connected?status=error&message=${encodeURIComponent("Connection failed")}`);
  }
});

/** GET /email/connections — list connections for active household */
emailRoutes.get("/connections", householdMiddleware as any, async (c) => {
  try {
    const auth = c.get("auth");
    const connections = await emailConnectionRepository.findByHousehold(auth.activeHouseholdId!);

    // Strip encrypted tokens from response
    const sanitized = connections.map((conn) => ({
      id: conn.id,
      provider: conn.provider,
      emailAddress: conn.emailAddress,
      status: conn.status,
      lastSyncedAt: conn.lastSyncedAt,
      createdAt: conn.createdAt,
    }));

    return c.json({ data: sanitized }, 200);
  } catch (err) {
    console.error("[GET /email/connections] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** DELETE /email/connections/:id — disconnect an email connection */
emailRoutes.delete("/connections/:id", householdMiddleware as any, async (c) => {
  try {
    const connectionId = c.req.param("id");
    const auth = c.get("auth");

    const connection = await emailConnectionRepository.findById(
      connectionId,
      auth.activeHouseholdId!,
    );

    if (!connection) {
      return c.json(
        { error: { message: "Connection not found", code: "NOT_FOUND" } },
        404,
      );
    }

    await emailConnectionRepository.remove(connectionId, auth.activeHouseholdId!);
    return c.body(null, 204);
  } catch (err) {
    console.error("[DELETE /email/connections/:id] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** POST /email/connections/:id/sync — trigger manual re-scan */
emailRoutes.post("/connections/:id/sync", householdMiddleware as any, async (c) => {
  try {
    const connectionId = c.req.param("id");
    const auth = c.get("auth");

    const connection = await emailConnectionRepository.findById(
      connectionId,
      auth.activeHouseholdId!,
    );

    if (!connection) {
      return c.json(
        { error: { message: "Connection not found", code: "NOT_FOUND" } },
        404,
      );
    }

    if (connection.status !== "active") {
      return c.json(
        { error: { message: "Connection is not active", code: "CONNECTION_INACTIVE" } },
        400,
      );
    }

    await inngest.send({
      name: "email/new-messages",
      data: {
        connectionId: connection.id,
        householdId: auth.activeHouseholdId!,
      },
    });

    return c.json({ data: { message: "Sync triggered" } }, 202);
  } catch (err) {
    console.error("[POST /email/connections/:id/sync] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** GET /email/connections/:id/status — returns sync status */
emailRoutes.get("/connections/:id/status", householdMiddleware as any, async (c) => {
  try {
    const connectionId = c.req.param("id");
    const auth = c.get("auth");

    const connection = await emailConnectionRepository.findById(
      connectionId,
      auth.activeHouseholdId!,
    );

    if (!connection) {
      return c.json(
        { error: { message: "Connection not found", code: "NOT_FOUND" } },
        404,
      );
    }

    const syncLogs = await emailSyncLogRepository.findByConnection(connectionId);
    const latestLog = syncLogs.length > 0
      ? syncLogs.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())[0]
      : null;

    const totalFetched = syncLogs.reduce((sum, log) => sum + log.emailsFetched, 0);
    const totalParsed = syncLogs.reduce((sum, log) => sum + log.emailsParsed, 0);
    const unprocessedCount = totalFetched - totalParsed;

    return c.json({
      data: {
        connectionId: connection.id,
        status: connection.status,
        lastSyncedAt: connection.lastSyncedAt,
        emailsFetched: totalFetched,
        emailsParsed: totalParsed,
        unprocessedCount: unprocessedCount > 0 ? unprocessedCount : 0,
        latestSync: latestLog
          ? {
              status: latestLog.status,
              emailsFetched: latestLog.emailsFetched,
              emailsParsed: latestLog.emailsParsed,
              errors: latestLog.errors,
              startedAt: latestLog.startedAt,
              completedAt: latestLog.completedAt,
            }
          : null,
      },
    }, 200);
  } catch (err) {
    console.error("[GET /email/connections/:id/status] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});
