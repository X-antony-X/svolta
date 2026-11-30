import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ImagePlus,
  Loader2,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

const BUNDLES_QUERY_KEY = ["admin-product-bundles"];
const PRODUCTS_QUERY_KEY = ["admin-bundle-products"];

async function fetchProducts() {
  const { data, error } = await supabase
    .from("products")
    .select(`
      id,
      name,
      category,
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
        size,
        price,
        quantity
      )
    `)
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (error) throw error;

  return data ?? [];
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
      is_active,
      created_at,
      product_bundle_items (
        id,
        product_id,
        product_name_snapshot,
        size_snapshot,
        unit_price_snapshot,
        quantity,
        sort_order
      )
    `)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return data ?? [];
}

function getAvailableVariants(product) {
  return [...(product.product_variants ?? [])]
    .filter((variant) => Number(variant.quantity) > 0)
    .sort((a, b) => Number(a.price) - Number(b.price));
}

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getProductImage(product) {
  const images = [...(product.product_images ?? [])].sort((a, b) => {
    if (a.is_primary !== b.is_primary) {
      return a.is_primary ? -1 : 1;
    }

    return (a.sort_order ?? 0) - (b.sort_order ?? 0);
  });

  const image = images[0];

  if (!image) return null;
  if (image.external_url) return image.external_url;

  if (image.storage_path) {
    return supabase.storage
      .from("product-images")
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return null;
}

async function createBundle({
  name,
  description,
  originalPrice,
  salePrice,
  items,
}) {
  const { data: bundle, error: bundleError } = await supabase
    .from("product_bundles")
    .insert({
      name: name.trim(),
      description: description.trim() || null,
      original_price: originalPrice,
      sale_price: salePrice,
    })
    .select("id")
    .single();

  if (bundleError) throw bundleError;

  const itemRows = items.map((item, index) => ({
    bundle_id: bundle.id,
    product_id: item.product.id,
    variant_id: item.variant?.id ?? null,
    product_name_snapshot: item.product.name,
    size_snapshot: item.variant?.size ?? null,
    unit_price_snapshot: item.price,
    quantity: 1,
    sort_order: index,
  }));

  const { error: itemsError } = await supabase
    .from("product_bundle_items")
    .insert(itemRows);

  if (itemsError) {
    await supabase.from("product_bundles").delete().eq("id", bundle.id);
    throw itemsError;
  }

  return bundle;
}

async function deleteBundle(bundleId) {
  const { error } = await supabase
    .from("product_bundles")
    .delete()
    .eq("id", bundleId);

  if (error) throw error;
}

export default function AdminBundlesPage() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [search, setSearch] = useState("");
  const [selectedVariants, setSelectedVariants] = useState({});
  const [formError, setFormError] = useState("");

  const {
    data: products = [],
    isLoading: productsLoading,
    isError: productsIsError,
    error: productsError,
  } = useQuery({
    queryKey: PRODUCTS_QUERY_KEY,
    queryFn: fetchProducts,
    staleTime: 60 * 1000,
  });

  const {
    data: bundles = [],
    isLoading: bundlesLoading,
    isError: bundlesIsError,
    error: bundlesError,
  } = useQuery({
    queryKey: BUNDLES_QUERY_KEY,
    queryFn: fetchBundles,
    staleTime: 30 * 1000,
  });

  const selectedItems = useMemo(
    () =>
      products
        .filter((product) =>
          Object.prototype.hasOwnProperty.call(
            selectedVariants,
            product.id,
          ),
        )
        .map((product) => {
          const variants = getAvailableVariants(product);
          const selectedVariantId = selectedVariants[product.id];

          const variant =
            variants.find(
              (item) => String(item.id) === String(selectedVariantId),
            ) ?? null;

          return {
            product,
            variant,
            price: variant ? Number(variant.price) : 0,
          };
        }),
    [products, selectedVariants],
  );

  const originalPrice = selectedItems.reduce(
    (total, item) => total + item.price,
    0,
  );

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;

    return products.filter((product) =>
      [product.name, product.category]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term)),
    );
  }, [products, search]);

  const addMutation = useMutation({
    mutationFn: createBundle,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: BUNDLES_QUERY_KEY,
      });

      setName("");
      setDescription("");
      setSalePrice("");
      setSelectedVariants({});
      setSearch("");
      setFormError("");
    },
    onError: (error) => {
      setFormError(error.message || "Could not create the bundle.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteBundle,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: BUNDLES_QUERY_KEY }),
  });

  function toggleProduct(product) {
    setFormError("");

    setSelectedVariants((current) => {
      if (Object.prototype.hasOwnProperty.call(current, product.id)) {
        const next = { ...current };
        delete next[product.id];
        return next;
      }

      const variants = getAvailableVariants(product);

      return {
        ...current,
        [product.id]: variants[0] ? String(variants[0].id) : "",
      };
    });
  }

  function changeVariant(productId, variantId) {
    setSelectedVariants((current) => ({
      ...current,
      [productId]: variantId,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    const numericSalePrice = Number(salePrice);

    if (!name.trim()) {
      setFormError("Enter a name for the bundle.");
      return;
    }

    if (selectedItems.length < 2) {
      setFormError("Select at least two products for the bundle.");
      return;
    }

    if (!Number.isFinite(numericSalePrice) || numericSalePrice <= 0) {
      setFormError("Enter a valid bundle offer price.");
      return;
    }

    if (numericSalePrice >= originalPrice) {
      setFormError("The bundle price must be lower than the original total.");
      return;
    }

    addMutation.mutate({
      name,
      description,
      originalPrice,
      salePrice: numericSalePrice,
      items: selectedItems,
    });
  }

  return (
    <main
      className="min-h-screen px-3 py-6 sm:px-6 sm:py-8 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 sm:mb-8">
          <p
            className="text-[10px] font-semibold uppercase tracking-[0.2em] sm:text-xs"
            style={{ color: theme.accent }}
          >
            Store management
          </p>

          <h1
            className="mt-2 flex items-center gap-2 text-2xl font-semibold sm:gap-3 sm:text-3xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            <PackagePlus size={25} className="shrink-0 sm:h-7 sm:w-7" />
            Product bundles
          </h1>

          <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-500 sm:text-sm">
            Choose products and sizes, review their combined price, then set
            the bundle offer price.
          </p>
        </header>

        {(productsIsError || bundlesIsError) && (
          <p
            className="mb-5 break-words rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {productsIsError
              ? productsError?.message
              : bundlesError?.message}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
            <section className="min-w-0 space-y-5 rounded-xl border border-slate-200 bg-white p-3 sm:p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Bundle name
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    placeholder="e.g. Svolta Signature Set"
                    className="mt-2 w-full min-w-0 rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
                </label>

                <label className="block text-sm font-medium">
                  Description{" "}
                  <span className="font-normal text-slate-400">
                    (optional)
                  </span>
                  <input
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Short description"
                    className="mt-2 w-full min-w-0 rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
                </label>
              </div>

              <div>
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold sm:text-lg">
                      Choose products
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Select each product and its size.
                    </p>
                  </div>

                  <span
                    className="w-fit rounded-full px-3 py-1.5 text-xs font-semibold"
                    style={{
                      color: theme.primary,
                      backgroundColor: `${theme.accent}25`,
                    }}
                  >
                    {selectedItems.length} selected
                  </span>
                </div>

                <label className="relative mb-4 block">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search products by name or category"
                    className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-10 text-sm outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100"
                    >
                      <X size={16} />
                    </button>
                  )}
                </label>

                {productsLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2
                      size={27}
                      className="animate-spin"
                      style={{ color: theme.accent }}
                    />
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 p-5 text-center text-sm text-slate-500">
                    No products match your search.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredProducts.map((product) => {
                      const isSelected =
                        Object.prototype.hasOwnProperty.call(
                          selectedVariants,
                          product.id,
                        );
                      const variants = getAvailableVariants(product);
                      const selectedVariantId =
                        selectedVariants[product.id] ?? "";
                      const selectedVariant = variants.find(
                        (variant) =>
                          String(variant.id) === String(selectedVariantId),
                      );
                      const imageUrl = getProductImage(product);

                      return (
                        <article
                          key={product.id}
                          className={`min-w-0 overflow-hidden rounded-xl border transition-colors ${
                            isSelected
                              ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                              : "border-slate-200"
                          }`}
                          style={{ "--accent": theme.accent }}
                        >
                          <button
                            type="button"
                            onClick={() => toggleProduct(product)}
                            disabled={variants.length === 0}
                            aria-pressed={isSelected}
                            className="flex w-full min-w-0 items-start gap-3 p-3 text-left disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <span className="relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:h-[76px] sm:w-[76px]">
                              {imageUrl ? (
                                <img
                                  src={imageUrl}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <span className="grid h-full place-items-center text-slate-400">
                                  <ImagePlus size={20} />
                                </span>
                              )}
                            </span>

                            <span className="min-w-0 flex-1">
                              <span className="flex items-start justify-between gap-2">
                                <span className="line-clamp-2 text-sm font-semibold leading-5">
                                  {product.name}
                                </span>

                                <span
                                  className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${
                                    isSelected
                                      ? "border-transparent"
                                      : "border-slate-300 bg-white"
                                  }`}
                                  style={{
                                    backgroundColor: isSelected
                                      ? theme.accent
                                      : undefined,
                                  }}
                                >
                                  {isSelected && (
                                    <Plus
                                      size={14}
                                      style={{ color: theme.secondary }}
                                    />
                                  )}
                                </span>
                              </span>

                              <span className="mt-1 block truncate text-[10px] uppercase tracking-wide text-slate-500">
                                {product.category || "Uncategorized"}
                              </span>

                              <span className="mt-2 block text-xs text-slate-500">
                                {variants.length
                                  ? `${variants.length} available size${variants.length === 1 ? "" : "s"}`
                                  : "Out of stock"}
                              </span>
                            </span>
                          </button>

                          {variants.length > 0 && (
                            <div className="border-t border-slate-100 px-3 pb-3 pt-2">
                              <label className="block text-[10px] font-medium uppercase tracking-wide text-slate-500">
                                Size and price
                                <select
                                  value={selectedVariantId}
                                  onChange={(event) =>
                                    changeVariant(product.id, event.target.value)
                                  }
                                  disabled={!isSelected}
                                  className="mt-1.5 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none disabled:bg-slate-50"
                                >
                                  {variants.map((variant) => (
                                    <option
                                      key={variant.id}
                                      value={String(variant.id)}
                                    >
                                      {variant.size || "Size"} —{" "}
                                      {formatPrice(variant.price)}
                                    </option>
                                  ))}
                                </select>
                              </label>

                              {isSelected && selectedVariant && (
                                <p
                                  className="mt-2 text-right text-sm font-semibold"
                                  style={{ color: theme.primary }}
                                >
                                  {formatPrice(selectedVariant.price)}
                                </p>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            <aside className="min-w-0 space-y-4 lg:sticky lg:top-5">
              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                <h2 className="text-base font-semibold sm:text-lg">
                  Bundle summary
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Review selected products and set the offer price.
                </p>

                <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
                  {selectedItems.length === 0 ? (
                    <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                      Selected products will appear here.
                    </p>
                  ) : (
                    selectedItems.map(({ product, variant, price }) => (
                      <div
                        key={product.id}
                        className="flex min-w-0 items-center justify-between gap-3 rounded-lg bg-slate-50 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">
                            {product.name}
                          </p>
                          <p className="mt-1 truncate text-[10px] text-slate-500">
                            {variant?.size || "Size"}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs font-medium">
                            {formatPrice(price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleProduct(product)}
                            aria-label={`Remove ${product.name}`}
                            className="grid h-7 w-7 place-items-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div
                  className="mt-4 rounded-lg p-3"
                  style={{ backgroundColor: `${theme.primary}08` }}
                >
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-slate-600">
                      Combined price
                    </span>
                    <strong>{formatPrice(originalPrice)}</strong>
                  </div>

                  <div className="mt-2 flex justify-between gap-3 text-sm">
                    <span className="text-slate-600">Offer price</span>
                    <strong style={{ color: theme.accent }}>
                      {salePrice ? formatPrice(salePrice) : "—"}
                    </strong>
                  </div>

                  {Number(salePrice) > 0 &&
                    Number(salePrice) < originalPrice && (
                      <p className="mt-2 text-right text-xs text-emerald-700">
                        You save{" "}
                        {formatPrice(originalPrice - Number(salePrice))}
                      </p>
                    )}
                </div>

                <label className="mt-4 block text-sm font-medium">
                  Bundle offer price (EGP)
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={salePrice}
                    onChange={(event) => setSalePrice(event.target.value)}
                    required
                    placeholder="Enter the new total price"
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
                    style={{ "--accent": theme.accent }}
                  />
                </label>

                {formError && (
                  <p className="mt-3 text-xs text-red-600" role="alert">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={addMutation.isPending || productsLoading}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold disabled:cursor-wait disabled:opacity-60"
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
                  {addMutation.isPending ? "Saving bundle..." : "Add bundle"}
                </button>
              </section>
            </aside>
          </div>
        </form>

        <section className="mt-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold sm:text-xl">
              Existing bundles
            </h2>
            <span className="text-xs text-slate-500 sm:text-sm">
              {bundles.length} bundles
            </span>
          </div>

          {bundlesLoading ? (
            <div className="flex justify-center py-10">
              <Loader2
                size={26}
                className="animate-spin"
                style={{ color: theme.accent }}
              />
            </div>
          ) : bundles.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500 sm:p-8">
              No bundles created yet.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {bundles.map((bundle) => {
                const items = [...(bundle.product_bundle_items ?? [])].sort(
                  (a, b) => a.sort_order - b.sort_order,
                );
                const isDeleting =
                  deleteMutation.isPending &&
                  deleteMutation.variables === bundle.id;

                return (
                  <article
                    key={bundle.id}
                    className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words text-base font-semibold">
                          {bundle.name}
                        </h3>
                        {bundle.description && (
                          <p className="mt-1 break-words text-xs leading-5 text-slate-500">
                            {bundle.description}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Delete the "${bundle.name}" bundle?`,
                            )
                          ) {
                            deleteMutation.mutate(bundle.id);
                          }
                        }}
                        disabled={isDeleting}
                        aria-label={`Delete ${bundle.name}`}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </button>
                    </div>

                    <ul className="mt-4 space-y-2">
                      {items.map((item) => (
                        <li
                          key={item.id}
                          className="flex min-w-0 items-start justify-between gap-3 border-b border-slate-100 pb-2 text-xs last:border-0"
                        >
                          <span className="min-w-0 break-words text-slate-600">
                            {item.product_name_snapshot}
                            {item.size_snapshot
                              ? ` · ${item.size_snapshot}`
                              : ""}
                          </span>
                          <span className="shrink-0 font-medium">
                            {formatPrice(item.unit_price_snapshot)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 rounded-lg bg-slate-50 p-3">
                      <div className="flex justify-between gap-2 text-xs text-slate-500">
                        <span>Combined price</span>
                        <span className="line-through">
                          {formatPrice(bundle.original_price)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex justify-between gap-2 text-sm font-semibold">
                        <span>Bundle price</span>
                        <span style={{ color: theme.accent }}>
                          {formatPrice(bundle.sale_price)}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {deleteMutation.isError && (
            <p className="mt-4 text-sm text-red-600" role="alert">
              {deleteMutation.error.message}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}