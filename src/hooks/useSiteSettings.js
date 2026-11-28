import { useQuery } from "@tanstack/react-query";
import { supabase } from "../setting/supabase";
import { siteSettings } from "../setting/siteSetting";

export const SITE_SETTINGS_QUERY_KEY = ["site-settings"];

export function mergeSiteSettings(row) {
  return {
    ...siteSettings,
    ...(row || {}),

    theme: {
      ...siteSettings.theme,
      ...(row?.theme || {}),
    },

    contact: {
      ...siteSettings.contact,
      ...(row?.contact || {}),
    },

    social: {
      ...siteSettings.social,
      ...(row?.social || {}),
    },
  };
}

async function fetchSiteSettings() {
  const { data, error } = await supabase
    .from("site_settings")
    .select("id,contact,social,updated_at")
    .eq("id", 1)
    .maybeSingle();

  if (error) throw error;

  return mergeSiteSettings(data);
}

export function useSiteSettings() {
  return useQuery({
    queryKey: SITE_SETTINGS_QUERY_KEY,
    queryFn: fetchSiteSettings,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
}