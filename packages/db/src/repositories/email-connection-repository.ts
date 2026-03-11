import { eq, and } from "drizzle-orm";
import { db } from "../client";
import { emailConnections } from "../schema/email-connections";
import type { InferSelectModel, InferInsertModel } from "drizzle-orm";

export type EmailConnection = InferSelectModel<typeof emailConnections>;
export type NewEmailConnection = InferInsertModel<typeof emailConnections>;

export const emailConnectionRepository = {
  async create(data: NewEmailConnection): Promise<EmailConnection> {
    const [connection] = await db
      .insert(emailConnections)
      .values(data)
      .returning();
    return connection;
  },

  async findByHousehold(householdId: string): Promise<EmailConnection[]> {
    return db
      .select()
      .from(emailConnections)
      .where(eq(emailConnections.householdId, householdId));
  },

  async findById(
    id: string,
    householdId: string,
  ): Promise<EmailConnection | null> {
    const [connection] = await db
      .select()
      .from(emailConnections)
      .where(
        and(
          eq(emailConnections.id, id),
          eq(emailConnections.householdId, householdId),
        ),
      )
      .limit(1);
    return connection ?? null;
  },

  async findActiveConnections(): Promise<EmailConnection[]> {
    return db
      .select()
      .from(emailConnections)
      .where(eq(emailConnections.status, "active"));
  },

  async updateTokens(
    id: string,
    tokens: {
      encryptedAccessToken: string;
      encryptedRefreshToken?: string;
      tokenExpiresAt?: Date;
    },
  ): Promise<void> {
    await db
      .update(emailConnections)
      .set({
        encryptedAccessToken: tokens.encryptedAccessToken,
        ...(tokens.encryptedRefreshToken !== undefined && {
          encryptedRefreshToken: tokens.encryptedRefreshToken,
        }),
        ...(tokens.tokenExpiresAt !== undefined && {
          tokenExpiresAt: tokens.tokenExpiresAt,
        }),
        updatedAt: new Date(),
      })
      .where(eq(emailConnections.id, id));
  },

  async updateStatus(id: string, status: string): Promise<void> {
    await db
      .update(emailConnections)
      .set({ status, updatedAt: new Date() })
      .where(eq(emailConnections.id, id));
  },

  async updateLastSynced(id: string): Promise<void> {
    await db
      .update(emailConnections)
      .set({ lastSyncedAt: new Date(), updatedAt: new Date() })
      .where(eq(emailConnections.id, id));
  },

  async remove(id: string, householdId: string): Promise<void> {
    await db
      .delete(emailConnections)
      .where(
        and(
          eq(emailConnections.id, id),
          eq(emailConnections.householdId, householdId),
        ),
      );
  },
};
