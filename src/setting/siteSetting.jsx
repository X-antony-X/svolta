export const siteSettings = {
  name: "SVOLTA",
  description: "",
  logo: "/assets/images/logo.png",
  favicon: "/favicon.ico",

  theme: {
    primary: "#0A2540",
    secondary: "#F9FAFA",
    accent: "#7B8086",
    fontSans: "'Plus Jakarta Sans', sans-serif",
    fontDisplay: "'Svolta', sans-serif",
  },

  social: {
    facebook: "https://facebook.com",
    instagram: "",
    x: "",
    threads: "",
    tiktok: "",
    youtube: "",
  },

  contact: {
    phone: "+20123456789",
    whatsapp: "01279354981",
    email: "info@svolta.com",
    address: "123 Fashion Street, Cairo, Egypt",
    googleMaps: "https://maps.google.com/...",
    vodafoneCash: "0123456789",
  },
};

export function syncSiteSettings(nextSettings) {
  if (!nextSettings) return;

  Object.assign(siteSettings, {
    name: nextSettings.name ?? siteSettings.name,
    description: nextSettings.description ?? siteSettings.description,
    logo: nextSettings.logo ?? siteSettings.logo,
    favicon: nextSettings.favicon ?? siteSettings.favicon,
  });

  Object.assign(siteSettings.theme, nextSettings.theme || {});
  Object.assign(siteSettings.social, nextSettings.social || {});
  Object.assign(siteSettings.contact, nextSettings.contact || {});
}