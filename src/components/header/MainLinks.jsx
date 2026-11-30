import { Link } from "react-router-dom";
import ShopButton from "./ShopButton";

export const navLinks = [
  { label: "Shop", path: "/products" },
  { label: "Best Sellers", path: "/best-seller" },
  { label: "Bundles", path: "/bundles" },
  // { label: "Fragrance Quiz", path: "#fragrance-quiz" },
  { label: "Svolta Society", path: "/svolta-society" }
];

export default function MainLinks() {
  return (
    <nav
      aria-label="Main navigation"
      className="order-3 flex w-full items-center gap-7 overflow-x-auto border-t border-slate-200 py-3 sm:order-none sm:w-auto sm:flex-1 sm:border-0 sm:py-0 sm:pl-10"
    >
      {navLinks.map((link) =>
        link.label === "Shop" ? (
          <ShopButton key={link.label} to={link.path} />
        ) : (
          <Link
            key={link.label}
            to={link.path}
            className="whitespace-nowrap text-sm font-medium transition-colors hover:text-[var(--accent)]"
          >
            {link.label}
          </Link>
        ),
      )}
    </nav>
  );
}