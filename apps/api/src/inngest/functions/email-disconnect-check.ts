import { inngest } from "../client";
import { emailConnectionRepository } from "@myapp/db";

const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

export const emailDisconnectCheck = inngest.createFunction(
  { id: "email/disconnect-check", name: "Check Email Connection Health" },
  { cron: "0 0 * * *" },
  async ({ step }) => {
    const connections = await step.run("fetch-active-connections", async () => {
      return emailConnectionRepository.findActiveConnections();
    });

    let errorCount = 0;
    let disconnectedCount = 0;

    for (const connection of connections) {
      await step.run(`check-${connection.id}`, async () => {
        const now = new Date();

        // Check for stale connections (not synced in 48 hours)
        if (connection.lastSyncedAt) {
          const timeSinceSync = now.getTime() - connection.lastSyncedAt.getTime();
          if (timeSinceSync > FORTY_EIGHT_HOURS_MS) {
            await emailConnectionRepository.updateStatus(connection.id, "error");
            errorCount++;
            return;
          }
        }

        // Check for expired refresh tokens
        if (connection.tokenExpiresAt && connection.tokenExpiresAt < now && !connection.encryptedRefreshToken) {
          await emailConnectionRepository.updateStatus(connection.id, "disconnected");
          disconnectedCount++;
        }
      });
    }

    return { checked: connections.length, errored: errorCount, disconnected: disconnectedCount };
  },
);
