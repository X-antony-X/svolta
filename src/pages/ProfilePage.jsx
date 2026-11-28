import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";

import { siteSettings } from "../setting/siteSetting";
import { supabase } from "../setting/supabase";

async function fetchProfile() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, address, role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw error;

  const metadata = user.user_metadata || {};

  return {
    id: user.id,
    name: profile?.full_name ?? metadata.full_name ?? metadata.name ?? "",
    email: profile?.email ?? user.email ?? "",
    phone: profile?.phone ?? metadata.phone ?? "",
    address: profile?.address ?? metadata.address ?? "",
    role: profile?.role ?? "user",
  };
}

export default function ProfilePage() {
  const theme = siteSettings.theme;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
  });
  const [successMessage, setSuccessMessage] = useState("");
  const [logoutError, setLogoutError] = useState("");

  const {
    data: profile,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["account-profile"],
    queryFn: fetchProfile,
    staleTime: 0,
    refetchOnMount: "always",
  });

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name,
        phone: profile.phone,
        address: profile.address,
      });
    }
  }, [profile]);

  useEffect(() => {
    if (!isLoading && !isError && profile === null) {
      navigate("/login", {
        replace: true,
        state: {
          from: "/profile",
          message: "Please log in to view your account.",
        },
      });
    }
  }, [isLoading, isError, profile, navigate]);

  const saveMutation = useMutation({
    mutationFn: async (values) => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error("Please log in to update your profile.");

      const updatedProfile = {
        id: user.id,
        email: user.email ?? "",
        full_name: values.name.trim(),
        phone: values.phone.trim(),
        address: values.address.trim(),
        updated_at: new Date().toISOString(),
      };

      const { error: profileError } = await supabase
        .from("profiles")
        .upsert(updatedProfile, { onConflict: "id" });

      if (profileError) throw profileError;

      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          name: updatedProfile.full_name,
          full_name: updatedProfile.full_name,
          phone: updatedProfile.phone,
          address: updatedProfile.address,
        },
      });

      if (metadataError) throw metadataError;

      return {
        id: updatedProfile.id,
        email: updatedProfile.email,
        name: updatedProfile.full_name,
        phone: updatedProfile.phone,
        address: updatedProfile.address,
        role: values.role ?? "user",
      };
    },

    onSuccess: (updatedProfile) => {
      queryClient.setQueryData(["account-profile"], updatedProfile);
      setIsEditing(false);
      setSuccessMessage("Your profile was updated.");
    },
  });

  async function handleLogout() {
    setLogoutError("");

    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      setLogoutError(signOutError.message);
      return;
    }

    queryClient.clear();
    navigate("/login", { replace: true });
  }

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function cancelEditing() {
    setForm({
      name: profile?.name ?? "",
      phone: profile?.phone ?? "",
      address: profile?.address ?? "",
    });
    setIsEditing(false);
    setSuccessMessage("");
    saveMutation.reset();
  }

  if (isLoading) {
    return (
      <main
        className="grid min-h-[60vh] place-items-center"
        style={{
          backgroundColor: theme.secondary,
          color: theme.primary,
          fontFamily: theme.fontSans,
        }}
      >
        <p>Loading profile...</p>
      </main>
    );
  }

  if (isError) {
    return (
      <main
        className="mx-auto min-h-[60vh] max-w-xl px-5 py-16 text-center"
        style={{
          backgroundColor: theme.secondary,
          fontFamily: theme.fontSans,
        }}
      >
        <p className="text-red-600">{error.message}</p>
        <Link
          to="/login"
          className="mt-4 inline-block underline"
          style={{ color: theme.accent }}
        >
          Go to log in
        </Link>
      </main>
    );
  }

  if (!profile) return null;

  return (
    <main
      className="min-h-[70vh] px-4 py-12 sm:px-6"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        fontFamily: theme.fontSans,
      }}
    >
      <section className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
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
              My account
            </h1>

            {profile.role === "admin" && (
              <span
                className="mt-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor: `${theme.accent}22`,
                  color: theme.primary,
                }}
              >
                Admin
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {profile.role === "admin" && (
              <Link
                to="/dashboard"
                className="rounded-md px-4 py-2 text-sm font-semibold"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.secondary,
                }}
              >
                Admin dashboard
              </Link>
            )}

            {!isEditing && (
              <button
                type="button"
                onClick={() => {
                  setSuccessMessage("");
                  setIsEditing(true);
                }}
                className="rounded-md border px-4 py-2 text-sm font-medium"
                style={{ borderColor: theme.primary }}
              >
                Edit profile
              </button>
            )}
          </div>
        </div>

        {successMessage && (
          <p className="mt-5 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {successMessage}
          </p>
        )}

        {saveMutation.isError && (
          <p className="mt-5 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {saveMutation.error.message}
          </p>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSuccessMessage("");
            saveMutation.mutate({
              ...form,
              role: profile.role,
            });
          }}
          className="mt-7 space-y-5"
        >
          <ProfileField
            label="Name"
            name="name"
            value={form.name}
            editing={isEditing}
            onChange={updateField}
            theme={theme}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium">Email</label>
            <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-600">
              {profile.email}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Email address can’t be changed here.
            </p>
          </div>

          <ProfileField
            label="Phone number"
            name="phone"
            type="tel"
            value={form.phone}
            editing={isEditing}
            onChange={updateField}
            theme={theme}
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium">Address</label>

            {isEditing ? (
              <textarea
                name="address"
                rows={3}
                required
                value={form.address}
                onChange={updateField}
                className="w-full resize-y rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
                style={{ "--accent": theme.accent }}
              />
            ) : (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-sm">
                {profile.address || "No address provided"}
              </div>
            )}
          </div>

          {isEditing && (
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="rounded-md px-5 py-3 text-sm font-semibold disabled:opacity-60"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.secondary,
                }}
              >
                {saveMutation.isPending ? "Saving..." : "Save"}
              </button>

              <button
                type="button"
                onClick={cancelEditing}
                className="rounded-md border px-5 py-3 text-sm font-semibold"
                style={{ borderColor: theme.primary }}
              >
                Cancel
              </button>
            </div>
          )}
        </form>

        {logoutError && (
          <p className="mt-5 text-sm text-red-600" role="alert">
            {logoutError}
          </p>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="mt-8 text-sm text-slate-500 underline underline-offset-4"
        >
          Log out
        </button>
      </section>
    </main>
  );
}

function ProfileField({
  label,
  name,
  type = "text",
  value,
  editing,
  onChange,
  theme,
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium">{label}</label>

      {editing ? (
        <input
          name={name}
          type={type}
          required
          value={value}
          onChange={onChange}
          className="w-full rounded-md border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[var(--accent)]"
          style={{ "--accent": theme.accent }}
        />
      ) : (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-3 text-sm">
          {value || `No ${label.toLowerCase()} provided`}
        </div>
      )}
    </div>
  );
}