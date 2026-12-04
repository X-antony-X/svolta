import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  ClipboardList,
  Images,
  LayoutDashboard,
  Layers3,
  Menu,
  MessageSquareText,
  Package,
  Settings2,
  Star,
  Users,
  X,
  Ticket,
  Truck,
} from "lucide-react";

import { siteSettings } from "../../setting/siteSetting";

const adminPages = [
  {
    label: "Products",
    description: "Add, edit, and remove products",
    path: "/dashboard/products",
    Icon: Package,
  },
  {
    label: "Users",
    description: "View users and manage roles",
    path: "/dashboard/users",
    Icon: Users,
  },
  {
    label: "Customer opinions",
    description: "Read website and store feedback",
    path: "/dashboard/feedback",
    Icon: MessageSquareText,
  },
  {
    label: "Hero slides",
    description: "Manage homepage slides",
    path: "/dashboard/hero",
    Icon: Images,
  },
  {
    label: "Orders",
    description: "Review orders and update their status",
    path: "/dashboard/orders",
    Icon: ClipboardList,
  },
  {
    label: "Contact & social",
    description: "Edit store contact details and social links",
    path: "/dashboard/contact-social",
    Icon: Settings2,
  },
  {
    label: "Manage bundles",
    description: "Create and manage product bundles",
    path: "/dashboard/bundle-control",
    Icon: Layers3,
  },
  {
    label: "Best sellers",
    description: "Manage best-selling products",
    path: "/dashboard/best-seller-control",
    Icon: Star,
  },
  {
    label: "Promo codes",
    description: "Create and manage one-use discounts",
    path: "/dashboard/promo-codes",
    Icon: Ticket,
  },
  {
    label: "Delivery fees",
    description: "Set delivery costs by governorate",
    path: "/dashboard/delivery-fees",
    Icon: Truck,
  },
];

export default function AdminDashboardLayout() {
  const theme = siteSettings.theme;
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const currentPage =
    adminPages.find(
      ({ path }) =>
        location.pathname === path ||
        location.pathname.startsWith(`${path}/`),
    )?.label || "Admin pages";

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  function closeMenu() {
    setIsMenuOpen(false);
  }

  return (
    <main
      className="min-h-screen overflow-x-clip px-3 py-4 sm:px-6 sm:py-6 lg:px-8"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <div
          className="sticky top-0 z-50 -mx-3 mb-6 border-b px-3 py-2 shadow-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
          style={{
            backgroundColor: theme.secondary,
            borderColor: `${theme.primary}20`,
          }}
        >
          <div className="relative mx-auto max-w-7xl">
            <div className="flex min-h-11 items-center gap-3">
              <button
                type="button"
                onClick={() => setIsMenuOpen((open) => !open)}
                aria-label={isMenuOpen ? "Close admin menu" : "Open admin menu"}
                aria-expanded={isMenuOpen}
                aria-controls="admin-pages-menu"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border transition-colors"
                style={{
                  borderColor: `${theme.primary}25`,
                  backgroundColor: isMenuOpen ? `${theme.accent}20` : "#FFFFFF",
                  color: theme.primary,
                }}
              >
                {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>

              <div className="min-w-0">
                <p
                  className="text-[9px] font-semibold uppercase tracking-[0.18em]"
                  style={{ color: theme.accent }}
                >
                  Admin dashboard
                </p>
                <p className="truncate text-sm font-semibold">{currentPage}</p>
              </div>

              <span
                className="ml-auto hidden text-xs font-medium opacity-60 sm:block"
                style={{ fontFamily: theme.fontDisplay }}
              >
                {siteSettings.name}
              </span>
            </div>

            {isMenuOpen && (
              <nav
                id="admin-pages-menu"
                aria-label="Admin pages"
                className="absolute left-0 right-0 top-full mt-2 grid max-h-[70vh] grid-cols-1 gap-2 overflow-y-auto rounded-xl border p-2 shadow-xl sm:grid-cols-2 sm:p-3 lg:grid-cols-3"
                style={{
                  backgroundColor: theme.secondary,
                  borderColor: `${theme.primary}20`,
                }}
              >
                {adminPages.map(({ label, description, path, Icon }) => (
                  <NavLink
                    key={path}
                    to={path}
                    onClick={closeMenu}
                    className={({ isActive }) =>
                      `flex min-w-0 items-center gap-3 rounded-lg border p-3 transition-colors ${
                        isActive ? "shadow-sm" : "hover:bg-slate-50"
                      }`
                    }
                    style={({ isActive }) => ({
                      backgroundColor: isActive
                        ? `${theme.accent}18`
                        : "#FFFFFF",
                      borderColor: isActive
                        ? theme.accent
                        : `${theme.primary}15`,
                    })}
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-lg"
                          style={{
                            backgroundColor: isActive
                              ? `${theme.accent}30`
                              : `${theme.accent}18`,
                            color: theme.primary,
                          }}
                        >
                          <Icon size={19} strokeWidth={1.8} />
                        </span>

                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">
                            {label}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-4 opacity-60">
                            {description}
                          </span>
                        </span>
                      </>
                    )}
                  </NavLink>
                ))}
              </nav>
            )}
          </div>
        </div>

        <header className="mb-6 sm:mb-8">
          <div className="flex items-center gap-3">
            <span
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl sm:h-12 sm:w-12"
              style={{
                backgroundColor: `${theme.accent}20`,
                color: theme.primary,
              }}
            >
              <LayoutDashboard size={21} />
            </span>

            <div className="min-w-0">
              <p
                className="text-[10px] font-semibold uppercase tracking-[0.18em] sm:text-xs"
                style={{ color: theme.accent }}
              >
                {siteSettings.name}
              </p>

              <h1
                className="text-xl font-semibold sm:text-3xl"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Admin dashboard
              </h1>
            </div>
          </div>

          <p className="mt-3 max-w-2xl text-xs leading-5 opacity-70 sm:text-sm sm:leading-6">
            Manage products, users, and customer opinions from one place.
          </p>
        </header>

        <section
          className="min-h-[320px] min-w-0 rounded-xl border bg-white p-3 shadow-sm sm:min-h-[380px] sm:rounded-2xl sm:p-5 md:p-6"
          style={{ borderColor: `${theme.primary}18` }}
        >
          <Outlet />
        </section>
      </div>
    </main>
  );
}