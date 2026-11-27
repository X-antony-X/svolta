import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";
import ProductCard from "../shop/ProductsCard";

async function fetchProducts() {
  const { data, error } = await supabase
    .from("products")
    .select(`
      id,
      name,
      description,
      category,
      collection,
      sale_percent,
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

  return data ?? [];
}

function resolveProductImage(image) {
  if (!image) return null;

  if (typeof image === "string") {
    return image;
  }

  if (image.external_url) {
    return image.external_url;
  }

  if (image.storage_path) {
    return supabase.storage
      .from("product-images")
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return image.url || image.src || null;
}

export default function Categories({ currency = "EGP" }) {
  const sliderRefs = useRef({});
  const theme = siteSettings.theme;

  const {
    data: products = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["category-section-products"],
    queryFn: fetchProducts,
    staleTime: 60 * 1000,
    retry: 1,
  });

  const groups = [
    {
      id: "men",
      title: "Men",
      filter: (product) => product.category === "men",
      href: "/shop?category=men",
    },
    {
      id: "women",
      title: "Women",
      filter: (product) => product.category === "women",
      href: "/shop?category=women",
    },
    {
      id: "summer",
      title: "Summer",
      filter: (product) => product.collection === "summer",
      href: "/shop?collection=summer",
    },
    {
      id: "winter",
      title: "Winter",
      filter: (product) => product.collection === "winter",
      href: "/shop?collection=winter",
    },
  ];

  const visibleSections = groups
    .map((group) => ({
      ...group,
      products: products.filter(group.filter),
    }))
    .filter((group) => group.products.length > 0);

  function scrollCategory(sectionId, direction) {
    sliderRefs.current[sectionId]?.scrollBy({
      left: direction * sliderRefs.current[sectionId].clientWidth * 0.75,
      behavior: "smooth",
    });
  }

  if (isLoading) {
    return (
      <div
        className="flex justify-center py-12"
        style={{ backgroundColor: theme.secondary }}
      >
        <Loader2
          size={30}
          className="animate-spin"
          style={{ color: theme.accent }}
        />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="py-10 text-center text-sm text-red-600" role="alert">
        Could not load products.
        {error?.message && (
          <span className="mt-1 block text-xs">{error.message}</span>
        )}
      </p>
    );
  }

  // إخفاء القسم كله لو مفيش منتجات.
  if (visibleSections.length === 0) return null;

  return (
    <div
      className="flex w-full flex-col gap-14 py-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      {visibleSections.map((section) => (
        <section
          key={section.id}
          className="flex w-full flex-col items-center"
        >
          <h2
            className="mb-8 text-2xl font-semibold uppercase tracking-wider"
            style={{ fontFamily: theme.fontDisplay }}
          >
            {section.title}
          </h2>

          <div className="relative w-full max-w-[1400px]">
            <button
              type="button"
              onClick={() => scrollCategory(section.id, -1)}
              aria-label={`Previous ${section.title} products`}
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
              onClick={() => scrollCategory(section.id, 1)}
              aria-label={`Next ${section.title} products`}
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
              ref={(element) => {
                sliderRefs.current[section.id] = element;
              }}
              className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 md:gap-6 md:px-10"
            >
              {section.products.map((product) => (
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

          <a
            href={section.href}
            className="mt-8 inline-flex items-center justify-center px-8 py-3 text-xs font-semibold uppercase tracking-widest transition-opacity hover:opacity-85"
            style={{
              backgroundColor: theme.accent,
              color: theme.primary,
            }}
          >
            Show more
          </a>
        </section>
      ))}
    </div>
  );
}