import { Fragment, useEffect, useState } from "react";
import { useSiteSettings } from "./useSiteSettings";
import { syncSiteSettings } from "../setting/siteSetting";

export default function SiteSettingsSync({ children }) {
  const { data: settings } = useSiteSettings();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!settings) return;

    syncSiteSettings(settings);
    setRevision((current) => current + 1);
  }, [settings]);

  return <Fragment key={revision}>{children}</Fragment>;
}