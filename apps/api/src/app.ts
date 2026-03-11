import { Hono } from "hono";
import { cors } from "hono/cors";
import { serve as serveInngest } from "inngest/hono";
import { authRoutes } from "./routes/auth";
import { householdRoutes } from "./routes/households";
import { emailRoutes } from "./routes/email";
import { webhookRoutes } from "./routes/webhooks";
import { accountRoutes } from "./routes/accounts";
import { dashboardRoutes } from "./routes/dashboard";
import { inngest, inngestFunctions } from "./inngest/index";

export const app = new Hono();

app.use("*", cors({
  origin: process.env["NEXT_PUBLIC_APP_URL"] ?? "http://localhost:3000",
  credentials: true,
}));

app.get("/health", (c) => {
  return c.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/", (c) => {
  return c.json({ name: "@myapp/api", version: "0.0.0" });
});

// Auth routes
app.route("/auth", authRoutes);

// Household routes
app.route("/households", householdRoutes);

// Email connection routes
app.route("/email", emailRoutes);

// Account & transaction routes
app.route("/accounts", accountRoutes);

// Dashboard routes
app.route("/dashboard", dashboardRoutes);

// Webhook routes (no auth — called by external services)
app.route("/webhooks", webhookRoutes);

// Inngest serve handler
app.on(
  ["GET", "POST", "PUT"],
  "/api/inngest",
  serveInngest({ client: inngest, functions: inngestFunctions }),
);
