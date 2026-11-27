import { Link, useLocation } from "react-router-dom";
import { CircleCheck } from "lucide-react";
import { siteSettings } from "../setting/siteSetting";

export default function OrderSuccessPage() {
  const theme = siteSettings.theme;
  const location = useLocation();

  const paymentMethod = location.state?.paymentMethod;
  const isVodafoneCash = paymentMethod === "vodafone_cash";

  return (
    <main
      className="grid min-h-[70vh] place-items-center px-4 py-12"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <CircleCheck
          size={72}
          strokeWidth={1.5}
          className="mx-auto"
          style={{ color: theme.accent }}
        />

        <h1
          className="mt-6 text-3xl font-semibold"
          style={{ fontFamily: theme.fontDisplay }}
        >
          {isVodafoneCash ? "Order received!" : "Order placed successfully!"}
        </h1>

        <p className="mx-auto mt-4 max-w-sm text-sm leading-6 text-slate-500">
          {isVodafoneCash
            ? "We received your order and transfer details. Our team will review the payment and contact you soon."
            : "Your order has been submitted successfully. We’ll contact you to confirm delivery details."}
        </p>

        {location.state?.orderId && (
          <p className="mt-4 text-xs text-slate-400">
            Order reference: {location.state.orderId}
          </p>
        )}

        <Link
          to="/products"
          className="mt-7 inline-flex rounded-md px-5 py-3 text-sm font-semibold"
          style={{
            backgroundColor: theme.accent,
            color: theme.secondary,
          }}
        >
          Continue shopping
        </Link>
      </section>
    </main>
  );
}