import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Menu, X, UserRound } from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";
import { supabase } from "../../setting/supabase";
import { navLinks } from "./MainLinks";
import ShopButton from "./ShopButton";

const CURRENT_USER_QUERY_KEY = ["current-user"];

async function fetchCurrentUser() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) throw error;

  return session?.user ?? null;
}

export default function MobileMenu() {
  const theme = siteSettings.theme;
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);

  const { data: user } = useQuery({
    queryKey: CURRENT_USER_QUERY_KEY,
    queryFn: fetchCurrentUser,
    staleTime: Infinity,
    retry: false,
  });

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      queryClient.setQueryData(
        CURRENT_USER_QUERY_KEY,
        session?.user ?? null,
      );
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  function closeMenu() {
    setIsOpen(false);
  }

  function getLinkPath(link) {
    if (link.label === "Shop") return "/products";
    if (link.label === "Svolta Society") return "/svolta-society";
    if (link.label === "Fragrance Quiz") return "/#fragrance-quiz";

    return link.path || "/";
  }

  return (
    <div className="relative block shrink-0 sm:hidden">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close menu" : "Open menu"}
        aria-expanded={isOpen}
        aria-controls="mobile-menu"
        className="grid h-9 w-9 shrink-0 place-items-center"
      >
        {isOpen ? <X size={21} /> : <Menu size={21} />}
      </button>

      {isOpen && (
        <nav
          id="mobile-menu"
          aria-label="Mobile navigation"
          className="fixed left-2 right-2 top-[calc(4.5rem+env(safe-area-inset-top))] z-[100] mx-auto flex max-h-[calc(100dvh-5.5rem)] w-auto max-w-md flex-col items-center gap-1 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 p-3 shadow-xl"
          style={{
            backgroundColor: theme.secondary,
            color: theme.primary,
            fontFamily: theme.fontSans,
          }}
        >
          {navLinks.map((link) =>
            link.label === "Shop" ? (
              <div key={link.label} className="flex w-full justify-center">
                <ShopButton
                  path="/products"
                  onClick={closeMenu}
                  className="my-1 max-w-full"
                />
              </div>
            ) : (
              <Link
                key={link.label}
                to={getLinkPath(link)}
                onClick={closeMenu}
                className="w-full rounded-md px-3 py-3 text-center text-sm font-medium transition-colors hover:bg-slate-100"
              >
                {link.label}
              </Link>
            ),
          )}

          <Link
            to={user ? "/profile" : "/login"}
            onClick={closeMenu}
            aria-label={user ? "Profile" : "Log in"}
            className="flex w-full items-center justify-center gap-3 rounded-md px-3 py-3 text-center text-sm font-medium transition-colors hover:bg-slate-100"
          >
            <UserRound size={18} strokeWidth={1.8} />
            <span>{user ? "Profile" : "Log in"}</span>
          </Link>
        </nav>
      )}
    </div>
  );
}