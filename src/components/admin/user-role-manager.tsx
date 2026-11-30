"use client";

import { useMemo, useState } from "react";
import { formatGameDate } from "@/components/format";

type UserRow = {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  suspended: boolean;
  createdAt: string;
};

interface UserRoleManagerProps {
  users: UserRow[];
}

export function UserRoleManager({ users }: UserRoleManagerProps) {
  const [rows, setRows] = useState(users);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const counts = useMemo(() => {
    const adminCount = rows.filter((user) => user.role === "admin").length;
    const suspendedCount = rows.filter((user) => user.suspended).length;
    return {
      total: rows.length,
      admins: adminCount,
      players: rows.length - adminCount,
      suspended: suspendedCount,
    };
  }, [rows]);

  async function setRole(userId: string, role: "player" | "admin") {
    setNotice("");
    setPendingId(userId);

    const previous = rows;
    setRows((current) =>
      current.map((user) => (user.id === userId ? { ...user, role } : user))
    );

    const response = await fetch(`/api/admin/users/${userId}/role`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      setRows(previous);
      setNotice(payload?.error ?? "Role update failed.");
      setPendingId(null);
      return;
    }

    setNotice("Role updated successfully.");
    setPendingId(null);
  }

  async function setSuspension(userId: string, suspended: boolean) {
    setNotice("");
    setPendingId(userId);

    const previous = rows;
    setRows((current) =>
      current.map((user) => (user.id === userId ? { ...user, suspended } : user))
    );

    const response = await fetch(`/api/admin/users/${userId}/suspension`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ suspended }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      setRows(previous);
      setNotice(payload?.error ?? "Suspension update failed.");
      setPendingId(null);
      return;
    }

    setNotice(suspended ? "Account suspended." : "Account restored.");
    setPendingId(null);
  }

  return (
    <section className="space-y-4 rounded-panel border border-warning/25 bg-surface-sunken/70 p-6 shadow-[0_0_30px_rgba(245,158,11,0.10)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xs uppercase tracking-[0.25em] text-warning/70">Pilot Management</h2>
        <div className="flex gap-2 text-[11px] uppercase tracking-widest">
          <span className="rounded-full border border-edge-strong px-3 py-1 text-ink-muted">Total {counts.total}</span>
          <span className="rounded-full border border-warning/40 px-3 py-1 text-warning">Admin {counts.admins}</span>
          <span className="rounded-full border border-accent/40 px-3 py-1 text-accent">Player {counts.players}</span>
          <span className="rounded-full border border-danger/40 px-3 py-1 text-danger">Suspended {counts.suspended}</span>
        </div>
      </div>

      {notice ? <p className="text-xs text-accent">{notice}</p> : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-edge text-xs uppercase tracking-[0.2em] text-ink-faint">
              <th className="pb-3">Pilot</th>
              <th className="pb-3">Email</th>
              <th className="pb-3">Role</th>
              <th className="pb-3">Status</th>
              <th className="pb-3">Created</th>
              <th className="pb-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((user) => {
              const isPending = pendingId === user.id;
              return (
                <tr key={user.id} className="border-b border-edge">
                  <td className="py-3 text-ink">{user.name ?? "Anonymous Pilot"}</td>
                  <td className="py-3 text-ink-muted">{user.email ?? "No email"}</td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] uppercase tracking-widest ${
                        user.role === "admin"
                          ? "border border-warning/40 bg-warning/15 text-warning"
                          : "border border-accent/40 bg-accent/15 text-accent"
                      }`}
                    >
                      {user.role}
                    </span>
                  </td>
                  <td className="py-3">
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] uppercase tracking-widest ${
                        user.suspended
                          ? "border border-danger/40 bg-danger/15 text-danger"
                          : "border border-success/40 bg-success/15 text-success"
                      }`}
                    >
                      {user.suspended ? "suspended" : "active"}
                    </span>
                  </td>
                  <td className="py-3 text-ink-faint">
                    {formatGameDate(user.createdAt)}
                  </td>
                  <td className="py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isPending || user.role === "player"}
                        onClick={() => setRole(user.id, "player")}
                        className="rounded-control border border-edge-strong px-3 py-1 text-xs uppercase tracking-[0.15em] text-ink-muted transition hover:border-accent/60 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Make Player
                      </button>
                      <button
                        type="button"
                        disabled={isPending || user.role === "admin"}
                        onClick={() => setRole(user.id, "admin")}
                        className="rounded-control border border-edge-strong px-3 py-1 text-xs uppercase tracking-[0.15em] text-ink-muted transition hover:border-warning/60 hover:text-warning disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Make Admin
                      </button>
                      <button
                        type="button"
                        disabled={isPending || user.suspended}
                        onClick={() => setSuspension(user.id, true)}
                        className="rounded-control border border-edge-strong px-3 py-1 text-xs uppercase tracking-[0.15em] text-ink-muted transition hover:border-danger/60 hover:text-danger disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        disabled={isPending || !user.suspended}
                        onClick={() => setSuspension(user.id, false)}
                        className="rounded-control border border-edge-strong px-3 py-1 text-xs uppercase tracking-[0.15em] text-ink-muted transition hover:border-success/60 hover:text-success disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Restore
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
