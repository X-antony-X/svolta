import { supabase } from "../../setting/supabase";

const CART_KEY = "svolta-cart";

function readCart() {
  try {
    const cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(cart) ? cart : [];
  } catch {
    return [];
  }
}

export async function fetchCurrentCustomer() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please log in to continue.");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, email, phone, address")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) throw profileError;

  const metadata = user.user_metadata || {};

  return {
    userId: user.id,
    name: profile?.full_name ?? metadata.full_name ?? metadata.name ?? "",
    email: profile?.email ?? user.email ?? "",
    phone: profile?.phone ?? metadata.phone ?? "",
    address: profile?.address ?? metadata.address ?? "",
  };
}

export async function submitOrder({
  customer,
  paymentMethod,
  transferPhone = "",
  proofFile = null,
}) {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error("Please log in to continue.");

  if (!["cash_on_delivery", "vodafone_cash"].includes(paymentMethod)) {
    throw new Error("Choose a valid payment method.");
  }

  const cart = readCart();

  if (cart.length === 0) {
    throw new Error("Your cart is empty.");
  }

  if (
    !customer?.name?.trim() ||
    !customer?.phone?.trim() ||
    !customer?.address?.trim()
  ) {
    throw new Error("Please complete your name, phone number, and address.");
  }

  if (paymentMethod === "vodafone_cash" && !transferPhone.trim()) {
    throw new Error("Enter the phone number used for the transfer.");
  }

  if (paymentMethod === "vodafone_cash" && !proofFile) {
    throw new Error("Please attach your transfer screenshot.");
  }

  const allowedTypes = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  if (proofFile && !allowedTypes[proofFile.type]) {
    throw new Error("Upload a JPG, PNG, or WEBP image.");
  }

  if (proofFile && proofFile.size > 5 * 1024 * 1024) {
    throw new Error("The image must be 5 MB or smaller.");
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

  let transferImagePath = null;

  if (paymentMethod === "vodafone_cash") {
    const extension = allowedTypes[proofFile.type];

    transferImagePath = `${user.id}/${orderId}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("payment-proofs")
      .upload(transferImagePath, proofFile, {
        contentType: proofFile.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;
  }

  const order = {
    id: orderId,
    user_id: user.id,
    customer_name: customer.name.trim(),
    customer_email: customer.email?.trim() || user.email || "",
    customer_phone: customer.phone.trim(),
    customer_address: customer.address.trim(),
    payment_method: paymentMethod,
    transfer_phone:
      paymentMethod === "vodafone_cash" ? transferPhone.trim() : null,
    transfer_image_path: transferImagePath,
    items,
    subtotal,
    status:
      paymentMethod === "vodafone_cash" ? "payment_review" : "pending",
  };

  const { data, error: orderError } = await supabase
    .from("orders")
    .insert(order)
    .select("id, payment_method")
    .single();

  if (orderError) {
    if (transferImagePath) {
      await supabase.storage
        .from("payment-proofs")
        .remove([transferImagePath]);
    }

    throw orderError;
  }

  localStorage.removeItem(CART_KEY);
  window.dispatchEvent(new Event("svolta-cart-updated"));

  return data;
}