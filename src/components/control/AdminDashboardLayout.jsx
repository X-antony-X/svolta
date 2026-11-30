import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  MessageSquareText,
  Package,
  Users,
} from "lucide-react";
import { Settings2 } from "lucide-react";
import { siteSettings } from "../../setting/siteSetting";
import { Images, ClipboardList } from "lucide-react";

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
    label: "Best Sellers",
    description: "Manage best-selling products",
    path: "/dashboard/best-seller-control",
    Icon: Package,
  }
];

export default function AdminDashboardLayout() {
  const theme = siteSettings.theme;

  return (
    <main
      className="min-h-screen px-4 py-8 sm:px-6 lg:px-8"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <div className="mb-2 flex items-center gap-3">
            <span
              className="grid h-11 w-11 place-items-center rounded-xl"
              style={{
                backgroundColor: `${theme.accent}20`,
                color: theme.primary,
              }}
            >
              <LayoutDashboard size={22} />
            </span>

            <div>
              <p
                className="text-xs font-semibold uppercase tracking-[0.2em]"
                style={{ color: theme.accent }}
              >
                {siteSettings.name}
              </p>
              <h1
                className="text-2xl font-semibold sm:text-3xl"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Admin dashboard
              </h1>
            </div>
          </div>

          <p className="text-sm opacity-70">
            Manage products, users, and customer opinions from one place.
          </p>
        </header>

        <nav
          aria-label="Admin pages"
          className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {adminPages.map(({ label, description, path, Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl border p-4 transition ${
                  isActive ? "shadow-sm" : "hover:-translate-y-0.5"
                }`
              }
              style={({ isActive }) => ({
                backgroundColor: isActive ? `${theme.accent}18` : "#FFFFFF",
                borderColor: isActive ? theme.accent : `${theme.primary}20`,
              })}
            >
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-lg"
                style={{
                  backgroundColor: `${theme.accent}20`,
                  color: theme.primary,
                }}
              >
                <Icon size={19} />
              </span>

              <span className="min-w-0">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="mt-1 block text-xs opacity-60">
                  {description}
                </span>
              </span>
            </NavLink>
          ))}
        </nav>

        <section
          className="min-h-[360px] rounded-2xl border bg-white p-4 shadow-sm sm:p-6"
          style={{ borderColor: `${theme.primary}18` }}
        >
          <Outlet />
        </section>
      </div>
    </main>
  );
}