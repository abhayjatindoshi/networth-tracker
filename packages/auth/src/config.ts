import type { AuthConfig } from "@auth/core";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import Google from "@auth/core/providers/google";
import MicrosoftEntraId from "@auth/core/providers/microsoft-entra-id";
import { db, householdRepository } from "@myapp/db";
import {
  users,
  oauthAccounts,
  sessions,
  verificationTokens,
} from "@myapp/db/schema";

export const authConfig: AuthConfig = {
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: oauthAccounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  providers: [
    Google({
      clientId: process.env["GOOGLE_CLIENT_ID"],
      clientSecret: process.env["GOOGLE_CLIENT_SECRET"],
    }),
    MicrosoftEntraId({
      clientId: process.env["MICROSOFT_CLIENT_ID"],
      clientSecret: process.env["MICROSOFT_CLIENT_SECRET"],
    }),
  ],
  session: {
    strategy: "database",
  },
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
  events: {
    async createUser(message) {
      const userId = message.user.id;
      const email = message.user.email;
      if (!userId || !email) return;

      // Auto-create default "Personal" household on first sign-up
      await householdRepository.create("Personal", userId);

      // Check for pending household invitations and auto-add
      const pendingInvitations =
        await householdRepository.findPendingInvitations(email);
      for (const invitation of pendingInvitations) {
        try {
          await householdRepository.addMember(
            invitation.householdId,
            userId,
            invitation.role as "member" | "viewer",
          );
          await householdRepository.deleteInvitation(invitation.id);
        } catch {
          // Silently skip duplicate membership errors
        }
      }
    },
  },
  trustHost: true,
  secret: process.env["AUTH_SECRET"],
};
