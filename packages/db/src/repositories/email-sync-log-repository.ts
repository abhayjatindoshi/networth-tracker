import { eq } from "drizzle-orm";
import { db } from "../client";
import { emailSyncLog } from "../schema/email-sync-log";
import type { InferSelectModel } from "drizzle-orm";

export type SyncLog = InferSelectModel<typeof emailSyncLog>;

interface CreateSyncLogData {
  emailConnectionId: string;
  householdId: string;
}

interface CompleteSyncLogData {
  status: "success" | "partial" | "failed";
  emailsFetched: number;
  emailsParsed: number;
  errors?: string;
}

export const emailSyncLogRepository = {
  async create(data: CreateSyncLogData): Promise<SyncLog> {
    const [log] = await db
      .insert(emailSyncLog)
      .values({
        emailConnectionId: data.emailConnectionId,
        householdId: data.householdId,
        status: "running",
        startedAt: new Date(),
      })
      .returning();
    return log;
  },

  async complete(id: string, results: CompleteSyncLogData): Promise<void> {
    await db
      .update(emailSyncLog)
      .set({
        status: results.status,
        emailsFetched: results.emailsFetched,
        emailsParsed: results.emailsParsed,
        errors: results.errors ?? null,
        completedAt: new Date(),
      })
      .where(eq(emailSyncLog.id, id));
  },

  async findByConnection(connectionId: string): Promise<SyncLog[]> {
    return db
      .select()
      .from(emailSyncLog)
      .where(eq(emailSyncLog.emailConnectionId, connectionId));
  },

  async findLatestByConnection(connectionId: string): Promise<SyncLog | null> {
    const [log] = await db
      .select()
      .from(emailSyncLog)
      .where(eq(emailSyncLog.emailConnectionId, connectionId))
      .orderBy(emailSyncLog.startedAt)
      .limit(1);
    return log ?? null;
  },
};
