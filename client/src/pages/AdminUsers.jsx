import { useCallback, useEffect, useState } from "react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { formatDate, formatPaise } from "../lib/format";
import { confirmAction, toast } from "../lib/alert";
import AdminNav from "../components/AdminNav";
import Input from "../components/ui/Input";
import { Loader2 } from "lucide-react";

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(
    () =>
      api
        .get("/admin/users", { params: { q, role } })
        .then((r) => {
          setUsers(r.data);
          setError("");
        })
        .catch(() => setError("Could not load users")),
    [q, role],
  );
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const update = async (u, patch, { title, text, confirmText, danger }) => {
    const done = await confirmAction({
      title,
      text,
      confirmText,
      danger,
      onConfirm: () => api.patch(`/admin/users/${u._id}`, patch),
    });
    if (done) {
      toast("success", "User updated");
      load();
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <AdminNav />
      <p className="font-mono text-xs tracking-[0.2em] uppercase text-accent-dark">
        § Admin · Users
      </p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold">
        Manage users
      </h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_200px]">
        <Input
          label="Search name, email or company"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label className="block">
          <span className="font-mono text-xs uppercase tracking-wider text-ink/70">
            Role
          </span>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="mt-1 w-full min-h-11 rounded-xl border border-line bg-white px-4"
          >
            <option value="">All</option>
            <option value="customer">Customers</option>
            <option value="admin">Admins</option>
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-red-600">
          {error}
        </p>
      )}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white/60">
        <table className="w-full text-sm">
          <thead className="font-mono text-xs uppercase text-ink/60 text-left">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Role</th>
              <th className="p-3">Orders</th>
              <th className="p-3">Spent</th>
              <th className="p-3">Joined</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {!users ? (
              <tr>
                <td className="p-4" colSpan={6}>
                  <Loader2
                    size={24}
                    className="mx-auto animate-spin text-accent-dark"
                  />
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const self = u._id === me.id;
                return (
                  <tr key={u._id} className={u.disabled ? "opacity-60" : ""}>
                    <td className="p-3">
                      {u.name}
                      {self && (
                        <span className="ml-2 font-mono text-[11px] text-accent-dark">
                          you
                        </span>
                      )}
                      <br />
                      <span className="text-ink/50">{u.email}</span>
                    </td>
                    <td className="p-3">
                      <select
                        value={u.role}
                        disabled={self}
                        aria-label={`Role for ${u.name}`}
                        onChange={(e) =>
                          update(
                            u,
                            { role: e.target.value },
                            {
                              title: `Make ${u.name} ${e.target.value === "admin" ? "an admin" : "a customer"}?`,
                              text:
                                e.target.value === "admin"
                                  ? "Admins can see every order and download production files."
                                  : "They will lose all admin access.",
                              confirmText: "Yes, change role",
                              danger: e.target.value === "customer",
                            },
                          )
                        }
                        className="min-h-10 rounded-lg border border-line bg-white px-2 disabled:opacity-60"
                      >
                        <option value="customer">customer</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="p-3">{u.orders}</td>
                    <td className="p-3">{formatPaise(u.spent)}</td>
                    <td className="p-3 font-mono text-xs">
                      {formatDate(u.createdAt).split(",")[0]}
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        disabled={self}
                        onClick={() =>
                          update(
                            u,
                            { disabled: !u.disabled },
                            u.disabled
                              ? {
                                  title: `Enable ${u.name}?`,
                                  text: "They will be able to sign in again.",
                                  confirmText: "Enable",
                                }
                              : {
                                  title: `Disable ${u.name}?`,
                                  text: "They will be signed out and can't log in until you enable the account again.",
                                  confirmText: "Disable",
                                  danger: true,
                                },
                          )
                        }
                        className={`cursor-pointer min-h-10 px-3 rounded-full border font-mono text-xs uppercase disabled:opacity-40 ${u.disabled ? "border-line" : "border-accent text-accent-dark"}`}
                      >
                        {u.disabled ? "Disabled" : "Active"}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
