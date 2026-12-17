import Link from "next/link";

export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`relative inline-grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-forest font-display text-xl font-bold leading-none text-white shadow-sm ${className}`}
    >
      K
      <span
        aria-hidden
        className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-ember ring-2 ring-paper"
      />
    </span>
  );
}

export function Logo({ href = "/", small = false }: { href?: string; small?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="KojiAuto — početna">
      <LogoMark className={small ? "h-9 w-9 rounded-xl text-lg" : ""} />
      <span
        className={`font-display font-bold leading-none tracking-tight text-ink ${
          small ? "text-xl" : "text-[22px]"
        }`}
      >
        Koji<span className="text-ember">Auto</span>
      </span>
    </Link>
  );
}
