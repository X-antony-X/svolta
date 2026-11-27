import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";
import ProductsCard from "../shop/ProductsCard";

async function fetchSearchProducts(searchTerm) {
  let request = supabase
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

  if (searchTerm) {
    request = request.ilike("name", `%${searchTerm}%`);
  }

  const { data, error } = await request.limit(4);

  if (error) throw error;
  return data ?? [];
}

function resolveProductImage(image) {
  if (!image || typeof image === "string") {
    return image || null;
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

export function SearchButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const theme = siteSettings.theme;
  const searchTerm = searchValue.trim();

  const {
    data: products = [],
    isLoading,
    isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: ["search-products", searchTerm],
    queryFn: () => fetchSearchProducts(searchTerm),
    enabled: isOpen,
    staleTime: 30 * 1000,
    retry: 1,
  });

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function openSearch() {
    setSearchValue("");
    setIsOpen(true);
  }

  function closeSearch() {
    setIsOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={openSearch}
        aria-label="Open search"
        className="grid h-9 w-7 place-items-center transition-colors hover:text-[var(--accent)] sm:h-10 sm:w-8"
        style={{
          color: theme.primary,
          "--accent": theme.accent,
        }}
      >
        <Search
          className="h-5 w-5 sm:h-[23px] sm:w-[23px]"
          strokeWidth={1.8}
        />
      </button>

      {isOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search fragrances"
            className="fixed inset-0 z-[10000] flex flex-col"
            style={{
              backgroundColor: theme.secondary,
              color: theme.primary,
              fontFamily: theme.fontSans,
            }}
          >
            <div className="sticky top-0 z-10 flex items-center gap-4 border-b border-slate-200 px-4 py-4 sm:px-8">
              <a
                href="/"
                onClick={closeSearch}
                className="hidden whitespace-nowrap text-xl font-semibold tracking-[0.1em] sm:block"
                style={{ fontFamily: theme.fontDisplay }}
              >
                {siteSettings.name}
              </a>

              <form
                onSubmit={(event) => event.preventDefault()}
                className="mx-auto flex w-full max-w-3xl items-center gap-3 border-b-2 border-slate-300 pb-2 transition-colors focus-within:border-[var(--accent)]"
                style={{ "--accent": theme.accent }}
              >
                <Search
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0"
                  style={{ color: theme.accent }}
                />

                <input
                  autoFocus
                  type="search"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  placeholder="Search fragrances..."
                  aria-label="Search fragrances"
                  className="w-full bg-transparent text-base outline-none placeholder:text-slate-400 sm:text-lg"
                />
              </form>

              <button
                type="button"
                onClick={closeSearch}
                aria-label="Close search"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-slate-100"
              >
                <X size={24} strokeWidth={1.8} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-7 sm:px-8 sm:py-10">
              <div className="mx-auto max-w-screen-2xl">
                <div className="mb-6 flex items-center justify-between gap-4">
                  <h2
                    className="text-lg font-semibold sm:text-2xl"
                    style={{ fontFamily: theme.fontDisplay }}
                  >
                    {searchTerm ? "Search results" : "Popular fragrances"}
                  </h2>

                  {searchTerm && (
                    <p className="text-xs text-slate-500 sm:text-sm">
                      Results for “{searchTerm}”
                    </p>
                  )}
                </div>

                {isLoading && (
                  <div className="flex justify-center py-16">
                    <Loader2
                      size={30}
                      className="animate-spin"
                      style={{ color: theme.accent }}
                    />
                  </div>
                )}

                {isError && (
                  <p
                    className="py-12 text-center text-sm text-red-600"
                    role="alert"
                  >
                    Could not load products.
                    {error?.message && (
                      <span className="mt-1 block text-xs">
                        {error.message}
                      </span>
                    )}
                  </p>
                )}

                {!isLoading && !isError && products.length === 0 && (
                  <p className="py-12 text-center text-sm text-slate-500">
                    {searchTerm
                      ? "No fragrances match your search."
                      : "No products are available right now."}
                  </p>
                )}

                {!isLoading && !isError && products.length > 0 && (
                  <div
                    className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 ${
                      isFetching ? "opacity-60" : ""
                    }`}
                    onClick={(event) => {
                      if (event.target.closest("a")) {
                        closeSearch();
                      }
                    }}
                  >
                    {products.map((product) => (
                      <ProductsCard
                        key={product.id}
                        product={product}
                        currency="EGP"
                        resolveImageUrl={resolveProductImage}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}