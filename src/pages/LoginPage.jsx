import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

export default function LoginPage() {
  const theme = siteSettings.theme;
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState(
    location.state?.message || "",
  );

  const returnTo = location.state?.from || "/";

  const loginMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;
      return data;
    },

    onSuccess: () => {
      navigate(returnTo, { replace: true });
    },

    onError: (error) => {
      setErrorMessage(error.message || "Could not log in.");
    },
  });

  const forgotPasswordMutation = useMutation({
    mutationFn: async (emailAddress) => {
      const { error } = await supabase.auth.resetPasswordForEmail(
        emailAddress,
        {
          redirectTo: `${window.location.origin}/reset-password`,
        },
      );

      if (error) throw error;
    },

    onSuccess: () => {
      setErrorMessage("");
      setSuccessMessage("Password reset instructions were sent to your email.");
    },

    onError: (error) => {
      setSuccessMessage("");
      setErrorMessage(error.message || "Could not send the reset email.");
    },
  });

  function handleLogin(event) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    loginMutation.mutate();
  }

  function handleForgotPassword() {
    setErrorMessage("");
    setSuccessMessage("");

    if (!email.trim()) {
      setErrorMessage("Enter your email address first.");
      return;
    }

    forgotPasswordMutation.mutate(email.trim());
  }

  const isLoading =
    loginMutation.isPending || forgotPasswordMutation.isPending;

  return (
    <main
      className="grid min-h-[70vh] place-items-center px-4 py-12"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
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
          Log in
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Log in to continue with your order.
        </p>

        {successMessage && (
          <p
            className="mt-5 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
            role="status"
          >
            {successMessage}
          </p>
        )}

        {errorMessage && (
          <p
            className="mt-5 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {errorMessage}
          </p>
        )}

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-md px-4 py-3 text-sm font-semibold disabled:opacity-60"
            style={{
              backgroundColor: theme.accent,
              color: theme.secondary,
            }}
          >
            {loginMutation.isPending ? "Logging in..." : "Log in"}
          </button>
        </form>

        <button
          type="button"
          onClick={handleForgotPassword}
          disabled={isLoading}
          className="mt-4 text-sm underline underline-offset-4 disabled:opacity-60"
          style={{ color: theme.primary }}
        >
          {forgotPasswordMutation.isPending
            ? "Sending email..."
            : "Forgot password?"}
        </button>

        <p className="mt-6 text-sm text-slate-600">
          Don&apos;t have an account?{" "}
          <Link
            to="/signup"
            state={{ from: returnTo }}
            className="font-semibold underline underline-offset-4"
            style={{ color: theme.accent }}
          >
            Sign up
          </Link>
        </p>
      </section>
    </main>
  );
}