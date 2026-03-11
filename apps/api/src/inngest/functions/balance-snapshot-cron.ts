import { inngest } from "../client";
import {
  financialAccountRepository,
  balanceSnapshotRepository,
} from "@myapp/db";

export const balanceSnapshotCron = inngest.createFunction(
  {
    id: "balance/snapshot",
    name: "Daily Balance Snapshot",
  },
  { cron: "0 0 * * *" },
  async ({ step }) => {
    const accounts = await step.run("fetch-active-accounts", async () => {
      return financialAccountRepository.findByHousehold("*", { isActive: true })
        .catch(() => []);
    });

    // We need all active accounts across all households.
    // Since findByHousehold requires a householdId, use a raw approach instead.
    const allAccounts = await step.run("fetch-all-active-accounts", async () => {
      // Use the DB directly to get all active accounts
      const { db, financialAccounts } = await import("@myapp/db");
      const { eq } = await import("drizzle-orm");

      return db
        .select()
        .from(financialAccounts)
        .where(eq(financialAccounts.isActive, true));
    });

    let snapshotCount = 0;

    await step.run("create-snapshots", async () => {
      const today = new Date();

      for (const account of allAccounts) {
        if (account.currentBalance !== null) {
          await balanceSnapshotRepository.insert(
            account.householdId,
            account.id,
            parseFloat(account.currentBalance),
            today,
          );
          snapshotCount++;
        }
      }
    });

    return {
      accountsProcessed: allAccounts.length,
      snapshotsCreated: snapshotCount,
    };
  },
);
