import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { UploadCloud } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { fetchCurrentCustomer, submitOrder } from "../components/shop/Orders";

export default function VodafoneCashPage() {
  const theme = siteSettings.theme;
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    transferPhone: "",
  });
  const [proofFile, setProofFile] = useState(null);
  const [proofError, setProofError] = useState("");

  const {
    data: customer,
    isLoading,
    isError: customerError,
    error,
  } = useQuery({
    queryKey: ["vodafone-checkout-customer"],
    queryFn: fetchCurrentCustomer,
    staleTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (customer) {
      setForm({
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
        transferPhone: "",
      });
    }
  }, [customer]);

  useEffect(() => {
    if (customerError) {
      navigate("/login", {
        replace: true,
        state: {
          from: "/checkout",
          message: "Please log in to continue.",
        },
      });
    }
  }, [customerError, navigate]);

  const orderMutation = useMutation({
    mutationFn: () =>
      submitOrder({
        customer: form,
        paymentMethod: "vodafone_cash",
        transferPhone: form.transferPhone,
        proofFile,
      }),
    onSuccess: (order) => {
      navigate("/order-success", {
        replace: true,
        state: {
          orderId: order.id,
          paymentMethod: order.payment_method,
        },
      });
    },
  });

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] ?? null;
    setProofError("");

    if (!file) {
      setProofFile(null);
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setProofError("Choose a JPG, PNG, or WEBP image.");
      setProofFile(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProofError("The image must be 5 MB or smaller.");
      setProofFile(null);
      return;
    }

    setProofFile(file);
  }

  if (isLoading || !customer) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center"
        style={{ backgroundColor: theme.secondary, color: theme.primary }}
      >
        <p>{error ? "Please log in to continue." : "Loading your account..."}</p>
      </main>
    );
  }

  const walletNumber = siteSettings.contact?.vodafoneCash || "";

  return (
    <main
      className="min-h-screen px-4 py-10 sm:px-6 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <section className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: theme.accent }}
        >
          Vodafone Cash
        </p>

        <h1
          className="mt-2 text-3xl font-semibold"
          style={{ fontFamily: theme.fontDisplay }}
        >
          Submit transfer details
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          Transfer the order total to our wallet, then submit the phone number
          used for the transfer and a screenshot.
        </p>

        <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm">
          <span className="text-slate-500">Vodafone Cash wallet: </span>
          <strong>{walletNumber || "Wallet number not configured"}</strong>
        </div>

        <form
          className="mt-7 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            setProofError("");
            orderMutation.mutate();
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Name</span>
            <input
              name="name"
              value={form.name}
              onChange={updateField}
              required
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Phone number</span>
            <input
              name="phone"
              type="tel"
              value={form.phone}
              onChange={updateField}
              required
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Address</span>
            <textarea
              name="address"
              rows={3}
              value={form.address}
              onChange={updateField}
              required
              className="w-full resize-y rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Phone number used for the transfer
            </span>
            <input
              name="transferPhone"
              type="tel"
              value={form.transferPhone}
              onChange={updateField}
              required
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Transfer screenshot
            </span>
            <span className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-600 hover:border-slate-400">
              <UploadCloud size={20} />
              {proofFile ? proofFile.name : "Choose image (JPG, PNG, WEBP; max 5 MB)"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                required
                className="sr-only"
              />
            </span>
          </label>

          {proofError && (
            <p className="text-sm text-red-600" role="alert">
              {proofError}
            </p>
          )}

          {orderMutation.isError && (
            <p className="text-sm text-red-600" role="alert">
              {orderMutation.error.message}
            </p>
          )}

          <button
            type="submit"
            disabled={orderMutation.isPending || !proofFile}
            className="w-full rounded-md px-5 py-3.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            style={{
              backgroundColor: theme.accent,
              color: theme.secondary,
            }}
          >
            {orderMutation.isPending ? "Sending order..." : "Send order"}
          </button>
        </form>

        <Link
          to="/payment"
          className="mt-5 block text-center text-sm text-slate-500 underline underline-offset-4"
        >
          Change payment method
        </Link>
      </section>
    </main>
  );
}