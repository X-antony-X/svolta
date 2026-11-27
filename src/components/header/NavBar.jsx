import { siteSettings } from "../../setting/siteSetting";
import Brand from "./Brand";
import MainLinks from "./MainLinks";
import { SearchButton } from "./SearchButton";
import { LoginButton } from "./LogInButton";
import { CartButton } from "./CartButton";
import MobileMenu from "./MobileMenu";

export default function NavBar() {
  const theme = siteSettings.theme;

  return (
    <header
      className="relative border-t-4"
      style={{
        backgroundColor: theme.secondary,
        color: theme.primary,
        borderColor: theme.accent,
        fontFamily: theme.fontSans,
        "--accent": theme.accent,
      }}
    >
      <div className="mx-auto flex min-h-[76px] max-w-screen-2xl flex-wrap items-center gap-x-8 px-5 py-2 md:px-10">
        <Brand />

        <div className="hidden sm:contents">
          <MainLinks />
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-4 md:gap-6">
          <SearchButton />

          <div className="hidden sm:block">
            <LoginButton />
          </div>

          <CartButton />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}