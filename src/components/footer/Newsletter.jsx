import { useState } from "react";
import {
  Phone,
  MessageCircle,
  Mail,
  MapPin,
  ArrowUpRight,
} from "lucide-react";
import { siteSettings } from "../../setting/siteSetting";

function getEmailAddress(value = "") {
  return (
    value.match(/mailto:([^)\]]+)/i)?.[1] ||
    value.match(/[^\s<>()]+@[^\s<>()]+\.[^\s<>()]+/)?.[0] ||
    ""
  );
}

export default function Newsletter({ onSubscribe }) {
  const { name, description, theme, contact, social } = siteSettings;

  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const emailAddress = getEmailAddress(contact.email);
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

  const socialLinks = Object.entries(social || {}).filter(([, url]) => url);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    if (!email.trim() || !onSubscribe) return;

    try {
      setIsSubmitting(true);
      await onSubscribe(email.trim());
      setEmail("");
      setMessage("Thanks for subscribing!");
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <footer
      className="border-t px-5 py-12 sm:px-8 md:py-16"
      style={{
        backgroundColor: theme.primary,
        color: theme.secondary,
        borderColor: `${theme.accent}80`,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 lg:grid-cols-2 lg:gap-20">
        {/* بيانات التواصل على اليسار */}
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
            className="mb-5 mt-8 text-sm font-semibold uppercase tracking-[0.16em]"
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
                  rel={external ? "noreferrer" : undefined}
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
            <div className="mt-8 flex flex-wrap gap-3">
              {socialLinks.map(([platform, url]) => (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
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

        {/* إدخال البريد على اليمين */}
        <div className="flex flex-col items-center text-center lg:items-start lg:pt-2 lg:text-left">
          <h2
            className="mb-3 text-xl font-semibold uppercase tracking-[0.12em] sm:text-2xl"
            style={{ color: theme.accent, fontFamily: theme.fontDisplay }}
          >
            Newsletter sign up
          </h2>

          <p className="mb-6 max-w-md text-sm leading-6 opacity-75">
            Sign up for exclusive updates, new arrivals, and special offers.
          </p>

          <form
            onSubmit={handleSubmit}
            className="flex w-full max-w-lg flex-col overflow-hidden rounded-lg sm:flex-row"
          >
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address"
              autoComplete="email"
              required
              className="min-w-0 flex-1 px-5 py-4 text-sm outline-none placeholder:text-slate-400 focus:ring-2"
              style={{
                backgroundColor: theme.secondary,
                color: theme.primary,
                "--tw-ring-color": theme.accent,
              }}
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-7 py-4 text-sm font-semibold uppercase tracking-wider transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-60"
              style={{
                backgroundColor: theme.accent,
                color: theme.primary,
              }}
            >
              {isSubmitting ? "Submitting..." : "Submit"}
            </button>
          </form>

          {message && (
            <p className="mt-4 text-sm" aria-live="polite">
              {message}
            </p>
          )}
        </div>
      </div>

    </footer>
  );
}