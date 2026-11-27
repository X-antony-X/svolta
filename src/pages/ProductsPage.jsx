import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";
import ProductCard from "../components/shop/ProductsCard";
import SidebarFilters from "./SidebarFilters";
import Toolbar from "./Toolbar";

const initialFilters = {
  category: "all",
  collection: "all",
  size: "all",
  onSale: false,
  minPrice: "",
  maxPrice: "",
};

const gridColumns = {
  "grid-2": "grid-cols-1 sm:grid-cols-2",
  "grid-3": "grid-cols-2 lg:grid-cols-3",
  "grid-4": "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4",
};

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

function isSaleActive(product) {
  if (!product.sale_percent || Number(product.sale_percent) <= 0) {
    return false;
  }

  const now = Date.now();
  const startsAt = product.sale_starts_at
    ? new Date(product.sale_starts_at).getTime()
    : null;
  const endsAt = product.sale_ends_at
    ? new Date(product.sale_ends_at).getTime()
    : null;

  return (!startsAt || startsAt <= now) && (!endsAt || endsAt > now);
}

function getLowestPrice(product) {
  const prices = (product.product_variants ?? [])
    .map((variant) => Number(variant.price))
    .filter(Number.isFinite);

  return prices.length ? Math.min(...prices) : null;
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

export default function ProductsPage() {
  const theme = siteSettings.theme;

  const [filters, setFilters] = useState(initialFilters);
  const [sortBy, setSortBy] = useState("newest");
  const [viewMode, setViewMode] = useState("grid-3");
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [currentPage, setCurrentPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const {
    data: products = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["products-page"],
    queryFn: fetchProducts,
    staleTime: 60 * 1000,
    retry: 1,
  });

  const availableSizes = useMemo(() => {
    const sizes = products.flatMap((product) =>
      (product.product_variants ?? [])
        .map((variant) => variant.size)
        .filter(Boolean),
    );

    return [...new Set(sizes)].sort();
  }, [products]);

  const filteredProducts = useMemo(() => {
    const result = products.filter((product) => {
      if (filters.category !== "all" && product.category !== filters.category) {
        return false;
      }

      if (
        filters.collection !== "all" &&
        product.collection !== filters.collection
      ) {
        return false;
      }

      if (
        filters.size !== "all" &&
        !(product.product_variants ?? []).some(
          (variant) => variant.size === filters.size,
        )
      ) {
        return false;
      }

      if (filters.onSale && !isSaleActive(product)) {
        return false;
      }

      const price = getLowestPrice(product);

      if (price === null) {
        return !filters.minPrice && !filters.maxPrice;
      }

      if (filters.minPrice && price < Number(filters.minPrice)) {
        return false;
      }

      if (filters.maxPrice && price > Number(filters.maxPrice)) {
        return false;
      }

      return true;
    });

    if (sortBy === "price-low-high") {
      result.sort(
        (a, b) => (getLowestPrice(a) ?? 0) - (getLowestPrice(b) ?? 0),
      );
    } else if (sortBy === "price-high-low") {
      result.sort(
        (a, b) => (getLowestPrice(b) ?? 0) - (getLowestPrice(a) ?? 0),
      );
    } else {
      result.sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
      );
    }

    return result;
  }, [products, filters, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / itemsPerPage),
  );

  const pageProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, sortBy, itemsPerPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  function clearFilters() {
    setFilters(initialFilters);
  }

  return (
    <main
      className="min-h-screen px-4 py-8 sm:px-6 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-screen-2xl">
        <div className="grid gap-6 md:grid-cols-[256px_minmax(0,1fr)] lg:gap-8">
          <SidebarFilters
            filters={filters}
            availableSizes={availableSizes}
            isOpen={filtersOpen}
            onChange={setFilters}
            onClear={clearFilters}
            onClose={() => setFiltersOpen(false)}
          />

          <section className="min-w-0">
            <Toolbar
              viewMode={viewMode}
              setViewMode={setViewMode}
              itemsPerPage={itemsPerPage}
              setItemsPerPage={setItemsPerPage}
              sortBy={sortBy}
              setSortBy={setSortBy}
              resultCount={filteredProducts.length}
              onOpenFilters={() => setFiltersOpen(true)}
            />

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
              <p className="py-16 text-center text-sm text-red-600" role="alert">
                Could not load products.
                {error?.message && (
                  <span className="mt-1 block text-xs">{error.message}</span>
                )}
              </p>
            )}

            {!isLoading && !isError && filteredProducts.length === 0 && (
              <p className="py-16 text-center text-sm">
                No products match these filters.
              </p>
            )}

            {!isLoading && !isError && filteredProducts.length > 0 && (
              <>
                <div
                  className={`mt-6 grid ${gridColumns[viewMode] ?? gridColumns["grid-3"]} gap-x-3 gap-y-8 sm:gap-x-5`}
                >
                  {pageProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      currency="EGP"
                      resolveImageUrl={resolveProductImage}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-10 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) => Math.max(1, page - 1))
                      }
                      disabled={currentPage === 1}
                      className="border px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                      style={{ borderColor: `${theme.primary}30` }}
                    >
                      Previous
                    </button>

                    <span className="text-xs">
                      Page {currentPage} of {totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) =>
                          Math.min(totalPages, page + 1),
                        )
                      }
                      disabled={currentPage === totalPages}
                      className="border px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                      style={{ borderColor: `${theme.primary}30` }}
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}