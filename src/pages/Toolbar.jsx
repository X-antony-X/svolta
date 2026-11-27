import {
  ChevronDown,
  Grid2X2,
  Grid3X3,
  LayoutGrid,
  Layers,
  SlidersHorizontal,
  SortAsc,
} from "lucide-react";
import { siteSettings } from "../setting/siteSetting";

const views = [
  { id: "grid-2", icon: LayoutGrid, label: "Two columns" },
  { id: "grid-3", icon: Grid2X2, label: "Three columns" },
  { id: "grid-4", icon: Grid3X3, label: "Four columns" },
];

export default function Toolbar({
  viewMode = "grid-3",
  setViewMode,
  itemsPerPage = 15,
  setItemsPerPage,
  sortBy = "newest",
  setSortBy,
  resultCount = 0,
  onOpenFilters,
}) {
  const theme = siteSettings.theme;

  return (
    <div
      className="mb-6 w-full overflow-hidden rounded-xl border bg-white shadow-sm"
      style={{
        borderColor: `${theme.primary}20`,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="flex flex-col divide-y lg:flex-row lg:items-center lg:divide-x lg:divide-y-0">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <Layers size={15} style={{ color: theme.accent }} />
            <span className="whitespace-nowrap text-[10px] font-bold uppercase tracking-widest opacity-60">
              View mode
            </span>
          </div>

          <div
            className="flex items-center gap-1 rounded-lg border bg-slate-50 p-1"
            style={{ borderColor: `${theme.primary}18` }}
          >
            {views.map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode?.(id)}
                aria-label={label}
                aria-pressed={viewMode === id}
                title={label}
                className="flex h-8 w-8 items-center justify-center rounded-md transition-colors"
                style={{
                  backgroundColor:
                    viewMode === id ? theme.accent : "transparent",
                  color: viewMode === id ? theme.secondary : theme.primary,
                }}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-2 divide-x lg:flex">
          <div className="flex items-center justify-between gap-2 px-4 py-3 lg:flex-1">
            <span className="text-[10px] font-semibold uppercase tracking-wide opacity-60">
              {resultCount} products
            </span>

            <button
              type="button"
              onClick={onOpenFilters}
              className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider md:hidden"
            >
              <SlidersHorizontal size={14} />
              Filters
            </button>
          </div>

          <label className="relative flex min-w-0 items-center px-3 py-3 sm:px-5 lg:w-44 lg:flex-none">
            <span className="sr-only">Products per page</span>
            <select
              value={itemsPerPage}
              onChange={(event) =>
                setItemsPerPage?.(Number(event.target.value))
              }
              className="w-full appearance-none bg-transparent pr-6 text-[10px] font-bold uppercase tracking-wide outline-none"
            >
              <option value={15}>Show 15</option>
              <option value={30}>Show 30</option>
              <option value={50}>Show 50</option>
            </select>
            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-3 opacity-50 sm:right-4"
            />
          </label>

          <label className="relative col-span-2 flex min-w-0 items-center gap-2 border-t px-3 py-3 sm:col-span-1 sm:border-t-0 sm:px-5 lg:w-56 lg:flex-none">
            <SortAsc
              size={15}
              className="hidden shrink-0 opacity-50 sm:block"
            />
            <span className="sr-only">Sort products</span>
            <select
              value={sortBy}
              onChange={(event) => setSortBy?.(event.target.value)}
              className="w-full appearance-none bg-transparent pr-6 text-[10px] font-bold uppercase tracking-wide outline-none"
            >
              <option value="newest">Newest arrivals</option>
              <option value="price-low-high">Price: low to high</option>
              <option value="price-high-low">Price: high to low</option>
            </select>
            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-3 opacity-50 sm:right-4"
            />
          </label>
        </div>
      </div>
    </div>
  );
}