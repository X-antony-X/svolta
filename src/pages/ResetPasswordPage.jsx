import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../setting/supabase";
import { siteSettings } from "../setting/siteSetting";

const RECOVERY_KEY = "svolta-password-recovery";

export default function ResetPasswordPage() {
  const theme = siteSettings.theme;
  const navigate = useNavigate();

  const [recoveryStatus, setRecoveryStatus] = useState("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        sessionStorage.setItem(RECOVERY_KEY, "true");
        setRecoveryStatus("ready");
      }
    });

    async function checkRecoverySession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, ""),
      );
      const queryParams = new URLSearchParams(window.location.search);

      const recoveryLink =
        hashParams.get("type") === "recovery" ||
        queryParams.get("type") === "recovery" ||
        sessionStorage.getItem(RECOVERY_KEY) === "true";

      if (!error && data.session && recoveryLink) {
        setRecoveryStatus("ready");
      } else {
        setRecoveryStatus("invalid");
      }
    }

    checkRecoverySession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const resetMutation = useMutation({
    mutationFn: async (newPassword) => {
      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;
      return data;
    },

    onSuccess: () => {
      sessionStorage.removeItem(RECOVERY_KEY);
      navigate("/profile", { replace: true });
    },
  });

  function handleSubmit(event) {
    event.preventDefault();
    setFormError("");

    if (password.length < 8) {
      setFormError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setFormError("The passwords do not match.");
      return;
    }

    resetMutation.mutate(password);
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
          Reset password
        </h1>

        {recoveryStatus === "checking" && (
          <p className="mt-5 text-sm opacity-70">
            Verifying your password reset link…
          </p>
        )}

        {recoveryStatus === "invalid" && (
          <div className="mt-5 space-y-4">
            <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              This reset link is invalid or expired. Request a new password
              reset email and open its latest link.
            </p>

            <Link
              to="/login"
              className="inline-block text-sm font-semibold underline"
              style={{ color: theme.accent }}
            >
              Return to log in
            </Link>
          </div>
        )}

        {recoveryStatus === "ready" && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                New password
              </span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
                style={{ "--accent": theme.accent }}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">
                Confirm new password
              </span>
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
                style={{ "--accent": theme.accent }}
              />
            </label>

            {(formError || resetMutation.isError) && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError || resetMutation.error.message}
              </p>
            )}

            <button
              type="submit"
              disabled={resetMutation.isPending}
              className="w-full rounded-md px-4 py-3 text-sm font-semibold disabled:opacity-60"
              style={{
                backgroundColor: theme.accent,
                color: theme.secondary,
              }}
            >
              {resetMutation.isPending
                ? "Updating password…"
                : "Save new password"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}