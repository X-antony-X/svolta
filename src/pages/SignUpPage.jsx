import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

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
            phone: values.phone.trim(),
            address: values.address.trim(),
          },
          emailRedirectTo: `${window.location.origin}/profile`,
        },
      });

      if (error) throw error;
      return data;
    },

    onSuccess: (data) => {
      if (data.session) {
        navigate(returnTo, { replace: true });
      } else {
        signUpMutation.reset();
        setSuccessMessage(
          "Account created. Check your email to confirm it. The link will take you to your profile.",
        );
      }
    },
  });

  const [successMessage, setSuccessMessage] = useState("");

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setSuccessMessage("");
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
          <p className="mt-5 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {successMessage}
          </p>
        )}

        {signUpMutation.isError && (
          <p className="mt-5 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {signUpMutation.error.message}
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
              autoComplete="tel"
              required
              value={form.phone}
              onChange={updateField}
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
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