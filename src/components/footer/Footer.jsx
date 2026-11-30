import { ArrowUpRight } from "lucide-react";
import { siteSettings } from "../../setting/siteSetting";

function WhatsAppIcon() {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
      className="h-4 w-4"
    >
      <path d="M16 2.7A13.2 13.2 0 0 0 4.6 22.5l-1.7 6.2 6.4-1.7A13.3 13.3 0 1 0 16 2.7Zm0 24.3a11 11 0 0 1-5.6-1.5l-.4-.2-3.8 1 1-3.7-.2-.4A11 11 0 1 1 16 27Zm6-8.2c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.2l-1 1.1c-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.2-.7-1.7-.9-2.3-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1.1 1.1-1.1 2.7s1.2 3.1 1.3 3.3c.2.2 2.3 3.5 5.5 4.9.8.4 1.4.6 1.9.7.8.3 1.5.2 2.1.1.7-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6-.1-.2-.3-.3-.6-.5Z" />
    </svg>
  );
}

export default function Footer() {
  const { name, theme } = siteSettings;

  return (
    <footer
      className="border-t px-3 py-4 sm:px-5 sm:py-4"
      style={{
        backgroundColor: theme.primary,
        color: theme.secondary,
        borderColor: `${theme.accent}80`,
        fontFamily: theme.fontSans,
      }}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-center gap-3 sm:flex-row sm:justify-between sm:gap-2">
        <p className="text-center text-[9px] font-medium uppercase tracking-[0.08em] sm:text-left sm:text-xs sm:tracking-wider">
          <span
            className="font-semibold tracking-wider"
            style={{ fontFamily: theme.fontDisplay }}
          >
            {name}
          </span>
          <span className="mx-1 opacity-60 sm:mx-2">Website made by</span>
          <span style={{ color: theme.accent }}>Antony</span>
        </p>

        <a
          href="https://wa.me/201279354981"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[9px] font-semibold uppercase tracking-wider transition-opacity hover:opacity-85 sm:gap-2 sm:text-[10px]"
          style={{
            backgroundColor: theme.accent,
            color: theme.primary,
          }}
        >
          <WhatsAppIcon />
          <span>Reach me</span>
          <ArrowUpRight size={13} />
        </a>
      </div>
    </footer>
  );
}