import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2, ShoppingBag } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

const EMPTY_VARIANTS = [];

async function fetchProduct(productId) {
  const { data, error } = await supabase
    .from("products")
    .select(`
      id,
      name,
      description,
      category,
      collection,
      sale_price,
      sale_starts_at,
      sale_ends_at,
      created_at,
      product_images (
        id,
        external_url,
        storage_path,
        alt_text,
        sort_order,
        is_primary
      ),
      product_variants (
        id,
        size,
        price,
        quantity
      )
    `)
    .eq("id", productId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw error;
  return data;
}

function resolveImageUrl(image) {
  if (!image) return null;
  if (typeof image === "string") return image;
  if (image.external_url) return image.external_url;

  if (image.storage_path) {
    return supabase.storage
      .from("product-images")
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return image.url || image.src || null;
}

function isSaleDateActive(product) {
  const now = Date.now();
  const startsAt = product?.sale_starts_at
    ? new Date(product.sale_starts_at).getTime()
    : null;
  const endsAt = product?.sale_ends_at
    ? new Date(product.sale_ends_at).getTime()
    : null;

  return (!startsAt || startsAt <= now) && (!endsAt || endsAt > now);
}

function formatPrice(price) {
  return `EGP ${Number(price || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function addItemToCart(product, variant, imageUrl, price) {
  const storageKey = "svolta-cart";
  let cart = [];

  try {
    const savedCart = JSON.parse(localStorage.getItem(storageKey) || "[]");
    cart = Array.isArray(savedCart) ? savedCart : [];
  } catch {
    cart = [];
  }

  const variantId = variant?.id ?? null;
  const existingItemIndex = cart.findIndex(
    (item) =>
      item.productId === product.id && item.variantId === variantId,
  );

  if (existingItemIndex >= 0) {
    cart[existingItemIndex] = {
      ...cart[existingItemIndex],
      price: Number(price || 0),
      quantity: Number(cart[existingItemIndex].quantity || 0) + 1,
    };
  } else {
    cart.push({
      productId: product.id,
      variantId,
      name: product.name,
      size: variant?.size ?? null,
      price: Number(price || 0),
      quantity: 1,
      image: imageUrl,
    });
  }

  localStorage.setItem(storageKey, JSON.stringify(cart));
  window.dispatchEvent(new Event("svolta-cart-updated"));
}

export default function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const theme = siteSettings.theme;

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [notice, setNotice] = useState("");

  const {
    data: product,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["product-details", id],
    queryFn: () => fetchProduct(id),
    enabled: Boolean(id),
    staleTime: 60 * 1000,
    retry: 1,
  });

  const images = useMemo(
    () =>
      [...(product?.product_images ?? [])].sort((a, b) => {
        if (a.is_primary !== b.is_primary) {
          return a.is_primary ? -1 : 1;
        }

        return (a.sort_order ?? 0) - (b.sort_order ?? 0);
      }),
    [product],
  );

  const variants = product?.product_variants ?? EMPTY_VARIANTS;

  const availableVariants = useMemo(
    () => variants.filter((variant) => Number(variant.quantity) > 0),
    [variants],
  );

  useEffect(() => {
    if (availableVariants.length === 1) {
      setSelectedVariantId(String(availableVariants[0].id));
      return;
    }

    setSelectedVariantId((currentId) => {
      const currentVariantIsAvailable = availableVariants.some(
        (variant) => String(variant.id) === currentId,
      );

      return currentVariantIsAvailable ? currentId : "";
    });
  }, [availableVariants, product?.id]);

  const selectedVariant =
    variants.find(
      (variant) => String(variant.id) === selectedVariantId,
    ) ?? null;

  const activeImage = images[selectedImageIndex] ?? images[0] ?? null;
  const activeImageUrl = resolveImageUrl(activeImage);

  const regularPrice = Number(
    selectedVariant?.price ?? variants[0]?.price ?? 0,
  );

  const configuredSalePrice = Number(product?.sale_price);
  const saleActive =
    Number.isFinite(configuredSalePrice) &&
    configuredSalePrice > 0 &&
    configuredSalePrice < regularPrice &&
    isSaleDateActive(product);

  const finalPrice = saleActive ? configuredSalePrice : regularPrice;
  const discountPercent =
    saleActive && regularPrice > 0
      ? Math.round(((regularPrice - configuredSalePrice) / regularPrice) * 100)
      : 0;

  const needsVariantSelection =
    availableVariants.length > 1 && !selectedVariant;

  const allVariantsSoldOut =
    variants.length > 0 && availableVariants.length === 0;

  const canAddToCart =
    variants.length === 0 ||
    Boolean(selectedVariant && Number(selectedVariant.quantity) > 0);

  function handleAddToCart(goToCart = false) {
    if (!product || !canAddToCart) return;

    try {
      addItemToCart(product, selectedVariant, activeImageUrl, finalPrice);
      setNotice("Added to your bag.");

      if (goToCart) {
        navigate("/cart");
      }
    } catch {
      setNotice("Could not add this product to your bag.");
    }
  }

  if (isLoading) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center"
        style={{ backgroundColor: theme.secondary }}
      >
        <Loader2
          size={34}
          className="animate-spin"
          style={{ color: theme.accent }}
        />
      </main>
    );
  }

  if (isError || !product) {
    return (
      <main
        className="min-h-[60vh] px-5 py-20 text-center"
        style={{
          backgroundColor: theme.secondary,
          color: theme.primary,
          fontFamily: theme.fontSans,
        }}
      >
        <p className="mb-3 text-lg font-semibold">
          {isError ? "Could not load this product." : "Product not found."}
        </p>

        {isError && error?.message && (
          <p className="mb-6 text-sm text-red-600">{error.message}</p>
        )}

        <Link
          to="/products"
          className="text-sm underline underline-offset-4"
          style={{ color: theme.accent }}
        >
          Back to products
        </Link>
      </main>
    );
  }

  return (
    <main
      className="min-h-screen px-4 py-8 sm:px-6 lg:px-10 lg:py-14"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <Link
          to="/products"
          className="mb-6 inline-flex text-sm text-slate-500 transition-colors hover:text-[var(--accent)]"
          style={{ "--accent": theme.accent }}
        >
          Back to products
        </Link>

        <div className="grid gap-8 md:grid-cols-2 md:gap-10 lg:gap-16">
          <section
            aria-label="Product images"
            className="flex flex-col-reverse gap-3 md:flex-row"
          >
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto md:order-1 md:w-20 md:flex-col md:overflow-y-auto">
                {images.map((image, index) => {
                  const thumbnailUrl = resolveImageUrl(image);
                  if (!thumbnailUrl) return null;

                  return (
                    <button
                      key={image.id ?? index}
                      type="button"
                      onClick={() => setSelectedImageIndex(index)}
                      aria-label={`View product image ${index + 1}`}
                      aria-pressed={selectedImageIndex === index}
                      className="h-16 w-16 shrink-0 overflow-hidden rounded-md border-2 bg-white transition-colors sm:h-20 sm:w-20"
                      style={{
                        borderColor:
                          selectedImageIndex === index
                            ? theme.accent
                            : "transparent",
                      }}
                    >
                      <img
                        src={thumbnailUrl}
                        alt={image.alt_text || `${product.name} ${index + 1}`}
                        className="h-full w-full object-contain"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative order-1 min-h-[360px] flex-1 overflow-hidden rounded-lg bg-white sm:min-h-[480px] md:order-2 lg:min-h-[600px]">
              {activeImageUrl ? (
                <img
                  src={activeImageUrl}
                  alt={activeImage?.alt_text || product.name}
                  className="h-full min-h-[360px] w-full object-contain sm:min-h-[480px] lg:min-h-[600px]"
                />
              ) : (
                <div className="grid min-h-[360px] place-items-center text-sm text-slate-400 sm:min-h-[480px] lg:min-h-[600px]">
                  No product image
                </div>
              )}
            </div>
          </section>

          <section className="py-1 md:py-3">
            <p
              className="mb-2 text-xs font-semibold uppercase tracking-[0.18em]"
              style={{ color: theme.accent }}
            >
              {product.collection || product.category || "SVOLTA"}
            </p>

            <h1
              className="text-3xl font-semibold sm:text-4xl"
              style={{ fontFamily: theme.fontDisplay }}
            >
              {product.name}
            </h1>

            {product.description && (
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-600 sm:text-base">
                {product.description}
              </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span
                className="text-xl font-semibold"
                style={{ color: saleActive ? theme.accent : theme.primary }}
              >
                {formatPrice(finalPrice)}
              </span>

              {saleActive && (
                <>
                  <span className="text-sm text-slate-400 line-through">
                    {formatPrice(regularPrice)}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: `${theme.accent}20`,
                      color: theme.primary,
                    }}
                  >
                    {discountPercent}% off
                  </span>
                </>
              )}
            </div>

            {variants.length > 0 && (
              <div className="mt-8">
                <h2 className="mb-4 text-sm font-semibold">
                  Select size
                  {selectedVariant?.size ? `: ${selectedVariant.size}` : ""}
                </h2>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {variants.map((variant) => {
                    const isSelected =
                      String(selectedVariantId) === String(variant.id);
                    const isAvailable = Number(variant.quantity) > 0;

                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => {
                          setSelectedVariantId(String(variant.id));
                          setNotice("");
                        }}
                        aria-pressed={isSelected}
                        className="rounded-md border px-4 py-3 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                        style={{
                          borderColor: isSelected
                            ? theme.accent
                            : `${theme.primary}25`,
                          backgroundColor: isSelected
                            ? `${theme.accent}12`
                            : "transparent",
                          color: theme.primary,
                        }}
                      >
                        <span className="block">{variant.size}</span>
                        {!isAvailable && (
                          <span className="mt-1 block text-xs">Sold out</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-8 space-y-3">
              <button
                type="button"
                onClick={() => handleAddToCart(false)}
                disabled={!canAddToCart}
                className="flex w-full items-center justify-center gap-2 rounded-md px-5 py-3.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.secondary,
                }}
              >
                <ShoppingBag size={18} />
                Add to cart
              </button>

              <button
                type="button"
                onClick={() => handleAddToCart(true)}
                disabled={!canAddToCart}
                className="w-full rounded-md border px-5 py-3.5 text-sm font-semibold transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  borderColor: theme.primary,
                  color: theme.primary,
                }}
              >
                Buy now
              </button>

              {needsVariantSelection && (
                <p
                  className="text-center text-xs"
                  style={{ color: theme.accent }}
                  aria-live="polite"
                >
                  Please select a size first.
                </p>
              )}

              {allVariantsSoldOut && (
                <p
                  className="text-center text-xs text-red-600"
                  aria-live="polite"
                >
                  This product is currently out of stock.
                </p>
              )}
            </div>

            {notice && (
              <p className="mt-4 text-sm" aria-live="polite">
                {notice}
              </p>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}