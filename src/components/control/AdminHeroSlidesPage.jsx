import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  Video,
} from "lucide-react";
import { supabase } from "../../setting/supabase";
import { siteSettings } from "../../setting/siteSetting";

const HERO_BUCKET = "hero-media";

const emptyForm = {
  id: null,
  title: "",
  subtitle: "",
  media_type: "image",
  external_url: "",
  button_label: "",
  button_href: "",
  sort_order: 0,
  is_active: true,
  starts_at: "",
  ends_at: "",
  media_file: null,
  poster_file: null,
};

function toDateInput(value) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 16);
}

function getMediaUrl(slide) {
  if (slide.external_url) return slide.external_url;
  if (!slide.storage_path) return "";

  return supabase.storage
    .from(HERO_BUCKET)
    .getPublicUrl(slide.storage_path).data.publicUrl;
}

async function fetchHeroSlides() {
  const { data, error } = await supabase
    .from("hero_slides")
    .select(
      "id,title,subtitle,media_type,storage_path,external_url,poster_path,button_label,button_href,sort_order,is_active,starts_at,ends_at,created_at,updated_at",
    )
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

async function uploadHeroFile(file, folder) {
  if (!file) return null;

  const extension = file.name.split(".").pop()?.toLowerCase() || "bin";
  const path = `${folder}/${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from(HERO_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) throw error;
  return path;
}

async function saveHeroSlide(form) {
  let uploadedMediaPath = null;
  let uploadedPosterPath = null;

  try {
    if (form.media_file) {
      uploadedMediaPath = await uploadHeroFile(form.media_file, "slides");
    }

    if (form.poster_file) {
      uploadedPosterPath = await uploadHeroFile(form.poster_file, "posters");
    }

    const values = {
      title: form.title.trim() || null,
      subtitle: form.subtitle.trim() || null,
      media_type: form.media_type,
      external_url: form.external_url.trim() || null,
      button_label: form.button_label.trim() || null,
      button_href: form.button_href.trim() || null,
      sort_order: Number(form.sort_order) || 0,
      is_active: Boolean(form.is_active),
      starts_at: form.starts_at
        ? new Date(form.starts_at).toISOString()
        : null,
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
    };

    if (uploadedMediaPath) {
      values.storage_path = uploadedMediaPath;
      values.external_url = null;
    }

    if (uploadedPosterPath) {
      values.poster_path = uploadedPosterPath;
    }

    let result;

    if (form.id) {
      result = await supabase
        .from("hero_slides")
        .update(values)
        .eq("id", form.id)
        .select()
        .single();
    } else {
      result = await supabase
        .from("hero_slides")
        .insert(values)
        .select()
        .single();
    }

    if (result.error) throw result.error;
    return result.data;
  } catch (error) {
    const uploadedPaths = [uploadedMediaPath, uploadedPosterPath].filter(Boolean);

    if (uploadedPaths.length) {
      await supabase.storage.from(HERO_BUCKET).remove(uploadedPaths);
    }

    throw error;
  }
}

async function deleteHeroSlide(slide) {
  const { error } = await supabase
    .from("hero_slides")
    .delete()
    .eq("id", slide.id);

  if (error) throw error;

  const paths = [slide.storage_path, slide.poster_path].filter(Boolean);
  if (paths.length) {
    const { error: storageError } = await supabase.storage
      .from(HERO_BUCKET)
      .remove(paths);

    if (storageError) throw storageError;
  }
}

export default function AdminHeroSlidesPage() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [errorMessage, setErrorMessage] = useState("");

  const {
    data: slides = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["admin-hero-slides"],
    queryFn: fetchHeroSlides,
  });

  const saveMutation = useMutation({
    mutationFn: saveHeroSlide,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-hero-slides"] });
      setForm(emptyForm);
      setErrorMessage("");
    },
    onError: (mutationError) => {
      setErrorMessage(mutationError.message || "Could not save the slide.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteHeroSlide,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-hero-slides"] });
    },
    onError: (mutationError) => {
      setErrorMessage(mutationError.message || "Could not delete the slide.");
    },
  });

  function editSlide(slide) {
    setForm({
      ...emptyForm,
      ...slide,
      starts_at: toDateInput(slide.starts_at),
      ends_at: toDateInput(slide.ends_at),
      media_file: null,
      poster_file: null,
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateField(event) {
    const { name, value, type, checked, files } = event.target;

    setForm((current) => ({
      ...current,
      [name]:
        type === "checkbox"
          ? checked
          : type === "file"
            ? files?.[0] ?? null
            : value,
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    saveMutation.mutate(form);
  }

  return (
    <div
      className="space-y-8"
      style={{ color: theme.primary, fontFamily: theme.fontSans }}
    >
      <header>
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: theme.accent }}
        >
          Homepage content
        </p>
        <h1
          className="mt-1 text-2xl font-semibold"
          style={{ fontFamily: theme.fontDisplay }}
        >
          Hero slides
        </h1>
        <p className="mt-2 text-sm opacity-65">
          Add slides, update their order, and control when they appear.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-2xl border p-5 sm:grid-cols-2"
        style={{ borderColor: `${theme.primary}20`, backgroundColor: "#fff" }}
      >
        <div className="sm:col-span-2 flex items-center justify-between gap-3">
          <h2 className="font-semibold">
            {form.id ? "Edit slide" : "Add a slide"}
          </h2>

          {form.id && (
            <button
              type="button"
              onClick={() => setForm(emptyForm)}
              className="text-sm underline opacity-70"
            >
              Cancel edit
            </button>
          )}
        </div>

        <label className="space-y-1 text-sm">
          <span>Title</span>
          <input
            name="title"
            value={form.title ?? ""}
            onChange={updateField}
            className="w-full rounded-lg border px-3 py-2"
            required
          />
        </label>

        <label className="space-y-1 text-sm">
          <span>Subtitle</span>
          <input
            name="subtitle"
            value={form.subtitle ?? ""}
            onChange={updateField}
            className="w-full rounded-lg border px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span>Media type</span>
          <select
            name="media_type"
            value={form.media_type}
            onChange={updateField}
            className="w-full rounded-lg border px-3 py-2"
          >
            <option value="image">Image</option>
            <option value="video">Video</option>
          </select>
        </label>

        <label className="space-y-1 text-sm">
          <span>Upload {form.media_type}</span>
          <input
            name="media_file"
            type="file"
            accept={form.media_type === "video" ? "video/*" : "image/*"}
            onChange={updateField}
            className="w-full rounded-lg border px-3 py-2"
          />
        </label>

        {form.media_type === "video" && (
          <label className="space-y-1 text-sm sm:col-span-2">
            <span>Video poster image (optional)</span>
            <input
              name="poster_file"
              type="file"
              accept="image/*"
              onChange={updateField}
              className="w-full rounded-lg border px-3 py-2"
            />
          </label>
        )}

        <label className="space-y-1 text-sm">
          <span>Sort order</span>
          <input
            name="sort_order"
            type="number"
            value={form.sort_order}
            onChange={updateField}
            className="w-full rounded-lg border px-3 py-2"
          />
        </label>

        <label className="flex items-center gap-2 self-end py-2 text-sm">
          <input
            name="is_active"
            type="checkbox"
            checked={Boolean(form.is_active)}
            onChange={updateField}
          />
          Active
        </label>

        <label className="space-y-1 text-sm">
          <span>Starts at (optional)</span>
          <input
            name="starts_at"
            type="datetime-local"
            value={form.starts_at ?? ""}
            onChange={updateField}
            className="w-full rounded-lg border px-3 py-2"
          />
        </label>

        <label className="space-y-1 text-sm">
          <span>Ends at (optional)</span>
          <input
            name="ends_at"
            type="datetime-local"
            value={form.ends_at ?? ""}
            onChange={updateField}
            className="w-full rounded-lg border px-3 py-2"
          />
        </label>

        {errorMessage && (
          <p className="sm:col-span-2 text-sm text-red-600">{errorMessage}</p>
        )}

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
            style={{ backgroundColor: theme.primary, color: theme.secondary }}
          >
            {form.id ? <Pencil size={16} /> : <Plus size={16} />}
            {saveMutation.isPending
              ? "Saving..."
              : form.id
                ? "Save changes"
                : "Add slide"}
          </button>
        </div>
      </form>

      <section className="space-y-4">
        <h2 className="font-semibold">Existing slides ({slides.length})</h2>

        {isLoading && <p className="text-sm opacity-65">Loading slides…</p>}
        {isError && (
          <p className="text-sm text-red-600">
            {error?.message || "Could not load hero slides."}
          </p>
        )}

        {!isLoading && slides.length === 0 && (
          <p className="rounded-xl border p-5 text-sm opacity-65">
            No hero slides have been added yet.
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {slides.map((slide) => {
            const mediaUrl = getMediaUrl(slide);

            return (
              <article
                key={slide.id}
                className="overflow-hidden rounded-xl border bg-white"
                style={{ borderColor: `${theme.primary}20` }}
              >
                {mediaUrl ? (
                  slide.media_type === "video" ? (
                    <video
                      src={mediaUrl}
                      poster={
                        slide.poster_path
                          ? supabase.storage
                              .from(HERO_BUCKET)
                              .getPublicUrl(slide.poster_path).data.publicUrl
                          : undefined
                      }
                      controls
                      className="h-48 w-full bg-black object-cover"
                    />
                  ) : (
                    <img
                      src={mediaUrl}
                      alt={slide.title || "Hero slide"}
                      className="h-48 w-full object-cover"
                    />
                  )
                ) : (
                  <div className="grid h-48 place-items-center bg-slate-50 opacity-50">
                    {slide.media_type === "video" ? (
                      <Video size={32} />
                    ) : (
                      <ImagePlus size={32} />
                    )}
                  </div>
                )}

                <div className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{slide.title || "Untitled"}</h3>
                      <p className="mt-1 text-sm opacity-65">
                        {slide.subtitle || "No subtitle"}
                      </p>
                    </div>
                    <span
                      className="rounded-full px-2.5 py-1 text-xs font-medium"
                      style={{
                        backgroundColor: slide.is_active
                          ? `${theme.accent}22`
                          : `${theme.primary}10`,
                      }}
                    >
                      {slide.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <p className="text-xs opacity-60">
                    Order: {slide.sort_order}
                    {slide.starts_at && ` · Starts ${new Date(slide.starts_at).toLocaleString()}`}
                    {slide.ends_at && ` · Ends ${new Date(slide.ends_at).toLocaleString()}`}
                  </p>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => editSlide(slide)}
                      className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
                    >
                      <Pencil size={15} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("Delete this hero slide?")) {
                          deleteMutation.mutate(slide);
                        }
                      }}
                      disabled={deleteMutation.isPending}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600"
                    >
                      <Trash2 size={15} />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}