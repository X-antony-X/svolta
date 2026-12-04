import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  MessageCircle,
  Package,
  Search,
  Trash2,
} from "lucide-react";
import { supabase } from "../../setting/supabase";
import { siteSettings } from "../../setting/siteSetting";

const ORDER_STATUSES = [
  "pending",
  "payment_review",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

const STATUS_STYLES = {
  pending: {
    label: "Pending",
    background: "#FEF3C7",
    color: "#92400E",
    border: "#FDE68A",
  },
  payment_review: {
    label: "Payment review",
    background: "#F3E8FF",
    color: "#6B21A8",
    border: "#E9D5FF",
  },
  confirmed: {
    label: "Confirmed",
    background: "#DBEAFE",
    color: "#1D4ED8",
    border: "#BFDBFE",
  },
  processing: {
    label: "Processing",
    background: "#E0E7FF",
    color: "#4338CA",
    border: "#C7D2FE",
  },
  shipped: {
    label: "Shipped",
    background: "#CFFAFE",
    color: "#0E7490",
    border: "#A5F3FC",
  },
  delivered: {
    label: "Delivered",
    background: "#DCFCE7",
    color: "#15803D",
    border: "#BBF7D0",
  },
  cancelled: {
    label: "Cancelled",
    background: "#FEE2E2",
    color: "#B91C1C",
    border: "#FECACA",
  },
};

function convertArabicDigits(value) {
  return String(value ?? "").replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(
      code >= 0x0660 && code <= 0x0669
        ? code - 0x0660
        : code - 0x06f0,
    );
  });
}

function isPhoneNumber(value) {
  if (value === null || value === undefined) return false;

  const raw = convertArabicDigits(value).trim();

  // يمنع اعتبار الإيميل رقم هاتف حتى لو كان يحتوي على أرقام.
  if (!raw || /[a-z@]/i.test(raw)) return false;

  const digits = raw.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

async function fetchOrders() {
  const { data: orders, error: ordersError } = await supabase
    .from("orders")
    .select(
      "id,user_id,customer_name,customer_email,customer_phone,customer_address,customer_governorate,payment_method,transfer_phone,transfer_image_path,items,subtotal,promo_code,discount_amount,total_amount,status,created_at",
    )
    .order("created_at", { ascending: false });

  if (ordersError) throw ordersError;
  if (!orders?.length) return [];

  const userIds = [
    ...new Set(orders.map((order) => order.user_id).filter(Boolean)),
  ];

  let profilesById = {};

  if (userIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from("profiles")
      .select("id,email,full_name,phone,address")
      .in("id", userIds);

    if (profilesError) throw profilesError;

    profilesById = Object.fromEntries(
      (profiles ?? []).map((profile) => [profile.id, profile]),
    );
  }

  return orders.map((order) => {
    const profile = profilesById[order.user_id] || {};
    const email = order.customer_email || profile.email || "";
    const orderAddress = order.customer_address?.trim() || "";
    const addressIsEmail =
      orderAddress.toLowerCase() === email.trim().toLowerCase();

    // رقم profiles هو المصدر الأساسي. نتجاهل customer_phone لو كان إيميلًا.
    const customerPhone = isPhoneNumber(profile.phone)
      ? profile.phone
      : isPhoneNumber(order.customer_phone)
        ? order.customer_phone
        : "";

    return {
      ...order,
      customer_name: order.customer_name || profile.full_name || "Customer",
      customer_email: email,
      customer_phone: customerPhone,
      customer_address:
        !orderAddress || addressIsEmail
          ? profile.address || ""
          : orderAddress,
      customer_governorate: order.customer_governorate || "",
    };
  });
}

async function updateOrderStatus({ id, status }) {
  const { data, error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", id)
    .select("id,status")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("The order was not updated.");

  return data;
}

async function deleteOrder(order) {
  const { data, error } = await supabase
    .from("orders")
    .delete()
    .eq("id", order.id)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("The order was not deleted.");

  if (order.transfer_image_path) {
    const { error: storageError } = await supabase.storage
      .from("payment-proofs")
      .remove([order.transfer_image_path]);

    if (storageError) {
      return {
        id: order.id,
        cleanupError: storageError.message,
      };
    }
  }

  return { id: order.id, cleanupError: null };
}

function formatPrice(value) {
  return new Intl.NumberFormat("en-EG", {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function formatDateTime(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getItemImage(image) {
  if (!image || typeof image !== "string") return "";
  if (/^(https?:|data:|blob:)/i.test(image)) return image;

  return supabase.storage.from("product-images").getPublicUrl(image)
    .data.publicUrl;
}

function getWhatsAppUrl(phone, order) {
  if (!isPhoneNumber(phone)) return null;

  let digits = convertArabicDigits(phone).replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = `20${digits.slice(1)}`;
  } else if (!digits.startsWith("20") && digits.length <= 11) {
    digits = `20${digits}`;
  }

  if (digits.length < 8 || digits.length > 15) return null;

  const message =
    `مساء الخير ${order.customer_name || ""}، ` +
    `بخصوص طلبك من ${siteSettings.name}.`;

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export default function AdminOrdersPage() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [errorMessage, setErrorMessage] = useState("");

  const {
    data: orders = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: fetchOrders,
  });

  const statusMutation = useMutation({
    mutationFn: updateOrderStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      setErrorMessage("");
    },
    onError: (mutationError) => {
      setErrorMessage(
        mutationError.message || "Could not update the order status.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteOrder,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      setErrorMessage(
        result.cleanupError
          ? `Order deleted, but its transfer image could not be removed: ${result.cleanupError}`
          : "",
      );
    },
    onError: (mutationError) => {
      setErrorMessage(mutationError.message || "Could not delete the order.");
    },
  });

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === "all" || order.status === statusFilter;

      const searchableText = [
        order.id,
        order.user_id,
        order.customer_name,
        order.customer_email,
        order.customer_phone,
        order.customer_governorate,
        order.promo_code,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && (!term || searchableText.includes(term));
    });
  }, [orders, search, statusFilter]);

  async function openTransferProof(path) {
    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from("payment-proofs")
        .createSignedUrl(path, 60);

      if (signedUrlError) throw signedUrlError;

      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (openError) {
      setErrorMessage(
        openError.message || "Could not open the transfer proof.",
      );
    }
  }

  function handleDelete(order) {
    if (!window.confirm("Delete this order? This action cannot be undone.")) {
      return;
    }

    setErrorMessage("");
    deleteMutation.mutate(order);
  }

  return (
    <div
      className="space-y-6"
      style={{ color: theme.primary, fontFamily: theme.fontSans }}
    >
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: theme.accent }}
          >
            Store management
          </p>

          <h1
            className="mt-1 text-2xl font-semibold sm:text-3xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Orders
          </h1>
        </div>

        <p className="text-sm opacity-65">
          {filteredOrders.length} of {orders.length} orders
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
        <label className="flex min-w-0 items-center gap-2 rounded-xl border bg-white px-3">
          <Search size={17} className="shrink-0 opacity-50" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search orders, customers, email, or phone"
            className="min-w-0 flex-1 py-3 text-sm outline-none"
          />
        </label>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="w-full rounded-xl border bg-white px-3 py-3 text-sm"
        >
          <option value="all">All statuses</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_STYLES[status].label}
            </option>
          ))}
        </select>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {errorMessage}
        </p>
      )}

      {isLoading && <p className="text-sm opacity-65">Loading orders…</p>}

      {isError && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error?.message || "Could not load orders."}
        </p>
      )}

      {!isLoading && !isError && filteredOrders.length === 0 && (
        <div className="rounded-xl border bg-white p-8 text-center">
          <Package className="mx-auto mb-3 opacity-40" size={28} />
          <p className="text-sm opacity-65">No orders match your search.</p>
        </div>
      )}

      <div className="space-y-4">
        {filteredOrders.map((order) => {
          const items = Array.isArray(order.items) ? order.items : [];
          const statusStyle =
            STATUS_STYLES[order.status] || STATUS_STYLES.pending;
          const discountAmount = Number(order.discount_amount) || 0;
          const orderTotal =
            order.total_amount != null
              ? Number(order.total_amount)
              : Math.max(Number(order.subtotal || 0) - discountAmount, 0);
          const whatsappUrl = getWhatsAppUrl(order.customer_phone, order);

          const isDeleting =
            deleteMutation.isPending &&
            deleteMutation.variables?.id === order.id;
          const isUpdating =
            statusMutation.isPending &&
            statusMutation.variables?.id === order.id;

          return (
            <article
              key={order.id}
              className="min-w-0 overflow-hidden rounded-2xl border bg-white"
              style={{ borderColor: `${theme.primary}20` }}
            >
              <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold">
                    {order.customer_name || "Customer"}
                  </h2>

                  {order.customer_email && (
                    <p className="mt-1 break-words text-sm opacity-70">
                      {order.customer_email}
                    </p>
                  )}

                  {order.customer_address && (
                    <p className="mt-1 break-words text-sm opacity-70">
                      {order.customer_address}
                    </p>
                  )}

                  {order.customer_governorate && (
                    <p className="mt-1 break-words text-sm opacity-70">
                      Governorate: {order.customer_governorate}
                    </p>
                  )}

                  <p className="mt-1 break-all text-sm opacity-70">
                    {order.customer_phone || "No phone number saved"}
                  </p>

                  <p className="mt-2 text-xs opacity-55">
                    Order date &amp; time: {formatDateTime(order.created_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-2 text-xs font-medium">
                    {(order.payment_method || "Unknown payment").replaceAll(
                      "_",
                      " ",
                    )}
                  </span>

                  <select
                    aria-label={`Status for order ${order.id}`}
                    value={order.status || "pending"}
                    onChange={(event) => {
                      setErrorMessage("");
                      statusMutation.mutate({
                        id: order.id,
                        status: event.target.value,
                      });
                    }}
                    disabled={isUpdating}
                    className="max-w-full rounded-full border px-3 py-2 text-xs font-semibold outline-none disabled:opacity-60"
                    style={{
                      color: statusStyle.color,
                      backgroundColor: statusStyle.background,
                      borderColor: statusStyle.border,
                    }}
                  >
                    {ORDER_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_STYLES[status].label}
                      </option>
                    ))}
                  </select>

                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-green-200 px-3 py-2 text-xs font-semibold text-green-700 transition hover:bg-green-50"
                    >
                      <MessageCircle size={15} />
                      WhatsApp
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(order)}
                    disabled={isDeleting}
                    aria-label="Delete order"
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 size={15} />
                    {isDeleting ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </div>

              <div
                className="border-t px-4 py-4 sm:px-5"
                style={{ borderColor: `${theme.primary}12` }}
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">
                    Products in this order
                  </h3>
                  <span className="text-xs opacity-60">
                    {items.length} {items.length === 1 ? "item" : "items"}
                  </span>
                </div>

                {items.length > 0 ? (
                  <div className="space-y-2">
                    {items.map((item, index) => {
                      const quantity = Number(item.quantity) || 1;
                      const unitPrice = Number(item.unit_price) || 0;
                      const image = getItemImage(item.image);

                      return (
                        <div
                          key={`${item.product_id || item.name || "item"}-${index}`}
                          className="flex min-w-0 items-center gap-3 rounded-xl border p-2.5 sm:gap-4 sm:p-3"
                          style={{ borderColor: `${theme.primary}12` }}
                        >
                          {image ? (
                            <img
                              src={image}
                              alt={item.name || "Product"}
                              className="h-14 w-14 shrink-0 rounded-lg bg-slate-50 object-cover sm:h-16 sm:w-16"
                            />
                          ) : (
                            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-slate-50 sm:h-16 sm:w-16">
                              <Package size={20} className="opacity-35" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {item.name || "Product"}
                            </p>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs opacity-65">
                              {item.size && <span>Size: {item.size}</span>}
                              <span>Qty: {quantity}</span>
                              <span>{formatPrice(unitPrice)} each</span>
                            </div>
                          </div>

                          <p className="shrink-0 text-right text-sm font-semibold">
                            {formatPrice(unitPrice * quantity)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-lg bg-slate-50 p-3 text-sm opacity-60">
                    No product details were saved with this order.
                  </p>
                )}

                <div className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="mt-4 space-y-2 border-t pt-4">
                    <div className="flex justify-between gap-3 text-sm text-slate-600">
                      <span>Subtotal</span>
                      <span>{formatPrice(order.subtotal)}</span>
                    </div>

                    {order.promo_code && discountAmount > 0 && (
                      <div className="flex flex-wrap justify-between gap-2 text-sm text-emerald-700">
                        <span>
                          Promo code: <strong>{order.promo_code}</strong>
                        </span>
                        <span>−{formatPrice(discountAmount)}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap justify-between gap-3 pt-1 text-base font-semibold">
                      <span>Order total</span>
                      <span>{formatPrice(orderTotal)}</span>
                    </div>

                    {order.payment_method === "vodafone_cash" && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-sm">
                        {order.transfer_phone && (
                          <span className="break-all">
                            Transfer phone: {order.transfer_phone}
                          </span>
                        )}

                        {order.transfer_image_path && (
                          <button
                            type="button"
                            onClick={() => openTransferProof(order.transfer_image_path)}
                            className="inline-flex items-center gap-1.5 font-semibold underline"
                            style={{ color: theme.accent }}
                          >
                            Transfer proof
                            <ExternalLink size={14} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {order.payment_method === "vodafone_cash" && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                      {order.transfer_phone && (
                        <span className="break-all">
                          Transfer phone: {order.transfer_phone}
                        </span>
                      )}

                      {order.transfer_image_path && (
                        <button
                          type="button"
                          onClick={() =>
                            openTransferProof(order.transfer_image_path)
                          }
                          className="inline-flex items-center gap-1.5 font-semibold underline"
                          style={{ color: theme.accent }}
                        >
                          Transfer proof
                          <ExternalLink size={14} />
                        </button>
                      )}
                    </div>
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