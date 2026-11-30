import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { Banknote, Check, Wallet } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

const CART_KEY = "svolta-cart";
const CUSTOMER_QUERY_KEY = ["payment-customer"];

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

// تسجيل الدخول اختياري: الضيف يحصل على بيانات فارغة ويكمل الطلب.
async function fetchOptionalCustomer() {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const user = session?.user;

    if (!user) {
      return { ...EMPTY_CUSTOMER };
    }

    const metadata = user.user_metadata || {};
    let profile = null;

    const { data } = await supabase
      .from("profiles")
      .select("full_name, email, phone, address")
      .eq("id", user.id)
      .maybeSingle();

    profile = data;

    return {
      userId: user.id,
      name: profile?.full_name ?? metadata.full_name ?? metadata.name ?? "",
      email: profile?.email ?? user.email ?? "",
      phone: profile?.phone ?? metadata.phone ?? "",
      address: profile?.address ?? metadata.address ?? "",
      governorate: metadata.governorate ?? "",
    };
  } catch {
    // لو تعذرت قراءة الجلسة أو الملف الشخصي، يظل بإمكان العميل إدخال بياناته.
    return { ...EMPTY_CUSTOMER };
  }
}

async function createOrder({ customer, paymentMethod }) {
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

  // لا نطلب تسجيل الدخول. لو فيه جلسة نربط الطلب بالحساب، وإلا user_id يظل null.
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
    product_id: item.productId,
    variant_id: item.variantId ?? null,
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
    payment_method: paymentMethod,
    transfer_phone: null,
    transfer_image_path: null,
    items,
    subtotal,
    status: "pending",
  };

  // لا تستخدم select هنا؛ لا نحتاج صلاحية قراءة الطلب بعد إدخاله.
  const { error } = await supabase.from("orders").insert(order);

  if (error) throw error;

  localStorage.removeItem(CART_KEY);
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

  const { data: savedCustomer } = useQuery({
    queryKey: CUSTOMER_QUERY_KEY,
    queryFn: fetchOptionalCustomer,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    if (savedCustomer) {
      setCustomer((current) => ({
        ...current,
        userId: savedCustomer.userId,
        name: current.name || savedCustomer.name,
        email: current.email || savedCustomer.email,
        phone: current.phone || savedCustomer.phone,
        address: current.address || savedCustomer.address,
        governorate: current.governorate || savedCustomer.governorate,
      }));
    }
  }, [savedCustomer]);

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

  const walletNumber = siteSettings.contact?.vodafoneCash?.trim() || "";

  function updateCustomer(event) {
    const { name, value } = event.target;

    setCustomer((current) => ({
      ...current,
      [name]: value,
    }));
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

    if (paymentMethod === "vodafone_cash") {
      if (!walletNumber) {
        setFormError(
          "The Vodafone Cash number is not configured in site settings.",
        );
        return;
      }

      // صفحة Vodafone Cash تكمل الطلب وترفع إثبات التحويل.
      navigate("/vodafone-cash", {
        state: {
          customer: customerDetails,
          walletNumber,
        },
      });
      return;
    }

    orderMutation.mutate({
      customer: customerDetails,
      paymentMethod: "cash_on_delivery",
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

                <label className="block text-sm font-medium">
                  Governorate
                  <input
                    type="text"
                    name="governorate"
                    autoComplete="address-level1"
                    required
                    value={customer.governorate}
                    onChange={updateCustomer}
                    placeholder="e.g. Cairo"
                    className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2.5 outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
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
                </div>
              )}
            </section>

            {(formError || orderMutation.isError) && (
              <p className="text-sm text-red-600" role="alert">
                {formError || orderMutation.error?.message}
              </p>
            )}

            <button
              type="submit"
              disabled={orderMutation.isPending}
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