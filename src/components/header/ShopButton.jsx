import { Link } from "react-router-dom";
import { siteSettings } from "../../setting/siteSetting";

export default function ShopButton({
  to,
  path,
  href,
  onClick,
  className = "",
}) {
  const theme = siteSettings.theme;
  const destination = to ?? path ?? href ?? "/products";

  return (
    <Link
      to={destination}
      onClick={onClick}
      className={`group relative inline-flex cursor-pointer items-center justify-center overflow-hidden rounded-lg border px-5 py-2.5 text-center text-xs uppercase transition-transform duration-300 ease-in-out active:scale-[0.98] focus:outline focus:outline-2 focus:outline-offset-4 ${className}`}
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        borderColor: theme.accent,
        fontFamily: theme.fontDisplay,
        "--accent": theme.accent,
      }}
    >
      <span className="relative z-20">Shop</span>

      <span
        aria-hidden="true"
        className="absolute left-[-75%] top-0 z-10 h-full w-1/2 rotate-12 bg-white/40 blur-lg transition-all duration-1000 ease-in-out group-hover:left-[125%] group-active:left-[125%]"
      />

      <span
        aria-hidden="true"
        className="absolute left-0 top-0 block h-[20%] w-1/2 rounded-tl-lg border-l-2 border-t-2 transition-all duration-300"
        style={{ borderColor: theme.accent }}
      />

      <span
        aria-hidden="true"
        className="absolute right-0 top-0 block h-[60%] w-1/2 rounded-tr-lg border-r-2 border-t-2 transition-all duration-300 group-hover:h-[90%] group-active:h-[90%]"
        style={{ borderColor: theme.accent }}
      />

      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 block h-[60%] w-1/2 rounded-bl-lg border-b-2 border-l-2 transition-all duration-300 group-hover:h-[90%] group-active:h-[90%]"
        style={{ borderColor: theme.accent }}
      />

      <span
        aria-hidden="true"
        className="absolute bottom-0 right-0 block h-[20%] w-1/2 rounded-br-lg border-b-2 border-r-2 transition-all duration-300"
        style={{ borderColor: theme.accent }}
      />
    </Link>
  );
}