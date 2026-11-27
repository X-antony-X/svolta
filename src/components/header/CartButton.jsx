import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { siteSettings } from "../../setting/siteSetting";

const CART_KEY = "svolta-cart";

function readCart() {
  try {
    const cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(cart) ? cart : [];
  } catch {
    return [];
  }
}

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function CartButton() {
  const theme = siteSettings.theme;
  const [isOpen, setIsOpen] = useState(false);
  const [cart, setCart] = useState(readCart);

  const itemCount = cart.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0,
  );

  const subtotal = cart.reduce(
    (total, item) =>
      total + Number(item.price || 0) * Number(item.quantity || 0),
    0,
  );

  useEffect(() => {
    function syncCart() {
      setCart(readCart());
    }

    window.addEventListener("svolta-cart-updated", syncCart);
    window.addEventListener("storage", syncCart);

    return () => {
      window.removeEventListener("svolta-cart-updated", syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;

    function handleKeyDown(event) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function saveCart(updatedCart) {
    setCart(updatedCart);

    try {
      localStorage.setItem(CART_KEY, JSON.stringify(updatedCart));
      window.dispatchEvent(new Event("svolta-cart-updated"));
    } catch (error) {
      console.error("Could not update cart:", error);
    }
  }

  function updateQuantity(item, change) {
    const updatedCart = cart
      .map((cartItem) => {
        const isSameItem =
          cartItem.productId === item.productId &&
          cartItem.variantId === item.variantId;

        if (!isSameItem) return cartItem;

        return {
          ...cartItem,
          quantity: Math.max(1, Number(cartItem.quantity || 1) + change),
        };
      });

    saveCart(updatedCart);
  }

  function removeItem(item) {
    const updatedCart = cart.filter(
      (cartItem) =>
        !(
          cartItem.productId === item.productId &&
          cartItem.variantId === item.variantId
        ),
    );

    saveCart(updatedCart);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setCart(readCart());
          setIsOpen(true);
        }}
        aria-label={`Open shopping bag${itemCount ? `, ${itemCount} items` : ""}`}
        className="relative grid h-10 w-8 place-items-center transition-colors hover:text-[var(--accent)]"
        style={{
          color: theme.primary,
          "--accent": theme.accent,
        }}
      >
        <ShoppingBag
          className="h-5 w-5 sm:h-[23px] sm:w-[23px]"
          strokeWidth={1.8}
        />

        {itemCount > 0 && (
          <span
            className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9px] font-bold"
            style={{
              backgroundColor: theme.accent,
              color: theme.primary,
            }}
          >
            {itemCount}
          </span>
        )}
      </button>

      {isOpen &&
        createPortal(
          <div className="fixed inset-0 z-[10000]">
            <button
              type="button"
              aria-label="Close shopping bag"
              onClick={() => setIsOpen(false)}
              className="absolute inset-0 h-full w-full bg-black/40"
            />

            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Shopping bag"
              className="absolute inset-y-0 right-0 flex w-[min(92vw,440px)] flex-col bg-white shadow-2xl transition-transform"
              style={{
                backgroundColor: theme.secondary,
                color: theme.primary,
                fontFamily: theme.fontSans,
              }}
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2
                    className="text-lg font-semibold"
                    style={{ fontFamily: theme.fontDisplay }}
                  >
                    Your bag
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close shopping bag"
                  className="grid h-10 w-10 place-items-center rounded-full transition-colors hover:bg-slate-100"
                >
                  <X size={21} />
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
                  <ShoppingBag
                    size={34}
                    strokeWidth={1.4}
                    style={{ color: theme.accent }}
                  />
                  <p className="mt-4 font-medium">Your bag is empty</p>
                  <p className="mt-2 text-sm text-slate-500">
                    Add a fragrance and it will appear here.
                  </p>
                  <Link
                    to="/products"
                    onClick={() => setIsOpen(false)}
                    className="mt-6 rounded-md px-5 py-3 text-sm font-semibold"
                    style={{
                      backgroundColor: theme.accent,
                      color: theme.secondary,
                    }}
                  >
                    Explore products
                  </Link>
                </div>
              ) : (
                <>
                  <div className="flex-1 overflow-y-auto px-5">
                    {cart.map((item) => (
                      <article
                        key={`${item.productId}-${item.variantId ?? "default"}`}
                        className="flex gap-4 border-b border-slate-200 py-5"
                      >
                        <div className="h-24 w-20 shrink-0 overflow-hidden rounded bg-white">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="grid h-full place-items-center text-[10px] text-slate-400">
                              SVOLTA
                            </div>
                          )}
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-semibold">
                                {item.name}
                              </h3>
                              {item.size && (
                                <p className="mt-1 text-xs text-slate-500">
                                  Size: {item.size}
                                </p>
                              )}
                              <p className="mt-2 text-sm font-medium">
                                {formatPrice(item.price)}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeItem(item)}
                              aria-label={`Remove ${item.name}`}
                              className="shrink-0 p-1 text-slate-400 transition-colors hover:text-red-600"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>

                          <div className="flex w-fit items-center rounded border border-slate-200">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item, -1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="grid h-8 w-8 place-items-center"
                            >
                              <Minus size={13} />
                            </button>

                            <span className="min-w-8 text-center text-xs">
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              onClick={() => updateQuantity(item, 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="grid h-8 w-8 place-items-center"
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>

                  <div className="border-t border-slate-200 px-5 py-5">
                    <div className="mb-4 flex items-center justify-between text-sm font-semibold">
                      <span>Subtotal</span>
                      <span>{formatPrice(subtotal)}</span>
                    </div>

                    <Link
                    to="/checkout"
                    className="mt-3 flex w-full items-center justify-center rounded-md px-4 py-3 text-sm font-semibold"
                    style={{
                        backgroundColor: theme.accent,
                        color: theme.secondary,
                    }}
                    >
                    Proceed to checkout
                    </Link>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="mt-3 w-full py-2 text-sm text-slate-500 underline underline-offset-4"
                    >
                      Continue shopping
                    </button>
                  </div>
                </>
              )}
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}