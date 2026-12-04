import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, MapPin, Plus, Save, Trash2, Truck } from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

const DELIVERY_FEES_QUERY_KEY = ["admin-governorate-delivery-fees"];

async function fetchDeliveryFees() {
  const { data, error } = await supabase
    .from("governorate_delivery_fees")
    .select("id,governorate,delivery_fee,is_active,created_at,updated_at")
    .order("governorate", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminDeliveryFeesPage() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();

  const [governorate, setGovernorate] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("");
  const [feeEdits, setFeeEdits] = useState({});
  const [message, setMessage] = useState("");

  const {
    data: deliveryFees = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: DELIVERY_FEES_QUERY_KEY,
    queryFn: fetchDeliveryFees,
    staleTime: 30 * 1000,
    retry: 1,
  });

  const createMutation = useMutation({
    mutationFn: async (newFee) => {
      const { error } = await supabase
        .from("governorate_delivery_fees")
        .insert(newFee);

      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: DELIVERY_FEES_QUERY_KEY,
      });
      setGovernorate("");
      setDeliveryFee("");
      setMessage("Delivery fee added.");
    },
    onError: (mutationError) => setMessage(mutationError.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, changes }) => {
      const { error } = await supabase
        .from("governorate_delivery_fees")
        .update({
          ...changes,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: DELIVERY_FEES_QUERY_KEY,
      });
      setMessage("Delivery fee updated.");
    },
    onError: (mutationError) => setMessage(mutationError.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase
        .from("governorate_delivery_fees")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: DELIVERY_FEES_QUERY_KEY,
      });
      setMessage("Delivery fee deleted.");
    },
    onError: (mutationError) => setMessage(mutationError.message),
  });

  function handleCreate(event) {
    event.preventDefault();
    setMessage("");

    const name = governorate.trim();
    const fee = Number(deliveryFee);

    if (!name) {
      setMessage("Enter a governorate name.");
      return;
    }

    if (!Number.isFinite(fee) || fee < 0) {
      setMessage("Enter a valid delivery fee.");
      return;
    }

    createMutation.mutate({
      governorate: name,
      delivery_fee: fee,
      is_active: true,
    });
  }

  function saveFee(row) {
    const fee = Number(feeEdits[row.id] ?? row.delivery_fee);

    if (!Number.isFinite(fee) || fee < 0) {
      setMessage("Enter a valid delivery fee.");
      return;
    }

    updateMutation.mutate({
      id: row.id,
      changes: { delivery_fee: fee },
    });
  }

  function toggleActive(row) {
    updateMutation.mutate({
      id: row.id,
      changes: { is_active: !row.is_active },
    });
  }

  function handleDelete(row) {
    if (!window.confirm(`Delete delivery fee for ${row.governorate}?`)) {
      return;
    }

    deleteMutation.mutate(row.id);
  }

  return (
    <div
      className="mx-auto w-full max-w-5xl space-y-6"
      style={{ color: theme.primary, fontFamily: theme.fontSans }}
    >
      <header className="flex items-start gap-3">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
          style={{
            backgroundColor: `${theme.accent}20`,
            color: theme.primary,
          }}
        >
          <Truck size={21} />
        </span>

        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: theme.accent }}
          >
            Store settings
          </p>
          <h1
            className="mt-1 text-xl font-semibold sm:text-2xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Delivery fees by governorate
          </h1>
          <p className="mt-1 text-sm opacity-65">
            Set the delivery cost and availability for each governorate.
          </p>
        </div>
      </header>

      <form
        onSubmit={handleCreate}
        className="rounded-xl border p-4 sm:p-5"
        style={{ borderColor: `${theme.primary}20` }}
      >
        <h2 className="mb-4 flex items-center gap-2 font-semibold">
          <Plus size={17} style={{ color: theme.accent }} />
          Add governorate
        </h2>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end">
          <label className="block text-sm font-medium">
            Governorate
            <input
              value={governorate}
              onChange={(event) => setGovernorate(event.target.value)}
              required
              maxLength={100}
              placeholder="e.g. Cairo"
              className="mt-2 w-full rounded-lg border px-3 py-2.5 outline-none focus:ring-2"
              style={{
                borderColor: `${theme.primary}25`,
                "--tw-ring-color": theme.accent,
              }}
            />
          </label>

          <label className="block text-sm font-medium">
            Delivery fee (EGP)
            <input
              type="number"
              min="0"
              step="0.01"
              value={deliveryFee}
              onChange={(event) => setDeliveryFee(event.target.value)}
              required
              placeholder="0.00"
              className="mt-2 w-full rounded-lg border px-3 py-2.5 outline-none focus:ring-2"
              style={{
                borderColor: `${theme.primary}25`,
                "--tw-ring-color": theme.accent,
              }}
            />
          </label>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"
            style={{ backgroundColor: theme.primary }}
          >
            {createMutation.isPending ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Plus size={17} />
            )}
            Add fee
          </button>
        </div>
      </form>

      {message && (
        <p
          role="status"
          className="break-words rounded-lg border border-slate-200 bg-white p-3 text-sm"
        >
          {message}
        </p>
      )}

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
          Could not load delivery fees: {error?.message}
        </p>
      )}

      {!isLoading && !isError && deliveryFees.length === 0 && (
        <div className="rounded-xl border border-dashed bg-white p-8 text-center">
          <MapPin
            size={28}
            className="mx-auto mb-3 opacity-40"
          />
          <p className="text-sm opacity-65">
            No governorate delivery fees have been added.
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {deliveryFees.map((row) => (
          <article
            key={row.id}
            className="min-w-0 rounded-xl border bg-white p-4"
            style={{ borderColor: `${theme.primary}18` }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <MapPin
                  size={17}
                  className="shrink-0"
                  style={{ color: theme.accent }}
                />
                <h3 className="truncate font-semibold">{row.governorate}</h3>
              </div>

              <span
                className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold"
                style={{
                  color: row.is_active ? "#166534" : "#475569",
                  backgroundColor: row.is_active ? "#DCFCE7" : "#F1F5F9",
                }}
              >
                {row.is_active ? "Active" : "Inactive"}
              </span>
            </div>

            <label className="mt-4 block text-xs font-medium opacity-70">
              Delivery fee (EGP)
              <input
                type="number"
                min="0"
                step="0.01"
                value={feeEdits[row.id] ?? row.delivery_fee}
                onChange={(event) =>
                  setFeeEdits((current) => ({
                    ...current,
                    [row.id]: event.target.value,
                  }))
                }
                className="mt-1.5 w-full rounded-md border px-3 py-2 text-sm font-semibold outline-none focus:ring-2"
                style={{
                  borderColor: `${theme.primary}20`,
                  "--tw-ring-color": theme.accent,
                }}
              />
            </label>

            <p className="mt-2 text-xs opacity-60">
              Current fee: {formatPrice(row.delivery_fee)}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => saveFee(row)}
                disabled={updateMutation.isPending}
                className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold disabled:opacity-50"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.primary,
                }}
              >
                <Save size={14} />
                Save fee
              </button>

              <button
                type="button"
                onClick={() => toggleActive(row)}
                disabled={updateMutation.isPending}
                className="min-h-9 rounded-md border px-3 text-xs font-semibold disabled:opacity-50"
                style={{ borderColor: `${theme.primary}25` }}
              >
                {row.is_active ? "Deactivate" : "Activate"}
              </button>

              <button
                type="button"
                onClick={() => handleDelete(row)}
                disabled={deleteMutation.isPending}
                aria-label={`Delete ${row.governorate} delivery fee`}
                className="grid h-9 w-9 place-items-center rounded-md border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}