# Net Worth Tracker v1 — Email-Connected Bank Data

## Summary

A SaaS web app that lets consumers track their personal net worth by connecting their email accounts (Gmail, Outlook). The app automatically parses bank emails to extract account balances, account metadata, and transactions — giving users a live dashboard showing their net worth and trends over time with zero manual data entry.

## User Stories

### US-1: Sign up & authenticate
> As a new user, I can sign up using my Google or Microsoft account, so that I can get started without creating yet another password.

Acceptance criteria:
- User can authenticate via Google OAuth 2.0
- User can authenticate via Microsoft OAuth 2.0
- First-time login creates a user profile and a default household
- Returning user is taken directly to their dashboard

### US-2: Manage households
> As a user, I can create and switch between multiple households, so that I can track separate financial contexts (e.g., personal vs. shared with partner).

Acceptance criteria:
- User can create a new household with a name
- User can switch between households they belong to
- User can invite other users to a household via email
- Invited user can accept/decline household membership
- User can leave a household (unless they're the sole owner)
- All financial data within a household is visible to all household members

### US-3: Connect email account
> As a user, I can connect my Gmail or Outlook account, so that the app can automatically discover my bank accounts from my emails.

Acceptance criteria:
- User can connect Gmail via Google OAuth (with `gmail.readonly` scope)
- User can connect Outlook via Microsoft OAuth (with `Mail.Read` scope)
- User can connect multiple email accounts
- User can disconnect an email account at any time
- App requests minimal scopes (read-only email access)
- Connection status (active/expired/error) is visible to the user

### US-4: Automatic bank email parsing
> As a user, I want the app to automatically scan my emails and extract bank account information, so that I don't have to enter anything manually.

Acceptance criteria:
- App scans connected email for bank-related emails (statements, alerts, balance summaries)
- Extracted data includes: account balances, account numbers (masked for display), MICR, SWIFT/BIC codes where present
- Extracted transactions include: date, description, amount, type (credit/debit)
- Parsing runs on initial connection (historical scan of last 12 months) and periodically thereafter (every 15 minutes)
- User can trigger a manual re-scan
- Newly detected accounts appear in the user's account list for review
- User can confirm, rename, or dismiss detected accounts

### US-5: View accounts & balances
> As a user, I can see a list of all my detected bank accounts with their latest known balances, so that I have a clear picture of my financial position.

Acceptance criteria:
- Account list shows: bank name, account nickname, masked account number (last 4), latest balance, last updated date
- Accounts are grouped by category (checking, savings, credit card, loan — auto-categorized or user-assigned)
- User can manually edit account name and category
- User can hide/archive an account they no longer want tracked
- Balances are displayed in the account's original currency

### US-6: View net worth dashboard
> As a user, I can see my total net worth and how it has changed over time, so that I can understand my financial trajectory.

Acceptance criteria:
- Dashboard shows total net worth (sum of assets minus liabilities)
- Net worth trend chart with selectable time ranges (1M, 3M, 6M, 1Y, All)
- Breakdown by account category (pie/bar chart)
- Assets and liabilities shown separately with subtotals
- Dashboard reflects the currently selected household

### US-7: View transaction history
> As a user, I can view extracted transactions per account, so that I can see the details behind balance changes.

Acceptance criteria:
- Transaction list per account showing: date, description, amount, type
- Transactions are sorted by date (newest first)
- Basic filtering: date range, credit/debit
- Pagination for large transaction lists

### US-8: Household member management
> As a household owner, I can manage who has access to the household, so that I control who sees our financial data.

Acceptance criteria:
- Owner can view all household members
- Owner can remove members (except themselves)
- Owner can transfer ownership to another member
- Roles: owner (full control), member (read/write financial data), viewer (read-only)
- All members see the same aggregated net worth for the household

## Scope

### Included in v1
- OAuth 2.0 authentication (Google, Microsoft)
- Email connection (Gmail, Outlook) via OAuth with read-only email access
- Automated bank email parsing via LLM (GPT-4o-mini structured outputs)
- Multi-household model (user belongs to many, household has many users)
- Account list with balances and metadata
- Net worth dashboard with trend chart
- Transaction history per account
- Household member invitation and management
- Periodic background re-scanning of emails (every 15 min + push via webhooks)
- Daily balance snapshots for trend tracking

### Explicitly deferred (NOT in v1)
- Manual account/balance entry
- Plaid or direct bank API integrations
- Multi-currency conversion / unified currency view
- Goal setting ("reach $X by date Y")
- CSV import/export
- Mobile app or PWA
- Budgeting or spending categorization
- Bill reminders or alerts
- Financial advisor / client mode
- Monetization / payment / subscription tiers
- Notification system (email/push)
- Two-factor authentication beyond OAuth provider's own 2FA
- Admin panel

## Edge Cases

| Scenario | Handling |
|---|---|
| Bank email format not recognized | Store as unprocessed; surface count to user ("3 emails couldn't be parsed") |
| Duplicate accounts across emails | Match on account identifier hash; merge into single account with user confirmation |
| Stale/expired email OAuth token | Show "reconnect" prompt; pause scanning; do not delete existing data |
| Email account has no bank emails | Show empty state: "No bank accounts detected yet" with guidance |
| User belongs to 0 households | Impossible — first login auto-creates a default household |
| Household with 0 members | Impossible — owner can't leave if sole member |
| Partially extracted data | Show what was extracted; flag fields as "incomplete" |
| Very large email history | Limit initial scan to last 12 months; allow user to extend later |
| Sensitive data display | Account numbers always masked (show last 4 digits only) |
| LLM extraction failure | Flag email for retry; after 3 failures mark as unprocessable |
| LLM returns low-confidence data | Flag for manual review rather than auto-inserting |

## Multi-Tenancy Model

- **Tenant = Household**
- A user can belong to multiple households
- A household can have multiple users (owner + members + viewers)
- All data queries scoped to the active household
- Email connections belong to a user but their extracted data is associated with the active household at time of connection
- Switching household changes the entire data context (accounts, net worth, transactions)
- Active household tracked in session; frontend sends `X-Household-Id` header, validated on every request
