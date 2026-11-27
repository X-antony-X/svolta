import { useState } from "react";
import { Menu, X, UserRound } from "lucide-react";
import { siteSettings } from "../../setting/siteSetting";
import { navLinks } from "./MainLinks";
import ShopButton from "./ShopButton";

export default function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const theme = siteSettings.theme;

  function closeMenu() {
    setIsOpen(false);
  }

  return (
    <div className="relative sm:hidden">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close menu" : "Open menu"}
        aria-expanded={isOpen}
        aria-controls="mobile-menu"
        className="grid h-9 w-9 place-items-center"
      >
        {isOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {isOpen && (
        <nav
          id="mobile-menu"
          aria-label="Mobile navigation"
          className="absolute right-0 top-full z-50 mt-3 flex w-56 flex-col items-center gap-1 rounded-lg border border-slate-200 p-2 shadow-lg"
          style={{
            backgroundColor: theme.secondary,
            color: theme.primary,
            fontFamily: theme.fontSans,
          }}
        >
          {navLinks.map((link) =>
            link.label === "Shop" ? (
              <ShopButton
                key={link.label}
                href={link.href}
                onClick={closeMenu}
                className="my-1"
              />
            ) : (
              <a
                key={link.label}
                href={link.href}
                onClick={closeMenu}
                className="rounded-md px-3 py-3 text-center text-sm font-medium hover:bg-slate-100"
              >
                {link.label}
              </a>
            ),
          )}

          <a
            href="#login"
            onClick={closeMenu}
            className="flex items-center justify-center gap-3 rounded-md px-3 py-3 text-center text-sm font-medium hover:bg-slate-100"
          >
            <UserRound size={19} strokeWidth={1.8} />
            <span>Log in</span>
          </a>
        </nav>
      )}
    </div>
  );
}