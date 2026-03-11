"use client";

import { useEffect, useState, useCallback } from "react";
import { SyncStatus } from "../components/SyncStatus";

interface EmailConnectionInfo {
  id: string;
  provider: string;
  emailAddress: string;
  status: string;
  lastSyncedAt: string | null;
  createdAt: string;
}

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

function statusColor(status: string): string {
  switch (status) {
    case "active":
      return "text-green-600 bg-green-50";
    case "disconnected":
      return "text-yellow-600 bg-yellow-50";
    case "error":
      return "text-red-600 bg-red-50";
    default:
      return "text-gray-600 bg-gray-50";
  }
}

export default function EmailConnectionsPage(): React.ReactElement {
  const [connections, setConnections] = useState<EmailConnectionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConnections = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/email/connections`, {
        credentials: "include",
      });

      if (!res.ok) {
        const body = await res.json();
        setError(body.error?.message ?? "Failed to load connections");
        return;
      }

      const body = await res.json();
      setConnections(body.data ?? []);
      setError(null);
    } catch {
      setError("Failed to load connections");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchConnections();
  }, [fetchConnections]);

  const handleConnect = (provider: "gmail" | "outlook"): void => {
    window.location.href = `${API_URL}/email/connect?provider=${provider}`;
  };

  const handleDisconnect = async (id: string): Promise<void> => {
    try {
      const res = await fetch(`${API_URL}/email/connections/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!res.ok && res.status !== 204) {
        const body = await res.json();
        setError(body.error?.message ?? "Failed to disconnect");
        return;
      }

      setConnections((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setError("Failed to disconnect");
    }
  };

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="mb-6 text-2xl font-bold">Email Connections</h1>

      {error && (
        <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-8 flex gap-4">
        <button
          type="button"
          onClick={() => handleConnect("gmail")}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          Connect Gmail
        </button>
        <button
          type="button"
          onClick={() => handleConnect("outlook")}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Connect Outlook
        </button>
      </div>

      {loading ? (
        <p className="text-gray-500">Loading connections...</p>
      ) : connections.length === 0 ? (
        <p className="text-gray-500">
          No email accounts connected. Connect your Gmail or Outlook to get
          started.
        </p>
      ) : (
        <ul className="space-y-4">
          {connections.map((conn) => (
            <li
              key={conn.id}
              className="flex items-center justify-between rounded-lg border p-4"
            >
              <div>
                <div className="font-medium">{conn.emailAddress}</div>
                <div className="mt-1 flex items-center gap-2 text-sm">
                  <span className="capitalize text-gray-500">
                    {conn.provider}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor(conn.status)}`}
                  >
                    {conn.status}
                  </span>
                </div>
                {conn.lastSyncedAt && (
                  <div className="mt-1 text-xs text-gray-400">
                    Last synced: {new Date(conn.lastSyncedAt).toLocaleString()}
                  </div>
                )}
                <SyncStatus connectionId={conn.id} />
              </div>
              <button
                type="button"
                onClick={() => void handleDisconnect(conn.id)}
                className="rounded border border-red-200 px-3 py-1 text-sm text-red-600 hover:bg-red-50"
              >
                Disconnect
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
