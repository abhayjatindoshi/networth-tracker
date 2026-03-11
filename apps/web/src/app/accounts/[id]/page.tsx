"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";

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

interface TransactionRecord {
  id: string;
  date: string;
  description: string;
  amount: string;
  type: string;
  createdAt: string;
}

interface TransactionResponse {
  transactions: TransactionRecord[];
  total: number;
  limit: number;
  offset: number;
}

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";
const PAGE_SIZE = 50;

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: "Checking",
  savings: "Savings",
  credit_card: "Credit Card",
  loan: "Loan",
  investment: "Investment",
  other: "Other",
};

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

export default function AccountDetailPage(): React.ReactElement {
  const params = useParams();
  const accountId = params.id as string;

  const [account, setAccount] = useState<FinancialAccount | null>(null);
  const [txnData, setTxnData] = useState<TransactionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("");

  const fetchAccount = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/accounts/${encodeURIComponent(accountId)}`, {
        credentials: "include",
      });
      if (!res.ok) {
        const body = await res.json();
        setError(body.error?.message ?? "Failed to load account");
        return;
      }
      const body = await res.json();
      setAccount(body.data);
      setEditName(body.data.accountName ?? "");
      setEditType(body.data.accountType);
    } catch {
      setError("Failed to load account");
    }
  }, [accountId]);

  const fetchTransactions = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(offset));
      if (typeFilter) params.set("type", typeFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      const res = await fetch(
        `${API_URL}/accounts/${encodeURIComponent(accountId)}/transactions?${params.toString()}`,
        { credentials: "include" },
      );
      if (!res.ok) {
        const body = await res.json();
        setError(body.error?.message ?? "Failed to load transactions");
        return;
      }
      const body = await res.json();
      setTxnData(body.data);
    } catch {
      setError("Failed to load transactions");
    }
  }, [accountId, offset, typeFilter, dateFrom, dateTo]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchAccount(), fetchTransactions()]).finally(() => setLoading(false));
  }, [fetchAccount, fetchTransactions]);

  const handleSaveEdit = async (): Promise<void> => {
    try {
      const res = await fetch(`${API_URL}/accounts/${encodeURIComponent(accountId)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountName: editName || undefined,
          accountType: editType || undefined,
        }),
      });
      if (!res.ok) {
        const body = await res.json();
        setError(body.error?.message ?? "Failed to update account");
        return;
      }
      const body = await res.json();
      setAccount(body.data);
      setEditing(false);
    } catch {
      setError("Failed to update account");
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl p-8">
        <p className="text-muted-foreground">Loading...</p>
      </main>
    );
  }

  if (!account) {
    return (
      <main className="mx-auto max-w-4xl p-8">
        <h1 className="mb-4 text-2xl font-bold">Account Not Found</h1>
        <a href="/accounts" className="text-blue-600 hover:underline">
          Back to accounts
        </a>
      </main>
    );
  }

  const totalPages = txnData ? Math.ceil(txnData.total / PAGE_SIZE) : 0;
  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  return (
    <main className="mx-auto max-w-4xl p-8">
      <a href="/accounts" className="mb-4 inline-block text-sm text-blue-600 hover:underline">
        &larr; Back to accounts
      </a>

      {error && (
        <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Account Header */}
      <div className="mb-8 rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
        {editing ? (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700">Account Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Account Type</label>
              <select
                value={editType}
                onChange={(e) => setEditType(e.target.value)}
                className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm"
              >
                {Object.entries(ACCOUNT_TYPE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleSaveEdit()}
                className="rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {account.accountName ?? account.institutionName}
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                {account.institutionName} &middot; {ACCOUNT_TYPE_LABELS[account.accountType] ?? account.accountType}
                {account.accountNumberLast4 && (
                  <span> &middot; ****{account.accountNumberLast4}</span>
                )}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-gray-900">
                {formatCurrency(account.currentBalance, account.currency)}
              </p>
              {account.availableBalance && (
                <p className="text-sm text-gray-500">
                  Available: {formatCurrency(account.availableBalance, account.currency)}
                </p>
              )}
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="mt-2 text-sm text-blue-600 hover:underline"
              >
                Edit
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-medium text-gray-600">From</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setOffset(0); }}
            className="mt-1 rounded border border-gray-300 px-2 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600">To</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setOffset(0); }}
            className="mt-1 rounded border border-gray-300 px-2 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600">Type</label>
          <select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setOffset(0); }}
            className="mt-1 rounded border border-gray-300 px-2 py-1.5 text-sm"
          >
            <option value="">All</option>
            <option value="debit">Debit</option>
            <option value="credit">Credit</option>
          </select>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 text-left text-sm text-gray-500">
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Description</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {txnData?.transactions.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-sm text-gray-500">
                  No transactions found
                </td>
              </tr>
            )}
            {txnData?.transactions.map((txn) => (
              <tr key={txn.id} className="border-b border-gray-100 last:border-0">
                <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
                  {formatDate(txn.date)}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {txn.description}
                </td>
                <td className="px-4 py-3 text-sm">
                  <span className={txn.type === "credit" ? "text-green-600" : "text-red-600"}>
                    {txn.type}
                  </span>
                </td>
                <td className={`whitespace-nowrap px-4 py-3 text-right text-sm font-medium ${
                  txn.type === "credit" ? "text-green-600" : "text-red-600"
                }`}>
                  {txn.type === "credit" ? "+" : "-"}
                  {formatCurrency(txn.amount, account.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
          <span>
            Page {currentPage} of {totalPages} ({txnData?.total} transactions)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              className="rounded border border-gray-300 px-3 py-1.5 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setOffset(offset + PAGE_SIZE)}
              className="rounded border border-gray-300 px-3 py-1.5 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
