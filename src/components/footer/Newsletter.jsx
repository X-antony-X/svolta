import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  ArrowUpRight,
} from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";

function getEmailAddress(value = "") {
  return (
    value.match(/mailto:([^)]+)\)?/i)?.[1] ||
    value.match(/[^\s<>()]+@[^\s<>()]+\.[^\s<>()]+/)?.[0] ||
    ""
  );
}

export default function Newsletter() {
  const { name, description, theme, contact, social } = siteSettings;

  const [opinionType, setOpinionType] = useState("website");
  const [opinion, setOpinion] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");

  const emailAddress = getEmailAddress(contact.email || "");
  const phoneNumber = contact.phone?.replace(/[^\d+]/g, "");
  const whatsappNumber = contact.whatsapp?.replace(/\D/g, "");

  const mapUrl =
    contact.googleMaps && !contact.googleMaps.includes("...")
      ? contact.googleMaps
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          contact.address || "",
        )}`;

  const contactLinks = [
    contact.phone && {
      label: "Phone",
      value: contact.phone,
      href: phoneNumber ? `tel:${phoneNumber}` : null,
      Icon: Phone,
    },
    whatsappNumber && {
      label: "WhatsApp",
      value: contact.whatsapp,
      href: `https://wa.me/${whatsappNumber}`,
      external: true,
      Icon: MessageCircle,
    },
    emailAddress && {
      label: "Email",
      value: emailAddress,
      href: `mailto:${emailAddress}`,
      Icon: Mail,
    },
    contact.address && {
      label: "Address",
      value: contact.address,
      href: mapUrl,
      external: true,
      Icon: MapPin,
    },
  ].filter(Boolean);

  const socialLinks = Object.entries(social || {}).filter(([, url]) =>
    Boolean(url),
  );

  const feedbackMutation = useMutation({
    mutationFn: async ({ type, text }) => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { error } = await supabase.from("customer_feedback").insert({
        user_id: session?.user?.id ?? null,
        website_opinion: type === "website" ? text.trim() : null,
        store_opinion: type === "store" ? text.trim() : null,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      setOpinion("");
      setFeedbackMessage("Thank you for sharing your opinion!");
    },
    onError: (error) => {
      setFeedbackMessage(
        error.message || "Could not send your opinion. Please try again.",
      );
    },
  });

  function handleSubmit(event) {
    event.preventDefault();
    setFeedbackMessage("");

    if (opinion.trim().length < 2) {
      setFeedbackMessage("Please write a little more before submitting.");
      return;
    }

    feedbackMutation.mutate({
      type: opinionType,
      text: opinion,
    });
  }

  return (
    <footer
      className="border-t px-5 py-10 sm:px-8 md:py-12"
      style={{
        backgroundColor: theme.primary,
        color: theme.secondary,
        borderColor: `${theme.accent}80`,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Contact details */}
        <div>
          <a
            href="/"
            className="inline-block text-3xl font-semibold tracking-[0.12em]"
            style={{ fontFamily: theme.fontDisplay }}
          >
            {name}
          </a>

          <p className="mt-3 max-w-md text-sm leading-7 opacity-75">
            {description || "Discover your next signature fragrance."}
          </p>

          <h2
            className="mb-5 mt-7 text-sm font-semibold uppercase tracking-[0.16em]"
            style={{ color: theme.accent, fontFamily: theme.fontDisplay }}
          >
            Contact
          </h2>

          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {contactLinks.map(({ label, value, href, external, Icon }) => (
              <li key={label}>
                <a
                  href={href || undefined}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noopener noreferrer" : undefined}
                  className="flex items-start gap-3 opacity-80 transition-opacity hover:opacity-100"
                >
                  <Icon
                    size={18}
                    className="mt-0.5 shrink-0"
                    style={{ color: theme.accent }}
                  />
                  <span className="break-words text-sm leading-6">{value}</span>
                </a>
              </li>
            ))}
          </ul>

          {socialLinks.length > 0 && (
            <div className="mt-7 flex flex-wrap gap-3">
              {socialLinks.map(([platform, url]) => (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm capitalize transition-colors"
                  style={{
                    borderColor: `${theme.accent}80`,
                    color: theme.secondary,
                  }}
                >
                  {platform}
                  <ArrowUpRight size={14} style={{ color: theme.accent }} />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Feedback form */}
        <div className="lg:pt-2">
          <h2
            className="text-xl font-semibold uppercase tracking-[0.12em] sm:text-2xl"
            style={{ color: theme.accent, fontFamily: theme.fontDisplay }}
          >
            Your opinion
          </h2>

          <p className="mt-2 text-sm leading-6 opacity-75">
            Tell us what you think about our website or our store.
          </p>

          <div className="mt-5 flex gap-2">
            {[
              { value: "website", label: "Website" },
              { value: "store", label: "Svolta" },
            ].map((option) => {
              const selected = opinionType === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setOpinionType(option.value);
                    setFeedbackMessage("");
                  }}
                  aria-pressed={selected}
                  className="rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-colors"
                  style={{
                    borderColor: theme.accent,
                    backgroundColor: selected ? theme.accent : "transparent",
                    color: selected ? theme.primary : theme.secondary,
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-3 max-w-lg">
            <label htmlFor="customer-opinion" className="sr-only">
              Your opinion about {opinionType === "website" ? "the website" : "Svolta"}
            </label>

            <textarea
              id="customer-opinion"
              value={opinion}
              onChange={(event) => setOpinion(event.target.value)}
              placeholder={
                opinionType === "website"
                  ? "Share your thoughts about our website..."
                  : "Share your thoughts about Svolta..."
              }
              rows={3}
              maxLength={2000}
              required
              className="w-full resize-y rounded-lg border px-4 py-3 text-sm outline-none transition focus:ring-2"
              style={{
                backgroundColor: theme.secondary,
                color: theme.primary,
                borderColor: `${theme.accent}80`,
                "--tw-ring-color": theme.accent,
              }}
            />

            <div className="mt-2 flex items-center justify-between gap-4">
              <span className="text-xs opacity-60">
                {opinion.length}/2000
              </span>

              <button
                type="submit"
                disabled={feedbackMutation.isPending || !opinion.trim()}
                className="rounded-md px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.primary,
                }}
              >
                {feedbackMutation.isPending ? "Sending..." : "Send opinion"}
              </button>
            </div>
          </form>

          {feedbackMessage && (
            <p
              className="mt-3 text-sm"
              aria-live="polite"
              role={feedbackMutation.isError ? "alert" : "status"}
            >
              {feedbackMessage}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}