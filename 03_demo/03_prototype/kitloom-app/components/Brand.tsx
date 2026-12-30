import Link from "next/link";

export function KitLoomLogo({ size = 28, light = false }: { size?: number; light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
        <path
          d="M9 7 L14 5 Q17 9 20 5 L25 7 L30 13 L26 16 L24 14 L24 29 L10 29 L10 14 L8 16 L4 13 Z"
          fill={light ? "#FAFAF7" : "#0E7C7B"}
        />
        <path d="M10 18 H24 M10 22 H24 M10 26 H24" stroke="#FF6B2C" strokeWidth="2" />
      </svg>
      <span className={`font-display text-[20px] font-extrabold tracking-tight ${light ? "text-white" : "text-ink"}`}>
        kitloom
      </span>
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-chalk/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-3.5 sm:px-8">
        <Link href="/" aria-label="KitLoom home" className="transition-opacity hover:opacity-85">
          <KitLoomLogo size={30} />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          <Link href="/#gallery" className="transition-colors hover:text-ink">
            Gallery
          </Link>
          <Link href="/#how" className="transition-colors hover:text-ink">
            How it works
          </Link>
          <Link href="/#sports" className="transition-colors hover:text-ink">
            Sports
          </Link>
          <Link href="/cap" className="transition-colors hover:text-ink">
            Caps
          </Link>
          <Link href="/#factories" className="transition-colors hover:text-ink">
            For factories
          </Link>
          <Link href="/how-to" className="transition-colors hover:text-ink">
            How to
          </Link>
          <Link href="/settings" className="transition-colors hover:text-ink">
            Settings
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          <Link
            href="/factory"
            className="hidden rounded-full px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-200/60 hover:text-ink sm:inline-block"
          >
            Factory login
          </Link>
          <Link
            href="/design"
            className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-dark active:scale-[0.99]"
          >
            Start designing
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const steps = [
    { n: 1, label: "Design", href: "/design" },
    { n: 2, label: "Roster & sizes", href: "/roster" },
    { n: 3, label: "Approve & pay", href: "/approve" },
  ];
  return (
    <ol aria-label="Order steps" className="flex flex-wrap gap-2 text-[13px] font-medium">
      {steps.map((s) => (
        <li key={s.n}>
          <Link
            href={s.href}
            aria-current={s.n === current ? "step" : undefined}
            className={`block rounded-full px-3.5 py-2 ${
              s.n === current ? "bg-ink text-white" : s.n < current ? "bg-teal-soft text-teal-dark" : "bg-gray-100 text-gray-700"
            }`}
          >
            {s.n} {s.label}
            {s.n < current ? " ✓" : ""}
          </Link>
        </li>
      ))}
    </ol>
  );
}
