"use client";

import { useEffect, useState, useCallback } from "react";

interface FinancialAccount {
  id: string;
  institutionName: string;
  accountName: string | null;
  accountType: string;
  accountNumberLast4: string | null;
  currentBalance: string | null;
  availableBalance: string | null;
  currency: string;
  isActive: boolean;
  updatedAt: string;
}

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: "Checking",
  savings: "Savings",
  credit_card: "Credit Cards",
  loan: "Loans",
  investment: "Investments",
  other: "Other",
};

const ACCOUNT_TYPE_ORDER = ["checking", "savings", "credit_card", "investment", "loan", "other"];

function formatCurrency(amount: string | null, currency: string): string {
  if (amount === null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(parseFloat(amount));
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function AccountsPage(): React.ReactElement {
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAccounts = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/accounts?active=true`, {
        credentials: "include",
      });

      if (!res.ok) {
        const body = await res.json();
        setError(body.error?.message ?? "Failed to load accounts");
        return;
      }

      const body = await res.json();
      setAccounts(body.data?.accounts ?? []);
      setError(null);
    } catch {
      setError("Failed to load accounts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAccounts();
  }, [fetchAccounts]);

  const handleArchive = async (id: string): Promise<void> => {
    try {
      const res = await fetch(`${API_URL}/accounts/${encodeURIComponent(id)}/archive`, {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        const body = await res.json();
        setError(body.error?.message ?? "Failed to archive account");
        return;
      }

      setAccounts((prev) => prev.filter((a) => a.id !== id));
    } catch {
      setError("Failed to archive account");
    }
  };

  // Group accounts by type in display order
  const grouped = ACCOUNT_TYPE_ORDER.reduce<Record<string, FinancialAccount[]>>(
    (acc, type) => {
      const matching = accounts.filter((a) => a.accountType === type);
      if (matching.length > 0) {
        acc[type] = matching;
      }
      return acc;
    },
    {},
  );

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl p-8">
        <h1 className="mb-6 text-2xl font-bold">Accounts</h1>
        <p className="text-muted-foreground">Loading accounts...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="mb-6 text-2xl font-bold">Accounts</h1>

      {error && (
        <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {accounts.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-12 text-center">
          <h2 className="text-lg font-semibold text-gray-700">No accounts detected yet</h2>
          <p className="mt-2 text-sm text-gray-500">
            Connect your email account to automatically discover your bank accounts.
          </p>
          <a
            href="/email"
            className="mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Connect Email
          </a>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([type, typeAccounts]) => (
            <section key={type}>
              <h2 className="mb-3 text-lg font-semibold text-gray-800">
                {ACCOUNT_TYPE_LABELS[type] ?? type}
              </h2>
              <div className="space-y-3">
                {typeAccounts.map((account) => (
                  <a
                    key={account.id}
                    href={`/accounts/${encodeURIComponent(account.id)}`}
                    className="block rounded-lg border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">
                          {account.accountName ?? account.institutionName}
                        </p>
                        <p className="text-sm text-gray-500">
                          {account.institutionName}
                          {account.accountNumberLast4 && (
                            <span> &middot; ****{account.accountNumberLast4}</span>
                          )}
                        </p>
                        <p className="mt-1 text-xs text-gray-400">
                          Updated {formatDate(account.updatedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-lg font-semibold text-gray-900">
                          {formatCurrency(account.currentBalance, account.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void handleArchive(account.id);
                          }}
                          className="rounded px-2 py-1 text-xs text-gray-400 hover:bg-red-50 hover:text-red-600"
                        >
                          Archive
                        </button>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
