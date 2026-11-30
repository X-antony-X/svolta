import { useQuery } from "@tanstack/react-query";
import { Loader2, Trophy } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";
import ProductCard from "../components/shop/ProductsCard";

async function fetchBestSellerProducts() {
  const { data, error } = await supabase
    .from("best_seller")
    .select(`
      id,
      sort_order,
      product:products (
        id,
        name,
        description,
        category,
        collection,
        sale_price,
        sale_starts_at,
        sale_ends_at,
        is_active,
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
      )
    `)
    .order("sort_order", { ascending: true });

  if (error) throw error;

  return (data ?? [])
    .map((entry) => entry.product)
    .filter((product) => product?.is_active);
}

function resolveImageUrl(image) {
  if (!image || typeof image === "string") return image || null;
  if (image.external_url) return image.external_url;

  if (image.storage_path) {
    return supabase.storage
      .from("product-images")
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return image.url || image.src || null;
}

export default function BestSellerPage() {
  const theme = siteSettings.theme;

  const {
    data: products = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["best-seller-products"],
    queryFn: fetchBestSellerProducts,
    staleTime: 60 * 1000,
    retry: 1,
  });

  return (
    <main
      className="min-h-screen px-4 py-10 sm:px-6 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 text-center">
          <Trophy
            size={30}
            className="mx-auto mb-3"
            style={{ color: theme.accent }}
          />
          <h1
            className="text-3xl font-semibold uppercase tracking-wide sm:text-4xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Best Seller
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Discover the fragrances selected by SVOLTA.
          </p>
        </header>

        {isLoading && (
          <div className="flex justify-center py-16">
            <Loader2
              size={32}
              className="animate-spin"
              style={{ color: theme.accent }}
            />
          </div>
        )}

        {isError && (
          <p className="py-12 text-center text-sm text-red-600" role="alert">
            Could not load Best Seller products.
            {error?.message && (
              <span className="mt-1 block">{error.message}</span>
            )}
          </p>
        )}

        {!isLoading && !isError && products.length === 0 && (
          <p className="py-12 text-center text-sm text-slate-500">
            No Best Seller products are available right now.
          </p>
        )}

        {!isLoading && !isError && products.length > 0 && (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                currency="EGP"
                resolveImageUrl={resolveImageUrl}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}