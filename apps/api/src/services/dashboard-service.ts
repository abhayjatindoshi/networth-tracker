import {
  financialAccountRepository,
  balanceSnapshotRepository,
} from "@myapp/db";
import type { FinancialAccount } from "@myapp/db";

const ASSET_TYPES = new Set(["checking", "savings", "investment", "other"]);
const LIABILITY_TYPES = new Set(["credit_card", "loan"]);

function classifyAccount(type: string): "asset" | "liability" {
  if (LIABILITY_TYPES.has(type)) return "liability";
  return "asset";
}

interface AccountSummary {
  id: string;
  name: string;
  type: string;
  institution: string;
  balance: number;
}

export interface NetWorthSummary {
  totalNetWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  accountCount: number;
  assetAccounts: AccountSummary[];
  liabilityAccounts: AccountSummary[];
  byCategory: Array<{ category: string; total: number; count: number }>;
}

export interface NetWorthTrend {
  dates: string[];
  netWorth: number[];
  assets: number[];
  liabilities: number[];
}

type TimeRange = "1M" | "3M" | "6M" | "1Y" | "ALL";

function toAccountSummary(account: FinancialAccount): AccountSummary {
  return {
    id: account.id,
    name: account.accountName ?? account.institutionName,
    type: account.accountType,
    institution: account.institutionName,
    balance: Math.abs(parseFloat(account.currentBalance ?? "0")),
  };
}

export async function getNetWorthSummary(
  householdId: string,
): Promise<NetWorthSummary> {
  const accounts = await financialAccountRepository.findByHousehold(
    householdId,
    { isActive: true },
  );

  const assetAccounts: AccountSummary[] = [];
  const liabilityAccounts: AccountSummary[] = [];
  const categoryMap = new Map<string, { total: number; count: number }>();

  for (const account of accounts) {
    const balance = parseFloat(account.currentBalance ?? "0");
    const absBalance = Math.abs(balance);
    const classification = classifyAccount(account.accountType);

    if (classification === "asset") {
      assetAccounts.push(toAccountSummary(account));
    } else {
      liabilityAccounts.push(toAccountSummary(account));
    }

    const existing = categoryMap.get(account.accountType);
    if (existing) {
      existing.total += absBalance;
      existing.count += 1;
    } else {
      categoryMap.set(account.accountType, { total: absBalance, count: 1 });
    }
  }

  // Sort by balance descending
  assetAccounts.sort((a, b) => b.balance - a.balance);
  liabilityAccounts.sort((a, b) => b.balance - a.balance);

  const totalAssets = assetAccounts.reduce((sum, a) => sum + a.balance, 0);
  const totalLiabilities = liabilityAccounts.reduce(
    (sum, a) => sum + a.balance,
    0,
  );

  const byCategory: NetWorthSummary["byCategory"] = [];
  for (const [category, data] of categoryMap) {
    byCategory.push({ category, ...data });
  }

  return {
    totalNetWorth: totalAssets - totalLiabilities,
    totalAssets,
    totalLiabilities,
    accountCount: accounts.length,
    assetAccounts,
    liabilityAccounts,
    byCategory,
  };
}

function getStartDate(range: TimeRange): Date | null {
  if (range === "ALL") return null;
  const now = new Date();
  switch (range) {
    case "1M":
      now.setMonth(now.getMonth() - 1);
      break;
    case "3M":
      now.setMonth(now.getMonth() - 3);
      break;
    case "6M":
      now.setMonth(now.getMonth() - 6);
      break;
    case "1Y":
      now.setFullYear(now.getFullYear() - 1);
      break;
  }
  return now;
}

export async function getNetWorthTrend(
  householdId: string,
  range: TimeRange,
): Promise<NetWorthTrend> {
  const accounts = await financialAccountRepository.findByHousehold(
    householdId,
    { isActive: true },
  );

  if (accounts.length === 0) {
    return { dates: [], netWorth: [], assets: [], liabilities: [] };
  }

  const startDate = getStartDate(range);
  const fromStr = startDate
    ? startDate.toISOString().split("T")[0]!
    : "1970-01-01";
  const toStr = new Date().toISOString().split("T")[0]!;

  // Fetch snapshots for all accounts
  const allSnapshots = await Promise.all(
    accounts.map(async (account) => {
      const snapshots = await balanceSnapshotRepository.findByAccountAndDateRange(
        account.id,
        householdId,
        fromStr,
        toStr,
      );
      return { accountType: account.accountType, snapshots };
    }),
  );

  // Aggregate by date
  const dateMap = new Map<
    string,
    { assets: number; liabilities: number }
  >();

  for (const { accountType, snapshots } of allSnapshots) {
    const classification = classifyAccount(accountType);
    for (const snapshot of snapshots) {
      const date = snapshot.snapshotDate;
      const balance = Math.abs(parseFloat(snapshot.balance));
      const existing = dateMap.get(date) ?? { assets: 0, liabilities: 0 };

      if (classification === "asset") {
        existing.assets += balance;
      } else {
        existing.liabilities += balance;
      }

      dateMap.set(date, existing);
    }
  }

  // Sort dates chronologically
  const sortedDates = Array.from(dateMap.keys()).sort();

  const dates: string[] = [];
  const netWorth: number[] = [];
  const assets: number[] = [];
  const liabilities: number[] = [];

  for (const date of sortedDates) {
    const values = dateMap.get(date)!;
    dates.push(date);
    assets.push(values.assets);
    liabilities.push(values.liabilities);
    netWorth.push(values.assets - values.liabilities);
  }

  return { dates, netWorth, assets, liabilities };
}
