import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Layers3,
  Loader2,
  PackageOpen,
  Sparkles,
} from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

async function fetchBundles() {
  const { data, error } = await supabase
    .from("product_bundles")
    .select(`
      id,
      name,
      description,
      original_price,
      sale_price,
      created_at,
      product_bundle_items (
        id,
        quantity,
        product:products (
          id,
          product_images (
            id,
            external_url,
            storage_path,
            alt_text,
            is_primary,
            sort_order
          )
        )
      )
    `)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resolveImageUrl(image) {
  if (!image) return null;
  if (image.external_url) return image.external_url;
  if (image.url || image.src) return image.url || image.src;

  if (image.storage_path) {
    return supabase.storage
      .from("product-images")
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return null;
}

function getBundleImages(bundle) {
  return (bundle.product_bundle_items ?? [])
    .flatMap((item) => item.product?.product_images ?? [])
    .sort((a, b) => {
      if (a.is_primary !== b.is_primary) {
        return a.is_primary ? -1 : 1;
      }

      return (a.sort_order ?? 0) - (b.sort_order ?? 0);
    })
    .map(resolveImageUrl)
    .filter(Boolean)
    .slice(0, 3);
}

export default function BundlesSlider() {
  const sliderRef = useRef(null);
  const theme = siteSettings.theme;
  const [scrollProgress, setScrollProgress] = useState(0);
  const [thumbSize, setThumbSize] = useState(100);

  const {
    data: bundles = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["home-bundles-slider"],
    queryFn: fetchBundles,
    staleTime: 60 * 1000,
    retry: 1,
  });

  function updateScrollPosition() {
    const slider = sliderRef.current;
    if (!slider) return;

    const maxScroll = slider.scrollWidth - slider.clientWidth;

    if (maxScroll <= 0) {
      setScrollProgress(0);
      setThumbSize(100);
      return;
    }

    setScrollProgress(slider.scrollLeft / maxScroll);
    setThumbSize((slider.clientWidth / slider.scrollWidth) * 100);
  }

  function scrollSlider(direction) {
    const slider = sliderRef.current;
    if (!slider) return;

    slider.scrollBy({
      left: direction * Math.max(slider.clientWidth * 0.8, 220),
      behavior: "smooth",
    });
  }

  if (isLoading) {
    return (
      <section
        className="grid min-h-56 place-items-center sm:min-h-64"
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
        Could not load bundles.
        {error?.message && (
          <span className="mt-1 block text-xs">{error.message}</span>
        )}
      </p>
    );
  }

  if (bundles.length === 0) return null;

  const thumbOffset =
    thumbSize < 100
      ? (scrollProgress * (100 - thumbSize) * 100) / thumbSize
      : 0;

  return (
    <section
      className="w-full overflow-hidden py-8 sm:py-12 lg:py-14"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <style>{`
        .bundles-slider-scroll {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .bundles-slider-scroll::-webkit-scrollbar {
          display: none;
        }
      `}</style>

      <div className="mx-auto max-w-[1400px]">
        <header className="mb-5 px-4 sm:mb-7 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p
                className="mb-2 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] sm:text-xs sm:tracking-[0.2em]"
                style={{ color: theme.accent }}
              >
                <Sparkles size={14} />
                Special offers
              </p>

              <h2
                className="text-xl font-semibold uppercase tracking-wide sm:text-2xl lg:text-3xl"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Curated bundles
              </h2>

              <p className="mt-2 max-w-xl text-xs leading-5 opacity-65 sm:text-sm">
                Discover handpicked fragrance sets at special bundle prices.
              </p>
            </div>

            <Link
              to="/bundles"
              className="hidden shrink-0 rounded-full border px-4 py-2 text-[10px] font-semibold uppercase tracking-wider transition-colors hover:bg-white sm:inline-flex sm:text-xs"
              style={{ borderColor: `${theme.primary}25` }}
            >
              Show all
            </Link>
          </div>

          <div className="mt-4 flex items-center justify-between gap-4">
            <Link
              to="/bundles"
              className="inline-flex shrink-0 text-[10px] font-semibold uppercase tracking-wider underline underline-offset-4 sm:hidden"
              style={{ color: theme.primary }}
            >
              Show all bundles
            </Link>

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollSlider(-1)}
                aria-label="Previous bundles"
                className="grid h-8 w-8 place-items-center rounded-full border bg-white transition-colors hover:bg-slate-50 sm:h-9 sm:w-9"
                style={{
                  color: theme.primary,
                  borderColor: `${theme.primary}20`,
                }}
              >
                <ChevronLeft size={17} />
              </button>

              <div
                className="relative h-1.5 w-16 overflow-hidden rounded-full sm:w-24"
                role="progressbar"
                aria-label="Bundle slider position"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(scrollProgress * 100)}
                style={{ backgroundColor: `${theme.primary}18` }}
              >
                <span
                  className="absolute left-0 top-0 h-full rounded-full transition-transform duration-200"
                  style={{
                    width: `${thumbSize}%`,
                    backgroundColor: theme.accent,
                    transform: `translateX(${thumbOffset}%)`,
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => scrollSlider(1)}
                aria-label="Next bundles"
                className="grid h-8 w-8 place-items-center rounded-full border bg-white transition-colors hover:bg-slate-50 sm:h-9 sm:w-9"
                style={{
                  color: theme.primary,
                  borderColor: `${theme.primary}20`,
                }}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </header>

        <div
          ref={sliderRef}
          onScroll={updateScrollPosition}
          className="bundles-slider-scroll flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-3 sm:gap-5 sm:px-8"
        >
          {bundles.map((bundle) => {
            const images = getBundleImages(bundle);
            const originalPrice = Number(bundle.original_price || 0);
            const salePrice = Number(bundle.sale_price || 0);
            const currentPrice = salePrice > 0 ? salePrice : originalPrice;
            const savings = Math.max(0, originalPrice - currentPrice);
            const productCount = bundle.product_bundle_items?.length ?? 0;

            return (
              <Link
                key={bundle.id}
                to={`/bundles/${bundle.id}`}
                aria-label={`Explore bundle ${bundle.name}`}
                className="group w-[84%] min-w-[84%] snap-start overflow-hidden rounded-xl border bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg sm:w-[47%] sm:min-w-[47%] sm:rounded-2xl lg:w-[32%] lg:min-w-[32%]"
                style={{ borderColor: `${theme.primary}15` }}
              >
                <div
                  className="relative h-40 overflow-hidden sm:h-48 lg:h-52"
                  style={{
                    background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`,
                  }}
                >
                  {images.length > 0 ? (
                    <div className="grid h-full grid-cols-3 gap-1 p-1.5 sm:gap-1.5 sm:p-2">
                      <div className="col-span-2 overflow-hidden rounded-lg sm:rounded-xl">
                        <img
                          src={images[0]}
                          alt={bundle.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>

                      <div className="flex min-w-0 flex-col gap-1 overflow-hidden sm:gap-1.5">
                        {images.slice(1, 3).map((image, index) => (
                          <div
                            key={`${bundle.id}-image-${index}`}
                            className="min-h-0 flex-1 overflow-hidden rounded-md sm:rounded-lg"
                          >
                            <img
                              src={image}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          </div>
                        ))}

                        {images.length === 1 && (
                          <div className="grid min-h-0 flex-1 place-items-center rounded-md bg-white/15 sm:rounded-lg">
                            <Layers3
                              size={22}
                              className="text-white/80 sm:h-6 sm:w-6"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="grid h-full place-items-center">
                      <div className="text-center text-white">
                        <PackageOpen
                          size={30}
                          className="mx-auto mb-2 opacity-85 sm:h-9 sm:w-9"
                        />
                        <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/75 sm:text-[10px]">
                          Svolta bundle
                        </span>
                      </div>
                    </div>
                  )}

                </div>

                <div className="p-3.5 sm:p-4 lg:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className="line-clamp-2 min-w-0 text-base font-semibold sm:text-lg lg:text-xl"
                      style={{ fontFamily: theme.fontDisplay }}
                    >
                      {bundle.name}
                    </h3>

                    <span
                      className="shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold sm:px-2.5 sm:text-[10px]"
                      style={{
                        backgroundColor: `${theme.accent}20`,
                        color: theme.primary,
                      }}
                    >
                      {productCount} {productCount === 1 ? "item" : "items"}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 min-h-9 text-[11px] leading-4 text-slate-500 sm:min-h-10 sm:text-xs sm:leading-5">
                    {bundle.description ||
                      "A special set of selected fragrances."}
                  </p>

                  <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1 sm:mt-4 sm:gap-x-3">
                    <span
                      className="text-base font-bold sm:text-lg"
                      style={{ color: theme.primary }}
                    >
                      {formatPrice(currentPrice)}
                    </span>

                    {savings > 0 && (
                      <span className="text-[10px] text-slate-400 line-through sm:text-xs">
                        {formatPrice(originalPrice)}
                      </span>
                    )}
                  </div>

                  <span
                    className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-white transition-opacity group-hover:opacity-90 sm:mt-5 sm:text-xs"
                    style={{ backgroundColor: theme.primary }}
                  >
                    Explore bundle
                    <ChevronRight size={14} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}