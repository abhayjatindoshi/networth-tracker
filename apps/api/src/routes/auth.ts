import { Hono } from "hono";
import { Auth } from "@auth/core";
import { authConfig } from "@myapp/auth";

export const authRoutes = new Hono();

// Mount Auth.js handler — handles all /auth/* routes:
// GET  /auth/signin
// GET  /auth/callback/:provider
// POST /auth/signout
// GET  /auth/session
// GET  /auth/csrf
// GET  /auth/providers
authRoutes.all("/*", async (c) => {
  const response = await Auth(c.req.raw, authConfig);
  return response;
});
