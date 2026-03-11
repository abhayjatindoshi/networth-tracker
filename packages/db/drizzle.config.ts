import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: [
    "./src/schema/users.ts",
    "./src/schema/sessions.ts",
    "./src/schema/oauth-accounts.ts",
    "./src/schema/verification-tokens.ts",
    "./src/schema/households.ts",
    "./src/schema/household-members.ts",
    "./src/schema/household-invitations.ts",
    "./src/schema/email-connections.ts",
    "./src/schema/email-sync-log.ts",
    "./src/schema/financial-accounts.ts",
    "./src/schema/balance-snapshots.ts",
    "./src/schema/transactions.ts",
  ],
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env["DATABASE_URL"]!,
  },
});
