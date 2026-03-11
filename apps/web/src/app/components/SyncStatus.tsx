"use client";

import { useEffect, useState, useCallback } from "react";

interface SyncStatusData {
  connectionId: string;
  status: string;
  lastSyncedAt: string | null;
  emailsFetched: number;
  emailsParsed: number;
  unprocessedCount: number;
  latestSync: {
    status: string;
    emailsFetched: number;
    emailsParsed: number;
    errors: string | null;
    startedAt: string;
    completedAt: string | null;
  } | null;
}

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

interface SyncStatusProps {
  connectionId: string;
}

export function SyncStatus({ connectionId }: SyncStatusProps): React.ReactElement {
  const [data, setData] = useState<SyncStatusData | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(
        `${API_URL}/email/connections/${connectionId}/status`,
        { credentials: "include" },
      );
      if (!res.ok) return;
      const body = (await res.json()) as { data: SyncStatusData };
      setData(body.data);
    } catch {
      // Silently fail — status is supplementary info
    }
  }, [connectionId]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const triggerSync = async (): Promise<void> => {
    setSyncing(true);
    setError(null);
    try {
      const res = await fetch(
        `${API_URL}/email/connections/${connectionId}/sync`,
        { method: "POST", credentials: "include" },
      );
      if (!res.ok) {
        const body = (await res.json()) as { error?: { message: string } };
        setError(body.error?.message ?? "Sync failed");
        return;
      }
      // Refresh status after a short delay
      setTimeout(() => void fetchStatus(), 2000);
    } catch {
      setError("Failed to trigger sync");
    } finally {
      setSyncing(false);
    }
  };

  if (!data) return <></>;

  return (
    <div className="mt-2 space-y-1 text-xs text-gray-500">
      <div className="flex items-center gap-3">
        <span>Fetched: {data.emailsFetched}</span>
        <span>Parsed: {data.emailsParsed}</span>
        {data.unprocessedCount > 0 && (
          <span className="rounded-full bg-yellow-50 px-2 py-0.5 text-yellow-700">
            {data.unprocessedCount} unprocessed
          </span>
        )}
      </div>
      {data.latestSync?.errors && (
        <div className="text-yellow-600">{data.latestSync.errors}</div>
      )}
      {error && <div className="text-red-600">{error}</div>}
      <button
        type="button"
        onClick={() => void triggerSync()}
        disabled={syncing}
        className="rounded border border-gray-300 px-2 py-0.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
      >
        {syncing ? "Syncing..." : "Re-scan"}
      </button>
    </div>
  );
}
