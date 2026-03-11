"use client";

import Link from "next/link";

interface AccountItem {
  id: string;
  name: string;
  type: string;
  institution: string;
  balance: number;
}

interface AccountSummaryPanelsProps {
  assetAccounts: AccountItem[];
  liabilityAccounts: AccountItem[];
  totalAssets: number;
  totalLiabilities: number;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

const TYPE_LABELS: Record<string, string> = {
  checking: "Checking",
  savings: "Savings",
  credit_card: "Credit Card",
  loan: "Loan",
  investment: "Investment",
  other: "Other",
};

function AccountRow({
  account,
}: {
  account: AccountItem;
}): React.ReactElement {
  return (
    <Link
      href={`/accounts/${account.id}`}
      className="flex items-center justify-between rounded-lg px-3 py-2.5 transition-colors hover:bg-gray-50"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-gray-900">
          {account.name}
        </p>
        <p className="text-xs text-gray-500">
          {account.institution} · {TYPE_LABELS[account.type] ?? account.type}
        </p>
      </div>
      <p className="ml-4 text-sm font-semibold tabular-nums text-gray-900">
        {formatCurrency(account.balance)}
      </p>
    </Link>
  );
}

function Panel({
  title,
  total,
  accounts,
  colorClass,
}: {
  title: string;
  total: number;
  accounts: AccountItem[];
  colorClass: string;
}): React.ReactElement {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        <span className={`text-lg font-bold tabular-nums ${colorClass}`}>
          {formatCurrency(total)}
        </span>
      </div>
      {accounts.length === 0 ? (
        <p className="py-4 text-center text-sm text-gray-400">
          No {title.toLowerCase()} found.
        </p>
      ) : (
        <div className="divide-y divide-gray-100">
          {accounts.map((account) => (
            <AccountRow key={account.id} account={account} />
          ))}
        </div>
      )}
    </div>
  );
}

export function AccountSummaryPanels({
  assetAccounts,
  liabilityAccounts,
  totalAssets,
  totalLiabilities,
}: AccountSummaryPanelsProps): React.ReactElement {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Panel
        title="Assets"
        total={totalAssets}
        accounts={assetAccounts}
        colorClass="text-green-600"
      />
      <Panel
        title="Liabilities"
        total={totalLiabilities}
        accounts={liabilityAccounts}
        colorClass="text-red-600"
      />
    </div>
  );
}
