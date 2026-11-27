import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ProductCard from "../components/shop/ProductsCard";
import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

const CART_KEY = "svolta-cart";

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(value) ? value : [];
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

export default function CheckoutPage() {
  const theme = siteSettings.theme;
  const navigate = useNavigate();
  const [cart, setCart] = useState(readCart);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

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

  const checkoutProducts = useMemo(
    () =>
      cart.map((item) => ({
        id: item.productId,
        name: item.name,
        price: item.price,
        images: item.image ? [item.image] : [],
        product_variants: item.size
          ? [
              {
                id: item.variantId,
                size: item.size,
                price: item.price,
                quantity: 1,
              },
            ]
          : [],
        cartQuantity: item.quantity,
        cartVariantId: item.variantId,
      })),
    [cart],
  );

  const itemCount = cart.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0,
  );

  const subtotal = cart.reduce(
    (total, item) =>
      total + Number(item.price || 0) * Number(item.quantity || 0),
    0,
  );

  async function handleProceedToPayment() {
    setCheckoutError("");
    setCheckingAuth(true);

    const { data, error } = await supabase.auth.getSession();

    setCheckingAuth(false);

    if (error) {
      setCheckoutError(error.message);
      return;
    }

    if (!data.session) {
      navigate("/login", {
        state: {
          from: "/checkout",
          message: "Please log in to continue.",
        },
      });
      return;
    }

    // غيّر المسار ده لما تجهز صفحة الدفع.
    navigate("/payment");
  }

  return (
    <main
      className="min-h-screen px-4 py-10 sm:px-6 lg:px-10"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto max-w-screen-2xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1
              className="text-3xl font-semibold"
              style={{ fontFamily: theme.fontDisplay }}
            >
              Checkout
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Review the products in your bag.
            </p>
          </div>

          <Link
            to="/cart"
            className="text-sm underline underline-offset-4"
            style={{ color: theme.accent }}
          >
            Edit bag
          </Link>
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
              Explore products
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section>
              <h2 className="mb-5 text-sm font-semibold">
                Your products ({itemCount})
              </h2>

              <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
                {checkoutProducts.map((product, index) => (
                  <div key={`${product.id}-${product.cartVariantId ?? index}`}>
                    <ProductCard
                      product={product}
                      currency="EGP"
                      showActions={false}
                    />

                    <div className="mx-auto mt-3 flex max-w-[230px] justify-between text-xs text-slate-500">
                      <span>
                        Qty: {product.cartQuantity}
                        {product.product_variants[0]?.size
                          ? ` · ${product.product_variants[0].size}`
                          : ""}
                      </span>

                      <span>
                        {formatPrice(
                          Number(product.price || 0) * product.cartQuantity,
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <aside className="h-fit rounded-lg border border-slate-200 bg-white p-5 lg:sticky lg:top-6">
              <h2
                className="mb-5 text-lg font-semibold"
                style={{ fontFamily: theme.fontDisplay }}
              >
                Order summary
              </h2>

              <div className="flex justify-between text-sm text-slate-600">
                <span>Products</span>
                <span>{itemCount}</span>
              </div>

              <div className="my-4 border-t border-slate-200" />

              <div className="flex justify-between font-semibold">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              <p className="mt-4 text-xs leading-5 text-slate-500">
                Shipping cost will be confirmed with your order.
              </p>

              {checkoutError && (
                <p className="mt-4 text-sm text-red-600" role="alert">
                  {checkoutError}
                </p>
              )}

              <Link
                to="/payment"
                type="button"
                onClick={handleProceedToPayment}
                disabled={checkingAuth}
                className="cursor-pointer mt-5 flex w-full items-center justify-center rounded-md px-4 py-3 text-sm font-semibold disabled:opacity-60"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.secondary,
                }}
              >
                {checkingAuth
                  ? "Checking..."
                  : "AGREE & PROCEED TO PAYMENT"}
              </Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}