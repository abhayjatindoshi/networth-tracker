"use client";

import { useEffect, useState, useCallback } from "react";

interface Household {
  id: string;
  name: string;
}

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export function HouseholdSwitcher(): React.ReactElement {
  const [households, setHouseholds] = useState<Household[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchHouseholds = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/households`, {
        credentials: "include",
        headers: activeId ? { "X-Household-Id": activeId } : {},
      });
      if (res.ok) {
        const json = await res.json();
        setHouseholds(json.data ?? []);
        if (!activeId && json.data?.length > 0) {
          setActiveId(json.data[0].id);
        }
      }
    } catch {
      // Silently handle fetch errors
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  useEffect(() => {
    fetchHouseholds();
  }, [fetchHouseholds]);

  const switchHousehold = async (householdId: string): Promise<void> => {
    try {
      const res = await fetch(`${API_URL}/households/${householdId}/switch`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (res.ok) {
        setActiveId(householdId);
        setIsOpen(false);
      }
    } catch {
      // Silently handle errors
    }
  };

  const createHousehold = async (): Promise<void> => {
    if (!newName.trim()) return;
    try {
      const res = await fetch(`${API_URL}/households`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      if (res.ok) {
        const json = await res.json();
        setHouseholds((prev) => [...prev, json.data]);
        setActiveId(json.data.id);
        setNewName("");
        setIsCreating(false);
        setIsOpen(false);
      }
    } catch {
      // Silently handle errors
    }
  };

  const activeName =
    households.find((h) => h.id === activeId)?.name ?? "No household";

  if (loading) {
    return (
      <div className="h-9 w-40 animate-pulse rounded-md bg-gray-200" />
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
      >
        <span className="max-w-[160px] truncate">{activeName}</span>
        <svg
          className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 z-50 mt-1 w-64 rounded-md border border-gray-200 bg-white py-1 shadow-lg">
          {households.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => switchHousehold(h.id)}
              className={`flex w-full items-center px-4 py-2 text-left text-sm hover:bg-gray-100 ${
                h.id === activeId
                  ? "bg-blue-50 font-medium text-blue-700"
                  : "text-gray-700"
              }`}
            >
              {h.name}
              {h.id === activeId && (
                <svg
                  className="ml-auto h-4 w-4 text-blue-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              )}
            </button>
          ))}

          <div className="border-t border-gray-100 pt-1">
            {isCreating ? (
              <div className="px-4 py-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") createHousehold();
                    if (e.key === "Escape") setIsCreating(false);
                  }}
                  placeholder="Household name"
                  className="w-full rounded border border-gray-300 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none"
                  autoFocus
                />
                <div className="mt-1 flex gap-1">
                  <button
                    type="button"
                    onClick={() => createHousehold()}
                    className="rounded bg-blue-600 px-2 py-1 text-xs text-white hover:bg-blue-700"
                  >
                    Create
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsCreating(true)}
                className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-gray-600 hover:bg-gray-100"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                Create new household
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
