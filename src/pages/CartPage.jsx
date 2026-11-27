import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, Trash2 } from "lucide-react";
import { siteSettings } from "../setting/siteSetting";

const CART_KEY = "svolta-cart";

function readCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  window.dispatchEvent(new Event("svolta-cart-updated"));
}

function formatPrice(value) {
  return `EGP ${Number(value || 0).toLocaleString("en-EG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CartPage() {
  const theme = siteSettings.theme;
  const [cart, setCart] = useState(readCart);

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

  function changeQuantity(index, amount) {
    const updatedCart = cart
      .map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, quantity: Math.max(1, item.quantity + amount) }
          : item,
      );

    setCart(updatedCart);
    saveCart(updatedCart);
  }

  function removeItem(index) {
    const updatedCart = cart.filter((_, itemIndex) => itemIndex !== index);
    setCart(updatedCart);
    saveCart(updatedCart);
  }

  function clearCart() {
    setCart([]);
    saveCart([]);
  }

  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const subtotal = cart.reduce(
    (total, item) => total + Number(item.price || 0) * item.quantity,
    0,
  );

  return (
    <main
      className="min-h-[60vh] px-4 py-10 sm:px-6 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex items-center justify-between">
          <h1
            className="text-3xl font-semibold"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Your bag
          </h1>

          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="text-sm text-slate-500 underline underline-offset-4"
            >
              Clear bag
            </button>
          )}
        </div>

        {cart.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white px-5 py-16 text-center">
            <p className="mb-5 text-slate-600">Your bag is empty.</p>
            <Link
              to="/products"
              className="inline-flex rounded-md px-5 py-3 text-sm font-semibold"
              style={{
                backgroundColor: theme.accent,
                color: theme.secondary,
              }}
            >
              Continue shopping
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
            <section className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white px-4 sm:px-6">
              {cart.map((item, index) => (
                <article
                  key={`${item.productId}-${item.variantId ?? "default"}`}
                  className="flex gap-4 py-5"
                >
                  <div className="h-24 w-20 shrink-0 overflow-hidden rounded bg-slate-50 sm:h-28 sm:w-24">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-xs text-slate-400">
                        SVOLTA
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold">{item.name}</h2>
                      {item.size && (
                        <p className="mt-1 text-sm text-slate-500">
                          Size: {item.size}
                        </p>
                      )}
                      <p className="mt-2 text-sm font-medium">
                        {formatPrice(item.price)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="flex items-center rounded border border-slate-200">
                        <button
                          type="button"
                          onClick={() => changeQuantity(index, -1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="grid h-9 w-9 place-items-center"
                        >
                          <Minus size={14} />
                        </button>

                        <span className="min-w-8 text-center text-sm">
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          onClick={() => changeQuantity(index, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="grid h-9 w-9 place-items-center"
                        >
                          <Plus size={14} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        aria-label={`Remove ${item.name} from bag`}
                        className="grid h-9 w-9 place-items-center text-slate-500 hover:text-red-600"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>

            <aside className="h-fit rounded-lg border border-slate-200 bg-white p-5">
              <h2
                className="mb-5 text-lg font-semibold"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Order summary
              </h2>

              <div className="flex justify-between text-sm text-slate-600">
                <span>Items ({itemCount})</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              <div className="my-5 border-t border-slate-200" />

              <div className="mb-5 flex justify-between font-semibold">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              <p className="mb-5 text-xs text-slate-500">
                Shipping is calculated at checkout.
              </p>

              <Link
                to="/products"
                className="flex w-full items-center justify-center rounded-md border px-4 py-3 text-sm font-semibold transition-colors hover:bg-slate-50"
                style={{ borderColor: theme.primary }}
              >
                Continue shopping
              </Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}