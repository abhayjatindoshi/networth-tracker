import { Hono } from "hono";
import { z } from "zod/v4";
import { householdRepository } from "@myapp/db";
import { authMiddleware } from "../middleware/auth";
import type { AuthContext } from "../middleware/auth";

type Env = {
  Variables: {
    auth: AuthContext;
  };
};

export const householdRoutes = new Hono<Env>();

// All routes require auth
householdRoutes.use("*", authMiddleware as any);

// --- T2.5: Household CRUD ---

const createHouseholdSchema = z.object({
  name: z.string().min(1).max(255),
});

/** POST /households — create a new household (user becomes owner) */
householdRoutes.post("/", async (c) => {
  try {
    const body = await c.req.json();
    const parsed = createHouseholdSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { message: "Invalid input", code: "VALIDATION_ERROR", details: parsed.error.issues } },
        400,
      );
    }

    const auth = c.get("auth");
    const household = await householdRepository.create(parsed.data.name, auth.userId);
    return c.json({ data: household }, 201);
  } catch (err) {
    console.error("[POST /households] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** GET /households — list user's households */
householdRoutes.get("/", async (c) => {
  try {
    const auth = c.get("auth");
    const list = await householdRepository.findByUserId(auth.userId);
    return c.json({ data: list }, 200);
  } catch (err) {
    console.error("[GET /households] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

const updateHouseholdSchema = z.object({
  name: z.string().min(1).max(255),
});

/** PATCH /households/:id — update household name (owner only) */
householdRoutes.patch("/:id", async (c) => {
  try {
    const householdId = c.req.param("id");
    const auth = c.get("auth");

    const role = await householdRepository.getMemberRole(householdId, auth.userId);
    if (!role) {
      return c.json(
        { error: { message: "Household not found", code: "NOT_FOUND" } },
        404,
      );
    }
    if (role !== "owner") {
      return c.json(
        { error: { message: "Only the owner can update this household", code: "FORBIDDEN" } },
        403,
      );
    }

    const body = await c.req.json();
    const parsed = updateHouseholdSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { message: "Invalid input", code: "VALIDATION_ERROR", details: parsed.error.issues } },
        400,
      );
    }

    const updated = await householdRepository.update(householdId, parsed.data);
    return c.json({ data: updated }, 200);
  } catch (err) {
    console.error("[PATCH /households/:id] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** DELETE /households/:id — delete household (owner only) */
householdRoutes.delete("/:id", async (c) => {
  try {
    const householdId = c.req.param("id");
    const auth = c.get("auth");

    const role = await householdRepository.getMemberRole(householdId, auth.userId);
    if (!role) {
      return c.json(
        { error: { message: "Household not found", code: "NOT_FOUND" } },
        404,
      );
    }
    if (role !== "owner") {
      return c.json(
        { error: { message: "Only the owner can delete this household", code: "FORBIDDEN" } },
        403,
      );
    }

    await householdRepository.remove(householdId);
    return c.body(null, 204);
  } catch (err) {
    console.error("[DELETE /households/:id] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

// --- T2.6: Household Membership Routes ---

const addMemberSchema = z.object({
  email: z.email(),
  role: z.enum(["member", "viewer"]),
});

/** POST /households/:id/members — invite/add member (owner only) */
householdRoutes.post("/:id/members", async (c) => {
  try {
    const householdId = c.req.param("id");
    const auth = c.get("auth");

    const role = await householdRepository.getMemberRole(householdId, auth.userId);
    if (!role) {
      return c.json(
        { error: { message: "Household not found", code: "NOT_FOUND" } },
        404,
      );
    }
    if (role !== "owner") {
      return c.json(
        { error: { message: "Only the owner can invite members", code: "FORBIDDEN" } },
        403,
      );
    }

    const body = await c.req.json();
    const parsed = addMemberSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { message: "Invalid input", code: "VALIDATION_ERROR", details: parsed.error.issues } },
        400,
      );
    }

    // Look up user by email
    const targetUser = await householdRepository.findUserByEmail(parsed.data.email);

    if (targetUser) {
      // User exists — check if already a member
      const existingRole = await householdRepository.getMemberRole(
        householdId,
        targetUser.id,
      );
      if (existingRole) {
        return c.json(
          { error: { message: "User is already a member of this household", code: "CONFLICT" } },
          409,
        );
      }

      await householdRepository.addMember(householdId, targetUser.id, parsed.data.role);
      // Clean up any pending invitation for this email
      await householdRepository.deleteInvitationsByEmail(householdId, parsed.data.email);
      return c.json({ data: { added: true, userId: targetUser.id } }, 201);
    } else {
      // User doesn't exist — create an invitation
      const invitation = await householdRepository.createInvitation(
        householdId,
        parsed.data.email,
        parsed.data.role,
        auth.userId,
      );
      return c.json({ data: { added: false, invitationId: invitation.id } }, 201);
    }
  } catch (err) {
    console.error("[POST /households/:id/members] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** GET /households/:id/members — list members (any member) */
householdRoutes.get("/:id/members", async (c) => {
  try {
    const householdId = c.req.param("id");
    const auth = c.get("auth");

    const role = await householdRepository.getMemberRole(householdId, auth.userId);
    if (!role) {
      return c.json(
        { error: { message: "Household not found or access denied", code: "FORBIDDEN" } },
        403,
      );
    }

    const members = await householdRepository.getMembers(householdId);
    return c.json({ data: members }, 200);
  } catch (err) {
    console.error("[GET /households/:id/members] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

/** DELETE /households/:id/members/:userId — remove member (owner only) */
householdRoutes.delete("/:id/members/:userId", async (c) => {
  try {
    const householdId = c.req.param("id");
    const targetUserId = c.req.param("userId");
    const auth = c.get("auth");

    const role = await householdRepository.getMemberRole(householdId, auth.userId);
    if (!role) {
      return c.json(
        { error: { message: "Household not found", code: "NOT_FOUND" } },
        404,
      );
    }
    if (role !== "owner") {
      return c.json(
        { error: { message: "Only the owner can remove members", code: "FORBIDDEN" } },
        403,
      );
    }

    // Can't remove yourself as owner
    if (targetUserId === auth.userId) {
      return c.json(
        { error: { message: "Owner cannot remove themselves. Transfer ownership first.", code: "BAD_REQUEST" } },
        400,
      );
    }

    await householdRepository.removeMember(householdId, targetUserId);
    return c.body(null, 204);
  } catch (err) {
    console.error("[DELETE /households/:id/members/:userId] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

const updateRoleSchema = z.object({
  role: z.enum(["member", "viewer"]),
});

/** PATCH /households/:id/members/:userId — update member role (owner only) */
householdRoutes.patch("/:id/members/:userId", async (c) => {
  try {
    const householdId = c.req.param("id");
    const targetUserId = c.req.param("userId");
    const auth = c.get("auth");

    const role = await householdRepository.getMemberRole(householdId, auth.userId);
    if (!role) {
      return c.json(
        { error: { message: "Household not found", code: "NOT_FOUND" } },
        404,
      );
    }
    if (role !== "owner") {
      return c.json(
        { error: { message: "Only the owner can update roles", code: "FORBIDDEN" } },
        403,
      );
    }

    if (targetUserId === auth.userId) {
      return c.json(
        { error: { message: "Cannot change your own role. Transfer ownership instead.", code: "BAD_REQUEST" } },
        400,
      );
    }

    const body = await c.req.json();
    const parsed = updateRoleSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { message: "Invalid input", code: "VALIDATION_ERROR", details: parsed.error.issues } },
        400,
      );
    }

    await householdRepository.updateMemberRole(householdId, targetUserId, parsed.data.role);
    return c.json({ data: { updated: true } }, 200);
  } catch (err) {
    console.error("[PATCH /households/:id/members/:userId] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

const transferOwnershipSchema = z.object({
  newOwnerUserId: z.uuid(),
});

/** POST /households/:id/transfer-ownership — transfer ownership (owner only) */
householdRoutes.post("/:id/transfer-ownership", async (c) => {
  try {
    const householdId = c.req.param("id");
    const auth = c.get("auth");

    const role = await householdRepository.getMemberRole(householdId, auth.userId);
    if (!role) {
      return c.json(
        { error: { message: "Household not found", code: "NOT_FOUND" } },
        404,
      );
    }
    if (role !== "owner") {
      return c.json(
        { error: { message: "Only the owner can transfer ownership", code: "FORBIDDEN" } },
        403,
      );
    }

    const body = await c.req.json();
    const parsed = transferOwnershipSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: { message: "Invalid input", code: "VALIDATION_ERROR", details: parsed.error.issues } },
        400,
      );
    }

    // Verify target is a member
    const targetRole = await householdRepository.getMemberRole(
      householdId,
      parsed.data.newOwnerUserId,
    );
    if (!targetRole) {
      return c.json(
        { error: { message: "Target user is not a member of this household", code: "BAD_REQUEST" } },
        400,
      );
    }

    await householdRepository.transferOwnership(
      householdId,
      auth.userId,
      parsed.data.newOwnerUserId,
    );
    return c.json({ data: { transferred: true } }, 200);
  } catch (err) {
    console.error("[POST /households/:id/transfer-ownership] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});

// --- T2.7: Switch Household ---

/** POST /households/:id/switch — set active household */
householdRoutes.post("/:id/switch", async (c) => {
  try {
    const householdId = c.req.param("id");
    const auth = c.get("auth");

    const role = await householdRepository.getMemberRole(householdId, auth.userId);
    if (!role) {
      return c.json(
        { error: { message: "You are not a member of this household", code: "FORBIDDEN" } },
        403,
      );
    }

    const household = await householdRepository.findById(householdId);
    if (!household) {
      return c.json(
        { error: { message: "Household not found", code: "NOT_FOUND" } },
        404,
      );
    }

    // In a full implementation, we'd update the session's activeHouseholdId in the DB.
    // For now, the client should set X-Household-Id header on subsequent requests.
    return c.json({ data: { household, role } }, 200);
  } catch (err) {
    console.error("[POST /households/:id/switch] Error:", err);
    return c.json(
      { error: { message: "Internal server error", code: "INTERNAL_ERROR" } },
      500,
    );
  }
});
