import {
  AtSign,
  Camera,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Music2,
  Phone,
  Play,
  Share2,
  X,
} from "lucide-react";

import { siteSettings } from "../setting/siteSetting";

const socialOptions = [
  { key: "facebook", label: "Facebook", Icon: Share2 },
  { key: "instagram", label: "Instagram", Icon: Camera },
  { key: "twitter", label: "Twitter", Icon: Share2 },
  { key: "x", label: "X", Icon: X },
  {
    key: "threads",
    settingKey: "threades",
    label: "Threads",
    Icon: AtSign,
  },
  { key: "tiktok", label: "TikTok", Icon: Music2 },
  { key: "youtube", label: "YouTube", Icon: Play },
];

const profileUrls = {
  facebook: "https://www.facebook.com/",
  instagram: "https://www.instagram.com/",
  twitter: "https://x.com/",
  x: "https://x.com/",
  threads: "https://www.threads.net/@",
  tiktok: "https://www.tiktok.com/@",
  youtube: "https://www.youtube.com/@",
};

function normalizeSocialUrl(value, platform) {
  if (typeof value !== "string" || !value.trim()) return "";

  let link = value.trim();

  // يدعم اللينك لو مكتوب بصيغة Markdown.
  const markdownUrl = link.match(/\]\((https?:\/\/[^)]+)\)/i);
  if (markdownUrl) link = markdownUrl[1];

  if (link.startsWith("//")) {
    return `https:${link}`;
  }

  if (/^https?:\/\//i.test(link)) {
    return link;
  }

  // دومين مكتوب من غير https://
  if (/^(www\.)?(facebook|instagram|twitter|x|threads|tiktok|youtube)\.com\//i.test(link)) {
    return `https://${link}`;
  }

  // لو القيمة اسم مستخدم فقط، حوّلها لرابط حساب على المنصة.
  const handle = link.replace(/^@/, "");
  const baseUrl = profileUrls[platform];

  if (baseUrl && handle) {
    return `${baseUrl}${handle}`;
  }

  return "";
}

function normalizeWebUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";

  const url = value.trim();

  if (url.startsWith("//")) return `https:${url}`;
  if (/^https?:\/\//i.test(url)) return url;

  return `https://${url}`;
}

function getEmailAddress(value = "") {
  const email = value.match(/[^\s<>()\]]+@[^\s<>()\]]+\.[^\s<>()\]]+/);
  return email?.[0] ?? "";
}

function getWhatsAppNumber(value = "") {
  const digits = value.replace(/\D/g, "");

  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `2${digits}`;
  if (digits.startsWith("20")) return digits;

  return digits;
}

export default function SvoltaSocietyPage() {
  const { name, theme, social = {}, contact = {} } = siteSettings;

  const socialLinks = socialOptions
    .map(({ key, settingKey, label, Icon }) => {
      const value = social[key] || (settingKey ? social[settingKey] : "");

      return {
        key,
        label,
        Icon,
        url: normalizeSocialUrl(value, key),
      };
    })
    .filter(({ url }) => Boolean(url));

  const emailAddress = getEmailAddress(contact.email || "");
  const phoneNumber = contact.phone?.replace(/[^\d+]/g, "");
  const whatsappNumber = getWhatsAppNumber(contact.whatsapp || "");

  const contactLinks = [
    phoneNumber && {
      key: "phone",
      label: "Call us",
      value: contact.phone,
      href: `tel:${phoneNumber}`,
      Icon: Phone,
    },
    whatsappNumber && {
      key: "whatsapp",
      label: "WhatsApp",
      value: contact.whatsapp,
      href: `https://wa.me/${whatsappNumber}`,
      Icon: MessageCircle,
    },
    emailAddress && {
      key: "email",
      label: "Email",
      value: emailAddress,
      href: `mailto:${emailAddress}`,
      Icon: Mail,
    },
    contact.address && {
      key: "address",
      label: "Visit us",
      value: contact.address,
      href: normalizeWebUrl(
        contact.googleMaps ||
          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
            contact.address,
          )}`,
      ),
      Icon: MapPin,
    },
  ].filter(Boolean);

  return (
    <main
      className="min-h-screen px-4 py-12 sm:px-6 lg:px-10 lg:py-20"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-6xl">
        <section
          className="relative isolate overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-12 sm:py-20"
          style={{ backgroundColor: theme.primary }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-32 -z-10 h-80 w-80 rounded-full opacity-20 blur-3xl"
            style={{ backgroundColor: theme.accent }}
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-40 -left-24 -z-10 h-80 w-80 rounded-full opacity-10 blur-3xl"
            style={{ backgroundColor: theme.accent }}
          />

          <p
            className="text-xs font-semibold uppercase tracking-[0.35em]"
            style={{ color: theme.accent }}
          >
            The world of {name}
          </p>

          <h1
            className="mt-5 text-5xl font-semibold uppercase tracking-[0.12em] text-white sm:text-7xl"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Svolta Society
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-sm leading-7 text-white/70 sm:text-base">
            Discover our world of fragrance, get inspired, and stay connected
            with everything happening at {name}.
          </p>

          {socialLinks.length > 0 && (
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              {socialLinks.map(({ key, label, url, Icon }) => (
                <a
                  key={key}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Visit ${name} on ${label}`}
                  title={label}
                  className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-white transition-all duration-300 hover:-translate-y-1 hover:border-transparent"
                  style={{ "--accent": theme.accent }}
                  onMouseEnter={(event) => {
                    event.currentTarget.style.backgroundColor = theme.accent;
                    event.currentTarget.style.color = theme.primary;
                  }}
                  onMouseLeave={(event) => {
                    event.currentTarget.style.backgroundColor = "transparent";
                    event.currentTarget.style.color = "#ffffff";
                  }}
                >
                  <Icon size={19} strokeWidth={1.8} />
                </a>
              ))}
            </div>
          )}
        </section>

        {socialLinks.length > 0 && (
          <section className="mt-14 sm:mt-20">
            <div className="mb-7 text-center">
              <p
                className="text-xs font-semibold uppercase tracking-[0.25em]"
                style={{ color: theme.accent }}
              >
                Follow along
              </p>
              <h2
                className="mt-2 text-3xl font-semibold"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Find us on social
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {socialLinks.map(({ key, label, url, Icon }) => (
                <a
                  key={key}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${label}`}
                  className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <span className="flex items-center gap-4">
                    <span
                      className="grid h-12 w-12 place-items-center rounded-xl"
                      style={{
                        backgroundColor: `${theme.accent}18`,
                        color: theme.primary,
                      }}
                    >
                      <Icon size={21} strokeWidth={1.8} />
                    </span>

                    <span>
                      <span className="block text-sm font-semibold">
                        {label}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        Follow {name}
                      </span>
                    </span>
                  </span>

                  <ExternalLink
                    size={17}
                    style={{ color: theme.accent }}
                  />
                </a>
              ))}
            </div>
          </section>
        )}

        {contactLinks.length > 0 && (
          <section className="mt-14 sm:mt-20">
            <div className="mb-7 text-center">
              <p
                className="text-xs font-semibold uppercase tracking-[0.25em]"
                style={{ color: theme.accent }}
              >
                Get in touch
              </p>
              <h2
                className="mt-2 text-3xl font-semibold"
                style={{ fontFamily: theme.fontDisplay }}
              >
                We’re here for you
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {contactLinks.map(({ key, label, value, href, Icon }) => (
                <a
                  key={key}
                  href={href}
                  target={
                    key === "address" || key === "whatsapp"
                      ? "_blank"
                      : undefined
                  }
                  rel={
                    key === "address" || key === "whatsapp"
                      ? "noopener noreferrer"
                      : undefined
                  }
                  className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-md"
                >
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl"
                    style={{
                      backgroundColor: `${theme.accent}18`,
                      color: theme.primary,
                    }}
                  >
                    <Icon size={20} strokeWidth={1.8} />
                  </span>

                  <span className="min-w-0">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {label}
                    </span>
                    <span className="mt-1 block break-words text-sm font-medium">
                      {value}
                    </span>
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}