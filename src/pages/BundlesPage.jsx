import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Loader2, PackageOpen, Sparkles } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

async function fetchBundles() {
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
        quantity
      )
    `)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export default function BundlesPage() {
  const theme = siteSettings.theme;

  const {
    data: bundles = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["public-product-bundles"],
    queryFn: fetchBundles,
    staleTime: 60 * 1000,
    retry: 1,
  });

  return (
    <main
      className="min-h-screen px-4 py-10 sm:px-6 sm:py-14 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <header className="mx-auto mb-10 max-w-2xl text-center sm:mb-14">
          <span
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-widest"
            style={{
              color: theme.primary,
              backgroundColor: `${theme.accent}25`,
            }}
          >
            <Sparkles size={14} />
            Special offers
          </span>

          <h1
            className="mt-5 text-3xl font-semibold uppercase tracking-wide sm:text-4xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Curated bundles
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500 sm:text-base">
            Explore handpicked fragrance sets at special bundle prices.
          </p>
        </header>

        {isLoading && (
          <div className="flex justify-center py-20">
            <Loader2
              size={32}
              className="animate-spin"
              style={{ color: theme.accent }}
            />
          </div>
        )}

        {isError && (
          <p className="mx-auto max-w-xl rounded-lg border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
            Could not load bundles.
            {error?.message && (
              <span className="mt-1 block">{error.message}</span>
            )}
          </p>
        )}

        {!isLoading && !isError && bundles.length === 0 && (
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <PackageOpen
              size={32}
              className="mx-auto mb-4"
              style={{ color: theme.accent }}
            />
            <h2 className="text-lg font-semibold">No bundles yet</h2>
            <p className="mt-2 text-sm text-slate-500">
              Check back soon for our special product sets.
            </p>
          </div>
        )}

        {!isLoading && !isError && bundles.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {bundles.map((bundle) => {
              const items = bundle.product_bundle_items ?? [];
              const savings = Math.max(
                0,
                Number(bundle.original_price || 0) -
                  Number(bundle.sale_price || 0),
              );

              return (
                <article
                  key={bundle.id}
                  className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div
                    className="relative flex min-h-36 items-end overflow-hidden p-5 sm:min-h-40 sm:p-6"
                    style={{
                      background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute -right-8 -top-12 h-40 w-40 rounded-full border border-white/20"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute -right-2 -top-6 h-28 w-28 rounded-full border border-white/20"
                    />

                    {savings > 0 && (
                      <span className="absolute right-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-900">
                        Save {formatPrice(savings)}
                      </span>
                    )}

                    <div className="relative min-w-0">
                      <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
                        SVOLTA bundle
                      </p>
                      <h2
                        className="break-words text-2xl font-semibold text-white sm:text-3xl"
                        style={{ fontFamily: theme.fontDisplay }}
                      >
                        {bundle.name}
                      </h2>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <p className="min-h-12 text-sm leading-6 text-slate-600">
                      {bundle.description || "A special set of selected fragrances."}
                    </p>

                    <p className="mt-4 text-xs text-slate-500">
                      {items.length} {items.length === 1 ? "product" : "products"}{" "}
                      in this bundle
                    </p>

                    <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span
                        className="text-xl font-bold"
                        style={{ color: theme.primary }}
                      >
                        {formatPrice(bundle.sale_price)}
                      </span>
                      <span className="text-sm text-slate-400 line-through">
                        {formatPrice(bundle.original_price)}
                      </span>
                    </div>

                    <Link
                      to={`/bundles/${bundle.id}`}
                      className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: theme.primary,
                        color: theme.secondary,
                      }}
                    >
                      Explore bundle
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}