import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Banknote, Check, Tag, Wallet } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

const CART_KEY = "svolta-cart";
const PROMO_KEY = "svolta-applied-promo";
const CUSTOMER_QUERY_KEY = ["payment-customer"];
const DELIVERY_FEES_QUERY_KEY = ["active-delivery-fees"];

const EMPTY_CUSTOMER = {
  userId: null,
  name: "",
  email: "",
  phone: "",
  address: "",
  governorate: "",
};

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

function getOrderErrorMessage(error) {
  const message = error?.message || "";

  if (message.includes("PROMO_CODE_INVALID_OR_EXPIRED")) {
    return "This promo code is invalid, inactive, or has already been used.";
  }

  if (message.includes("DELIVERY_GOVERNORATE_UNAVAILABLE")) {
    return "Delivery is not currently available for the selected governorate.";
  }

  return message || "Could not submit your order.";
}

async function fetchDeliveryFees() {
  const { data, error } = await supabase
    .from("governorate_delivery_fees")
    .select("id,governorate,delivery_fee")
    .eq("is_active", true)
    .order("governorate", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

async function validatePromoCode(code) {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) throw sessionError;
  if (!session?.user) throw new Error("PROMO_LOGIN_REQUIRED");

  const { data, error } = await supabase.rpc("validate_promo_code", {
    p_code: code,
  });

  if (error) throw error;

  const promo = Array.isArray(data) ? data[0] : data;

  if (!promo) {
    throw new Error("PROMO_CODE_INVALID_OR_EXPIRED");
  }

  return {
    code,
    discountPercent: Number(promo.discount_percent),
  };
}

async function fetchOptionalCustomer() {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const user = session?.user;

    if (!user) return { ...EMPTY_CUSTOMER };

    const metadata = user.user_metadata || {};

    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email, phone, address")
      .eq("id", user.id)
      .maybeSingle();

    return {
      userId: user.id,
      name: profile?.full_name ?? metadata.full_name ?? metadata.name ?? "",
      email: profile?.email ?? user.email ?? "",
      phone: profile?.phone ?? metadata.phone ?? "",
      address: profile?.address ?? metadata.address ?? "",
      governorate: metadata.governorate ?? "",
    };
  } catch {
    return { ...EMPTY_CUSTOMER };
  }
}

async function createOrder({
  customer,
  paymentMethod,
  promoCode,
  deliveryFee,
}) {
  const cart = readCart();

  if (!cart.length) {
    throw new Error("Your cart is empty.");
  }

  const name = customer.name.trim();
  const phone = customer.phone.trim();
  const address = customer.address.trim();
  const governorate = customer.governorate.trim();

  if (!name || !phone || !address || !governorate) {
    throw new Error(
      "Please enter your name, phone number, address, and governorate.",
    );
  }

  let user = null;

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    user = session?.user ?? null;
  } catch {
    user = null;
  }

  const orderId = crypto.randomUUID();

  const items = cart.map((item) => ({
    product_id: item.productId ?? null,
    variant_id: item.variantId ?? null,
    bundle_id: item.bundleId ?? null,
    name: item.name,
    size: item.size ?? null,
    unit_price: Number(item.price || 0),
    quantity: Number(item.quantity || 1),
    image: item.image ?? null,
  }));

  const subtotal = items.reduce(
    (total, item) => total + item.unit_price * item.quantity,
    0,
  );

  const order = {
    id: orderId,
    user_id: user?.id ?? null,
    customer_name: name,
    customer_email: customer.email.trim() || user?.email || null,
    customer_phone: phone,
    customer_address: address,
    customer_governorate: governorate,
    delivery_fee: Number(deliveryFee || 0),
    payment_method: paymentMethod,
    transfer_phone: null,
    transfer_image_path: null,
    items,
    subtotal,
    promo_code: promoCode || null,
    status: "pending",
  };

  // قاعدة البيانات تتحقق من السعر والكود وتحسب total_amount.
  const { error } = await supabase.from("orders").insert(order);

  if (error) throw error;

  localStorage.removeItem(CART_KEY);
  localStorage.removeItem(PROMO_KEY);
  window.dispatchEvent(new Event("svolta-cart-updated"));

  return {
    id: orderId,
    payment_method: paymentMethod,
  };
}

export default function PaymentPage() {
  const theme = siteSettings.theme;
  const navigate = useNavigate();

  const [cart] = useState(readCart);
  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [formError, setFormError] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoMessage, setPromoMessage] = useState("");
  const [promoRequiresLogin, setPromoRequiresLogin] = useState(false);

  const { data: savedCustomer } = useQuery({
    queryKey: CUSTOMER_QUERY_KEY,
    queryFn: fetchOptionalCustomer,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const {
    data: deliveryFees = [],
    isLoading: isLoadingDeliveryFees,
    isError: isDeliveryFeesError,
    error: deliveryFeesError,
  } = useQuery({
    queryKey: DELIVERY_FEES_QUERY_KEY,
    queryFn: fetchDeliveryFees,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  useEffect(() => {
    if (!savedCustomer) return;

    setCustomer((current) => ({
      ...current,
      userId: savedCustomer.userId,
      name: current.name || savedCustomer.name,
      email: current.email || savedCustomer.email,
      phone: current.phone || savedCustomer.phone,
      address: current.address || savedCustomer.address,
      governorate: current.governorate || savedCustomer.governorate,
    }));
  }, [savedCustomer]);

  const promoMutation = useMutation({
    mutationFn: validatePromoCode,
    onSuccess: (promo) => {
      setAppliedPromo(promo);
      setPromoInput(promo.code);
      setPromoMessage(`${promo.discountPercent}% discount applied.`);
      setPromoRequiresLogin(false);
      setFormError("");
      localStorage.setItem(PROMO_KEY, JSON.stringify(promo));
    },
    onError: (error) => {
      const requiresLogin = error?.message?.includes("PROMO_LOGIN_REQUIRED");

      setAppliedPromo(null);
      setPromoRequiresLogin(requiresLogin);
      localStorage.removeItem(PROMO_KEY);
      setPromoMessage(
        requiresLogin
          ? "Please log in or create an account to use a promo code."
          : getOrderErrorMessage(error),
      );
    },
  });

  const orderMutation = useMutation({
    mutationFn: createOrder,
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

  const selectedDelivery = deliveryFees.find(
    (fee) =>
      fee.governorate.trim().toLowerCase() ===
      customer.governorate.trim().toLowerCase(),
  );

  const deliveryFee = Number(selectedDelivery?.delivery_fee || 0);

  // الخصم يُحسب على سعر المنتجات فقط، ثم تُضاف رسوم التوصيل.
  const discountAmount = appliedPromo
    ? Number(((subtotal * appliedPromo.discountPercent) / 100).toFixed(2))
    : 0;

  const totalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const finalTotal = totalAfterDiscount + deliveryFee;
  const walletNumber = siteSettings.contact?.vodafoneCash?.trim() || "";

  function updateCustomer(event) {
    const { name, value } = event.target;

    setCustomer((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function handleApplyPromo(event) {
    event.preventDefault();

    const normalizedCode = promoInput.trim().toUpperCase();

    if (!normalizedCode) {
      setPromoMessage("Enter a promo code first.");
      setAppliedPromo(null);
      return;
    }

    setPromoMessage("");
    setPromoRequiresLogin(false);
    promoMutation.mutate(normalizedCode);
  }

  function handleContinue(event) {
    event.preventDefault();
    setFormError("");
    orderMutation.reset();

    if (!cart.length) {
      navigate("/cart");
      return;
    }

    const customerDetails = {
      ...customer,
      name: customer.name.trim(),
      email: customer.email.trim(),
      phone: customer.phone.trim(),
      address: customer.address.trim(),
      governorate: customer.governorate.trim(),
    };

    if (
      !customerDetails.name ||
      !customerDetails.phone ||
      !customerDetails.address ||
      !customerDetails.governorate
    ) {
      setFormError(
        "Please enter your name, phone number, address, and governorate.",
      );
      return;
    }

    if (!selectedDelivery) {
      setFormError("Choose a governorate with an active delivery fee.");
      return;
    }

    if (paymentMethod === "vodafone_cash") {
      if (!walletNumber) {
        setFormError(
          "The Vodafone Cash number is not configured in site settings.",
        );
        return;
      }

      navigate("/vodafone-cash", {
        state: {
          customer: customerDetails,
          walletNumber,
          promoCode: appliedPromo?.code ?? null,
          subtotal,
          discountAmount,
          deliveryFee,
          totalAmount: finalTotal,
        },
      });
      return;
    }

    orderMutation.mutate({
      customer: customerDetails,
      paymentMethod: "cash_on_delivery",
      promoCode: appliedPromo?.code ?? null,
      deliveryFee,
    });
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
            Enter your delivery details and choose how you would like to pay.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <form onSubmit={handleContinue} className="space-y-5">
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="mb-4 text-lg font-semibold">Delivery details</h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Full name
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    required
                    value={customer.name}
                    onChange={updateCustomer}
                    className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2.5 outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
                </label>

                <label className="block text-sm font-medium">
                  Phone number
                  <input
                    type="tel"
                    name="phone"
                    autoComplete="tel"
                    inputMode="numeric"
                    minLength={8}
                    maxLength={15}
                    required
                    value={customer.phone}
                    onChange={(event) =>
                      setCustomer((current) => ({
                        ...current,
                        phone: event.target.value.replace(/\D/g, "").slice(0, 15),
                      }))
                    }
                    className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2.5 outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
                </label>

                <label className="block text-sm font-medium sm:col-span-2">
                  Email{" "}
                  <span className="font-normal text-slate-400">(optional)</span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={customer.email}
                    onChange={updateCustomer}
                    className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2.5 outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
                </label>

                <label className="block text-sm font-medium sm:col-span-2">
                  Governorate
                  <select
                    name="governorate"
                    autoComplete="address-level1"
                    required
                    value={customer.governorate}
                    onChange={updateCustomer}
                    disabled={isLoadingDeliveryFees || deliveryFees.length === 0}
                    className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-[var(--accent)] disabled:cursor-not-allowed disabled:bg-slate-50"
                    style={{ "--accent": theme.accent }}
                  >
                    <option value="">
                      {isLoadingDeliveryFees
                        ? "Loading governorates..."
                        : "Choose your governorate"}
                    </option>

                    {deliveryFees.map((fee) => (
                      <option key={fee.id} value={fee.governorate}>
                        {fee.governorate} — {formatPrice(fee.delivery_fee)}
                      </option>
                    ))}
                  </select>

                  {isDeliveryFeesError && (
                    <span className="mt-2 block text-xs text-red-600">
                      Could not load governorates: {deliveryFeesError?.message}
                    </span>
                  )}

                  {!isLoadingDeliveryFees &&
                    !isDeliveryFeesError &&
                    deliveryFees.length === 0 && (
                      <span className="mt-2 block text-xs text-red-600">
                        No governorates currently have delivery fees configured.
                      </span>
                    )}

                  {selectedDelivery && (
                    <span className="mt-2 block text-xs text-slate-500">
                      Delivery fee: {formatPrice(deliveryFee)}
                    </span>
                  )}
                </label>

                <label className="block text-sm font-medium sm:col-span-2">
                  Delivery address
                  <textarea
                    name="address"
                    autoComplete="street-address"
                    required
                    rows={3}
                    value={customer.address}
                    onChange={updateCustomer}
                    className="mt-2 w-full resize-y rounded-md border border-slate-300 px-3 py-2.5 outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
                </label>
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="mb-3 text-lg font-semibold">Promo code</h2>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(event) => {
                    setPromoInput(event.target.value.toUpperCase());
                    setAppliedPromo(null);
                    setPromoRequiresLogin(false);
                    setPromoMessage("");
                    localStorage.removeItem(PROMO_KEY);
                  }}
                  placeholder="Enter promo code"
                  autoComplete="off"
                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2.5 uppercase outline-none focus:border-[var(--accent)]"
                  style={{ "--accent": theme.accent }}
                />

                <button
                  type="button"
                  onClick={handleApplyPromo}
                  disabled={promoMutation.isPending}
                  className="inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold disabled:cursor-wait disabled:opacity-60"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.secondary,
                  }}
                >
                  {promoMutation.isPending ? (
                    "Checking..."
                  ) : (
                    <>
                      <Tag size={16} />
                      Apply code
                    </>
                  )}
                </button>
              </div>

              {promoMessage && (
                <p
                  className={`mt-3 text-sm ${
                    appliedPromo ? "text-emerald-700" : "text-red-600"
                  }`}
                  role="status"
                >
                  {promoMessage}
                </p>
              )}

              {promoRequiresLogin && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-4">
                    <p className="text-sm font-medium">Don’t have an account?</p>
                    <Link
                      to="/signup"
                      state={{ from: "/payment", promoCode: promoInput }}
                      className="mt-3 inline-flex w-full items-center justify-center rounded-md px-4 py-2.5 text-sm font-semibold"
                      style={{
                        backgroundColor: theme.accent,
                        color: theme.primary,
                      }}
                    >
                      Sign up
                    </Link>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-4">
                    <p className="text-sm font-medium">Already have an account?</p>
                    <Link
                      to="/login"
                      state={{ from: "/payment" }}
                      className="mt-3 inline-flex w-full items-center justify-center rounded-md border px-4 py-2.5 text-sm font-semibold"
                      style={{
                        borderColor: theme.primary,
                        color: theme.primary,
                      }}
                    >
                      Log in
                    </Link>
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-4">
              <PaymentOption
                selected={paymentMethod === "cash_on_delivery"}
                onSelect={() => {
                  setPaymentMethod("cash_on_delivery");
                  setFormError("");
                  orderMutation.reset();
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
                  setFormError("");
                  orderMutation.reset();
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
                  <p className="mt-2 text-sm font-semibold">
                    Transfer amount: {formatPrice(finalTotal)}
                  </p>
                </div>
              )}
            </section>

            {(formError || orderMutation.isError) && (
              <p className="text-sm text-red-600" role="alert">
                {formError || getOrderErrorMessage(orderMutation.error)}
              </p>
            )}

            <button
              type="submit"
              disabled={
                orderMutation.isPending ||
                isLoadingDeliveryFees ||
                deliveryFees.length === 0
              }
              className="flex w-full items-center justify-center gap-2 rounded-md px-5 py-3.5 text-sm font-semibold disabled:cursor-wait disabled:opacity-60"
              style={{
                backgroundColor: theme.accent,
                color: theme.secondary,
              }}
            >
              {paymentMethod === "cash_on_delivery" && <Check size={17} />}

              {orderMutation.isPending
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
          </form>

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

            <div className="mt-3 flex justify-between text-sm text-slate-600">
              <span>Products subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>

            {appliedPromo && (
              <div className="mt-3 flex justify-between gap-3 text-sm text-emerald-700">
                <span>
                  Promo discount ({appliedPromo.code} ·{" "}
                  {appliedPromo.discountPercent}%)
                </span>
                <span className="shrink-0">−{formatPrice(discountAmount)}</span>
              </div>
            )}

            <div className="mt-3 flex justify-between gap-3 text-sm text-slate-600">
              <span>
                Delivery
                {selectedDelivery ? ` · ${selectedDelivery.governorate}` : ""}
              </span>
              <span>{formatPrice(deliveryFee)}</span>
            </div>

            <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 font-semibold">
              <span>Total</span>
              <span>{formatPrice(finalTotal)}</span>
            </div>

            <p className="mt-4 text-xs leading-5 text-slate-500">
              Promo codes apply to products only. Delivery fees are added after
              the discount.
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