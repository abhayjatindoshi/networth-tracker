"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "../../lib/api";
import { NetWorthCard } from "../components/NetWorthCard";
import { NetWorthChart } from "../components/NetWorthChart";
import { CategoryBreakdown } from "../components/CategoryBreakdown";
import { AccountSummaryPanels } from "../components/AccountSummaryPanels";
import { DashboardEmptyState } from "../components/DashboardEmptyState";

type TimeRange = "1M" | "3M" | "6M" | "1Y" | "ALL";

interface NetWorthSummary {
  totalNetWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  accountCount: number;
  assetAccounts: Array<{
    id: string;
    name: string;
    type: string;
    institution: string;
    balance: number;
  }>;
  liabilityAccounts: Array<{
    id: string;
    name: string;
    type: string;
    institution: string;
    balance: number;
  }>;
  byCategory: Array<{ category: string; total: number; count: number }>;
}

interface NetWorthTrend {
  dates: string[];
  netWorth: number[];
  assets: number[];
  liabilities: number[];
}

export default function DashboardPage(): React.ReactElement {
  const [summary, setSummary] = useState<NetWorthSummary | null>(null);
  const [trend, setTrend] = useState<NetWorthTrend | null>(null);
  const [previousNetWorth, setPreviousNetWorth] = useState<number | undefined>(
    undefined,
  );
  const [range, setRange] = useState<TimeRange>("3M");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    try {
      const data = await apiFetch<NetWorthSummary>("/dashboard/summary");
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    }
  }, []);

  const fetchTrend = useCallback(
    async (r: TimeRange) => {
      try {
        const data = await apiFetch<NetWorthTrend>(
          `/dashboard/trend?range=${r}`,
        );
        setTrend(data);

        // Use 30-day-ago value for change indicator
        if (data.netWorth.length > 0) {
          setPreviousNetWorth(data.netWorth[0]);
        }
      } catch {
        // Trend is supplementary — fail silently
      }
    },
    [],
  );

  useEffect(() => {
    const load = async (): Promise<void> => {
      setLoading(true);
      await Promise.all([fetchSummary(), fetchTrend(range)]);
      setLoading(false);
    };
    void load();
  }, [fetchSummary, fetchTrend, range]);

  const handleRangeChange = (newRange: TimeRange): void => {
    setRange(newRange);
    void fetchTrend(newRange);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 p-6">
        <div className="h-36 animate-pulse rounded-xl bg-gray-100" />
        <div className="h-96 animate-pulse rounded-xl bg-gray-100" />
        <div className="grid gap-6 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
          <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-medium text-red-800">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-3 text-sm text-red-600 underline hover:text-red-700"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!summary || summary.accountCount === 0) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">Dashboard</h1>
        <DashboardEmptyState />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      {/* Hero card */}
      <NetWorthCard
        totalNetWorth={summary.totalNetWorth}
        totalAssets={summary.totalAssets}
        totalLiabilities={summary.totalLiabilities}
        previousNetWorth={previousNetWorth}
      />

      {/* Trend chart */}
      {trend && (
        <NetWorthChart
          dates={trend.dates}
          netWorth={trend.netWorth}
          assets={trend.assets}
          liabilities={trend.liabilities}
          activeRange={range}
          onRangeChange={handleRangeChange}
        />
      )}

      {/* Breakdown + account panels */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <CategoryBreakdown data={summary.byCategory} />
        </div>
        <div className="lg:col-span-2">
          <AccountSummaryPanels
            assetAccounts={summary.assetAccounts}
            liabilityAccounts={summary.liabilityAccounts}
            totalAssets={summary.totalAssets}
            totalLiabilities={summary.totalLiabilities}
          />
        </div>
      </div>
    </div>
  );
}
