import { inngest } from "../client";
import { emailConnectionRepository } from "@myapp/db";
import { decrypt, encrypt } from "@myapp/utils";
import { createGmailAdapter } from "@myapp/email/providers/gmail";
import { createOutlookAdapter } from "@myapp/email/providers/outlook";
import type { EmailOAuthAdapter } from "@myapp/email/providers/types";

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

export const emailRefreshTokens = inngest.createFunction(
  { id: "email/refresh-tokens", name: "Refresh Expiring Email Tokens" },
  { cron: "*/30 * * * *" },
  async ({ step }) => {
    const connections = await step.run("fetch-expiring-connections", async () => {
      const all = await emailConnectionRepository.findActiveConnections();
      const tenMinutesFromNow = new Date(Date.now() + 10 * 60 * 1000);
      return all.filter(
        (c) => c.tokenExpiresAt && c.tokenExpiresAt <= tenMinutesFromNow,
      );
    });

    for (const connection of connections) {
      await step.run(`refresh-${connection.id}`, async () => {
        const adapter = getAdapter(connection.provider);
        if (!adapter) {
          console.error(`No adapter for provider: ${connection.provider}`);
          return;
        }

        const encryptionKey = getEncryptionKey();

        if (!connection.encryptedRefreshToken) {
          await emailConnectionRepository.updateStatus(connection.id, "disconnected");
          return;
        }

        try {
          const refreshToken = decrypt(connection.encryptedRefreshToken, encryptionKey);
          const result = await adapter.refreshAccessToken(refreshToken);

          await emailConnectionRepository.updateTokens(connection.id, {
            encryptedAccessToken: encrypt(result.accessToken, encryptionKey),
            tokenExpiresAt: result.expiresAt,
          });
        } catch (err) {
          console.error(`Failed to refresh token for connection ${connection.id}:`, err);
          await emailConnectionRepository.updateStatus(connection.id, "disconnected");
        }
      });
    }

    return { refreshed: connections.length };
  },
);
