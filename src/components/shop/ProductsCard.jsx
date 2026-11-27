import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  MessageCircle,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { siteSettings } from "../../setting/siteSetting";

function getImageUrl(image, resolveImageUrl) {
  if (resolveImageUrl) {
    const resolved = resolveImageUrl(image);
    if (resolved) return resolved;
  }

  if (typeof image === "string") return image;

  return image?.external_url || image?.url || image?.src || null;
}

function getPrice(product) {
  if (product.price != null) return Number(product.price);

  const variants = [...(product.product_variants || [])]
    .filter((variant) => variant.price != null)
    .sort((a, b) => Number(a.price) - Number(b.price));

  return variants[0] ? Number(variants[0].price) : null;
}

function isSaleActive(product) {
  if (product.sale_price != null || product.discount_price != null) {
    return true;
  }

  if (!product.sale_percent || Number(product.sale_percent) <= 0) {
    return false;
  }

  const now = Date.now();
  const hasStarted =
    !product.sale_starts_at ||
    new Date(product.sale_starts_at).getTime() <= now;
  const hasNotEnded =
    !product.sale_ends_at ||
    new Date(product.sale_ends_at).getTime() > now;

  return hasStarted && hasNotEnded;
}

function formatPrice(value, currency) {
  if (value == null || !Number.isFinite(Number(value))) return null;

  return new Intl.NumberFormat("en-EG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function normalizeWhatsAppNumber(value = "") {
  let digits = value.replace(/\D/g, "");

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = `2${digits}`;
  }

  return digits;
}

function getSavedCart() {
  try {
    const cart = JSON.parse(localStorage.getItem("svolta-cart") || "[]");
    return Array.isArray(cart) ? cart : [];
  } catch {
    return [];
  }
}

export default function ProductCard({
  product,
  currency = "EGP",
  isFavorite = false,
  onToggleFavorite,
  resolveImageUrl,
  showActions = true,
}) {
  const theme = siteSettings.theme;
  const navigate = useNavigate();
  const touchStartX = useRef(null);
  const [activeImage, setActiveImage] = useState(0);
  const [cartMessage, setCartMessage] = useState("");

  const imageItems =
    product.images ||
    product.image_urls ||
    product.product_images ||
    [];

  const images = imageItems
    .map((image) => getImageUrl(image, resolveImageUrl))
    .filter(Boolean);

  const price = getPrice(product);
  const saleActive = isSaleActive(product);
  const explicitSalePrice =
    product.sale_price ?? product.discount_price ?? null;

  const salePrice =
    explicitSalePrice != null
      ? Number(explicitSalePrice)
      : saleActive && price != null
        ? price * (1 - Number(product.sale_percent) / 100)
        : null;

  const hasDiscount = saleActive && salePrice != null && price != null;
  const variants = product.product_variants || [];
  const sizes =
    product.sizes ||
    variants.map((variant) => variant.size).filter(Boolean);

  const cartVariant =
    [...variants]
      .filter(
        (variant) =>
          variant.price != null &&
          (variant.quantity == null || Number(variant.quantity) > 0),
      )
      .sort((a, b) => Number(a.price) - Number(b.price))[0] ?? null;

  const canAddToCart = variants.length === 0 || Boolean(cartVariant);
  const whatsappNumber = normalizeWhatsAppNumber(
    siteSettings.contact?.whatsapp || "",
  );

  const productHref =
    product.href || (product.id ? `/products/${product.id}` : "/products");

  function handleAddToCart() {
    if (!canAddToCart) return;

    const variantId = cartVariant?.id ?? null;
    const variantPrice = Number(cartVariant?.price ?? price ?? 0);

    const itemPrice =
      explicitSalePrice != null
        ? Number(explicitSalePrice)
        : saleActive && product.sale_percent
          ? variantPrice * (1 - Number(product.sale_percent) / 100)
          : variantPrice;

    const cart = getSavedCart();
    const existingIndex = cart.findIndex(
      (item) =>
        item.productId === product.id &&
        item.variantId === variantId,
    );

    if (existingIndex >= 0) {
      cart[existingIndex] = {
        ...cart[existingIndex],
        quantity: Number(cart[existingIndex].quantity || 0) + 1,
      };
    } else {
      cart.push({
        productId: product.id,
        variantId,
        name: product.name,
        size: cartVariant?.size ?? null,
        price: itemPrice,
        quantity: 1,
        image: images[activeImage] || images[0] || null,
      });
    }

    try {
      localStorage.setItem("svolta-cart", JSON.stringify(cart));
      window.dispatchEvent(new Event("svolta-cart-updated"));
      setCartMessage("Added to bag");
      window.setTimeout(() => setCartMessage(""), 1500);
    } catch (error) {
      console.error("Could not add product to cart:", error);
    }
  }

  function handleWhatsAppOrder(event) {
    event.preventDefault();
    event.stopPropagation();

    if (!whatsappNumber) return;

    const variantDetails = variants.length
      ? variants
          .map((variant) => {
            const variantPrice = formatPrice(variant.price, currency);
            const stock =
              variant.quantity == null
                ? ""
                : Number(variant.quantity) > 0
                  ? "متوفر"
                  : "غير متوفر";

            return [
              `- ${variant.size || "الحجم"}`,
              variantPrice ? `السعر: ${variantPrice}` : "",
              stock,
            ]
              .filter(Boolean)
              .join(" | ");
          })
          .join("\n")
      : sizes.length
        ? sizes.join("، ")
        : "غير محدد";

    const currentPrice = hasDiscount
      ? formatPrice(salePrice, currency)
      : formatPrice(price, currency);

    const productUrl =
      typeof window !== "undefined"
        ? new URL(productHref, window.location.origin).href
        : productHref;

    const message = [
      "مساء الخير، كنت عايز أطلب المنتج ده:",
      "",
      `اسم المنتج: ${product.name || "غير محدد"}`,
      product.description
        ? `الوصف: ${product.description}`
        : "",
      `السعر: ${currentPrice || "غير محدد"}`,
      hasDiscount ? `السعر قبل الخصم: ${formatPrice(price, currency)}` : "",
      product.sale_percent
        ? `نسبة الخصم: ${product.sale_percent}%`
        : "",
      product.category ? `التصنيف: ${product.category}` : "",
      product.collection ? `المجموعة: ${product.collection}` : "",
      `الأحجام المتاحة:\n${variantDetails}`,
      `رابط المنتج: ${productUrl}`,
    ]
      .filter(Boolean)
      .join("\n");

    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
      message,
    )}`;

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  }

  function handleCardClick(event) {
    if (event.target.closest("a, button")) return;
    navigate(productHref);
  }

  function handleCardKeyDown(event) {
    if (event.target !== event.currentTarget) return;

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      navigate(productHref);
    }
  }

  function handleTouchStart(event) {
    touchStartX.current = event.touches[0].clientX;
  }

  function handleTouchEnd(event) {
    if (touchStartX.current == null || images.length < 2) return;

    const distance = touchStartX.current - event.changedTouches[0].clientX;

    if (distance > 40) {
      setActiveImage((index) => Math.min(index + 1, images.length - 1));
    } else if (distance < -40) {
      setActiveImage((index) => Math.max(index - 1, 0));
    }

    touchStartX.current = null;
  }

  function showPreviousImage(event) {
    event.preventDefault();
    event.stopPropagation();
    setActiveImage((index) => (index - 1 + images.length) % images.length);
  }

  function showNextImage(event) {
    event.preventDefault();
    event.stopPropagation();
    setActiveImage((index) => (index + 1) % images.length);
  }

  return (
    <article
      role="link"
      tabIndex={0}
      aria-label={`View ${product.name}`}
      onClick={handleCardClick}
      onKeyDown={handleCardKeyDown}
      className="group mx-auto flex h-full w-full max-w-[230px] cursor-pointer flex-col outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
        "--accent": theme.accent,
      }}
    >
      <div
        className="relative isolate aspect-[4/5] w-full overflow-hidden rounded-sm"
        style={{ backgroundColor: `${theme.primary}08` }}
        onMouseEnter={() => images.length > 1 && setActiveImage(1)}
        onMouseLeave={() => setActiveImage(0)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <Link
          to={productHref}
          aria-label={`View ${product.name}`}
          className="absolute inset-0 block"
          tabIndex={-1}
        >
          {images.length > 0 ? (
            <img
              src={images[activeImage] || images[0]}
              alt={product.name || "Fragrance"}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="grid h-full w-full place-items-center">
              <span
                className="text-xs uppercase tracking-[0.2em]"
                style={{ color: theme.accent }}
              >
                {siteSettings.name}
              </span>
            </div>
          )}
        </Link>

        {hasDiscount && (
          <span
            className="absolute left-2 top-2 z-10 rounded-sm px-2 py-1 text-[9px] font-bold uppercase tracking-wider"
            style={{
              backgroundColor: theme.accent,
              color: theme.primary,
            }}
          >
            {product.sale_percent
              ? `-${Math.round(Number(product.sale_percent))}%`
              : "Offer"}
          </span>
        )}

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={showPreviousImage}
              aria-label="Previous image"
              className="absolute left-1.5 top-1/2 z-20 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-white/75 shadow-sm backdrop-blur-sm md:hidden"
              style={{ color: theme.primary }}
            >
              <ChevronLeft size={13} strokeWidth={2.5} />
            </button>

            <button
              type="button"
              onClick={showNextImage}
              aria-label="Next image"
              className="absolute right-1.5 top-1/2 z-20 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-white/75 shadow-sm backdrop-blur-sm md:hidden"
              style={{ color: theme.primary }}
            >
              <ChevronRight size={13} strokeWidth={2.5} />
            </button>

            <div className="absolute bottom-2 left-0 right-0 z-10 flex justify-center gap-1.5 md:hidden">
              {images.map((image, index) => (
                <span
                  key={`${image}-${index}`}
                  className="h-1 rounded-full transition-all"
                  style={{
                    width: activeImage === index ? 16 : 5,
                    backgroundColor:
                      activeImage === index
                        ? theme.accent
                        : `${theme.primary}55`,
                  }}
                />
              ))}
            </div>
          </>
        )}

        {showActions && (
          <div className="absolute bottom-0 hidden w-full translate-y-full p-2 transition-transform duration-300 group-hover:translate-y-0 md:block">
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={!canAddToCart}
                className="flex w-full items-center justify-center gap-2 py-2 text-[9px] font-bold uppercase tracking-widest transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  backgroundColor: theme.secondary,
                  color: theme.primary,
                }}
              >
                <ShoppingBag size={13} />
                {!canAddToCart ? "Sold out" : cartMessage || "Add to cart"}
              </button>

              <button
                type="button"
                onClick={handleWhatsAppOrder}
                disabled={!whatsappNumber}
                title={
                  whatsappNumber
                    ? "Order via WhatsApp"
                    : "WhatsApp number is not configured"
                }
                className="flex w-full items-center justify-center gap-2 py-2 text-[9px] font-bold uppercase tracking-widest transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.primary,
                }}
              >
                <MessageCircle size={13} />
                Order now
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col items-center px-1 pb-2 pt-2.5 text-center">
        <Link
          to={productHref}
          className="w-full truncate px-1 text-[11px] font-semibold uppercase tracking-wide sm:text-xs"
          style={{ fontFamily: theme.fontDisplay }}
        >
          {product.name}
        </Link>

        <p
          className="mt-1 text-[8px] uppercase tracking-widest sm:text-[9px]"
          style={{ color: `${theme.primary}80` }}
        >
          {[product.category, product.collection].filter(Boolean).join(" · ")}
        </p>

        <div className="mt-1.5 flex items-center gap-1.5">
          {hasDiscount && (
            <span
              className="text-xs font-bold sm:text-sm"
              style={{ color: theme.accent }}
            >
              {formatPrice(salePrice, currency)}
            </span>
          )}

          {price != null && (
            <span
              className={`text-[10px] sm:text-xs ${
                hasDiscount ? "line-through" : "font-semibold"
              }`}
              style={{ color: `${theme.primary}99` }}
            >
              {formatPrice(price, currency)}
            </span>
          )}
        </div>

        {showActions && (
          <div
            className="mt-2.5 flex h-7 w-full overflow-hidden sm:mt-3 sm:h-8 md:hidden"
            style={{ border: `1px solid ${theme.primary}` }}
          >
            <button
              type="button"
              onClick={handleWhatsAppOrder}
              disabled={!whatsappNumber}
              className="flex flex-1 items-center justify-center gap-1 text-[7px] font-bold uppercase tracking-wide disabled:cursor-not-allowed disabled:opacity-50 sm:text-[8px]"
              style={{
                backgroundColor: theme.primary,
                color: theme.secondary,
              }}
            >
              <MessageCircle size={10} />
              Order now
            </button>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!canAddToCart}
              aria-label={
                !canAddToCart
                  ? "Product sold out"
                  : cartMessage || "Add to cart"
              }
              title={cartMessage || "Add to cart"}
              className="grid w-8 place-items-center disabled:cursor-not-allowed disabled:opacity-50 sm:w-9"
              style={{
                backgroundColor: theme.accent,
                color: theme.primary,
              }}
            >
              <ShoppingBag size={12} />
            </button>
          </div>
        )}

        {sizes.length > 0 && (
          <div
            className="mt-auto w-full border-t pt-2.5 text-[8px] uppercase tracking-wide sm:text-[9px]"
            style={{
              borderColor: `${theme.primary}12`,
              color: `${theme.primary}80`,
            }}
          >
            {sizes.join(" · ")}
          </div>
        )}
      </div>
    </article>
  );
}