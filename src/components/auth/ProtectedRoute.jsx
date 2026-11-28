import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";

import { supabase } from "../../setting/supabase";
import { siteSettings } from "../../setting/siteSetting";

async function fetchAccess() {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) throw profileError;

  return {
    user,
    role: profile?.role || "user",
  };
}

export default function ProtectedRoute({
  children,
  allowedRoles = ["admin"],
}) {
  const theme = siteSettings.theme;
  const location = useLocation();

  const {
    data: access,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["protected-route-access"],
    queryFn: fetchAccess,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (isLoading) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center px-5"
        style={{
          backgroundColor: theme.secondary,
          color: theme.primary,
          fontFamily: theme.fontSans,
        }}
      >
        <p>Checking access...</p>
      </main>
    );
  }

  if (isError) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center px-5"
        style={{
          backgroundColor: theme.secondary,
          color: theme.primary,
          fontFamily: theme.fontSans,
        }}
      >
        <div className="text-center">
          <p className="text-sm text-red-600">
            Could not verify your access.
          </p>
          <p className="mt-2 text-xs text-slate-500">{error.message}</p>
          <Link
            to="/"
            className="mt-5 inline-block text-sm underline"
            style={{ color: theme.accent }}
          >
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  if (!access) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          message: "Please log in to continue.",
        }}
      />
    );
  }

  if (!allowedRoles.includes(access.role)) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center px-5"
        style={{
          backgroundColor: theme.secondary,
          color: theme.primary,
          fontFamily: theme.fontSans,
        }}
      >
        <div className="text-center">
          <h1
            className="text-2xl font-semibold"
            style={{ fontFamily: theme.fontDisplay }}
          >
            Access denied
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            You don’t have permission to view this page.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block text-sm underline"
            style={{ color: theme.accent }}
          >
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  return children || <Outlet />;
}