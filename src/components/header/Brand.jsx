import { siteSettings } from "../../setting/siteSetting";
import { Link } from "react-router-dom";

export default function Brand() {
  return (
    <Link
      to="/"
      aria-label={`${siteSettings.name} home`}
      className="whitespace-nowrap text-2xl font-semibold tracking-[0.12em]"
      style={{ fontFamily: siteSettings.theme.fontDisplay }}
    >
      {siteSettings.name}
    </Link>
  );
}