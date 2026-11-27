import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { UserRound } from "lucide-react";

import { supabase } from "../../setting/supabase";

export function LoginButton() {
  const navigate = useNavigate();

  const { refetch, isFetching } = useQuery({
    queryKey: ["header-auth-user"],
    queryFn: async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) throw error;
      return user;
    },
    enabled: false,
    staleTime: 0,
    retry: false,
  });

  async function handleClick() {
    const result = await refetch();

    if (result.data) {
      navigate("/profile");
    } else {
      navigate("/login", {
        state: {
          from: "/profile",
          message: "Please log in to view your account.",
        },
      });
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isFetching}
      aria-label="My account"
      title="My account"
      className="grid h-10 w-8 place-items-center transition-colors hover:text-[var(--accent)] disabled:opacity-60"
    >
      <UserRound
        className="h-5 w-5 sm:h-[23px] sm:w-[23px]"
        strokeWidth={1.8}
      />
    </button>
  );
}