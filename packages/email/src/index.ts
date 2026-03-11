// @myapp/email — Email provider adapters (Gmail, Outlook), LLM parsing
export type { EmailOAuthAdapter, OAuthTokenResponse, RefreshTokenResponse } from "./providers/types";
export { createGmailAdapter } from "./providers/gmail";
export { createOutlookAdapter } from "./providers/outlook";

// Fetchers
export type { EmailMessage, FetchEmailsOptions } from "./fetchers/types";
export { fetchGmailMessages } from "./fetchers/gmail-fetcher";
export { fetchOutlookMessages } from "./fetchers/outlook-fetcher";

// Sanitizer
export { sanitizeEmailBody } from "./sanitizer";

// Classifier
export { classifyEmail, isLikelyBankEmail } from "./classifier";

// Extractor
export { extractFinancialData } from "./extractor";
