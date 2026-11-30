import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Link } from "react-router-dom";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";
import ProductCard from "../shop/ProductsCard";

function isSaleActive(product, now = Date.now()) {
  const salePrice = Number(product.sale_price);

  if (
    product.sale_price == null ||
    String(product.sale_price).trim() === "" ||
    !Number.isFinite(salePrice) ||
    salePrice <= 0
  ) {
    return false;
  }

  const started =
    !product.sale_starts_at ||
    new Date(product.sale_starts_at).getTime() <= now;

  const notEnded =
    !product.sale_ends_at ||
    new Date(product.sale_ends_at).getTime() > now;

  return started && notEnded;
}

function resolveProductImage(image) {
  if (!image || typeof image === "string") return image || null;

  if (image.external_url) return image.external_url;

  if (image.storage_path) {
    return supabase.storage
      .from("product-images")
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return image.url || image.src || null;
}

async function fetchProducts() {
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
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const now = Date.now();

  return (data ?? []).map((product) => {
    const images = [...(product.product_images ?? [])].sort((a, b) => {
      if (a.is_primary !== b.is_primary) {
        return a.is_primary ? -1 : 1;
      }

      return (a.sort_order ?? 0) - (b.sort_order ?? 0);
    });

    const variants = [...(product.product_variants ?? [])]
      .filter((variant) => Number(variant.quantity) > 0)
      .sort((a, b) => Number(a.price) - Number(b.price));

    return {
      ...product,
      product_images: images,
      product_variants: variants,
      saleActive: isSaleActive(product, now),
    };
  });
}

export default function OffersSection({ currency = "EGP" }) {
  const theme = siteSettings.theme;

  const {
    data: products = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["offers-section-products"],
    queryFn: fetchProducts,
    staleTime: 60 * 1000,
    retry: 1,
  });

  const saleProducts = products.filter((product) => product.saleActive);
  const hasOffers = saleProducts.length > 0;

  const saleIds = new Set(saleProducts.map((product) => product.id));
  const newestNonSaleProducts = products.filter(
    (product) => !saleIds.has(product.id),
  );

  const displayedProducts = hasOffers
    ? [
        ...saleProducts,
        ...newestNonSaleProducts.slice(
          0,
          Math.max(0, 10 - saleProducts.length),
        ),
      ]
    : products.slice(0, 10);

  return (
    <section
      className="overflow-hidden py-10 md:py-16"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div
          className="mb-6 flex items-end justify-between gap-4 border-b pb-4 md:mb-10"
          style={{ borderColor: `${theme.primary}20` }}
        >
          <div>
            <h2
              className="text-xl font-semibold uppercase tracking-wide md:text-3xl"
              style={{ fontFamily: theme.fontDisplay }}
            >
              {hasOffers ? "Offers" : "New Arrivals"}
            </h2>

            <p
              className="mt-1 text-[10px] font-medium uppercase tracking-widest md:text-xs"
              style={{ color: `${theme.primary}99` }}
            >
              {hasOffers
                ? "Special prices on selected fragrances"
                : "Discover our latest fragrances"}
            </p>
          </div>

          <Link
            to="/products"
            className="shrink-0 border px-4 py-2 text-[10px] font-semibold uppercase tracking-widest transition-colors hover:bg-[var(--accent)] md:px-7 md:text-xs"
            style={{
              borderColor: theme.accent,
              color: theme.primary,
              "--accent": theme.accent,
            }}
          >
            Shop
          </Link>
        </div>

        {isLoading && (
          <div className="flex justify-center py-12">
            <Loader2
              size={30}
              className="animate-spin"
              style={{ color: theme.accent }}
            />
          </div>
        )}

        {isError && (
          <p className="py-12 text-center text-sm text-red-600" role="alert">
            Could not load products.
            {error?.message && (
              <span className="mt-1 block text-xs">{error.message}</span>
            )}
          </p>
        )}

        {!isLoading && !isError && displayedProducts.length === 0 && (
          <p className="py-12 text-center text-sm">
            No products are available right now.
          </p>
        )}

        {!isLoading && !isError && displayedProducts.length > 0 && (
          <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-5 md:gap-6">
            {displayedProducts.map((product) => (
              <div
                key={product.id}
                className="w-[155px] shrink-0 snap-start sm:w-[180px] md:w-[205px] lg:w-[230px]"
              >
                <ProductCard
                  product={product}
                  currency={currency}
                  resolveImageUrl={resolveProductImage}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}