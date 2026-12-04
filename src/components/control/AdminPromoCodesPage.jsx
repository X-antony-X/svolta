import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Loader2,
  Plus,
  Save,
  Tag,
  Ticket,
  Users,
  XCircle,
} from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

const PROMO_CODES_QUERY_KEY = ["admin-promo-codes"];

async function fetchPromoCodes() {
  const [promoResult, redemptionResult] = await Promise.all([
    supabase
      .from("promo_codes")
      .select(
        "id,code,discount_percent,is_active,created_at,updated_at",
      )
      .order("created_at", { ascending: false }),

    supabase
      .from("promo_code_redemptions")
      .select(
        "id,promo_code_id,user_id,order_id,account_name,account_email,redeemed_at",
      )
      .order("redeemed_at", { ascending: false }),
  ]);

  if (promoResult.error) throw promoResult.error;
  if (redemptionResult.error) throw redemptionResult.error;

  const redemptionsByPromo = new Map();

  for (const redemption of redemptionResult.data ?? []) {
    const existing = redemptionsByPromo.get(redemption.promo_code_id) ?? [];
    existing.push(redemption);
    redemptionsByPromo.set(redemption.promo_code_id, existing);
  }

  return (promoResult.data ?? []).map((promo) => ({
    ...promo,
    redemptions: redemptionsByPromo.get(promo.id) ?? [],
  }));
}

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function AdminPromoCodesPage() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();

  const [code, setCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState("");
  const [activateOnCreate, setActivateOnCreate] = useState(false);
  const [discountEdits, setDiscountEdits] = useState({});
  const [message, setMessage] = useState("");

  const {
    data: promoCodes = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: PROMO_CODES_QUERY_KEY,
    queryFn: fetchPromoCodes,
    staleTime: 30 * 1000,
    retry: 1,
  });

  const createMutation = useMutation({
    mutationFn: async (newPromo) => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      const { error } = await supabase.from("promo_codes").insert({
        ...newPromo,
        created_by: user?.id ?? null,
      });

      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: PROMO_CODES_QUERY_KEY,
      });
      setCode("");
      setDiscountPercent("");
      setActivateOnCreate(false);
      setMessage("Promo code created.");
    },
    onError: (mutationError) => setMessage(mutationError.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, changes }) => {
      const { error } = await supabase
        .from("promo_codes")
        .update({
          ...changes,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: PROMO_CODES_QUERY_KEY,
      });
      setMessage("Promo code updated.");
    },
    onError: (mutationError) => setMessage(mutationError.message),
  });

  function handleCreate(event) {
    event.preventDefault();
    setMessage("");

    const normalizedCode = code.trim().toUpperCase();
    const discount = Number(discountPercent);

    if (!normalizedCode) {
      setMessage("Enter a promo code.");
      return;
    }

    if (!Number.isFinite(discount) || discount <= 0 || discount > 100) {
      setMessage("Discount must be greater than 0 and no more than 100.");
      return;
    }

    createMutation.mutate({
      code: normalizedCode,
      discount_percent: discount,
      is_active: activateOnCreate,
    });
  }

  function setPromoActive(promo, nextActive) {
    if (promo.is_active === nextActive) return;

    if (
      !nextActive &&
      !window.confirm(`End the validity of ${promo.code}?`)
    ) {
      return;
    }

    updateMutation.mutate({
      id: promo.id,
      changes: { is_active: nextActive },
    });
  }

  function saveDiscount(promo) {
    const value = Number(discountEdits[promo.id] ?? promo.discount_percent);

    if (!Number.isFinite(value) || value <= 0 || value > 100) {
      setMessage("Discount must be greater than 0 and no more than 100.");
      return;
    }

    updateMutation.mutate({
      id: promo.id,
      changes: { discount_percent: value },
    });
  }

  return (
    <div
      className="mx-auto w-full max-w-5xl"
      style={{ color: theme.primary, fontFamily: theme.fontSans }}
    >
      <header className="mb-6 flex items-start gap-3">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
          style={{
            backgroundColor: `${theme.accent}20`,
            color: theme.primary,
          }}
        >
          <Ticket size={21} />
        </span>

        <div>
          <h1
            className="text-xl font-semibold sm:text-2xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Promo codes
          </h1>
          <p className="mt-1 text-sm opacity-65">
            Each account can redeem a code once. Codes can be used by multiple
            accounts while active.
          </p>
        </div>
      </header>

      <form
        onSubmit={handleCreate}
        className="mb-8 rounded-xl border p-4 sm:p-5"
        style={{ borderColor: `${theme.primary}20` }}
      >
        <h2 className="mb-4 flex items-center gap-2 font-semibold">
          <Plus size={17} style={{ color: theme.accent }} />
          Create promo code
        </h2>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px]">
          <label className="text-sm font-medium">
            Code
            <input
              required
              minLength={3}
              maxLength={40}
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="e.g. SVOLTA20"
              className="mt-2 w-full rounded-lg border px-3 py-2.5 uppercase outline-none focus:ring-2"
              style={{
                borderColor: `${theme.primary}25`,
                "--tw-ring-color": theme.accent,
              }}
            />
          </label>

          <label className="text-sm font-medium">
            Discount (%)
            <input
              required
              type="number"
              min="0.01"
              max="100"
              step="0.01"
              value={discountPercent}
              onChange={(event) => setDiscountPercent(event.target.value)}
              placeholder="20"
              className="mt-2 w-full rounded-lg border px-3 py-2.5 outline-none focus:ring-2"
              style={{
                borderColor: `${theme.primary}25`,
                "--tw-ring-color": theme.accent,
              }}
            />
          </label>
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={activateOnCreate}
            onChange={(event) => setActivateOnCreate(event.target.checked)}
            className="h-4 w-4 accent-current"
          />
          Activate immediately
        </label>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
          style={{ backgroundColor: theme.primary }}
        >
          {createMutation.isPending ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Plus size={17} />
          )}
          Create code
        </button>
      </form>

      {message && (
        <p
          role="status"
          className={`mb-5 break-words rounded-lg border p-3 text-sm ${
            message.includes("created") || message.includes("updated")
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message}
        </p>
      )}

      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-semibold">Existing codes</h2>
        <span className="text-xs opacity-60">
          {promoCodes.length} {promoCodes.length === 1 ? "code" : "codes"}
        </span>
      </div>

      {isLoading && (
        <div className="flex justify-center py-12">
          <Loader2
            size={28}
            className="animate-spin"
            style={{ color: theme.accent }}
          />
        </div>
      )}

      {isError && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Could not load promo codes: {error?.message}
        </p>
      )}

      {!isLoading && !isError && promoCodes.length === 0 && (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm opacity-65">
          No promo codes have been created yet.
        </div>
      )}

      <div className="space-y-4">
        {promoCodes.map((promo) => {
          const redemptions = promo.redemptions ?? [];

          return (
            <article
              key={promo.id}
              className="min-w-0 rounded-xl border bg-white p-4 sm:p-5"
              style={{ borderColor: `${theme.primary}20` }}
            >
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag size={16} style={{ color: theme.accent }} />

                    <h3 className="break-all font-bold tracking-wide">
                      {promo.code}
                    </h3>

                    <span
                      className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: promo.is_active
                          ? "#DCFCE7"
                          : "#F1F5F9",
                        color: promo.is_active ? "#166534" : "#475569",
                      }}
                    >
                      {promo.is_active ? "Active" : "Inactive"}
                    </span>

                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: `${theme.accent}18`,
                        color: theme.primary,
                      }}
                    >
                      <Users size={13} />
                      {redemptions.length}{" "}
                      {redemptions.length === 1 ? "use" : "uses"}
                    </span>
                  </div>

                  <p className="mt-2 text-xs opacity-60">
                    Created {formatDate(promo.created_at)}
                  </p>

                  {redemptions.length > 0 && (
                    <details className="mt-4 rounded-lg border border-slate-200">
                      <summary className="cursor-pointer px-3 py-2.5 text-sm font-semibold">
                        View accounts that used this code ({redemptions.length})
                      </summary>

                      <div className="max-h-64 space-y-2 overflow-y-auto border-t border-slate-200 p-3">
                        {redemptions.map((redemption) => (
                          <div
                            key={redemption.id}
                            className="rounded-lg bg-slate-50 p-3"
                          >
                            <p className="break-words text-sm font-semibold">
                              {redemption.account_name || "Customer"}
                            </p>

                            {redemption.account_email && (
                              <p className="mt-1 break-all text-xs opacity-65">
                                {redemption.account_email}
                              </p>
                            )}

                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] opacity-60">
                              <span>
                                Used {formatDate(redemption.redeemed_at)}
                              </span>
                              {redemption.order_id && (
                                <span className="break-all">
                                  Order: {redemption.order_id}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <label className="text-xs font-medium">
                    Discount %
                    <input
                      type="number"
                      min="0.01"
                      max="100"
                      step="0.01"
                      value={
                        discountEdits[promo.id] ?? promo.discount_percent
                      }
                      onChange={(event) =>
                        setDiscountEdits((current) => ({
                          ...current,
                          [promo.id]: event.target.value,
                        }))
                      }
                      className="mt-1 block w-24 rounded-md border px-2 py-2 text-sm outline-none"
                      style={{ borderColor: `${theme.primary}25` }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => saveDiscount(promo)}
                    disabled={updateMutation.isPending}
                    aria-label={`Save discount for ${promo.code}`}
                    title="Save discount"
                    className="grid h-9 w-9 place-items-center rounded-md border disabled:cursor-wait disabled:opacity-40"
                    style={{ borderColor: `${theme.primary}25` }}
                  >
                    <Save size={16} />
                  </button>

                  {promo.is_active ? (
                    <button
                      type="button"
                      onClick={() => setPromoActive(promo, false)}
                      disabled={updateMutation.isPending}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-red-200 px-3 text-xs font-semibold text-red-700 disabled:cursor-wait disabled:opacity-50"
                    >
                      <XCircle size={15} />
                      End validity
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPromoActive(promo, true)}
                      disabled={updateMutation.isPending}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold disabled:cursor-wait disabled:opacity-50"
                      style={{
                        backgroundColor: theme.accent,
                        color: theme.primary,
                      }}
                    >
                      <Check size={15} />
                      Activate
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}