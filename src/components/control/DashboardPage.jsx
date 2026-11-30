import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

const PRODUCT_BUCKET = "product-images";

function createEmptyForm() {
  return {
    name: "",
    slug: "",
    description: "",
    category: "men",
    collection: "summer",
    sale_price: "",
    sale_starts_at: "",
    sale_ends_at: "",
    is_active: true,
    variants: [{ size: "50ml", price: "", quantity: "1" }],
    existingImages: [],
    removedImages: [],
    newImages: [],
  };
}

function formatDateTimeInput(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function toIsoDate(value) {
  return value ? new Date(value).toISOString() : null;
}

function createSlug(value) {
  const slug = value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return slug || `product-${Date.now()}`;
}

function getProductImageUrl(image) {
  if (image.external_url) return image.external_url;

  if (image.storage_path) {
    return supabase.storage
      .from(PRODUCT_BUCKET)
      .getPublicUrl(image.storage_path).data.publicUrl;
  }

  return null;
}

async function fetchAdminProducts() {
  const { data, error } = await supabase
    .from("products")
    .select(`
      id,
      name,
      slug,
      description,
      category,
      collection,
      sale_price,
      sale_percent,
      sale_starts_at,
      sale_ends_at,
      is_active,
      created_at,
      updated_at,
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
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

async function saveProduct({ productId, form }) {
  const variants = form.variants
    .filter((variant) => variant.size.trim() && variant.price !== "")
    .map((variant) => ({
      size: variant.size.trim(),
      price: Number(variant.price),
      quantity: Math.max(0, Number(variant.quantity || 0)),
    }));

  if (variants.length === 0) {
    throw new Error("Add at least one size with a price.");
  }

  if (
    variants.some(
      (variant) =>
        !Number.isFinite(variant.price) || variant.price < 0,
    )
  ) {
    throw new Error("Enter a valid price for every size.");
  }

  const salePrice =
    form.sale_price === "" ? null : Number(form.sale_price);

  if (
    salePrice !== null &&
    (!Number.isFinite(salePrice) || salePrice <= 0)
  ) {
    throw new Error("Enter a valid offer price.");
  }

  if (
    salePrice !== null &&
    salePrice >= Math.min(...variants.map((variant) => variant.price))
  ) {
    throw new Error(
      "The offer price must be lower than the regular price of every size.",
    );
  }

  const productPayload = {
    name: form.name.trim(),
    slug: form.slug.trim() || createSlug(form.name),
    description: form.description.trim(),
    category: form.category,
    collection: form.collection,
    sale_price: salePrice,
    // إيقاف النسب القديمة حتى لا تتعارض مع سعر العرض الجديد.
    sale_percent: null,
    sale_starts_at: toIsoDate(form.sale_starts_at),
    sale_ends_at: toIsoDate(form.sale_ends_at),
    is_active: Boolean(form.is_active),
    updated_at: new Date().toISOString(),
  };

  let savedProductId = productId;

  if (productId) {
    const { error } = await supabase
      .from("products")
      .update(productPayload)
      .eq("id", productId);

    if (error) throw error;
  } else {
    const { data, error } = await supabase
      .from("products")
      .insert(productPayload)
      .select("id")
      .single();

    if (error) throw error;
    savedProductId = data.id;
  }

  const { error: deleteVariantsError } = await supabase
    .from("product_variants")
    .delete()
    .eq("product_id", savedProductId);

  if (deleteVariantsError) throw deleteVariantsError;

  const variantsToInsert = variants.map((variant) => ({
    ...variant,
    product_id: savedProductId,
  }));

  const { error: insertVariantsError } = await supabase
    .from("product_variants")
    .insert(variantsToInsert);

  if (insertVariantsError) throw insertVariantsError;

  if (form.removedImages.length > 0) {
    const imageIds = form.removedImages.map((image) => image.id);

    const { error: deleteImagesError } = await supabase
      .from("product_images")
      .delete()
      .in("id", imageIds);

    if (deleteImagesError) throw deleteImagesError;

    const storagePaths = form.removedImages
      .map((image) => image.storage_path)
      .filter(Boolean);

    if (storagePaths.length > 0) {
      const { error: removeStorageError } = await supabase.storage
        .from(PRODUCT_BUCKET)
        .remove(storagePaths);

      if (removeStorageError) throw removeStorageError;
    }
  }

  const uploadedPaths = [];

  try {
    const imageRows = [];

    for (let index = 0; index < form.newImages.length; index += 1) {
      const file = form.newImages[index];

      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error("Product images must be JPG, PNG, or WEBP.");
      }

      const safeName = file.name.replace(/[^\w.-]/g, "_");
      const storagePath = `${savedProductId}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from(PRODUCT_BUCKET)
        .upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;
      uploadedPaths.push(storagePath);

      imageRows.push({
        product_id: savedProductId,
        storage_path: storagePath,
        external_url: null,
        alt_text: `${form.name.trim()} image ${index + 1}`,
        sort_order: form.existingImages.length + index,
        is_primary: form.existingImages.length === 0 && index === 0,
      });
    }

    if (imageRows.length > 0) {
      const { error: insertImagesError } = await supabase
        .from("product_images")
        .insert(imageRows);

      if (insertImagesError) throw insertImagesError;
    }
  } catch (error) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(PRODUCT_BUCKET).remove(uploadedPaths);
    }

    throw error;
  }

  return savedProductId;
}

async function deleteProduct(product) {
  const { data: images, error: imagesError } = await supabase
    .from("product_images")
    .select("id, storage_path")
    .eq("product_id", product.id);

  if (imagesError) throw imagesError;

  const { error: deleteImagesError } = await supabase
    .from("product_images")
    .delete()
    .eq("product_id", product.id);

  if (deleteImagesError) throw deleteImagesError;

  const storagePaths = (images ?? [])
    .map((image) => image.storage_path)
    .filter(Boolean);

  if (storagePaths.length > 0) {
    const { error: removeStorageError } = await supabase.storage
      .from(PRODUCT_BUCKET)
      .remove(storagePaths);

    if (removeStorageError) throw removeStorageError;
  }

  const { error: deleteVariantsError } = await supabase
    .from("product_variants")
    .delete()
    .eq("product_id", product.id);

  if (deleteVariantsError) throw deleteVariantsError;

  const { error: deleteProductError } = await supabase
    .from("products")
    .delete()
    .eq("id", product.id);

  if (deleteProductError) throw deleteProductError;
}

export default function DashboardPage() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [pageMessage, setPageMessage] = useState("");

  const {
    data: products = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["admin-products"],
    queryFn: fetchAdminProducts,
    staleTime: 30 * 1000,
    retry: 1,
  });

  const saveMutation = useMutation({
    mutationFn: saveProduct,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setIsFormOpen(false);
      setEditingProduct(null);
      setForm(createEmptyForm());
      setPageMessage("Product saved successfully.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setPageMessage("Product deleted successfully.");
    },
  });

  const filteredProducts = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    if (!searchTerm) return products;

    return products.filter((product) =>
      [product.name, product.slug, product.category, product.collection]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(searchTerm)),
    );
  }, [products, search]);

  function openCreateForm() {
    setEditingProduct(null);
    setForm(createEmptyForm());
    setPageMessage("");
    saveMutation.reset();
    setIsFormOpen(true);
  }

  function openEditForm(product) {
    setEditingProduct(product);
    setPageMessage("");
    saveMutation.reset();

    setForm({
      name: product.name ?? "",
      slug: product.slug ?? "",
      description: product.description ?? "",
      category: product.category ?? "men",
      collection: product.collection ?? "summer",
      sale_price: product.sale_price ?? "",
      sale_starts_at: formatDateTimeInput(product.sale_starts_at),
      sale_ends_at: formatDateTimeInput(product.sale_ends_at),
      is_active: Boolean(product.is_active),
      variants:
        product.product_variants?.length > 0
          ? product.product_variants.map((variant) => ({
              id: variant.id,
              size: variant.size ?? "",
              price: variant.price ?? "",
              quantity: variant.quantity ?? 0,
            }))
          : [{ size: "", price: "", quantity: "1" }],
      existingImages: product.product_images ?? [],
      removedImages: [],
      newImages: [],
    });

    setIsFormOpen(true);
  }

  function updateFormField(event) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function updateVariant(index, key, value) {
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, [key]: value } : variant,
      ),
    }));
  }

  function addVariant() {
    setForm((current) => ({
      ...current,
      variants: [...current.variants, { size: "", price: "", quantity: "1" }],
    }));
  }

  function removeVariant(index) {
    setForm((current) => ({
      ...current,
      variants: current.variants.filter(
        (_, variantIndex) => variantIndex !== index,
      ),
    }));
  }

  function addNewImages(event) {
    const files = Array.from(event.target.files ?? []);

    setForm((current) => ({
      ...current,
      newImages: [...current.newImages, ...files],
    }));

    event.target.value = "";
  }

  function removeNewImage(index) {
    setForm((current) => ({
      ...current,
      newImages: current.newImages.filter(
        (_, imageIndex) => imageIndex !== index,
      ),
    }));
  }

  function removeExistingImage(image) {
    setForm((current) => ({
      ...current,
      existingImages: current.existingImages.filter(
        (item) => item.id !== image.id,
      ),
      removedImages: [...current.removedImages, image],
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setPageMessage("");

    if (!form.name.trim()) {
      setPageMessage("Product name is required.");
      return;
    }

    saveMutation.mutate({
      productId: editingProduct?.id ?? null,
      form,
    });
  }

  function handleDelete(product) {
    const confirmed = window.confirm(
      `Delete "${product.name}"? This will also remove its images and sizes.`,
    );

    if (!confirmed) return;

    setPageMessage("");
    deleteMutation.mutate(product);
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
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-[0.2em]"
              style={{ color: theme.accent }}
            >
              {siteSettings.name} Admin
            </p>
            <h1
              className="mt-2 text-3xl font-semibold"
              style={{ fontFamily: theme.fontDisplay }}
            >
              Products
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Add, edit, and manage your store products.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-2 rounded-md px-5 py-3 text-sm font-semibold"
            style={{
              backgroundColor: theme.accent,
              color: theme.secondary,
            }}
          >
            <Plus size={17} />
            Add product
          </button>
        </header>

        <div className="mb-5 flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block w-full sm:max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search products..."
              className="w-full rounded-md border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <p className="text-sm text-slate-500">
            {filteredProducts.length} products
          </p>
        </div>

        {pageMessage && (
          <p
            className="mb-5 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            role="status"
          >
            {pageMessage}
          </p>
        )}

        {saveMutation.isError && (
          <p
            className="mb-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {saveMutation.error.message}
          </p>
        )}

        {deleteMutation.isError && (
          <p
            className="mb-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            {deleteMutation.error.message}
          </p>
        )}

        {isLoading && (
          <div className="flex justify-center py-20">
            <Loader2
              size={30}
              className="animate-spin"
              style={{ color: theme.accent }}
            />
          </div>
        )}

        {isError && (
          <p
            className="rounded-lg bg-red-50 p-5 text-sm text-red-700"
            role="alert"
          >
            Could not load products: {error.message}
          </p>
        )}

        {!isLoading && !isError && filteredProducts.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No products found.
          </div>
        )}

        {!isLoading && !isError && filteredProducts.length > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:hidden">
              {filteredProducts.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  theme={theme}
                  onEdit={openEditForm}
                  onDelete={handleDelete}
                  isDeleting={deleteMutation.isPending}
                />
              ))}
            </div>

            <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white lg:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-4">Product</th>
                      <th className="px-5 py-4">Category</th>
                      <th className="px-5 py-4">Collection</th>
                      <th className="px-5 py-4">Price from</th>
                      <th className="px-5 py-4">Status</th>
                      <th className="px-5 py-4 text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredProducts.map((product) => (
                      <tr key={product.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <ProductThumbnail product={product} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold">
                                {product.name}
                              </p>
                              <p className="mt-1 truncate text-xs text-slate-500">
                                {product.slug}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 capitalize">
                          {product.category || "—"}
                        </td>

                        <td className="px-5 py-4 capitalize">
                          {product.collection || "—"}
                        </td>

                        <td className="px-5 py-4">
                          {formatProductPrice(product)}
                        </td>

                        <td className="px-5 py-4">
                          <StatusBadge active={product.is_active} />
                        </td>

                        <td className="px-5 py-4">
                          <ProductActions
                            product={product}
                            onEdit={openEditForm}
                            onDelete={handleDelete}
                            isDeleting={deleteMutation.isPending}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {isFormOpen && (
        <ProductFormModal
          form={form}
          editing={Boolean(editingProduct)}
          theme={theme}
          isSaving={saveMutation.isPending}
          errorMessage={saveMutation.isError ? saveMutation.error.message : ""}
          onClose={() => {
            setIsFormOpen(false);
            setEditingProduct(null);
            saveMutation.reset();
          }}
          onSubmit={handleSubmit}
          onFieldChange={updateFormField}
          onVariantChange={updateVariant}
          onAddVariant={addVariant}
          onRemoveVariant={removeVariant}
          onAddImages={addNewImages}
          onRemoveNewImage={removeNewImage}
          onRemoveExistingImage={removeExistingImage}
        />
      )}
    </main>
  );
}

function ProductRow({ product, theme, onEdit, onDelete, isDeleting }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex gap-3">
        <ProductThumbnail product={product} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{product.name}</h2>
          <p className="mt-1 text-xs capitalize text-slate-500">
            {[product.category, product.collection].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-2 text-sm">{formatProductPrice(product)}</p>
          <div className="mt-2">
            <StatusBadge active={product.is_active} />
          </div>
        </div>
      </div>

      <ProductActions
        product={product}
        onEdit={onEdit}
        onDelete={onDelete}
        isDeleting={isDeleting}
        theme={theme}
      />
    </article>
  );
}

function ProductThumbnail({ product }) {
  const image = product.product_images?.[0];
  const imageUrl = image ? getProductImageUrl(image) : null;

  return (
    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md bg-slate-100">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={image.alt_text || product.name}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="grid h-full place-items-center">
          <ImagePlus size={18} className="text-slate-400" />
        </div>
      )}
    </div>
  );
}

function formatProductPrice(product) {
  const prices = (product.product_variants ?? [])
    .map((variant) => Number(variant.price))
    .filter(Number.isFinite);

  if (prices.length === 0) return "No price";

  const regularPrice = Math.min(...prices);
  const salePrice = Number(product.sale_price);

  if (Number.isFinite(salePrice) && salePrice > 0) {
    return `EGP ${salePrice.toLocaleString("en-EG")} (was EGP ${regularPrice.toLocaleString("en-EG")})`;
  }

  return `EGP ${regularPrice.toLocaleString("en-EG")}`;
}

function StatusBadge({ active }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${
        active
          ? "bg-emerald-50 text-emerald-700"
          : "bg-slate-100 text-slate-500"
      }`}
    >
      {active ? "Active" : "Hidden"}
    </span>
  );
}

function ProductActions({ product, onEdit, onDelete, isDeleting, theme }) {
  return (
    <div className="mt-4 flex justify-end gap-2 lg:mt-0">
      <button
        type="button"
        onClick={() => onEdit(product)}
        className="inline-flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
        style={{ color: theme?.primary }}
      >
        <Pencil size={14} />
        Edit
      </button>

      <button
        type="button"
        onClick={() => onDelete(product)}
        disabled={isDeleting}
        className="inline-flex items-center gap-2 rounded-md border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
      >
        <Trash2 size={14} />
        Delete
      </button>
    </div>
  );
}

function ProductFormModal({
  form,
  editing,
  theme,
  isSaving,
  errorMessage,
  onClose,
  onSubmit,
  onFieldChange,
  onVariantChange,
  onAddVariant,
  onRemoveVariant,
  onAddImages,
  onRemoveNewImage,
  onRemoveExistingImage,
}) {
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-5">
      <section className="max-h-[95vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: theme.accent }}
            >
              Product management
            </p>
            <h2
              className="mt-1 text-2xl font-semibold"
              style={{ fontFamily: theme.fontDisplay, color: theme.primary }}
            >
              {editing ? "Edit product" : "Add product"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="grid h-9 w-9 place-items-center rounded-full hover:bg-slate-100"
          >
            <X size={19} />
          </button>
        </div>

        {errorMessage && (
          <p className="mb-5 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}

        <form onSubmit={onSubmit} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Product name">
              <input
                name="name"
                value={form.name}
                onChange={onFieldChange}
                required
                className={inputClass}
              />
            </FormField>

            <FormField label="Slug">
              <input
                name="slug"
                value={form.slug}
                onChange={onFieldChange}
                placeholder="Generated from product name if empty"
                className={inputClass}
              />
            </FormField>

            <FormField label="Category">
              <select
                name="category"
                value={form.category}
                onChange={onFieldChange}
                className={inputClass}
              >
                <option value="unisex">Unisex</option>
                <option value="men">Men</option>
                <option value="women">Women</option>
              </select>
            </FormField>

            <FormField label="Collection">
              <select
                name="collection"
                value={form.collection}
                onChange={onFieldChange}
                className={inputClass}
              >
                <option value="summer">Summer</option>
                <option value="winter">Winter</option>
              </select>
            </FormField>
          </div>

          <FormField label="Description">
            <textarea
              name="description"
              value={form.description}
              onChange={onFieldChange}
              rows={4}
              className={inputClass}
            />
          </FormField>

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">
                Sizes, prices, and stock
              </h3>
              <button
                type="button"
                onClick={onAddVariant}
                className="inline-flex items-center gap-1 text-xs font-semibold"
                style={{ color: theme.accent }}
              >
                <Plus size={14} />
                Add size
              </button>
            </div>

            <div className="space-y-3">
              {form.variants.map((variant, index) => (
                <div
                  key={variant.id ?? `variant-${index}`}
                  className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2"
                >
                  <input
                    value={variant.size}
                    onChange={(event) =>
                      onVariantChange(index, "size", event.target.value)
                    }
                    placeholder="Size, e.g. 50ml"
                    aria-label="Size"
                    className={inputClass}
                  />

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={variant.price}
                    onChange={(event) =>
                      onVariantChange(index, "price", event.target.value)
                    }
                    placeholder="Regular price"
                    aria-label="Regular price"
                    className={inputClass}
                  />

                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={variant.quantity}
                    onChange={(event) =>
                      onVariantChange(index, "quantity", event.target.value)
                    }
                    placeholder="Stock"
                    aria-label="Stock quantity"
                    className={inputClass}
                  />

                  <button
                    type="button"
                    onClick={() => onRemoveVariant(index)}
                    aria-label="Remove size"
                    disabled={form.variants.length === 1}
                    className="grid h-10 w-10 place-items-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Offer price (EGP) — leave empty for no offer">
              <input
                name="sale_price"
                type="number"
                min="0.01"
                step="0.01"
                value={form.sale_price}
                onChange={onFieldChange}
                placeholder="Enter the final offer price"
                className={inputClass}
              />
            </FormField>

            <div className="flex items-end">
              <label className="flex h-10 cursor-pointer items-center gap-3 text-sm">
                <input
                  name="is_active"
                  type="checkbox"
                  checked={form.is_active}
                  onChange={onFieldChange}
                  style={{ accentColor: theme.accent }}
                  className="h-4 w-4"
                />
                Active product
              </label>
            </div>

            <FormField label="Offer starts">
              <input
                name="sale_starts_at"
                type="datetime-local"
                value={form.sale_starts_at}
                onChange={onFieldChange}
                className={inputClass}
              />
            </FormField>

            <FormField label="Offer ends">
              <input
                name="sale_ends_at"
                type="datetime-local"
                value={form.sale_ends_at}
                onChange={onFieldChange}
                className={inputClass}
              />
            </FormField>
          </div>

          <section>
            <h3 className="mb-3 text-sm font-semibold">Product images</h3>

            {form.existingImages.length > 0 && (
              <div className="mb-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {form.existingImages.map((image) => {
                  const imageUrl = getProductImageUrl(image);

                  return (
                    <div
                      key={image.id}
                      className="relative aspect-square overflow-hidden rounded-lg bg-slate-100"
                    >
                      {imageUrl && (
                        <img
                          src={imageUrl}
                          alt={image.alt_text || "Product"}
                          className="h-full w-full object-cover"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => onRemoveExistingImage(image)}
                        aria-label="Remove existing image"
                        className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-white/90 text-red-600 shadow"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {form.newImages.length > 0 && (
              <ul className="mb-3 space-y-2">
                {form.newImages.map((image, index) => (
                  <li
                    key={`${image.name}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-md bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="truncate">{image.name}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveNewImage(index)}
                      className="shrink-0 text-red-600"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <label
              className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-5 text-sm text-slate-500 transition-colors hover:bg-slate-50"
              style={{ borderColor: `${theme.primary}35` }}
            >
              <ImagePlus size={18} />
              Add images (JPG, PNG, WEBP)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={onAddImages}
                className="sr-only"
              />
            </label>
          </section>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 px-5 py-3 text-sm font-semibold"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="rounded-md px-5 py-3 text-sm font-semibold disabled:opacity-60"
              style={{
                backgroundColor: theme.primary,
                color: theme.secondary,
              }}
            >
              {isSaving
                ? "Saving..."
                : editing
                  ? "Save changes"
                  : "Create product"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function FormField({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "h-10 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[var(--accent)]";