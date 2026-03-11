// @myapp/auth — Auth.js v5 wrapper, OAuth config, session helpers
export { authConfig } from "./config";
export { getSession, getCurrentUser, requireAuth } from "./session";
export type { AuthUser, AuthSession } from "./session";
