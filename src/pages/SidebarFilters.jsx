import { useEffect } from "react";
import { Check, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { siteSettings } from "../setting/siteSetting";

const defaultFilters = {
  category: "all",
  collection: "all",
  size: "all",
  onSale: false,
  minPrice: "",
  maxPrice: "",
};

const categories = [
  { value: "all", label: "All categories" },
  { value: "men", label: "Men" },
  { value: "women", label: "Women" },
];

const collections = [
  { value: "all", label: "All collections" },
  { value: "summer", label: "Summer" },
  { value: "winter", label: "Winter" },
];

export default function SidebarFilters({
  filters,
  availableSizes = [],
  isOpen = false,
  onChange,
  onClear,
  onClose,
}) {
  const theme = siteSettings.theme;
  const activeFilters = { ...defaultFilters, ...(filters ?? {}) };
  const sizes = Array.isArray(availableSizes) ? availableSizes : [];

  useEffect(() => {
    if (!isOpen) return;

    function handleEscape(event) {
      if (event.key === "Escape") onClose?.();
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  function updateFilter(key, value) {
    onChange?.({ ...activeFilters, [key]: value });
  }

  function renderOptions(isMobile = false) {
    return (
      <div className="space-y-8">
        <FilterGroup title="Category" theme={theme}>
          <div className="flex flex-wrap gap-2">
            {categories.map((item) => (
              <FilterChip
                key={item.value}
                label={item.label}
                selected={activeFilters.category === item.value}
                onClick={() => updateFilter("category", item.value)}
                theme={theme}
              />
            ))}
          </div>
        </FilterGroup>

        <FilterGroup title="Collection" theme={theme}>
          <div className="flex flex-wrap gap-2">
            {collections.map((item) => (
              <FilterChip
                key={item.value}
                label={item.label}
                selected={activeFilters.collection === item.value}
                onClick={() => updateFilter("collection", item.value)}
                theme={theme}
              />
            ))}
          </div>
        </FilterGroup>

        {sizes.length > 0 && (
          <FilterGroup title="Select size" theme={theme}>
            <div className="grid grid-cols-3 gap-2">
              {sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() =>
                    updateFilter(
                      "size",
                      activeFilters.size === size ? "all" : size,
                    )
                  }
                  aria-pressed={activeFilters.size === size}
                  className="rounded-md border px-2 py-2.5 text-xs font-semibold transition-colors"
                  style={{
                    borderColor:
                      activeFilters.size === size
                        ? theme.accent
                        : `${theme.primary}20`,
                    backgroundColor:
                      activeFilters.size === size
                        ? theme.accent
                        : theme.secondary,
                    color:
                      activeFilters.size === size
                        ? theme.secondary
                        : theme.primary,
                  }}
                >
                  {size}
                </button>
              ))}
            </div>
          </FilterGroup>
        )}

        <FilterGroup title="Price range" theme={theme}>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="mb-1.5 block text-xs text-slate-500">
                Minimum
              </span>
              <input
                type="number"
                min="0"
                value={activeFilters.minPrice}
                onChange={(event) =>
                  updateFilter("minPrice", event.target.value)
                }
                placeholder="0"
                className="w-full border-b border-slate-200 bg-transparent py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ "--accent": theme.accent }}
              />
            </label>

            <label>
              <span className="mb-1.5 block text-xs text-slate-500">
                Maximum
              </span>
              <input
                type="number"
                min="0"
                value={activeFilters.maxPrice}
                onChange={(event) =>
                  updateFilter("maxPrice", event.target.value)
                }
                placeholder="Any"
                className="w-full border-b border-slate-200 bg-transparent py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ "--accent": theme.accent }}
              />
            </label>
          </div>
        </FilterGroup>

        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-slate-200 pt-5">
          <span>
            <span className="block text-sm font-medium">On sale</span>
            <span className="mt-1 block text-xs text-slate-500">
              Show discounted products
            </span>
          </span>

          <input
            type="checkbox"
            checked={Boolean(activeFilters.onSale)}
            onChange={(event) =>
              updateFilter("onSale", event.target.checked)
            }
            className="h-4 w-4"
            style={{ accentColor: theme.accent }}
          />
        </label>

        {isMobile && (
          <button
            type="button"
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-semibold"
            style={{
              backgroundColor: theme.accent,
              color: theme.secondary,
            }}
          >
            <Check size={17} />
            Show products
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className="hidden h-fit w-64 shrink-0 rounded-lg border border-slate-200 bg-white p-5 md:block lg:w-72"
        style={{
          color: theme.primary,
          fontFamily: theme.fontSans,
        }}
      >
        <div className="mb-7 flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={17} style={{ color: theme.accent }} />
            <h2
              className="text-xs font-bold uppercase tracking-[0.18em]"
              style={{ fontFamily: theme.fontDisplay }}
            >
              Filters
            </h2>
          </div>

          <button
            type="button"
            onClick={onClear}
            className="text-xs text-slate-500 hover:underline"
          >
            Clear all
          </button>
        </div>

        {renderOptions()}
      </aside>

      {/* Mobile drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            className="absolute inset-0 h-full w-full bg-black/40"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Product filters"
            className="absolute inset-y-0 right-0 w-[min(88vw,360px)] overflow-y-auto bg-white p-5 shadow-xl"
            style={{
              color: theme.primary,
              fontFamily: theme.fontSans,
            }}
          >
            <div className="mb-6 flex items-center justify-between border-b border-slate-200 pb-4">
              <h2
                className="text-sm font-bold uppercase tracking-wider"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Filters
              </h2>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="grid h-9 w-9 place-items-center rounded-full hover:bg-slate-100"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mb-6 flex justify-end">
              <button
                type="button"
                onClick={onClear}
                className="text-xs text-slate-500 hover:underline"
              >
                Clear all
              </button>
            </div>

            {renderOptions(true)}
          </aside>
        </div>
      )}
    </>
  );
}

function FilterGroup({ title, theme, children }) {
  return (
    <section>
      <h3
        className="mb-4 flex items-center justify-between text-xs font-bold uppercase tracking-[0.16em]"
        style={{
          color: theme.primary,
          fontFamily: theme.fontDisplay,
        }}
      >
        {title}
        <ChevronRight size={14} className="text-slate-300" />
      </h3>

      {children}
    </section>
  );
}

function FilterChip({ label, selected, onClick, theme }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className="rounded-md border px-3 py-2 text-xs transition-colors"
      style={{
        borderColor: selected ? theme.accent : `${theme.primary}20`,
        backgroundColor: selected ? theme.accent : theme.secondary,
        color: selected ? theme.secondary : theme.primary,
      }}
    >
      {label}
    </button>
  );
}