import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

async function fetchFeedback() {
  const { data, error } = await supabase.rpc(
    "admin_list_customer_feedback",
  );

  if (error) throw error;
  return data ?? [];
}

export default function AdminFeedbackPage() {
  const theme = siteSettings.theme;
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const {
    data: feedback = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["admin-customer-feedback"],
    queryFn: fetchFeedback,
    staleTime: 30 * 1000,
    retry: false,
  });

  const filteredFeedback = useMemo(() => {
    const term = search.trim().toLowerCase();

    return feedback.filter((entry) => {
      const hasWebsiteOpinion = Boolean(entry.website_opinion);
      const hasStoreOpinion = Boolean(entry.store_opinion);

      const matchesFilter =
        filter === "all" ||
        (filter === "website" && hasWebsiteOpinion) ||
        (filter === "store" && hasStoreOpinion);

      const searchable = [
        entry.customer_name,
        entry.customer_email,
        entry.customer_phone,
        entry.website_opinion,
        entry.store_opinion,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesFilter && (!term || searchable.includes(term));
    });
  }, [feedback, filter, search]);

  const websiteCount = feedback.filter((item) => item.website_opinion).length;
  const storeCount = feedback.filter((item) => item.store_opinion).length;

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
              Customer opinions
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Read feedback about the website and the store.
            </p>
          </div>

          <nav className="flex flex-wrap gap-2" aria-label="Admin pages">
            <AdminLink to="/dashboard" label="Products" theme={theme} />
            <AdminLink to="/dashboard/users" label="Users" theme={theme} />
            <AdminLink to="/dashboard/feedback" label="Opinions" theme={theme} />
          </nav>
        </header>

        <div className="mb-5 grid gap-4 sm:grid-cols-3">
          <CountCard label="All opinions" count={feedback.length} theme={theme} />
          <CountCard label="Website" count={websiteCount} theme={theme} />
          <CountCard label="Svolta" count={storeCount} theme={theme} />
        </div>

        <section className="mb-5 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {[
              { value: "all", label: "All" },
              { value: "website", label: "Website" },
              { value: "store", label: "Svolta" },
            ].map((option) => {
              const selected = filter === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFilter(option.value)}
                  aria-pressed={selected}
                  className="rounded-full border px-4 py-2 text-xs font-semibold"
                  style={{
                    borderColor: selected ? theme.accent : "#E2E8F0",
                    backgroundColor: selected ? theme.accent : "white",
                    color: selected ? theme.secondary : theme.primary,
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <label className="relative block w-full sm:max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search opinions or customers..."
              className="w-full rounded-md border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>
        </section>

        {isLoading && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading opinions...
          </div>
        )}

        {isError && (
          <p className="rounded-xl bg-red-50 p-5 text-sm text-red-700">
            Could not load opinions: {error.message}
          </p>
        )}

        {!isLoading && !isError && filteredFeedback.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No opinions found.
          </div>
        )}

        {!isLoading && !isError && filteredFeedback.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredFeedback.map((entry) => (
              <article
                key={entry.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <span
                    className="rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wider"
                    style={{
                      backgroundColor: `${theme.accent}20`,
                      color: theme.primary,
                    }}
                  >
                    {entry.website_opinion ? "Website" : "Svolta"}
                  </span>

                  <time className="text-xs text-slate-400">
                    {entry.created_at
                      ? new Date(entry.created_at).toLocaleString()
                      : ""}
                  </time>
                </div>

                <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {entry.website_opinion || entry.store_opinion}
                </p>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-sm font-semibold">
                    {entry.customer_name || "Guest"}
                  </p>
                  {entry.customer_email && (
                    <p className="mt-1 break-all text-xs text-slate-500">
                      {entry.customer_email}
                    </p>
                  )}
                  {entry.customer_phone && (
                    <p className="mt-1 text-xs text-slate-500">
                      {entry.customer_phone}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function AdminLink({ to, label, theme }) {
  return (
    <a
      href={to}
      className="rounded-md border px-3 py-2 text-xs font-semibold"
      style={{ borderColor: `${theme.primary}25` }}
    >
      {label}
    </a>
  );
}

function CountCard({ label, count, theme }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-xs text-slate-500">{label}</p>
      <p
        className="mt-2 text-2xl font-semibold"
        style={{ color: theme.primary }}
      >
        {count}
      </p>
    </div>
  );
}