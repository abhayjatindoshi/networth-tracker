import type { EmailOAuthAdapter, OAuthTokenResponse, RefreshTokenResponse } from "./types";

const AUTH_URL = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
const TOKEN_URL = "https://login.microsoftonline.com/common/oauth2/v2.0/token";
const GRAPH_ME_URL = "https://graph.microsoft.com/v1.0/me";
const SCOPE = "Mail.Read offline_access";

export function createOutlookAdapter(
  clientId: string,
  clientSecret: string,
): EmailOAuthAdapter {
  return {
    getAuthorizationUrl(state: string, redirectUri: string): string {
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: SCOPE,
        state,
      });
      return `${AUTH_URL}?${params.toString()}`;
    },

    async exchangeCode(code: string, redirectUri: string): Promise<OAuthTokenResponse> {
      const tokenRes = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenRes.ok) {
        const errorBody = await tokenRes.text();
        throw new Error(`Outlook token exchange failed: ${tokenRes.status} ${errorBody}`);
      }

      const tokenData = (await tokenRes.json()) as {
        access_token: string;
        refresh_token: string;
        expires_in: number;
        scope: string;
      };

      // Fetch user email from Microsoft Graph
      const userRes = await fetch(GRAPH_ME_URL, {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });

      if (!userRes.ok) {
        throw new Error(`Failed to fetch Outlook user info: ${userRes.status}`);
      }

      const userData = (await userRes.json()) as { mail: string; userPrincipalName: string };

      return {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: new Date(Date.now() + tokenData.expires_in * 1000),
        email: userData.mail || userData.userPrincipalName,
        scopes: tokenData.scope,
      };
    },

    async refreshAccessToken(refreshToken: string): Promise<RefreshTokenResponse> {
      const res = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          refresh_token: refreshToken,
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: "refresh_token",
          scope: SCOPE,
        }),
      });

      if (!res.ok) {
        const errorBody = await res.text();
        throw new Error(`Outlook token refresh failed: ${res.status} ${errorBody}`);
      }

      const data = (await res.json()) as {
        access_token: string;
        expires_in: number;
      };

      return {
        accessToken: data.access_token,
        expiresAt: new Date(Date.now() + data.expires_in * 1000),
      };
    },
  };
}
