import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

export default function LoginPage() {
  const theme = siteSettings.theme;
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRecovery, setIsRecovery] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState(
    location.state?.message || "",
  );

  const returnTo = location.state?.from || "/";

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsRecovery(true);
        setErrorMessage("");
        setSuccessMessage("Enter your new password.");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    if (isRecovery) {
      const { error } = await supabase.auth.updateUser({ password });

      setLoading(false);

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setPassword("");
      setIsRecovery(false);
      setSuccessMessage("Your password was updated successfully.");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    navigate(returnTo, { replace: true });
  }

  async function handleForgotPassword() {
    setErrorMessage("");
    setSuccessMessage("");

    if (!email.trim()) {
      setErrorMessage("Enter your email address first.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/login`,
      },
    );

    setLoading(false);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setSuccessMessage("Password reset instructions were sent to your email.");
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
          {isRecovery ? "Reset password" : "Log in"}
        </h1>

        {!isRecovery && (
          <p className="mt-2 text-sm text-slate-500">
            Log in to continue with your order.
          </p>
        )}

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

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {!isRecovery && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
                style={{ "--accent": theme.accent }}
              />
            </label>
          )}

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">
              {isRecovery ? "New password" : "Password"}
            </span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={isRecovery ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
              style={{ "--accent": theme.accent }}
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md px-4 py-3 text-sm font-semibold disabled:opacity-60"
            style={{
              backgroundColor: theme.accent,
              color: theme.secondary,
            }}
          >
            {loading
              ? "Please wait..."
              : isRecovery
                ? "Update password"
                : "Log in"}
          </button>
        </form>

        {!isRecovery && (
          <>
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={loading}
              className="mt-4 text-sm underline underline-offset-4 disabled:opacity-60"
              style={{ color: theme.primary }}
            >
              Forgot password?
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
          </>
        )}
      </section>
    </main>
  );
}