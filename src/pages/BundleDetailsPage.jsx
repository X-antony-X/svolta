import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Loader2,
  PackageOpen,
  ShoppingBag,
  Sparkles,
} from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";
import ProductCard from "../components/shop/ProductsCard";

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resolveProductImage(image) {
  if (image?.external_url) return image.external_url;
  if (image?.url || image?.src) return image.url || image.src;
  if (!image?.storage_path) return null;

  const { data } = supabase.storage
    .from("product-images")
    .getPublicUrl(image.storage_path);

  return data?.publicUrl ?? null;
}

async function fetchBundle(bundleId) {
  const { data, error } = await supabase
    .from("product_bundles")
    .select(`
      id,
      name,
      description,
      original_price,
      sale_price,
      product_bundle_items (
        id,
        product_id,
        variant_id,
        product_name_snapshot,
        size_snapshot,
        unit_price_snapshot,
        quantity,
        sort_order,
        product:products (
          id,
          name,
          description,
          sale_price,
          sale_starts_at,
          sale_ends_at,
          category,
          collection,
          product_images (
            id,
            external_url,
            storage_path,
            alt_text,
            is_primary,
            sort_order
          ),
          product_variants (
            id,
            size,
            price,
            quantity
          )
        )
      )
    `)
    .eq("id", bundleId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export default function BundleDetailsPage() {
  const { id } = useParams();
  const theme = siteSettings.theme;

    const navigate = useNavigate();

    function handleBuyBundle() {
    const cart = JSON.parse(localStorage.getItem("svolta-cart") || "[]");

    const bundleCartItem = {
        productId: null,
        variantId: null,
        bundleId: bundle.id,
        name: bundle.name,
        price: Number(bundle.sale_price || 0),
        quantity: 1,
        image: null,
    };

    localStorage.setItem(
        "svolta-cart",
        JSON.stringify([...cart, bundleCartItem]),
    );

    window.dispatchEvent(new Event("svolta-cart-updated"));
    navigate("/payment");
    }

  const {
    data: bundle,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["public-product-bundle", id],
    queryFn: () => fetchBundle(id),
    enabled: Boolean(id),
    staleTime: 60 * 1000,
    retry: 1,
  });

  if (isLoading) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center"
        style={{ backgroundColor: theme.secondary }}
      >
        <Loader2
          size={32}
          className="animate-spin"
          style={{ color: theme.accent }}
        />
      </main>
    );
  }

  if (isError || !bundle) {
    return (
      <main
        className="min-h-[60vh] px-4 py-16 text-center"
        style={{
          backgroundColor: theme.secondary,
          color: theme.primary,
          fontFamily: theme.fontSans,
        }}
      >
        <PackageOpen
          size={34}
          className="mx-auto mb-4"
          style={{ color: theme.accent }}
        />

        <h1 className="text-xl font-semibold">
          {isError ? "Could not load this bundle." : "Bundle not found."}
        </h1>

        {isError && error?.message && (
          <p className="mt-2 text-sm text-red-600">{error.message}</p>
        )}

        <Link
          to="/bundles"
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4"
          style={{ color: theme.accent }}
        >
          <ArrowLeft size={16} />
          Back to bundles
        </Link>
      </main>
    );
  }

  const items = [...(bundle.product_bundle_items ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );

  const savings = Math.max(
    0,
    Number(bundle.original_price || 0) - Number(bundle.sale_price || 0),
  );

  return (
    <main
      className="min-h-screen px-4 py-8 sm:px-6 sm:py-12 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-6xl">
        <Link
          to="/bundles"
          className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 transition-colors hover:text-slate-900"
        >
          <ArrowLeft size={16} />
          All bundles
        </Link>

        <header
          className="relative overflow-hidden rounded-2xl p-6 text-white sm:p-10"
          style={{
            background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
          }}
        >
          <div
            aria-hidden="true"
            className="absolute -right-12 -top-20 h-64 w-64 rounded-full border border-white/20"
          />
          <div
            aria-hidden="true"
            className="absolute -right-2 -top-10 h-44 w-44 rounded-full border border-white/20"
          />

          <div className="relative grid gap-8 md:grid-cols-[minmax(0,1fr)_250px] md:items-end">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/75">
                <Sparkles size={15} />
                SVOLTA bundle
              </span>

              <h1
                className="mt-4 break-words text-3xl font-semibold sm:text-5xl"
                style={{ fontFamily: theme.fontDisplay }}
              >
                {bundle.name}
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-6 text-white/80 sm:text-base">
                {bundle.description || "A special set of selected fragrances."}
              </p>

              <p className="mt-5 text-sm text-white/75">
                {items.length} {items.length === 1 ? "product" : "products"} in
                this bundle
              </p>
            </div>

            <div className="rounded-xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm sm:p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-white/70">
                Bundle price
              </p>

              <p className="mt-2 text-2xl font-bold sm:text-3xl">
                {formatPrice(bundle.sale_price)}
              </p>

              <p className="mt-1 text-sm text-white/65 line-through">
                {formatPrice(bundle.original_price)}
              </p>

              {savings > 0 && (
                <p className="mt-3 inline-block rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-900">
                  You save {formatPrice(savings)}
                </p>
              )}
                    {items.length > 0 && (
                    <button
                        type="button"
                        onClick={handleBuyBundle}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
                        style={{
                        backgroundColor: theme.secondary,
                        color: theme.primary,
                        }}
                    >
                        <ShoppingBag size={17} />
                        Buy now
                    </button>
                    )}
                </div>
            </div>
        </header>

        <section className="mt-9 sm:mt-12">
          <div className="mb-5">
            <h2
              className="text-xl font-semibold sm:text-2xl"
              style={{ fontFamily: theme.fontDisplay }}
            >
              Products in this bundle
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Each item and its included size are listed below.
            </p>
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              This bundle has no products.
            </div>
          ) : (
            <div className="grid grid-cols-2 justify-items-center gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
              {items.map((item) => {
                const product = item.product ?? {};
                const productForCard = {
                  ...product,
                  id: item.product_id ?? product.id,
                  name:
                    item.product_name_snapshot ||
                    product.name ||
                    "Fragrance",
                  price:
                    item.unit_price_snapshot != null
                      ? Number(item.unit_price_snapshot)
                      : product.price,
                  sizes: item.size_snapshot
                    ? [item.size_snapshot]
                    : product.product_variants
                        ?.map((variant) => variant.size)
                        .filter(Boolean),
                };

                return (
                  <div
                    key={item.id}
                    className="flex w-full flex-col items-center"
                  >
                    <ProductCard
                    product={productForCard}
                    showActions={false}
                    resolveImageUrl={resolveProductImage}
                    />

                    {Number(item.quantity || 1) > 1 && (
                      <p
                        className="mt-2 text-xs"
                        style={{ color: `${theme.primary}99` }}
                      >
                        Quantity: {item.quantity}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="mt-8 flex justify-end border-t border-slate-200 pt-5">
          <div className="text-right">
            <p className="text-sm text-slate-500">Bundle price</p>
            <p
              className="mt-1 text-2xl font-bold"
              style={{ color: theme.accent }}
            >
              {formatPrice(bundle.sale_price)}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}