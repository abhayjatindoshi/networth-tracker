import { inngest } from "../client";
import { emailConnectionRepository } from "@myapp/db";

export const emailSyncCron = inngest.createFunction(
  { id: "email/sync-cron", name: "Sync All Email Connections" },
  { cron: "*/15 * * * *" },
  async ({ step }) => {
    const connections = await step.run("fetch-active-connections", async () => {
      return emailConnectionRepository.findActiveConnections();
    });

    const events = connections.map((connection) => ({
      name: "email/new-messages" as const,
      data: {
        connectionId: connection.id,
        householdId: connection.householdId,
      },
    }));

    if (events.length > 0) {
      await step.sendEvent("send-sync-events", events);
    }

    return { connectionsTriggered: events.length };
  },
);
