import Link from "next/link";
import { KitLoomLogo, SiteHeader } from "@/components/Brand";
import { HeroShowcase } from "@/components/home/HeroShowcase";
import { KitGallery } from "@/components/home/KitGallery";

const METRICS = [
  { value: "24 cuts", label: "Men's & women's fits across 4 collars & 3 sleeve styles" },
  { value: "7 parts", label: "Click any panel on the live 3D jersey to style it" },
  { value: "XS–3XL", label: "Every piece graded and nested on your fabric roll" },
  { value: "Jerseys + Caps", label: "3D kit studio, 6-panel caps & squad lineup poster" },
];

const STUDIO_HIGHLIGHTS = [
  {
    tag: "Materials",
    title: "Realistic fabric & stitching",
    body: "Micro-knit polyester bump texture, PBR fabric sheen, and double-needle coverstitching & flatlock seams (preview only—never printed).",
  },
  {
    tag: "Atmosphere",
    title: "Studio & stadium lighting",
    body: "Switch between softbox IBL with planar floor reflections and blurred sport venues with volumetric floodlights, drifting particles, and gentle cloth breeze.",
  },
  {
    tag: "Geometry",
    title: "24 contoured cuts",
    body: "Anatomical men's and women's drape across Round, V-neck, Polo, and Mandarin collars paired with Short, Cap, or Sleeveless cuts.",
  },
  {
    tag: "Export",
    title: "Precision design tools",
    body: "Seamless whole-kit 2–3 colour gradients, custom repeating pattern tiles, Fabric.js logos/text, placement guides, and true-scale 1 cm SVG export.",
  },
];

const NEW_TOOLS = [
  {
    href: "/factory/nest",
    tag: "For factories",
    title: "Cutting plan that saves fabric",
    body: "Every player's pieces at their own size—front, back, side panels, sleeves and collar—packed on your roll width. See metres and fabric cost before you print, then download print sheets, a CorelDRAW cutting map and a cut list.",
    cta: "Open the cutting plan",
  },
  {
    href: "/poster",
    tag: "For teams",
    title: "Team lineup poster",
    body: "The whole squad in the new kit, each with their own name and number, over a blurred stadium for your sport. Square, Instagram and story sizes—share it on WhatsApp in one tap.",
    cta: "Make the poster",
  },
];

const SPORTS = [
  { name: "Cricket", detail: "Round, Polo & Mandarin · 160 GSM dot-knit", tag: "Most popular" },
  { name: "Kabaddi", detail: "Reinforced sleeveless · 180 GSM interlock", tag: "Heavy duty" },
  { name: "Football", detail: "Athletic V-neck & cap sleeve · 150 GSM micro-mesh", tag: "Breathable" },
  { name: "Esports", detail: "Full-bleed art · 165 GSM dry-fit", tag: "Zero fade" },
  { name: "Volleyball", detail: "Lightweight stretch · 155 GSM jacquard", tag: "Pro cut" },
  { name: "Corporate league", detail: "Polo & round sponsor-ready cuts · 160 GSM", tag: "Fast batch" },
];

const STEPS = [
  {
    n: "01",
    title: "Design in live 3D",
    body: "Pick from 4 collars, 3 sleeve cuts and men's or women's fit, then click any part to apply seamless gradients, custom pattern tiles, logos, text and placement guides.",
    badge: "3D Studio",
  },
  {
    n: "02",
    title: "Collect sizes on WhatsApp",
    body: "Share a single WhatsApp roster link. Add players or import CSV, track payments, catch duplicate numbers and missing sizes, and preview every player's back.",
    badge: "Zero chasing",
  },
  {
    n: "03",
    title: "Print-ready files to factory",
    body: "Once the captain approves, the factory gets a cutting plan: every piece at each player's size, nested on their roll, with print sheets, CorelDRAW cutting_map.svg, cut_list.csv and a size breakdown.",
    badge: "Cutting plan",
  },
];

const FACTORY_FEATURES = [
  {
    title: "White-label & embeddable viewer",
    body: "Custom branding, pricing tiers, GST, delivery dates, printable palette, and ?mode=viewer&embed=1 embeds for your website or Shopify store.",
  },
  {
    title: "Drop-in CLO3D & Blender .glb cuts",
    body: "Drop cloth-simulated .glb jerseys into public/models/ with baked Normal & AO maps—with 24 built-in encrypted .nds variants ready as fallback.",
  },
  {
    title: "Cutting plan, costing & true-scale SVG",
    body: "Graded XS–3XL pieces nested on your roll width with fabric metres/cost, print sheets ZIP, CorelDRAW cutting_map.svg, and 1 unit = 1 cm SVG export.",
  },
  {
    title: "Built for Indian clusters",
    body: "Designed around Tiruppur, Ludhiana, Jalandhar, and Meerut sublimation workflows—zero CorelDRAW redraws from captain approval to print.",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-chalk text-ink">
      <SiteHeader />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-line/80 bg-grid-light">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 right-0 h-[480px] w-[480px] rounded-full bg-teal/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-[320px] w-[320px] rounded-full bg-thread/10 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-12 px-6 pb-20 pt-14 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:pb-24 lg:pt-20">
          {/* Left column */}
          <div className="flex flex-col items-start gap-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal/20 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-teal-dark shadow-xs backdrop-blur-xs">
              <span className="h-2 w-2 rounded-full bg-thread" />
              Made for India&apos;s teams &amp; sublimation clusters
            </div>

            <h1 className="m-0 text-[clamp(2.5rem,5.2vw,4rem)] font-bold leading-[1.04] tracking-[-0.035em] text-ink">
              Design your team kit in{" "}
              <span className="bg-gradient-to-r from-teal to-teal-dark bg-clip-text text-transparent">
                live 3D.
              </span>{" "}
              We handle the print files.
            </h1>

            <p className="m-0 max-w-[540px] text-lg leading-relaxed text-slate-600">
              Design in live 3D with realistic knit fabric, coverstitching, subtle cloth breeze, and 4 collars × 3 sleeve cuts in men&apos;s and women&apos;s fit. Collect sizes with one WhatsApp link, design matching 3D caps, and send nested cutting plans straight to your factory.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                href="/design"
                className="inline-flex items-center gap-2 rounded-full bg-thread px-7 py-4 text-base font-bold text-ink shadow-[0_12px_28px_-10px_rgba(255,107,44,0.65)] transition-all hover:brightness-95 active:scale-[0.99]"
              >
                Design your kit in 3D
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                href="#gallery"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-4 text-base font-semibold text-ink shadow-xs transition-all hover:border-ink hover:bg-slate-50"
              >
                Explore kit gallery
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <svg className="h-4 w-4 text-teal" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.333a1 1 0 0 1-1.42 0l-3.25-3.287a1 1 0 1 1 1.42-1.408l2.54 2.57 6.54-6.616a1 1 0 0 1 1.414-.006Z"
                    clipRule="evenodd"
                  />
                </svg>
                Free for teams
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg className="h-4 w-4 text-teal" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.333a1 1 0 0 1-1.42 0l-3.25-3.287a1 1 0 1 1 1.42-1.408l2.54 2.57 6.54-6.616a1 1 0 0 1 1.414-.006Z"
                    clipRule="evenodd"
                  />
                </svg>
                Men&apos;s &amp; women&apos;s fits (24 cuts)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg className="h-4 w-4 text-teal" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.333a1 1 0 0 1-1.42 0l-3.25-3.287a1 1 0 1 1 1.42-1.408l2.54 2.57 6.54-6.616a1 1 0 0 1 1.414-.006Z"
                    clipRule="evenodd"
                  />
                </svg>
                Jerseys + 3D caps
              </span>
              <span className="inline-flex items-center gap-1.5">
                <svg className="h-4 w-4 text-teal" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M16.704 5.29a1 1 0 0 1 .006 1.414l-7.25 7.333a1 1 0 0 1-1.42 0l-3.25-3.287a1 1 0 1 1 1.42-1.408l2.54 2.57 6.54-6.616a1 1 0 0 1 1.414-.006Z"
                    clipRule="evenodd"
                  />
                </svg>
                Squad poster to share
              </span>
            </div>
          </div>

          {/* Right column — Interactive Live 3D Studio */}
          <div className="lg:col-span-6">
            <HeroShowcase />
          </div>
        </div>
      </section>

      {/* METRICS STRIP */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-[1280px] grid-cols-2 divide-y divide-line sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {METRICS.map((m) => (
            <div key={m.value} className="px-6 py-7 sm:px-8">
              <p className="m-0 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{m.value}</p>
              <p className="mt-1 text-sm text-slate-600">{m.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3D STUDIO ENGINE HIGHLIGHTS */}
      <section className="border-b border-line bg-chalk">
        <div className="mx-auto max-w-[1280px] px-6 py-16 sm:px-8">
          <div className="max-w-2xl">
            <span className="font-mono text-xs font-semibold tracking-widest text-teal uppercase">3D Studio Engine</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Built to look like real kit—and print with zero guesswork
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STUDIO_HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/90 bg-white p-5 transition-all hover:border-teal/40 hover:shadow-md"
              >
                <span className="self-start rounded-full bg-teal-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-teal-dark uppercase">
                  {item.tag}
                </span>
                <h3 className="m-0 text-base font-bold tracking-tight text-ink">{item.title}</h3>
                <p className="m-0 text-sm leading-relaxed text-slate-600">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* INTERACTIVE KIT GALLERY */}
      <KitGallery />

      {/* NEW TOOLS: CUTTING PLAN + LINEUP POSTER + 3D CAPS */}
      <section id="tools" className="mx-auto max-w-[1280px] px-6 pb-20 sm:px-8">
        <span className="font-mono text-xs font-semibold tracking-widest text-teal uppercase">Beyond the design</span>
        <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight text-ink sm:text-4xl">From 3D design to the cutting table—and the team group chat</h2>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {NEW_TOOLS.map((tool, i) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_16px_40px_-24px_rgba(15,23,42,0.25)] transition-all hover:-translate-y-0.5 hover:border-ink"
            >
              <div className="relative h-56 overflow-hidden border-b border-line bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={i === 0 ? "/screenshots/cutting-plan.png" : "/screenshots/poster.png"}
                  alt={i === 0 ? "Cutting plan nested on a 160 cm fabric roll" : "Team lineup poster generator in 3D"}
                  loading="lazy"
                  className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-1 flex-col gap-3 p-6">
                <span className="self-start rounded-full bg-teal-soft px-2.5 py-1 text-xs font-semibold text-teal-dark">{tool.tag}</span>
                <h3 className="m-0 text-xl font-bold tracking-tight text-ink">{tool.title}</h3>
                <p className="m-0 text-[15px] leading-relaxed text-slate-600">{tool.body}</p>
                <span className="mt-auto pt-2 text-sm font-semibold text-teal-dark group-hover:underline">{tool.cta} →</span>
              </div>
            </Link>
          ))}
        </div>

        <Link
          href="/cap"
          className="group mt-6 flex flex-col items-start justify-between gap-6 rounded-3xl border border-slate-200 bg-white p-7 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.2)] transition-all hover:-translate-y-0.5 hover:border-ink md:flex-row md:items-center sm:p-8"
        >
          <div className="flex max-w-3xl flex-col gap-2.5">
            <span className="self-start rounded-full bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-800">
              Headwear · 3D Cap Studio
            </span>
            <h3 className="m-0 text-2xl font-bold tracking-tight text-ink">
              Design matching 6-panel team caps in 3D
            </h3>
            <p className="m-0 text-[15px] leading-relaxed text-slate-600">
              Snapback or closed-back models—click any panel, brim, button, or strap to set colours and patterns, add a front logo and embroidered front/back text, pick stitching and eyelet colours, and export a crisp PNG.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-white transition-all group-hover:bg-teal-dark">
            Open 3D cap designer
            <span aria-hidden="true">→</span>
          </span>
        </Link>
      </section>

      {/* HOW IT WORKS */}
      <section id="how" className="border-y border-line bg-white">
        <div className="mx-auto max-w-[1280px] px-6 py-20 sm:px-8">
          <div className="max-w-2xl">
            <span className="font-mono text-xs font-semibold tracking-widest text-teal uppercase">Workflow</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Three steps from idea to printed kit
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600">
              One continuous spec powers the 3D preview, the WhatsApp roster, and the final factory print panels—so
              nothing gets lost in translation.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <div
                key={s.n}
                className="relative flex flex-col justify-between gap-6 rounded-2xl border border-slate-200/90 bg-chalk/60 p-7 transition-all hover:border-teal/40 hover:bg-white hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-soft font-mono text-sm font-bold text-teal-dark">
                      {s.n}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600">
                      {s.badge}
                    </span>
                  </div>
                  <h3 className="mt-6 text-xl font-bold tracking-tight text-ink">{s.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{s.body}</p>
                </div>
                <div className="h-1 w-12 rounded-full bg-gradient-to-r from-teal to-thread opacity-70" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SPORTS GRID */}
      <section id="sports" className="mx-auto max-w-[1280px] px-6 py-20 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs font-semibold tracking-widest text-teal uppercase">
              Athletic Cuts
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Built for every sport</h2>
          </div>
          <Link
            href="/design"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-dark transition-colors hover:text-thread"
          >
            Open full 3D configurator <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SPORTS.map((sport) => (
            <Link
              key={sport.name}
              href="/design"
              className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 transition-all hover:border-ink hover:shadow-md"
            >
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="m-0 text-lg font-bold text-ink">{sport.name}</h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {sport.tag}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-500">{sport.detail}</p>
              </div>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-all group-hover:border-ink group-hover:bg-ink group-hover:text-white"
              >
                →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* FOR FACTORIES — DARK FEATURE SECTION */}
      <section id="factories" className="px-6 pb-20 sm:px-8">
        <div className="relative mx-auto max-w-[1280px] overflow-hidden rounded-3xl bg-ink bg-grid-dark p-8 text-white shadow-2xl sm:p-12 lg:p-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal/25 blur-3xl"
          />

          <div className="relative grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-5">
              <span className="self-start rounded-full border border-lime/30 bg-lime/10 px-3 py-1 font-mono text-xs font-semibold text-lime uppercase">
                For sublimation manufacturers
              </span>
              <h2 className="m-0 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                Your own 3D jersey studio, under your brand.
              </h2>
              <p className="m-0 text-base leading-relaxed text-slate-300">
                Give every captain a live 3D designer on your website or WhatsApp catalogue. Every confirmed order lands
                in your dashboard with print-ready panels per player, a verified roster, and a cut-sheet.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/factory"
                  className="inline-flex items-center gap-2 rounded-full bg-thread px-6 py-3.5 text-sm font-bold text-ink transition-all hover:brightness-95"
                >
                  Open factory dashboard
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  href="/design"
                  className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition-all hover:bg-white/10"
                >
                  Try the 3D demo
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              {FACTORY_FEATURES.map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xs transition-colors hover:border-white/20 hover:bg-white/[0.07]"
                >
                  <h3 className="m-0 text-base font-bold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FINAL CONVERSION CTA */}
      <section className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-8 px-6 py-16 text-center sm:px-8 md:flex-row md:text-left">
          <div className="max-w-xl">
            <h2 className="m-0 text-3xl font-bold tracking-tight text-ink">Ready to spin up your squad&apos;s next kit?</h2>
            <p className="mt-2 text-base text-slate-600">
              No sign-up required. Design in 3D, collect sizes on WhatsApp, share your squad poster, and send print-ready pieces to your factory.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/design"
              className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-4 text-base font-semibold text-white shadow-sm transition-all hover:bg-teal-dark"
            >
              Launch 3D designer
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/roster"
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-4 text-base font-semibold text-ink transition-all hover:border-ink"
            >
              Manage team roster
            </Link>
            <Link
              href="/how-to"
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-4 text-base font-semibold text-ink transition-all hover:border-ink"
            >
              How to
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-line bg-chalk">
        <div className="mx-auto max-w-[1280px] px-6 py-12 sm:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
            <div className="md:col-span-2">
              <KitLoomLogo size={28} />
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
                3D jersey configurator and automated print-file pipeline for India&apos;s sports teams and sublimation
                manufacturers.
              </p>
            </div>
            <div>
              <h4 className="font-mono text-xs font-semibold tracking-wider text-slate-500 uppercase">Product</h4>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                <li>
                  <Link href="/design" className="hover:text-teal-dark">
                    3D Jersey Designer
                  </Link>
                </li>
                <li>
                  <Link href="/roster" className="hover:text-teal-dark">
                    Team Roster &amp; Sizes
                  </Link>
                </li>
                <li>
                  <Link href="/approve" className="hover:text-teal-dark">
                    Captain Approval
                  </Link>
                </li>
                <li>
                  <Link href="/cap" className="hover:text-teal-dark">
                    3D Cap Designer
                  </Link>
                </li>
                <li>
                  <Link href="/poster" className="hover:text-teal-dark">
                    Team Lineup Poster
                  </Link>
                </li>
                <li>
                  <Link href="/factory/nest" className="hover:text-teal-dark">
                    Cutting Plan
                  </Link>
                </li>
                <li>
                  <Link href="/how-to" className="hover:text-teal-dark">
                    How to
                  </Link>
                </li>
                <li>
                  <Link href="/factory" className="hover:text-teal-dark">
                    Factory Dashboard
                  </Link>
                </li>
                <li>
                  <Link href="/factory/settings" className="hover:text-teal-dark">
                    Factory Settings
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-mono text-xs font-semibold tracking-wider text-slate-500 uppercase">Contact</h4>
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                <li>Chennai &amp; Tiruppur, India</li>
                <li>hello@kitloom.in</li>
                <li className="text-xs text-slate-500">Tamil and Hindi coming soon</li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-xs text-slate-500">
            <span>© 2027 KitLoom. All rights reserved.</span>
            <span>Built for Indian sublimation workflows</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
