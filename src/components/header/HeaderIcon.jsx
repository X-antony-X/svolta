export function HeaderIcon({ label, href, children, className }) {
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      className={
        className ??
        "grid h-9 w-7 place-items-center transition-colors hover:text-[var(--accent)] sm:h-10 sm:w-8"
      }
    >
      {children}
    </a>
  );
}