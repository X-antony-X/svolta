import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Plus, Trash2, Trophy } from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

const BEST_SELLER_KEY = ["admin-best-seller"];
const PRODUCTS_KEY = ["admin-best-seller-products"];

async function fetchProducts() {
  const { data, error } = await supabase
    .from("products")
    .select(`
      id,
      name,
      category,
      collection,
      is_active,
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
        price,
        quantity
      )
    `)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

async function fetchBestSellers() {
  const { data, error } = await supabase
    .from("best_seller")
    .select(`
      id,
      product_id,
      sort_order,
      created_at,
      product:products (
        id,
        name,
        category,
        collection,
        is_active,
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
          price,
          quantity
        )
      )
    `)
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

async function addBestSeller(productId, currentEntries) {
  if (!productId) throw new Error("Choose a product first.");

  const nextSortOrder =
    currentEntries.length > 0
      ? Math.max(...currentEntries.map((entry) => entry.sort_order || 0)) + 1
      : 0;

  const { error } = await supabase.from("best_seller").insert({
    product_id: productId,
    sort_order: nextSortOrder,
  });

  if (error) throw error;
}

async function removeBestSeller(id) {
  const { error } = await supabase.from("best_seller").delete().eq("id", id);
  if (error) throw error;
}

function getImageUrl(image) {
  if (!image) return null;
  if (image.external_url) return image.external_url;

  if (image.storage_path) {
    return supabase.storage
      .from("product-images")
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return null;
}

function getProductImage(product) {
  const images = [...(product.product_images ?? [])].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });

  return images[0] ? getImageUrl(images[0]) : null;
}

function getStartingPrice(product) {
  const prices = (product.product_variants ?? [])
    .map((variant) => Number(variant.price))
    .filter(Number.isFinite);

  if (!prices.length) return "No price";

  return `EGP ${Math.min(...prices).toLocaleString("en-EG")}`;
}

export default function AdminBestSellerPage() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();
  const [selectedProductId, setSelectedProductId] = useState("");
  const [pageError, setPageError] = useState("");

  const {
    data: products = [],
    isLoading: productsLoading,
    isError: productsError,
    error: productsErrorDetails,
  } = useQuery({
    queryKey: PRODUCTS_KEY,
    queryFn: fetchProducts,
    staleTime: 60 * 1000,
  });

  const {
    data: entries = [],
    isLoading: entriesLoading,
    isError: entriesError,
    error: entriesErrorDetails,
  } = useQuery({
    queryKey: BEST_SELLER_KEY,
    queryFn: fetchBestSellers,
    staleTime: 30 * 1000,
  });

  const selectedIds = useMemo(
    () => new Set(entries.map((entry) => entry.product_id)),
    [entries],
  );

  const availableProducts = products.filter(
    (product) => !selectedIds.has(product.id),
  );

  const addMutation = useMutation({
    mutationFn: (productId) => addBestSeller(productId, entries),
    onSuccess: async () => {
      setSelectedProductId("");
      setPageError("");
      await queryClient.invalidateQueries({ queryKey: BEST_SELLER_KEY });
    },
    onError: (error) => setPageError(error.message),
  });

  const removeMutation = useMutation({
    mutationFn: removeBestSeller,
    onSuccess: async () => {
      setPageError("");
      await queryClient.invalidateQueries({ queryKey: BEST_SELLER_KEY });
    },
    onError: (error) => setPageError(error.message),
  });

  const isLoading = productsLoading || entriesLoading;

  return (
    <main
      className="min-h-screen px-4 py-8 sm:px-6 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-6xl">
        <header className="mb-8">
          <p
            className="text-xs font-semibold uppercase tracking-[0.2em]"
            style={{ color: theme.accent }}
          >
            Store management
          </p>
          <h1
            className="mt-2 flex items-center gap-3 text-3xl font-semibold"
            style={{ fontFamily: theme.fontDisplay }}
          >
            <Trophy size={27} />
            Best Seller
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Choose which products appear in the Best Seller section.
          </p>
        </header>

        {pageError && (
          <p
            className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {pageError}
          </p>
        )}

        {(productsError || entriesError) && (
          <p
            className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {productsError
              ? productsErrorDetails?.message
              : entriesErrorDetails?.message}
          </p>
        )}

        <section className="mb-8 rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold">Add a product</h2>

          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedProductId}
              onChange={(event) => setSelectedProductId(event.target.value)}
              disabled={isLoading || availableProducts.length === 0}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none"
            >
              <option value="">
                {availableProducts.length
                  ? "Select a product"
                  : "All products are already selected"}
              </option>

              {availableProducts.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                  {product.is_active ? "" : " (Hidden)"}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => addMutation.mutate(selectedProductId)}
              disabled={!selectedProductId || addMutation.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: theme.primary,
                color: theme.secondary,
              }}
            >
              {addMutation.isPending ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Plus size={17} />
              )}
              Add to Best Seller
            </button>
          </div>
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Selected products</h2>
            <span className="text-sm text-slate-500">
              {entries.length} products
            </span>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-16">
              <Loader2
                size={30}
                className="animate-spin"
                style={{ color: theme.accent }}
              />
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No Best Seller products have been selected yet.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {entries.map((entry) => {
                const product = entry.product;
                if (!product) return null;

                const imageUrl = getProductImage(product);
                const isRemoving =
                  removeMutation.isPending &&
                  removeMutation.variables === entry.id;

                return (
                  <article
                    key={entry.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                  >
                    <div className="aspect-[4/3] bg-slate-100">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-sm text-slate-400">
                          No product image
                        </div>
                      )}
                    </div>

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold">
                            {product.name}
                          </h3>
                          <p className="mt-1 text-xs capitalize text-slate-500">
                            {[product.category, product.collection]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          <p className="mt-2 text-sm">
                            {getStartingPrice(product)}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                            product.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {product.is_active ? "Active" : "Hidden"}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeMutation.mutate(entry.id)}
                        disabled={isRemoving}
                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 size={16} />
                        {isRemoving ? "Removing..." : "Remove from Best Seller"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}