import { Auth } from "@auth/core";
import { authConfig } from "./config";
import type { Session } from "@auth/core/types";

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
}

export interface AuthSession {
  user: AuthUser;
  expires: string;
}

export async function getSession(request: Request): Promise<AuthSession | null> {
  const url = new URL("/auth/session", request.url);
  const sessionRequest = new Request(url, {
    headers: request.headers,
  });

  const response = await Auth(sessionRequest, authConfig);
  const data = (await response.json()) as Session;

  if (!data?.user?.id) {
    return null;
  }

  return {
    user: {
      id: data.user.id,
      email: data.user.email ?? "",
      name: data.user.name ?? null,
      image: data.user.image ?? null,
    },
    expires: data.expires ?? "",
  };
}

export async function getCurrentUser(request: Request): Promise<AuthUser | null> {
  const session = await getSession(request);
  return session?.user ?? null;
}

export async function requireAuth(request: Request): Promise<AuthUser> {
  const user = await getCurrentUser(request);
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}
