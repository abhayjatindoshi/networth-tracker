"use client";

import { useEffect, useState, useCallback } from "react";

interface Member {
  id: string;
  userId: string;
  role: string;
  userName: string | null;
  userEmail: string;
  createdAt: string;
}

interface Household {
  id: string;
  name: string;
}

const API_URL = process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001";

export default function HouseholdSettingsPage(): React.ReactElement {
  const [household, setHousehold] = useState<Household | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [editName, setEditName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"member" | "viewer">("member");
  const [isOwner, setIsOwner] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const fetchData = useCallback(async () => {
    try {
      // Get households to find the active one
      const householdsRes = await fetch(`${API_URL}/households`, {
        credentials: "include",
      });
      if (!householdsRes.ok) return;
      const householdsJson = await householdsRes.json();
      const first = householdsJson.data?.[0];
      if (!first) return;

      setHousehold(first);
      setEditName(first.name);

      // Get members
      const membersRes = await fetch(
        `${API_URL}/households/${first.id}/members`,
        {
          credentials: "include",
          headers: { "X-Household-Id": first.id },
        },
      );
      if (membersRes.ok) {
        const membersJson = await membersRes.json();
        setMembers(membersJson.data ?? []);

        // Check if current user is owner (we look for owner role in members)
        // The API tells us via the members list
        const currentUserMember = membersJson.data?.find(
          (m: Member) => m.role === "owner",
        );
        setIsOwner(!!currentUserMember);
      }
    } catch {
      setError("Failed to load household data");
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const updateName = async (): Promise<void> => {
    if (!household || !editName.trim()) return;
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/households/${household.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { ...headers, "X-Household-Id": household.id },
        body: JSON.stringify({ name: editName.trim() }),
      });
      if (res.ok) {
        setMessage("Household name updated");
        setHousehold({ ...household, name: editName.trim() });
      } else {
        const json = await res.json();
        setError(json.error?.message ?? "Failed to update name");
      }
    } catch {
      setError("Failed to update household name");
    }
  };

  const inviteMember = async (): Promise<void> => {
    if (!household || !inviteEmail.trim()) return;
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `${API_URL}/households/${household.id}/members`,
        {
          method: "POST",
          credentials: "include",
          headers: { ...headers, "X-Household-Id": household.id },
          body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
        },
      );
      if (res.ok) {
        const json = await res.json();
        setMessage(
          json.data?.added
            ? "Member added successfully"
            : "Invitation sent (user will see the household after signing up)",
        );
        setInviteEmail("");
        fetchData();
      } else {
        const json = await res.json();
        setError(json.error?.message ?? "Failed to invite member");
      }
    } catch {
      setError("Failed to invite member");
    }
  };

  const removeMember = async (userId: string): Promise<void> => {
    if (!household) return;
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `${API_URL}/households/${household.id}/members/${userId}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: { "X-Household-Id": household.id },
        },
      );
      if (res.ok) {
        setMessage("Member removed");
        fetchData();
      } else {
        const json = await res.json();
        setError(json.error?.message ?? "Failed to remove member");
      }
    } catch {
      setError("Failed to remove member");
    }
  };

  const transferOwnership = async (newOwnerUserId: string): Promise<void> => {
    if (!household) return;
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `${API_URL}/households/${household.id}/transfer-ownership`,
        {
          method: "POST",
          credentials: "include",
          headers: { ...headers, "X-Household-Id": household.id },
          body: JSON.stringify({ newOwnerUserId }),
        },
      );
      if (res.ok) {
        setMessage("Ownership transferred");
        fetchData();
      } else {
        const json = await res.json();
        setError(json.error?.message ?? "Failed to transfer ownership");
      }
    } catch {
      setError("Failed to transfer ownership");
    }
  };

  if (!household) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Loading household settings...</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-6 text-2xl font-bold text-gray-900">
        Household Settings
      </h1>

      {message && (
        <div className="mb-4 rounded-md bg-green-50 p-3 text-sm text-green-800">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Edit household name */}
      <section className="mb-8 rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold text-gray-800">
          Household Name
        </h2>
        <div className="flex gap-3">
          <input
            type="text"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            disabled={!isOwner}
          />
          {isOwner && (
            <button
              type="button"
              onClick={() => updateName()}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save
            </button>
          )}
        </div>
      </section>

      {/* Members list */}
      <section className="mb-8 rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold text-gray-800">Members</h2>
        <div className="space-y-3">
          {members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between rounded-md border border-gray-100 bg-gray-50 px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {member.userName ?? member.userEmail}
                </p>
                <p className="text-xs text-gray-500">{member.userEmail}</p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    member.role === "owner"
                      ? "bg-yellow-100 text-yellow-800"
                      : member.role === "member"
                        ? "bg-blue-100 text-blue-800"
                        : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {member.role}
                </span>
                {isOwner && member.role !== "owner" && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => transferOwnership(member.userId)}
                      className="rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-200"
                      title="Transfer ownership"
                    >
                      Make Owner
                    </button>
                    <button
                      type="button"
                      onClick={() => removeMember(member.userId)}
                      className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Invite member form (owner only) */}
      {isOwner && (
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold text-gray-800">
            Invite Member
          </h2>
          <div className="flex gap-3">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Email address"
              className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <select
              value={inviteRole}
              onChange={(e) =>
                setInviteRole(e.target.value as "member" | "viewer")
              }
              className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="member">Member</option>
              <option value="viewer">Viewer</option>
            </select>
            <button
              type="button"
              onClick={() => inviteMember()}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Invite
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
