import { eq, and } from "drizzle-orm";
import { db } from "../client";
import { households } from "../schema/households";
import { householdMembers } from "../schema/household-members";
import { householdInvitations } from "../schema/household-invitations";
import { users } from "../schema/users";
import type { InferSelectModel } from "drizzle-orm";

export type Household = InferSelectModel<typeof households>;
export type HouseholdMember = InferSelectModel<typeof householdMembers>;
export type HouseholdInvitation = InferSelectModel<typeof householdInvitations>;

export const householdRepository = {
  async create(name: string, ownerUserId: string): Promise<Household> {
    return await db.transaction(async (tx) => {
      const [household] = await tx
        .insert(households)
        .values({ name })
        .returning();

      await tx.insert(householdMembers).values({
        householdId: household.id,
        userId: ownerUserId,
        role: "owner",
      });

      return household;
    });
  },

  async findByUserId(userId: string): Promise<Household[]> {
    const rows = await db
      .select({
        id: households.id,
        name: households.name,
        createdAt: households.createdAt,
        updatedAt: households.updatedAt,
      })
      .from(households)
      .innerJoin(
        householdMembers,
        eq(households.id, householdMembers.householdId),
      )
      .where(eq(householdMembers.userId, userId));

    return rows;
  },

  async findById(householdId: string): Promise<Household | null> {
    const [household] = await db
      .select()
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1);

    return household ?? null;
  },

  async update(
    householdId: string,
    data: { name: string },
  ): Promise<Household> {
    const [updated] = await db
      .update(households)
      .set({ name: data.name, updatedAt: new Date() })
      .where(eq(households.id, householdId))
      .returning();

    return updated;
  },

  async remove(householdId: string): Promise<void> {
    await db.delete(households).where(eq(households.id, householdId));
  },

  async addMember(
    householdId: string,
    userId: string,
    role: "member" | "viewer",
  ): Promise<void> {
    await db.insert(householdMembers).values({
      householdId,
      userId,
      role,
    });
  },

  async removeMember(householdId: string, userId: string): Promise<void> {
    await db
      .delete(householdMembers)
      .where(
        and(
          eq(householdMembers.householdId, householdId),
          eq(householdMembers.userId, userId),
        ),
      );
  },

  async updateMemberRole(
    householdId: string,
    userId: string,
    role: string,
  ): Promise<void> {
    await db
      .update(householdMembers)
      .set({ role })
      .where(
        and(
          eq(householdMembers.householdId, householdId),
          eq(householdMembers.userId, userId),
        ),
      );
  },

  async getMemberRole(
    householdId: string,
    userId: string,
  ): Promise<string | null> {
    const [row] = await db
      .select({ role: householdMembers.role })
      .from(householdMembers)
      .where(
        and(
          eq(householdMembers.householdId, householdId),
          eq(householdMembers.userId, userId),
        ),
      )
      .limit(1);

    return row?.role ?? null;
  },

  async getMembers(
    householdId: string,
  ): Promise<
    Array<{
      id: string;
      userId: string;
      role: string;
      createdAt: Date;
      userName: string | null;
      userEmail: string;
    }>
  > {
    const rows = await db
      .select({
        id: householdMembers.id,
        userId: householdMembers.userId,
        role: householdMembers.role,
        createdAt: householdMembers.createdAt,
        userName: users.name,
        userEmail: users.email,
      })
      .from(householdMembers)
      .innerJoin(users, eq(householdMembers.userId, users.id))
      .where(eq(householdMembers.householdId, householdId));

    return rows;
  },

  async transferOwnership(
    householdId: string,
    fromUserId: string,
    toUserId: string,
  ): Promise<void> {
    await db.transaction(async (tx) => {
      await tx
        .update(householdMembers)
        .set({ role: "member" })
        .where(
          and(
            eq(householdMembers.householdId, householdId),
            eq(householdMembers.userId, fromUserId),
          ),
        );

      await tx
        .update(householdMembers)
        .set({ role: "owner" })
        .where(
          and(
            eq(householdMembers.householdId, householdId),
            eq(householdMembers.userId, toUserId),
          ),
        );
    });
  },

  async findUserByEmail(email: string): Promise<{ id: string } | null> {
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    return user ?? null;
  },

  async createInvitation(
    householdId: string,
    email: string,
    role: "member" | "viewer",
    invitedBy: string,
  ): Promise<HouseholdInvitation> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7-day expiration

    const [invitation] = await db
      .insert(householdInvitations)
      .values({ householdId, email, role, invitedBy, expiresAt })
      .returning();

    return invitation;
  },

  async findPendingInvitations(
    email: string,
  ): Promise<HouseholdInvitation[]> {
    const now = new Date();
    const rows = await db
      .select()
      .from(householdInvitations)
      .where(
        and(
          eq(householdInvitations.email, email),
        ),
      );

    // Filter non-expired in application to keep query simple
    return rows.filter((r) => r.expiresAt > now);
  },

  async deleteInvitation(invitationId: string): Promise<void> {
    await db
      .delete(householdInvitations)
      .where(eq(householdInvitations.id, invitationId));
  },

  async deleteInvitationsByEmail(
    householdId: string,
    email: string,
  ): Promise<void> {
    await db
      .delete(householdInvitations)
      .where(
        and(
          eq(householdInvitations.householdId, householdId),
          eq(householdInvitations.email, email),
        ),
      );
  },
};
