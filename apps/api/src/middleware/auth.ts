import type { Context, Next } from "hono";
import { getSession } from "@myapp/auth";
import type { AuthUser } from "@myapp/auth";
import { householdRepository } from "@myapp/db";

export interface AuthContext {
  userId: string;
  email: string;
  activeHouseholdId: string | null;
}

type AuthEnv = {
  Variables: {
    user: AuthUser;
    auth: AuthContext;
  };
};

export async function authMiddleware(c: Context<AuthEnv>, next: Next): Promise<Response | void> {
  try {
    const session = await getSession(c.req.raw);

    if (!session?.user) {
      return c.json(
        { error: { message: "Authentication required", code: "UNAUTHORIZED" } },
        401,
      );
    }

    c.set("user", session.user);

    // Resolve active household from X-Household-Id header or default
    const headerHouseholdId = c.req.header("X-Household-Id");
    let activeHouseholdId: string | null = null;

    if (headerHouseholdId) {
      const role = await householdRepository.getMemberRole(
        headerHouseholdId,
        session.user.id,
      );
      if (!role) {
        return c.json(
          { error: { message: "Access denied to this household", code: "FORBIDDEN" } },
          403,
        );
      }
      activeHouseholdId = headerHouseholdId;
    } else {
      // Default to user's first household
      const userHouseholds = await householdRepository.findByUserId(
        session.user.id,
      );
      activeHouseholdId = userHouseholds[0]?.id ?? null;
    }

    c.set("auth", {
      userId: session.user.id,
      email: session.user.email,
      activeHouseholdId,
    });

    await next();
  } catch {
    return c.json(
      { error: { message: "Authentication required", code: "UNAUTHORIZED" } },
      401,
    );
  }
}

/** Middleware that requires an active household in context. Use after authMiddleware. */
export async function householdMiddleware(c: Context<AuthEnv>, next: Next): Promise<Response | void> {
  const auth = c.get("auth");
  if (!auth?.activeHouseholdId) {
    return c.json(
      { error: { message: "No active household. Create or join a household first.", code: "NO_HOUSEHOLD" } },
      400,
    );
  }
  await next();
}
