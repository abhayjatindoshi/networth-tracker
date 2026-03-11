export interface OAuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  email: string;
  scopes: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  expiresAt: Date;
}

export interface EmailOAuthAdapter {
  getAuthorizationUrl(state: string, redirectUri: string): string;
  exchangeCode(code: string, redirectUri: string): Promise<OAuthTokenResponse>;
  refreshAccessToken(refreshToken: string): Promise<RefreshTokenResponse>;
}
