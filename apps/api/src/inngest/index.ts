import { emailRefreshTokens } from "./functions/email-refresh-tokens";
import { emailDisconnectCheck } from "./functions/email-disconnect-check";
import { processEmailMessages } from "./functions/email-process-messages";
import { emailSyncCron } from "./functions/email-sync-cron";
import { balanceSnapshotCron } from "./functions/balance-snapshot-cron";

export const inngestFunctions = [
  emailRefreshTokens,
  emailDisconnectCheck,
  processEmailMessages,
  emailSyncCron,
  balanceSnapshotCron,
];

export { inngest } from "./client";
