import { inngest } from "../client";
import {
  emailConnectionRepository,
  emailSyncLogRepository,
  financialAccountRepository,
  balanceSnapshotRepository,
  transactionRepository,
} from "@myapp/db";
import { decrypt } from "@myapp/utils";
import {
  fetchGmailMessages,
  fetchOutlookMessages,
  sanitizeEmailBody,
  classifyEmail,
  isLikelyBankEmail,
  extractFinancialData,
} from "@myapp/email";
import type { EmailMessage } from "@myapp/email";
import type { EmailExtraction } from "@myapp/shared-types";

function getEncryptionKey(): string {
  const key = process.env["ENCRYPTION_KEY"];
  if (!key || key.length !== 64) {
    throw new Error("ENCRYPTION_KEY must be a 64-character hex string");
  }
  return key;
}

function getOpenAIKey(): string {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) {
    throw new Error("OPENAI_API_KEY must be set");
  }
  return key;
}

export const processEmailMessages = inngest.createFunction(
  {
    id: "email/process-messages",
    name: "Process Email Messages",
    concurrency: { limit: 5 },
  },
  { event: "email/new-messages" },
  async ({ event, step }) => {
    const { connectionId, householdId } = event.data as {
      connectionId: string;
      householdId: string;
    };

    // Create sync log entry
    const syncLog = await step.run("create-sync-log", async () => {
      return emailSyncLogRepository.create({
        emailConnectionId: connectionId,
        householdId,
      });
    });

    // Step 1: Fetch emails
    const emails = await step.run("fetch-emails", async () => {
      const connection = await emailConnectionRepository.findById(connectionId, householdId);
      if (!connection || connection.status !== "active") {
        throw new Error(`Connection ${connectionId} is not active or not found`);
      }

      const encryptionKey = getEncryptionKey();
      const accessToken = decrypt(connection.encryptedAccessToken, encryptionKey);

      const fetchOptions = {
        accessToken,
        after: connection.lastSyncedAt ?? undefined,
        maxResults: 100,
      };

      let messages: EmailMessage[];
      if (connection.provider === "gmail") {
        messages = await fetchGmailMessages(fetchOptions);
      } else if (connection.provider === "outlook") {
        messages = await fetchOutlookMessages(fetchOptions);
      } else {
        throw new Error(`Unknown provider: ${connection.provider}`);
      }

      return messages;
    });

    // Step 2: Classify emails
    const bankEmails = await step.run("classify-emails", async () => {
      const openaiKey = getOpenAIKey();
      const financial: EmailMessage[] = [];

      for (const email of emails) {
        const bodyPreview = (email.textBody || email.htmlBody).slice(0, 500);

        // Fast heuristic check first
        const heuristic = isLikelyBankEmail(email.subject, email.from);
        if (heuristic.confidence >= 0.9) {
          financial.push(email);
          continue;
        }
        if (heuristic.confidence <= 0.1) {
          continue;
        }

        // Ambiguous — use LLM
        const result = await classifyEmail(
          email.subject,
          email.from,
          bodyPreview,
          openaiKey,
        );

        if (result.isFinancial && result.confidence >= 0.5) {
          financial.push(email);
        }
      }

      return financial;
    });

    // Step 3: Extract financial data
    const extractions = await step.run("extract-financial-data", async () => {
      const openaiKey = getOpenAIKey();
      const results: EmailExtraction[] = [];

      for (const email of bankEmails) {
        const body = email.htmlBody
          ? sanitizeEmailBody(email.htmlBody)
          : email.textBody;

        const extraction = await extractFinancialData(
          body,
          email.subject,
          email.from,
          openaiKey,
        );

        if (extraction) {
          results.push(extraction);
        }
      }

      return results;
    });

    // Step 4: Store data
    await step.run("store-data", async () => {
      for (const extraction of extractions) {
        // 1. Upsert financial account
        const account = await financialAccountRepository.upsert(householdId, {
          institutionName: extraction.institutionName,
          accountIdentifier: extraction.accountIdentifier,
          accountType: extraction.accountType,
          accountNumberLast4: extraction.metadata.accountNumberLast4,
          micr: extraction.metadata.micr,
          swift: extraction.metadata.swift,
          currentBalance: extraction.balances?.current,
          availableBalance: extraction.balances?.available,
        });

        // 2. Insert balance snapshot (if balance present)
        if (extraction.balances?.current !== undefined) {
          await balanceSnapshotRepository.insert(
            householdId,
            account.id,
            extraction.balances.current,
            new Date(),
          );
        }

        // 3. Insert transactions (with dedup)
        if (extraction.transactions.length > 0) {
          await transactionRepository.insertBatch(
            householdId,
            account.id,
            extraction.transactions,
          );
        }
      }

      // Update sync log
      await emailSyncLogRepository.complete(syncLog.id, {
        status: extractions.length > 0 ? "success" : "partial",
        emailsFetched: emails.length,
        emailsParsed: extractions.length,
        errors:
          bankEmails.length > extractions.length
            ? `${bankEmails.length - extractions.length} emails could not be parsed`
            : undefined,
      });

      // Update last synced timestamp
      await emailConnectionRepository.updateLastSynced(connectionId);
    });

    return {
      connectionId,
      householdId,
      emailsFetched: emails.length,
      bankEmailsFound: bankEmails.length,
      extractionsStored: extractions.length,
    };
  },
);
