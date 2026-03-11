import { Hono } from "hono";
import { z } from "zod/v4";
import {
  financialAccountRepository,
  transactionRepository,
} from "@myapp/db";
import { authMiddleware, householdMiddleware } from "../middleware/auth";
import type { AuthContext } from "../middleware/auth";

type Env = {
  Variables: {
    auth: AuthContext;
  };
};

export const accountRoutes = new Hono<Env>();

// All routes require auth + active household
accountRoutes.use("*", authMiddleware as any);
accountRoutes.use("*", householdMiddleware as any);

// --- T5.7: Account CRUD ---

/** GET /accounts — list accounts for active household */
accountRoutes.get("/", async (c) => {
  try {
    const auth = c.get("auth");
    const activeParam = c.req.query("active");
    const isActive = activeParam === "true" ? true : activeParam === "false" ? false : undefined;

    const accounts = await financialAccountRepository.findByHousehold(
      auth.activeHouseholdId!,
      { isActive },
    );

    // Group by account type
    const grouped: Record<string, typeof accounts> = {};
    for (const account of accounts) {
      const type = account.accountType;
      if (!grouped[type]) {
        grouped[type] = [];
      }
      grouped[type].push(account);
    }

    return c.json({ data: { accounts, grouped } }, 200);
  } catch (err) {
    console.error("[GET /accounts] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** GET /accounts/:id — get single account */
accountRoutes.get("/:id", async (c) => {
  try {
    const auth = c.get("auth");
    const accountId = c.req.param("id");

    const account = await financialAccountRepository.findById(
      accountId,
      auth.activeHouseholdId!,
    );

    if (!account) {
      return c.json(
        { error: { message: "Account not found", code: "NOT_FOUND" } },
        404,
      );
    }

    return c.json({ data: account }, 200);
  } catch (err) {
    console.error("[GET /accounts/:id] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

const updateAccountSchema = z.object({
  accountName: z.string().min(1).max(255).optional(),
  accountType: z.enum(["checking", "savings", "credit_card", "loan", "investment", "other"]).optional(),
});

/** PATCH /accounts/:id — update account name/type */
accountRoutes.patch("/:id", async (c) => {
  try {
    const auth = c.get("auth");
    const accountId = c.req.param("id");

    const existing = await financialAccountRepository.findById(
      accountId,
      auth.activeHouseholdId!,
    );
    if (!existing) {
      return c.json(
        { error: { message: "Account not found", code: "NOT_FOUND" } },
        404,
      );
    }

    const body = await c.req.json();
    const parsed = updateAccountSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { message: "Invalid input", code: "VALIDATION_ERROR", details: parsed.error.issues } },
        400,
      );
    }

    const updated = await financialAccountRepository.update(
      accountId,
      auth.activeHouseholdId!,
      parsed.data,
    );

    return c.json({ data: updated }, 200);
  } catch (err) {
    console.error("[PATCH /accounts/:id] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** POST /accounts/:id/archive — archive account */
accountRoutes.post("/:id/archive", async (c) => {
  try {
    const auth = c.get("auth");
    const accountId = c.req.param("id");

    const existing = await financialAccountRepository.findById(
      accountId,
      auth.activeHouseholdId!,
    );
    if (!existing) {
      return c.json(
        { error: { message: "Account not found", code: "NOT_FOUND" } },
        404,
      );
    }

    await financialAccountRepository.archive(accountId, auth.activeHouseholdId!);
    return c.json({ data: { success: true } }, 200);
  } catch (err) {
    console.error("[POST /accounts/:id/archive] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

// --- T5.8: Transaction routes ---

const transactionQuerySchema = z.object({
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  type: z.enum(["debit", "credit"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

/** GET /accounts/:id/transactions — paginated, filterable */
accountRoutes.get("/:id/transactions", async (c) => {
  try {
    const auth = c.get("auth");
    const accountId = c.req.param("id");

    // Verify account belongs to household
    const account = await financialAccountRepository.findById(
      accountId,
      auth.activeHouseholdId!,
    );
    if (!account) {
      return c.json(
        { error: { message: "Account not found", code: "NOT_FOUND" } },
        404,
      );
    }

    const query = c.req.query();
    const parsed = transactionQuerySchema.safeParse(query);
    if (!parsed.success) {
      return c.json(
        { error: { message: "Invalid query parameters", code: "VALIDATION_ERROR", details: parsed.error.issues } },
        400,
      );
    }

    const result = await transactionRepository.findByAccount(
      accountId,
      auth.activeHouseholdId!,
      parsed.data,
    );

    return c.json({
      data: {
        transactions: result.transactions,
        total: result.total,
        limit: parsed.data.limit,
        offset: parsed.data.offset,
      },
    }, 200);
  } catch (err) {
    console.error("[GET /accounts/:id/transactions] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});
