"use client";

interface NetWorthCardProps {
  totalNetWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  previousNetWorth?: number;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function NetWorthCard({
  totalNetWorth,
  totalAssets,
  totalLiabilities,
  previousNetWorth,
}: NetWorthCardProps): React.ReactElement {
  const change =
    previousNetWorth !== undefined && previousNetWorth !== 0
      ? ((totalNetWorth - previousNetWorth) / Math.abs(previousNetWorth)) * 100
      : null;

  const isPositiveChange = change !== null && change >= 0;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <p className="text-sm font-medium text-gray-500">Total Net Worth</p>
      <p className="mt-2 text-4xl font-bold tracking-tight text-gray-900">
        {formatCurrency(totalNetWorth)}
      </p>
      <div className="mt-3 flex items-center gap-4 text-sm">
        <span className="text-green-600">
          Assets: {formatCurrency(totalAssets)}
        </span>
        <span className="text-gray-300">•</span>
        <span className="text-red-600">
          Liabilities: {formatCurrency(totalLiabilities)}
        </span>
      </div>
      {change !== null && (
        <div className="mt-3">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
              isPositiveChange
                ? "bg-green-50 text-green-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {isPositiveChange ? "▲" : "▼"}{" "}
            {Math.abs(change).toFixed(1)}% vs last 30 days
          </span>
        </div>
      )}
    </div>
  );
}
