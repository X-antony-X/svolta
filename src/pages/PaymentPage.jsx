import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Banknote, Check, Wallet } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import {
  fetchCurrentCustomer,
  submitOrder,
} from "../components/shop/Orders";

const CART_KEY = "svolta-cart";

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PaymentPage() {
  const theme = siteSettings.theme;
  const navigate = useNavigate();

  const [cart] = useState(readCart);
  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");
  const [walletError, setWalletError] = useState("");

  const {
    data: customer,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["payment-customer"],
    queryFn: fetchCurrentCustomer,
    staleTime: 0,
    retry: false,
  });

  useEffect(() => {
    if (isError && error?.message === "Please log in to continue.") {
      navigate("/login", {
        replace: true,
        state: {
          from: "/checkout",
          message: "Please log in to continue.",
        },
      });
    }
  }, [isError, error, navigate]);

  const codOrderMutation = useMutation({
    mutationFn: () =>
      submitOrder({
        customer,
        paymentMethod: "cash_on_delivery",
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

  const itemCount = cart.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0,
  );

  const subtotal = cart.reduce(
    (total, item) =>
      total + Number(item.price || 0) * Number(item.quantity || 0),
    0,
  );

  const walletNumber = siteSettings.contact?.vodafoneCash?.trim() || "";

  function handleContinue() {
    setWalletError("");

    if (cart.length === 0) {
      navigate("/cart");
      return;
    }

    if (paymentMethod === "vodafone_cash") {
      if (!walletNumber) {
        setWalletError(
          "Add the Vodafone Cash number to siteSettings.contact.vodafoneCash first.",
        );
        return;
      }

      navigate("/vodafone-cash");
      return;
    }

    codOrderMutation.mutate();
  }

  if (isLoading || !customer) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center px-5"
        style={{ backgroundColor: theme.secondary, color: theme.primary }}
      >
        {isError ? (
          <p className="text-center text-sm text-red-600">{error.message}</p>
        ) : (
          <p>Loading your account...</p>
        )}
      </main>
    );
  }

  return (
    <main
      className="min-h-screen px-4 py-10 sm:px-6 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <h1
            className="text-3xl font-semibold"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Choose payment method
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Select how you would like to pay for your order.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="space-y-4">
            <PaymentOption
              selected={paymentMethod === "cash_on_delivery"}
              onSelect={() => {
                setPaymentMethod("cash_on_delivery");
                setWalletError("");
              }}
              title="Cash on delivery"
              description="Pay when your order arrives."
              Icon={Banknote}
              theme={theme}
            />

            <PaymentOption
              selected={paymentMethod === "vodafone_cash"}
              onSelect={() => {
                setPaymentMethod("vodafone_cash");
                setWalletError("");
              }}
              title="Vodafone Cash"
              description="Transfer the order total to our Vodafone Cash wallet."
              Icon={Wallet}
              theme={theme}
            />

            {paymentMethod === "vodafone_cash" && (
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <h2 className="font-semibold">Vodafone Cash details</h2>
                <p className="mt-3 text-sm text-slate-600">
                  Transfer to:{" "}
                  <span className="font-semibold text-slate-900">
                    {walletNumber || "Wallet number not configured"}
                  </span>
                </p>
              </div>
            )}

            {walletError && (
              <p className="text-sm text-red-600" role="alert">
                {walletError}
              </p>
            )}

            {codOrderMutation.isError && (
              <p className="text-sm text-red-600" role="alert">
                {codOrderMutation.error.message}
              </p>
            )}

            <button
              type="button"
              onClick={handleContinue}
              disabled={codOrderMutation.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-md px-5 py-3.5 text-sm font-semibold disabled:opacity-60"
              style={{
                backgroundColor: theme.accent,
                color: theme.secondary,
              }}
            >
              {paymentMethod === "cash_on_delivery" && <Check size={17} />}

              {codOrderMutation.isPending
                ? "Submitting order..."
                : paymentMethod === "cash_on_delivery"
                  ? "Place cash on delivery order"
                  : "Continue to Vodafone Cash"}
            </button>

            <Link
              to="/checkout"
              className="block text-center text-sm text-slate-500 underline underline-offset-4"
            >
              Back to checkout
            </Link>
          </section>

          <aside className="h-fit rounded-lg border border-slate-200 bg-white p-5">
            <h2
              className="mb-5 text-lg font-semibold"
              style={{ fontFamily: theme.fontDisplay }}
            >
              Order summary
            </h2>

            <div className="space-y-3">
              {cart.map((item, index) => (
                <div
                  key={`${item.productId}-${item.variantId ?? index}`}
                  className="flex justify-between gap-3 text-sm"
                >
                  <span className="min-w-0 text-slate-600">
                    {item.name}
                    {item.size ? ` · ${item.size}` : ""}
                    <span className="text-slate-400"> × {item.quantity}</span>
                  </span>

                  <span className="shrink-0">
                    {formatPrice(
                      Number(item.price || 0) * Number(item.quantity || 0),
                    )}
                  </span>
                </div>
              ))}
            </div>

            <div className="my-5 border-t border-slate-200" />

            <div className="flex justify-between text-sm text-slate-600">
              <span>Items</span>
              <span>{itemCount}</span>
            </div>

            <div className="mt-3 flex justify-between font-semibold">
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>

            <p className="mt-4 text-xs leading-5 text-slate-500">
              Shipping cost will be confirmed with your order.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}

function PaymentOption({
  selected,
  onSelect,
  title,
  description,
  Icon,
  theme,
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className="flex w-full items-center gap-4 rounded-lg border bg-white p-5 text-left transition-colors"
      style={{
        borderColor: selected ? theme.accent : "#E2E8F0",
      }}
    >
      <span
        className="grid h-12 w-12 shrink-0 place-items-center rounded-full"
        style={{
          backgroundColor: `${theme.accent}20`,
          color: theme.primary,
        }}
      >
        <Icon size={22} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="mt-1 block text-sm text-slate-500">
          {description}
        </span>
      </span>

      <span
        className="grid h-5 w-5 shrink-0 place-items-center rounded-full border"
        style={{
          borderColor: selected ? theme.accent : "#CBD5E1",
          backgroundColor: selected ? theme.accent : "transparent",
        }}
      >
        {selected && <Check size={13} color={theme.secondary} />}
      </span>
    </button>
  );
}