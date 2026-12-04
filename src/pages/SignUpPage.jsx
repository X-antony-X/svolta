import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

function convertArabicDigits(value) {
  return String(value).replace(/[٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);

    if (code >= 0x0660 && code <= 0x0669) {
      return String(code - 0x0660);
    }

    return String(code - 0x06f0);
  });
}

export default function SignUpPage() {
  const theme = siteSettings.theme;
  const location = useLocation();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    password: "",
  });

  const [successMessage, setSuccessMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const returnTo = location.state?.from || "/profile";

  const signUpMutation = useMutation({
    mutationFn: async (values) => {
      const { data, error } = await supabase.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: {
          data: {
            name: values.name.trim(),
            full_name: values.name.trim(),
            phone: values.phone,
            address: values.address.trim(),
          },
          emailRedirectTo: "https://svolta.vercel.app/profile",
        },
      });

      if (error) throw error;
      return data;
    },

    onSuccess: (data) => {
      if (data.session) {
        navigate(returnTo, { replace: true });
        return;
      }

      setSuccessMessage(
        "Account created. Check your email to confirm it. The link will take you to your profile.",
      );
    },

    onError: (error) => {
      setFormError(error.message || "Could not create your account.");
    },
  });

  function updateField(event) {
    const { name, value } = event.target;

    if (name === "phone") {
      const digitsOnly = convertArabicDigits(value)
        .replace(/\D/g, "")
        .slice(0, 15);

      setForm((current) => ({ ...current, phone: digitsOnly }));
      setPhoneError("");
      setFormError("");
      return;
    }

    setForm((current) => ({ ...current, [name]: value }));
    setFormError("");
  }

  function handleSubmit(event) {
    event.preventDefault();

    setSuccessMessage("");
    setFormError("");
    setPhoneError("");

    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.phone ||
      !form.address.trim() ||
      !form.password
    ) {
      setFormError("Please complete all fields.");
      return;
    }

    if (!/^\d{10,15}$/.test(form.phone)) {
      setPhoneError("Enter a phone number using 10 to 15 digits.");
      return;
    }

    signUpMutation.mutate(form);
  }

  return (
    <main
      className="grid min-h-[70vh] place-items-center px-4 py-12"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <section className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p
          className="mb-2 text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: theme.accent }}
        >
          {siteSettings.name}
        </p>

        <h1
          className="text-3xl font-semibold"
          style={{ fontFamily: theme.fontDisplay }}
        >
          Create account
        </h1>

        {successMessage && (
          <p
            className="mt-5 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
            role="status"
          >
            {successMessage}
          </p>
        )}

        {(formError || signUpMutation.isError) && (
          <p
            className="mt-5 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {formError || signUpMutation.error.message}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Name</span>
            <input
              name="name"
              type="text"
              autoComplete="name"
              required
              value={form.name}
              onChange={updateField}
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Email</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              value={form.email}
              onChange={updateField}
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              Phone number
            </span>
            <input
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              pattern="[0-9]{10,15}"
              maxLength={15}
              placeholder="Example: 01234567890"
              required
              value={form.phone}
              onChange={updateField}
              aria-invalid={Boolean(phoneError)}
              aria-describedby={phoneError ? "phone-error" : "phone-hint"}
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />

            {phoneError ? (
              <span
                id="phone-error"
                className="mt-1.5 block text-xs text-red-600"
              >
                {phoneError}
              </span>
            ) : (
              <span
                id="phone-hint"
                className="mt-1.5 block text-xs text-slate-500"
              >
                Use 10 to 15 digits. Non-numeric characters are removed.
              </span>
            )}
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Address</span>
            <textarea
              name="address"
              autoComplete="street-address"
              rows={3}
              required
              value={form.address}
              onChange={updateField}
              className="w-full resize-y rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Password</span>
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              required
              value={form.password}
              onChange={updateField}
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <button
            type="submit"
            disabled={signUpMutation.isPending}
            className="w-full rounded-md px-4 py-3 text-sm font-semibold disabled:opacity-60"
            style={{
              backgroundColor: theme.accent,
              color: theme.secondary,
            }}
          >
            {signUpMutation.isPending ? "Creating account..." : "Sign up"}
          </button>
        </form>

        <p className="mt-6 text-sm text-slate-600">
          Already have an account?{" "}
          <Link
            to="/login"
            state={{ from: returnTo }}
            className="font-semibold underline underline-offset-4"
            style={{ color: theme.accent }}
          >
            Log in
          </Link>
        </p>
      </section>
    </main>
  );
}