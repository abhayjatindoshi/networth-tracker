import { Hono } from "hono";
import { z } from "zod/v4";
import { authMiddleware, householdMiddleware } from "../middleware/auth";
import type { AuthContext } from "../middleware/auth";
import { getNetWorthSummary, getNetWorthTrend } from "../services/dashboard-service";

type Env = {
  Variables: {
    auth: AuthContext;
  };
};

export const dashboardRoutes = new Hono<Env>();

dashboardRoutes.use("*", authMiddleware as any);
dashboardRoutes.use("*", householdMiddleware as any);

const trendRangeSchema = z.enum(["1M", "3M", "6M", "1Y", "ALL"]);

/** GET /dashboard/summary — net worth summary for active household */
dashboardRoutes.get("/summary", async (c) => {
  try {
    const auth = c.get("auth");
    const summary = await getNetWorthSummary(auth.activeHouseholdId!);
    return c.json({ data: summary }, 200);
  } catch (err) {
    console.error("[GET /dashboard/summary] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** GET /dashboard/trend?range=3M — net worth trend data for charts */
dashboardRoutes.get("/trend", async (c) => {
  try {
    const auth = c.get("auth");
    const rawRange = c.req.query("range") ?? "3M";
    const parseResult = trendRangeSchema.safeParse(rawRange);

    if (!parseResult.success) {
      return c.json(
        { error: { message: "Invalid range. Must be one of: 1M, 3M, 6M, 1Y, ALL", code: "VALIDATION_ERROR" } },
        400,
      );
    }

    const trend = await getNetWorthTrend(
      auth.activeHouseholdId!,
      parseResult.data,
    );
    return c.json({ data: trend }, 200);
  } catch (err) {
    console.error("[GET /dashboard/trend] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});
