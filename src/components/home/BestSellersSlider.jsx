import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";
import ProductCard from "../shop/ProductsCard";

async function fetchBestSellers() {
  const { data, error } = await supabase
    .from("best_seller")
    .select(`
      id,
      product_id,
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
    .filter((item) => item.product?.is_active)
    .map((item) => item.product);
}

function resolveProductImage(image) {
  if (!image) return null;
  if (typeof image === "string") return image;
  if (image.external_url) return image.external_url;
  if (image.url || image.src) return image.url || image.src;

  if (image.storage_path) {
    return supabase.storage
      .from("product-images")
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return null;
}

export default function BestSellersSlider({ currency = "EGP" }) {
  const sliderRef = useRef(null);
  const theme = siteSettings.theme;

  const {
    data: products = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["home-best-seller"],
    queryFn: fetchBestSellers,
    staleTime: 60 * 1000,
    retry: 1,
  });

  function scrollSlider(direction) {
    const slider = sliderRef.current;
    if (!slider) return;

    slider.scrollBy({
      left: direction * slider.clientWidth * 0.75,
      behavior: "smooth",
    });
  }

  if (isLoading) {
    return (
      <section
        className="flex justify-center py-12"
        style={{ backgroundColor: theme.secondary }}
      >
        <Loader2
          size={30}
          className="animate-spin"
          style={{ color: theme.accent }}
        />
      </section>
    );
  }

  if (isError) {
    return (
      <p className="py-10 text-center text-sm text-red-600" role="alert">
        Could not load best sellers.
        {error?.message && (
          <span className="mt-1 block text-xs">{error.message}</span>
        )}
      </p>
    );
  }

  if (products.length === 0) return null;

  return (
    <section
      className="w-full py-10 sm:py-14"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <header className="mx-auto mb-7 flex w-full max-w-[1400px] items-end justify-between gap-4 px-4 sm:px-8">
        <div>
          <p
            className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] sm:text-xs"
            style={{ color: theme.accent }}
          >
            <Sparkles size={14} />
            Customer favorites
          </p>

          <h2
            className="text-2xl font-semibold uppercase tracking-wider sm:text-3xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Best sellers
          </h2>
        </div>

        <Link
          to="/best-seller"
          className="shrink-0 text-[10px] font-semibold uppercase tracking-widest underline underline-offset-4 transition-opacity hover:opacity-70 sm:text-xs"
          style={{ color: theme.primary }}
        >
          Show more
        </Link>
      </header>

      <div className="relative mx-auto w-full max-w-[1400px]">
        <button
          type="button"
          onClick={() => scrollSlider(-1)}
          aria-label="Previous best sellers"
          className="absolute left-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border shadow-md transition-colors hover:bg-[var(--accent)] md:flex"
          style={{
            backgroundColor: theme.secondary,
            color: theme.primary,
            borderColor: `${theme.primary}20`,
            "--accent": theme.accent,
          }}
        >
          <ChevronLeft size={20} />
        </button>

        <button
          type="button"
          onClick={() => scrollSlider(1)}
          aria-label="Next best sellers"
          className="absolute right-2 top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border shadow-md transition-colors hover:bg-[var(--accent)] md:flex"
          style={{
            backgroundColor: theme.secondary,
            color: theme.primary,
            borderColor: `${theme.primary}20`,
            "--accent": theme.accent,
          }}
        >
          <ChevronRight size={20} />
        </button>

        <div
          ref={sliderRef}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 md:gap-6 md:px-10"
        >
          {products.map((product) => (
            <div
              key={product.id}
              className="min-w-[75%] shrink-0 snap-start sm:min-w-[45%] md:min-w-[280px]"
            >
              <ProductCard
                product={product}
                currency={currency}
                resolveImageUrl={resolveProductImage}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}