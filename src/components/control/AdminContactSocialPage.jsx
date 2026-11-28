import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { supabase } from "../../setting/supabase";
import { siteSettings, syncSiteSettings } from "../../setting/siteSetting";
import {
  mergeSiteSettings,
  SITE_SETTINGS_QUERY_KEY,
  useSiteSettings,
} from "../../hooks/useSiteSettings";

const CONTACT_FIELDS = [
  { key: "phone", label: "Phone" },
  { key: "whatsapp", label: "WhatsApp number" },
  { key: "email", label: "Email" },
  { key: "address", label: "Address" },
  { key: "googleMaps", label: "Google Maps link" },
  { key: "vodafoneCash", label: "Vodafone Cash number" },
];

const SOCIAL_FIELDS = [
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "x", label: "X" },
  { key: "threads", label: "Threads" },
  { key: "tiktok", label: "TikTok" },
  { key: "youtube", label: "YouTube" },
];

function normalizeUrl(value) {
  const url = String(value || "").trim();

  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;

  return `https://${url}`;
}

async function saveContactSocial({ contact, social }) {
  const savedContact = {
    ...contact,
    googleMaps: normalizeUrl(contact.googleMaps),
  };

  const savedSocial = Object.fromEntries(
    Object.entries(social).map(([key, value]) => [
      key,
      normalizeUrl(value),
    ]),
  );

  const values = {
    contact: savedContact,
    social: savedSocial,
    updated_at: new Date().toISOString(),
  };

  const { data: updatedRow, error: updateError } = await supabase
    .from("site_settings")
    .update(values)
    .eq("id", 1)
    .select("id,contact,social,updated_at")
    .maybeSingle();

  if (updateError) throw updateError;

  if (updatedRow) {
    return mergeSiteSettings(updatedRow);
  }

  const { data: insertedRow, error: insertError } = await supabase
    .from("site_settings")
    .insert({
      id: 1,
      ...values,
    })
    .select("id,contact,social,updated_at")
    .single();

  if (insertError) throw insertError;

  return mergeSiteSettings(insertedRow);
}

export default function AdminContactSocialPage() {
  const queryClient = useQueryClient();
  const {
    data: settings,
    isLoading,
    isError,
    error,
  } = useSiteSettings();

  const [contact, setContact] = useState(siteSettings.contact);
  const [social, setSocial] = useState(siteSettings.social);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!settings) return;

    setContact({ ...settings.contact });
    setSocial({ ...settings.social });
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: saveContactSocial,

    onSuccess: (savedSettings) => {
      queryClient.setQueryData(SITE_SETTINGS_QUERY_KEY, savedSettings);
      syncSiteSettings(savedSettings);

      setContact({ ...savedSettings.contact });
      setSocial({ ...savedSettings.social });
      setMessage("Settings saved successfully.");
    },

    onError: (saveError) => {
      setMessage(saveError.message || "Could not save settings.");
    },
  });

  function updateField(setter, key, value) {
    setter((current) => ({ ...current, [key]: value }));
    setMessage("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    const email = String(contact.email || "").trim();

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMessage("Enter a valid email address.");
      return;
    }

    saveMutation.mutate({ contact, social });
  }

  if (isLoading) {
    return <p className="p-6 text-sm opacity-65">Loading settings…</p>;
  }

  if (isError) {
    return (
      <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
        Could not load settings: {error?.message}
      </p>
    );
  }

  const theme = settings?.theme || siteSettings.theme;

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-8"
      style={{ color: theme.primary, fontFamily: theme.fontSans }}
    >
      <header>
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: theme.accent }}
        >
          Store configuration
        </p>

        <h1
          className="mt-1 text-2xl font-semibold"
          style={{ fontFamily: theme.fontDisplay }}
        >
          Contact &amp; social links
        </h1>
      </header>

      <section className="rounded-2xl border bg-white p-5 sm:p-6">
        <h2 className="mb-5 text-lg font-semibold">Contact information</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {CONTACT_FIELDS.map(({ key, label }) => (
            <label key={key} className="block">
              <span className="mb-1.5 block text-sm font-medium">{label}</span>
              <input
                type="text"
                inputMode={
                  ["phone", "whatsapp", "vodafoneCash"].includes(key)
                    ? "tel"
                    : "text"
                }
                value={contact[key] || ""}
                onChange={(event) =>
                  updateField(setContact, key, event.target.value)
                }
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2"
                style={{ "--tw-ring-color": theme.accent }}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border bg-white p-5 sm:p-6">
        <h2 className="mb-5 text-lg font-semibold">Social media links</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          {SOCIAL_FIELDS.map(({ key, label }) => (
            <label key={key} className="block">
              <span className="mb-1.5 block text-sm font-medium">{label}</span>
              <input
                type="text"
                value={social[key] || ""}
                onChange={(event) =>
                  updateField(setSocial, key, event.target.value)
                }
                placeholder={`https://${key}.com/...`}
                className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:ring-2"
                style={{ "--tw-ring-color": theme.accent }}
              />
            </label>
          ))}
        </div>
      </section>

      {message && (
        <p
          role="status"
          className={`text-sm ${
            saveMutation.isError || message.startsWith("Enter a valid")
              ? "text-red-600"
              : "text-emerald-700"
          }`}
        >
          {message}
        </p>
      )}

      <button
        type="submit"
        disabled={saveMutation.isPending}
        className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold disabled:opacity-60"
        style={{ backgroundColor: theme.primary, color: theme.secondary }}
      >
        <Save size={17} />
        {saveMutation.isPending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}