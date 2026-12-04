import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { UploadCloud } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

const CART_KEY = "svolta-cart";
const PROMO_KEY = "svolta-applied-promo";
const PAYMENT_PROOFS_BUCKET = "payment-proofs";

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

function readAppliedPromo() {
  try {
    return JSON.parse(localStorage.getItem(PROMO_KEY) || "null");
  } catch {
    return null;
  }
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

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getOrderErrorMessage(error) {
  const message = error?.message || "";

  if (message.includes("PROMO_CODE_INVALID_OR_EXPIRED")) {
    return "This promo code has expired or has already been used. Go back to payment and remove it.";
  }

  return message || "Could not submit your order.";
}

async function createVodafoneOrder({ form, proofFile, promoCode }) {
  const cart = readCart();

  if (!cart.length) {
    throw new Error("Your cart is empty.");
  }

  const customerName = form.name.trim();
  const customerPhone = form.phone.trim();
  const customerAddress = form.address.trim();
  const customerGovernorate = form.governorate.trim();

  if (
    !customerName ||
    !customerPhone ||
    !customerAddress ||
    !customerGovernorate
  ) {
    throw new Error(
      "Please enter your name, phone number, address, and governorate.",
    );
  }

  if (!form.transferPhone.trim()) {
    throw new Error("Enter the phone number used for the transfer.");
  }

  if (!proofFile) {
    throw new Error("Please attach your transfer screenshot.");
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(proofFile.type)) {
    throw new Error("Choose a JPG, PNG, or WEBP image.");
  }

  if (proofFile.size > 5 * 1024 * 1024) {
    throw new Error("The image must be 5 MB or smaller.");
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
  const extension = proofFile.name.split(".").pop()?.toLowerCase() || "jpg";
  const folder = user?.id ?? "guest";
  const transferImagePath =
    `${folder}/${orderId}/${crypto.randomUUID()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from(PAYMENT_PROOFS_BUCKET)
    .upload(transferImagePath, proofFile, {
      contentType: proofFile.type,
      upsert: false,
    });

  if (uploadError) throw uploadError;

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
    customer_name: customerName,
    customer_email: form.email.trim() || user?.email || null,
    customer_phone: customerPhone,
    customer_address: customerAddress,
    customer_governorate: customerGovernorate,
    payment_method: "vodafone_cash",
    transfer_phone: form.transferPhone.trim(),
    transfer_image_path: transferImagePath,
    items,
    subtotal,
    promo_code: promoCode || null,
    status: "payment_review",
  };

  const { error: orderError } = await supabase.from("orders").insert(order);

  if (orderError) {
    await supabase.storage
      .from(PAYMENT_PROOFS_BUCKET)
      .remove([transferImagePath]);

    throw orderError;
  }

  localStorage.removeItem(CART_KEY);
  localStorage.removeItem(PROMO_KEY);
  window.dispatchEvent(new Event("svolta-cart-updated"));

  return {
    id: orderId,
    payment_method: "vodafone_cash",
  };
}

export default function VodafoneCashPage() {
  const theme = siteSettings.theme;
  const navigate = useNavigate();
  const location = useLocation();

  const customerFromPayment = location.state?.customer;
  const storedPromo = readAppliedPromo();

  const promoCode = (
    location.state?.promoCode ||
    storedPromo?.code ||
    ""
  )
    .trim()
    .toUpperCase();

  const [form, setForm] = useState({
    ...EMPTY_CUSTOMER,
    transferPhone: "",
  });
  const [proofFile, setProofFile] = useState(null);
  const [proofError, setProofError] = useState("");

  const { data: savedCustomer, isLoading } = useQuery({
    queryKey: ["vodafone-customer"],
    queryFn: fetchOptionalCustomer,
    enabled: !customerFromPayment,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    const customer = customerFromPayment || savedCustomer;
    if (!customer) return;

    setForm((current) => ({
      ...current,
      userId: customer.userId ?? null,
      name: customer.name ?? "",
      email: customer.email ?? "",
      phone: customer.phone ?? "",
      address: customer.address ?? "",
      governorate: customer.governorate ?? "",
    }));
  }, [customerFromPayment, savedCustomer]);

  const orderMutation = useMutation({
    mutationFn: () => createVodafoneOrder({ form, proofFile, promoCode }),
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

  const cart = readCart();

  const cartSubtotal = cart.reduce(
    (total, item) =>
      total + Number(item.price || 0) * Number(item.quantity || 0),
    0,
  );

  const storedDiscountPercent = Number(storedPromo?.discountPercent || 0);

  const discountAmount = promoCode
    ? Number(
        (
          location.state?.discountAmount ??
          (cartSubtotal * storedDiscountPercent) / 100
        ).toFixed(2),
      )
    : 0;

  const totalAfterDiscount = Math.max(
    0,
    Number(
      location.state?.totalAmount ??
        (cartSubtotal - discountAmount).toFixed(2),
    ),
  );

  const walletNumber =
    location.state?.walletNumber ||
    siteSettings.contact?.vodafoneCash ||
    "";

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
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProofError("The image must be 5 MB or smaller.");
      setProofFile(null);
      event.target.value = "";
      return;
    }

    setProofFile(file);
  }

  if (!customerFromPayment && isLoading) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center px-5"
        style={{ backgroundColor: theme.secondary, color: theme.primary }}
      >
        <p>Loading delivery details…</p>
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
          Transfer the order total to our wallet, then enter the number used
          for the transfer and attach a screenshot.
        </p>

        <div className="mt-5 rounded-lg bg-slate-50 p-4 text-sm">
          <span className="text-slate-500">Vodafone Cash wallet: </span>
          <strong>{walletNumber || "Wallet number not configured"}</strong>

          <p className="mt-2 text-slate-600">
            Subtotal: {formatPrice(cartSubtotal)}
          </p>

          {promoCode && discountAmount > 0 && (
            <>
              <p className="mt-2 text-emerald-700">
                Promo discount ({promoCode}): −{formatPrice(discountAmount)}
              </p>
              <p className="mt-2 font-semibold text-slate-900">
                Total after discount: {formatPrice(totalAfterDiscount)}
              </p>
            </>
          )}

          {!promoCode && (
            <p className="mt-2 font-semibold text-slate-900">
              Order total: {formatPrice(cartSubtotal)}
            </p>
          )}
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
              autoComplete="name"
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Email <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={updateField}
              autoComplete="email"
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Customer phone number
            </span>
            <input
              name="phone"
              type="tel"
              inputMode="numeric"
              value={form.phone}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  phone: event.target.value.replace(/\D/g, "").slice(0, 15),
                }))
              }
              minLength={8}
              maxLength={15}
              required
              autoComplete="tel"
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Governorate
            </span>
            <input
              name="governorate"
              value={form.governorate}
              onChange={updateField}
              required
              autoComplete="address-level1"
              placeholder="e.g. Cairo"
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Delivery address
            </span>
            <textarea
              name="address"
              rows={3}
              value={form.address}
              onChange={updateField}
              required
              autoComplete="street-address"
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
              inputMode="numeric"
              value={form.transferPhone}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  transferPhone: event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 15),
                }))
              }
              minLength={8}
              maxLength={15}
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
              <span className="min-w-0 break-all">
                {proofFile
                  ? proofFile.name
                  : "Choose image (JPG, PNG, WEBP; max 5 MB)"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                required
                className="sr-only"
              />
            </span>
          </label>

          {(proofError || orderMutation.isError) && (
            <p className="text-sm text-red-600" role="alert">
              {proofError || getOrderErrorMessage(orderMutation.error)}
            </p>
          )}

          <button
            type="submit"
            disabled={orderMutation.isPending || !proofFile || !cart.length}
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