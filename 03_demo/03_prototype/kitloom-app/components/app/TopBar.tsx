"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { KitLoomLogo } from "@/components/Brand";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useFactory } from "@/lib/factory";

/** Screen width below which an action moves from the bar into the More (⋯) menu. */
type Fold = "sm" | "md" | "lg" | "xl" | false;
/** Screen width from which an action shows its text label next to the icon. */
type LabelFrom = "md" | "lg" | "xl" | "2xl" | false;

export type BarAction = {
  id: string;
  label: string;
  icon: IconName;
  onClick?: () => void;
  href?: string;
  external?: boolean;
  disabled?: boolean;
  /** Visual state, e.g. a toggle that is on, or a finished save. */
  active?: boolean;
  /** Small status line under the label in the More menu, and in the tooltip. */
  hint?: string;
  fold?: Fold;
  labelFrom?: LabelFrom;
  /** Keyboard shortcut shown in the tooltip, e.g. "Ctrl+Z". */
  shortcut?: string;
};

// Tailwind needs whole class names, so each breakpoint maps to fixed strings.
const HIDE_BELOW: Record<Exclude<Fold, false>, string> = { sm: "max-sm:hidden", md: "max-md:hidden", lg: "max-lg:hidden", xl: "max-xl:hidden" };
const SHOW_BELOW: Record<Exclude<Fold, false>, string> = { sm: "sm:hidden", md: "md:hidden", lg: "lg:hidden", xl: "xl:hidden" };
const LABEL: Record<Exclude<LabelFrom, false>, string> = { md: "max-md:sr-only", lg: "max-lg:sr-only", xl: "max-xl:sr-only", "2xl": "max-2xl:sr-only" };
const TIP: Record<Exclude<LabelFrom, false>, string> = { md: "md:hidden", lg: "lg:hidden", xl: "xl:hidden", "2xl": "2xl:hidden" };
const ORDER: Exclude<Fold, false>[] = ["sm", "md", "lg", "xl"];

const base =
  "group relative inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-lg px-2.5 text-[13.5px] font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal disabled:pointer-events-none disabled:opacity-35";

function Tooltip({ text, labelFrom, end }: { text: string; labelFrom: LabelFrom; end: boolean }) {
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute top-full z-50 mt-2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[12px] font-medium text-white opacity-0 shadow-md transition-opacity delay-300 group-hover:opacity-100 group-focus-visible:opacity-100 group-focus-visible:delay-0 ${
        end ? "right-0" : "left-1/2 -translate-x-1/2"
      } ${labelFrom ? TIP[labelFrom] : ""}`}
    >
      {text}
    </span>
  );
}

function BarButton({ a, end }: { a: BarAction; end: boolean }) {
  const labelFrom = a.labelFrom ?? false;
  const tip = [a.label, a.shortcut && `(${a.shortcut})`, a.hint && `· ${a.hint}`].filter(Boolean).join(" ");
  const cls = `${base} ${a.active ? "text-teal-dark" : ""} ${a.fold ? HIDE_BELOW[a.fold] : ""}`;
  const inner = (
    <>
      <Icon name={a.icon} size={19} />
      <span className={labelFrom ? LABEL[labelFrom] : "sr-only"}>{a.label}</span>
      <Tooltip text={tip} labelFrom={labelFrom} end={end} />
    </>
  );
  if (a.href)
    return a.external ? (
      <a href={a.href} target="_blank" rel="noreferrer" className={cls}>
        {inner}
      </a>
    ) : (
      <Link href={a.href} className={cls}>
        {inner}
      </Link>
    );
  return (
    <button type="button" onClick={a.onClick} disabled={a.disabled} aria-pressed={a.active === undefined ? undefined : a.active} className={cls}>
      {inner}
    </button>
  );
}

function MoreMenu({ items }: { items: BarAction[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => {
      const d = ref.current;
      if (!d?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !d.contains(e.target as Node)) d.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  const widest = ORDER.filter((b) => items.some((i) => i.fold === b)).pop();
  if (!widest) return null;
  const shut = () => ref.current && (ref.current.open = false);
  return (
    <details ref={ref} className={`group/more relative ${SHOW_BELOW[widest]}`}>
      <summary className={`${base} cursor-pointer list-none [&::-webkit-details-marker]:hidden`} aria-label="More actions">
        <Icon name="more" size={20} />
      </summary>
      <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-line bg-white py-1.5 shadow-xl">
        {items.map((a) => {
          const cls = `flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-[14px] text-slate-800 hover:bg-slate-50 disabled:opacity-40 ${a.fold ? SHOW_BELOW[a.fold] : "hidden"}`;
          const body = (
            <>
              <Icon name={a.icon} size={18} className={a.active ? "text-teal-dark" : "text-slate-500"} />
              <span className="flex min-w-0 flex-col">
                <span className="font-medium">{a.label}</span>
                {a.hint && <span className="truncate text-[12px] text-slate-500">{a.hint}</span>}
              </span>
            </>
          );
          if (a.href)
            return a.external ? (
              <a key={a.id} role="menuitem" href={a.href} target="_blank" rel="noreferrer" className={cls} onClick={shut}>
                {body}
              </a>
            ) : (
              <Link key={a.id} role="menuitem" href={a.href} className={cls} onClick={shut}>
                {body}
              </Link>
            );
          return (
            <button
              key={a.id}
              role="menuitem"
              type="button"
              disabled={a.disabled}
              className={cls}
              onClick={() => {
                shut();
                a.onClick?.();
              }}
            >
              {body}
            </button>
          );
        })}
      </div>
    </details>
  );
}

/** Jersey / Cap switcher: the two designers. */
function ProductSwitch({ product }: { product: "jersey" | "cap" }) {
  const tabs = [
    { id: "jersey", label: "Jersey", icon: "shirt" as const, href: "/design" },
    { id: "cap", label: "Cap", icon: "cap" as const, href: "/cap" },
  ];
  return (
    <nav aria-label="Product" className="flex rounded-full bg-slate-100 p-1 max-sm:hidden">
      {tabs.map((t) => {
        const on = t.id === product;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-all ${on ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"}`}
          >
            <Icon name={t.icon} size={16} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The designers' top bar: brand, the design's name and status, the product switcher, and
 * grouped icon actions. Actions show a tooltip, gain a text label on wide screens and move into
 * the More menu on narrow ones, so the bar always stays on one row.
 */
export function TopBar({ product, title, groups }: { product: "jersey" | "cap"; title: ReactNode; groups: BarAction[][] }) {
  const factory = useFactory((s) => s.settings);
  const all = groups.flat();
  // the product switch is hidden on phones; offer it in the More menu there
  const other: BarAction =
    product === "jersey"
      ? { id: "to-cap", label: "Cap designer", icon: "cap", href: "/cap", fold: "sm" }
      : { id: "to-jersey", label: "Jersey designer", icon: "shirt", href: "/design", fold: "sm" };
  const menu = [other, ...all.filter((a) => a.fold)];
  const last = all.slice(-2).map((a) => a.id);

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center gap-2 border-b border-line bg-white px-2.5 sm:gap-3 sm:px-4">
      <Link href="/" aria-label={`${factory.name} home`} className="flex shrink-0 items-center rounded-lg p-1 hover:bg-slate-50">
        {factory.logoDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={factory.logoDataUrl} alt={factory.name} className="h-8 w-auto max-w-28 object-contain" />
        ) : (
          <>
            <span className="max-md:hidden">
              <KitLoomLogo size={28} />
            </span>
            <span className="md:hidden">
              <svg width="28" height="28" viewBox="0 0 34 34" aria-hidden="true">
                <path d="M9 7 L14 5 Q17 9 20 5 L25 7 L30 13 L26 16 L24 14 L24 29 L10 29 L10 14 L8 16 L4 13 Z" fill="#0E7C7B" />
                <path d="M10 18 H24 M10 22 H24 M10 26 H24" stroke="#FF6B2C" strokeWidth="2" />
              </svg>
            </span>
          </>
        )}
      </Link>
      <span className="h-7 w-px shrink-0 bg-line max-sm:hidden" />
      <div className="min-w-0 flex-1">{title}</div>

      <ProductSwitch product={product} />

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1 lg:flex-1 lg:justify-end">
        {groups.map((g, gi) => (
          <div key={gi} className="flex items-center gap-0.5 sm:gap-1">
            {gi > 0 && <span className={`mx-1 h-6 w-px bg-line ${g.every((a) => a.fold) ? HIDE_BELOW[g.reduce<Exclude<Fold, false>>((m, a) => (a.fold && ORDER.indexOf(a.fold) < ORDER.indexOf(m) ? a.fold : m), "xl")] : ""}`} />}
            {g.map((a) => (
              <BarButton key={a.id} a={a} end={last.includes(a.id)} />
            ))}
          </div>
        ))}
        <MoreMenu items={menu} />
      </div>
    </header>
  );
}

/** Editable design name with a one-line status underneath (cut, save state). */
export function DesignTitle({ value, onChange, label, children }: { value: string; onChange: (v: string) => void; label: string; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <input
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-w-0 max-w-64 truncate rounded-md px-1.5 py-0.5 text-[15px] font-semibold text-ink hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
      />
      <div className="flex min-w-0 items-center gap-1.5 px-1.5 text-[12px] text-slate-500">{children}</div>
    </div>
  );
}
