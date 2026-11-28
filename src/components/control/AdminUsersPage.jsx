import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { MessageCircle, Search, ShieldCheck, Users } from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

function normalizeWhatsAppNumber(value = "") {
  let number = value.replace(/\D/g, "");

  if (number.startsWith("00")) {
    number = number.slice(2);
  } else if (number.startsWith("0")) {
    number = `2${number}`;
  }

  return number;
}

async function fetchUsers() {
  const [{ data, error }, { data: authData, error: authError }] =
    await Promise.all([
      supabase.rpc("admin_list_profiles"),
      supabase.auth.getUser(),
    ]);

  if (error) throw error;
  if (authError) throw authError;

  return {
    users: data ?? [],
    currentUserId: authData.user?.id ?? null,
  };
}

export default function AdminUsersPage() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");

  const {
    data,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["admin-users"],
    queryFn: fetchUsers,
    staleTime: 30 * 1000,
    retry: false,
  });

  const users = data?.users ?? [];
  const currentUserId = data?.currentUserId;

  const roleMutation = useMutation({
    mutationFn: async ({ userId, role }) => {
      const { error } = await supabase.rpc("admin_set_user_role", {
        p_target_user_id: userId,
        p_new_role: role,
      });

      if (error) throw error;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setMessage(
        variables.role === "admin"
          ? "Admin role assigned."
          : "User role updated.",
      );
    },
  });

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;

    return users.filter((user) =>
      [user.full_name, user.email, user.phone, user.address]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term)),
    );
  }, [users, search]);

  const adminsCount = users.filter((user) => user.role === "admin").length;

  function changeRole(user, nextRole) {
    if (user.id === currentUserId) {
      setMessage("You can’t change your own admin role here.");
      return;
    }

    const action =
      nextRole === "admin" ? "give this user admin access" : "remove admin access from this user";

    if (!window.confirm(`Are you sure you want to ${action}?`)) {
      return;
    }

    setMessage("");
    roleMutation.mutate({ userId: user.id, role: nextRole });
  }

  return (
    <main
      className="min-h-screen px-4 py-8 sm:px-6 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-screen-2xl">
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: theme.accent }}
            >
              Admin dashboard
            </p>
            <h1
              className="mt-2 text-3xl font-semibold"
              style={{ fontFamily: theme.fontDisplay }}
            >
              Users
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              View account details and manage admin access.
            </p>
          </div>

          <AdminNavigation theme={theme} />
        </header>

        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Total users"
            value={users.length}
            Icon={Users}
            theme={theme}
          />
          <StatCard
            label="Administrators"
            value={adminsCount}
            Icon={ShieldCheck}
            theme={theme}
          />
        </div>

        <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
          <label className="relative block w-full sm:max-w-md">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, phone, or address"
              className="w-full rounded-md border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>
        </div>

        {message && (
          <p className="mb-5 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {message}
          </p>
        )}

        {roleMutation.isError && (
          <p className="mb-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
            {roleMutation.error.message}
          </p>
        )}

        {isLoading && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading users...
          </div>
        )}

        {isError && (
          <p className="rounded-xl bg-red-50 p-5 text-sm text-red-700">
            Could not load users: {error.message}
          </p>
        )}

        {!isLoading && !isError && filteredUsers.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No users found.
          </div>
        )}

        {!isLoading && !isError && filteredUsers.length > 0 && (
          <div className="grid gap-4 xl:grid-cols-2">
            {filteredUsers.map((user) => {
              const whatsappNumber = normalizeWhatsAppNumber(user.phone || "");
              const whatsappMessage = encodeURIComponent(
                `مساء الخير ${user.full_name || ""}، معك فريق ${
                  siteSettings.name
                }.`,
              );
              const whatsappUrl = whatsappNumber
                ? `https://wa.me/${whatsappNumber}?text=${whatsappMessage}`
                : "";

              return (
                <article
                  key={user.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="font-semibold">
                        {user.full_name || "Unnamed user"}
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        {user.email || "No email"}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
                        user.role === "admin"
                          ? "bg-sky-50 text-sky-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {user.role || "user"}
                    </span>
                  </div>

                  <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                    <UserDetail label="Phone" value={user.phone} />
                    <UserDetail label="Address" value={user.address} />
                    <UserDetail
                      label="Joined"
                      value={
                        user.created_at
                          ? new Date(user.created_at).toLocaleDateString()
                          : "—"
                      }
                    />
                  </dl>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      Role
                      <select
                        value={user.role || "user"}
                        disabled={
                          roleMutation.isPending || user.id === currentUserId
                        }
                        onChange={(event) =>
                          changeRole(user, event.target.value)
                        }
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 disabled:opacity-50"
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                      </select>
                    </label>

                    {whatsappUrl ? (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold"
                        style={{
                          backgroundColor: theme.accent,
                          color: theme.secondary,
                        }}
                      >
                        <MessageCircle size={16} />
                        WhatsApp
                      </a>
                    ) : (
                      <span className="text-xs text-slate-400">
                        No phone number
                      </span>
                    )}
                  </div>

                  {user.id === currentUserId && (
                    <p className="mt-3 text-xs text-slate-400">
                      Your own role can’t be changed here.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

function AdminNavigation({ theme }) {
  const links = [
    { to: "/dashboard", label: "Products" },
    { to: "/dashboard/users", label: "Users" },
    { to: "/dashboard/feedback", label: "Opinions" },
  ];

  return (
    <nav className="flex flex-wrap gap-2" aria-label="Admin pages">
      {links.map((link) => (
        <Link
          key={link.to}
          to={link.to}
          className="rounded-md border px-3 py-2 text-xs font-semibold"
          style={{ borderColor: `${theme.primary}25` }}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

function StatCard({ label, value, Icon, theme }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5">
      <span
        className="grid h-11 w-11 place-items-center rounded-xl"
        style={{
          backgroundColor: `${theme.accent}20`,
          color: theme.primary,
        }}
      >
        <Icon size={20} />
      </span>
      <span>
        <span className="block text-xs text-slate-500">{label}</span>
        <span className="mt-1 block text-2xl font-semibold">{value}</span>
      </span>
    </div>
  );
}

function UserDetail({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm text-slate-700">
        {value || "—"}
      </dd>
    </div>
  );
}