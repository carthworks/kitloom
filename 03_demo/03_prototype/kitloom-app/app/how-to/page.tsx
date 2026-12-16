import Link from "next/link";
import { SiteHeader } from "@/components/Brand";

export const metadata = {
  title: "How to use KitLoom",
  description: "Step-by-step guides for teams designing kits and factories printing them.",
};

type Guide = {
  id: string;
  title: string;
  who: "Teams" | "Factories";
  image?: { src: string; alt: string; caption: string };
  steps: { title: string; body: string }[];
  link?: { href: string; label: string };
};

const QUICK_START = [
  { n: "1", title: "Design", body: "Pick a template, then click parts of the 3D jersey to change them.", href: "/design" },
  { n: "2", title: "Roster", body: "Add every player's name, number and size, or send the WhatsApp size link.", href: "/roster" },
  { n: "3", title: "Approve", body: "The captain checks the kit, sizes and price and sends it to the factory.", href: "/approve" },
  { n: "4", title: "Poster", body: "Share the squad lineup poster on WhatsApp or Instagram.", href: "/poster" },
  { n: "5", title: "Print", body: "The factory opens the cutting plan and downloads print sheets.", href: "/factory" },
];

const GUIDES: Guide[] = [
  {
    id: "design",
    title: "Design your jersey in 3D",
    who: "Teams",
    link: { href: "/design", label: "Open the designer" },
    image: {
      src: "/screenshots/design.png",
      alt: "KitLoom 3D jersey designer with templates on the left and live 3D view on the right",
      caption: "Pick a template on the left, click any part of the 3D jersey, and switch between Men's and Women's fit.",
    },
    steps: [
      { title: "Pick the cut and fit", body: "At the top of the designer choose the jersey cut: cricket, football (V-neck), kabaddi (sleeveless), volleyball, esports or corporate. Over the 3D view, switch between Men's fit and Women's fit." },
      { title: "Start from a template", body: "Open the Design tab and pick a template by its picture: Cross, City, Tackle, Pool, Style, Nou Camp and more. Templates change colours and patterns but keep any logos you have placed." },
      { title: "Or describe it", body: "Under the templates, type a sentence like “orange and navy with bold stripes” and press Apply description." },
      { title: "Look around", body: "Drag the jersey to rotate it and scroll to zoom, or use Front, Back and Side. Venue background shows a blurred stadium, ground or arena for your sport behind the kit." },
      { title: "Undo anything", body: "Use the undo and redo arrows at the top, or Ctrl+Z and Ctrl+Y. Your work saves automatically in this browser." },
    ],
  },
  {
    id: "parts",
    title: "Select a part and change its colour or pattern",
    who: "Teams",
    steps: [
      { title: "Select a part", body: "Click any part of the 3D jersey: front, back, a side panel, a sleeve or the collar. It flashes orange and its name shows over the 3D view. You can also pick parts from the chips in the left panel." },
      { title: "Colors", body: "Open the Colors tab and tap a swatch. These are the colours your factory can print reliably; a custom colour may print slightly differently." },
      { title: "Pattern", body: "Press Pattern under the tabs. Pick stripes, hoops, chevron, topo, halftone or kolam, then set Scale, Angle and the pattern colour." },
      { title: "Gradient", body: "Press Gradient and turn it on to blend from the part's colour into a second colour, in any direction." },
      { title: "Match both sides", body: "With a sleeve or side panel selected, tick “Apply to … too” to change both sides together. You can make this the default in Settings." },
    ],
  },
  {
    id: "artwork",
    title: "Add images, logos and text",
    who: "Teams",
    steps: [
      { title: "Open Logos", body: "Select a part, then open the Logos tab. You see that part flat, as the factory will print it. The dashed orange line is the cut piece; anything outside it is trimmed off." },
      { title: "Image fill", body: "Press Image fill to cover the whole part with a photo or graphic, such as a map, a skyline or a team photo." },
      { title: "Logo", body: "Press Logo to place a crest or sponsor logo. PNG with a transparent background prints best. You get a warning if the file is too small to print sharply." },
      { title: "Text", body: "Press Text to add words to the part. Double-click the text to edit it." },
      { title: "Arrange", body: "Drag to move, pull the corners to resize or rotate. Use Up and Down for layer order, Opacity to fade, Copy to duplicate and Delete selected to remove. Changes show on the 3D jersey as you work." },
    ],
  },
  {
    id: "names",
    title: "Names, numbers and text style",
    who: "Teams",
    steps: [
      { title: "Preview player", body: "Press Names & # to set the name and number shown in the designer, the chest text, and whether the number also goes on the front. Each player's own name and number come from the roster." },
      { title: "Text style", body: "Open the Text tab to choose the font and the fill and outline colours for names, numbers and chest text." },
      { title: "Check the back", body: "Press Preview names & numbers at the top to turn the jersey around." },
    ],
  },
  {
    id: "roster",
    title: "Collect names, numbers and sizes",
    who: "Teams",
    link: { href: "/roster", label: "Open the roster" },
    image: {
      src: "/screenshots/roster.png",
      alt: "Team roster table with player names, numbers, sizes, and back preview",
      caption: "Every player's name, number, and size in one table — click any row to preview their back.",
    },
    steps: [
      { title: "Add players", body: "Press Continue to team roster, then + Add player, or Import CSV with the columns name, number, size, phone." },
      { title: "Let players fill it in", body: "Press Send size link on WhatsApp so each player adds their own name, number and size." },
      { title: "Check before approval", body: "The size summary counts each size. Duplicate numbers and missing sizes are flagged, and approval stays locked until they are fixed. Click a row to preview that player's back." },
    ],
  },
  {
    id: "approve",
    title: "Approve and send to the factory",
    who: "Teams",
    link: { href: "/approve", label: "Open approval" },
    image: {
      src: "/screenshots/approve.png",
      alt: "Captain approval page showing front and back kit previews, sizes, and total price",
      caption: "Review the front, back, size breakdown, and total before sending the order to the factory.",
    },
    steps: [
      { title: "Review", body: "The captain checks the front and back, the fit, sizes, price per piece, total with GST, delivery dates and the factory." },
      { title: "Add a note", body: "Write anything the factory should know, such as a deadline." },
      { title: "Approve", body: "Press Approve and send to factory. The order appears in the factory dashboard, ready for its cutting plan." },
    ],
  },
  {
    id: "poster",
    title: "Share a team lineup poster",
    who: "Teams",
    link: { href: "/poster", label: "Make the poster" },
    image: {
      src: "/screenshots/poster.png",
      alt: "Team lineup poster generator showing every squad player in 3D",
      caption: "Generate a ready-to-share squad poster with every player's name, number, and size in 3D.",
    },
    steps: [
      { title: "Open the poster", body: "From the roster press Lineup poster, or after approval press Make the team lineup poster." },
      { title: "Pick a size and look", body: "Choose square, Instagram portrait or story size, and the venue, night or light background. Edit the title, the line above it and the footer." },
      { title: "Share", body: "Press Download PNG, or Share to WhatsApp / Instagram on your phone. Every player appears in the kit in 3D, with their own name, number and size." },
    ],
  },
  {
    id: "settings",
    title: "Set your preferences and keep your design",
    who: "Teams",
    link: { href: "/settings", label: "Open settings" },
    steps: [
      { title: "Preferences", body: "Choose the fit a new design starts with, whether the venue background shows, whether sleeves and side panels match, whether tips show, and print file quality." },
      { title: "Keep a copy", body: "Press Download to save the design as a file, and Open file to load it again on any computer." },
      { title: "Start over", body: "Press New design to clear the current design and roster. Download it first if you want to keep it." },
    ],
  },
  {
    id: "factory-setup",
    title: "Set up KitLoom for your factory",
    who: "Factories",
    link: { href: "/factory/settings", label: "Open factory settings" },
    steps: [
      { title: "Your brand", body: "Enter your factory name, city and WhatsApp number, and upload your logo. Teams then see the designer under your name. Untick “Powered by KitLoom” if you prefer." },
      { title: "Prices", body: "Set price tiers by quantity (for example 1+, 10+, 25+), GST and your minimum order. The designer and approval page show these prices." },
      { title: "Delivery", body: "Enter your usual delivery time in days. Teams see an estimated date range." },
      { title: "Fabric and printing", body: "Enter your roll width and fabric price per metre. The cutting plan uses them for layout and cost." },
      { title: "Printable colours", body: "Untick any colour your printer and fabric can't match. Teams only see the colours you keep." },
    ],
  },
  {
    id: "factory-nest",
    title: "Plan cutting and save fabric",
    who: "Factories",
    link: { href: "/factory/nest", label: "Open the cutting plan" },
    image: {
      src: "/screenshots/cutting-plan.png",
      alt: "Cutting plan showing graded jersey pieces nested on a 160 cm fabric roll",
      caption: "Graded pieces for every player packed onto your roll width with fabric usage and print sheet export.",
    },
    steps: [
      { title: "Open the cutting plan", body: "In Orders press Cutting plan on an order. Every piece is made at each player's own size from the size chart." },
      { title: "Match your roll", body: "Pick your roll width, the gap between pieces, bleed (extra print around each piece) and sheet length." },
      { title: "Check fabric and cost", body: "See the metres of fabric needed, how well the fabric is used and the fabric cost. Allow 90° rotation to save more, if your fabric's stretch direction allows it." },
      { title: "Download and print", body: "Press Download print sheets ZIP: one PNG per sheet with cut lines and labels, a cutting map (SVG for CorelDRAW), a cut list (CSV) and a summary." },
    ],
  },
  {
    id: "factory-print",
    title: "Manage orders and per-player files",
    who: "Factories",
    link: { href: "/factory", label: "Open the dashboard" },
    image: {
      src: "/screenshots/factory.png",
      alt: "Factory orders dashboard with status filters, cutting plan, and print ZIP downloads",
      caption: "Track approved team orders, open cutting plans, and download per-player print ZIPs.",
    },
    steps: [
      { title: "Find the order", body: "Approved orders arrive in Orders. Filter by Ready to print, Printing, Needs review or Dispatched." },
      { title: "Per-player files", body: "Press Download print ZIP for one PNG per cut piece: sleeves, side panels and collar once, plus a front and back for every player, with roster.csv, sizes.txt and design.json." },
      { title: "Update status", body: "Change the status as the order moves through printing and dispatch." },
    ],
  },
  {
    id: "factory-glb",
    title: "Use your own 3D jersey models (.glb)",
    who: "Factories",
    link: { href: "/design", label: "Preview in 3D designer" },
    steps: [
      { title: "Export from CLO3D, Style3D or Blender", body: "Export your cloth-simulated jersey as a .glb file with each printable panel as its own mesh: front, back, sleeveLeft, sleeveRight, sideLeft, sideRight and collar (common aliases like front_panel, sleeve_l and neckband are recognized automatically)." },
      { title: "Keep baked Normal & AO maps", body: "Include baked cloth-fold normalMap and aoMap textures in the .glb material. KitLoom preserves them automatically while painting live colours, patterns, logos and player numbers on top." },
      { title: "Drop into public/models/", body: "Place jersey.glb (universal) or cut-specific files like male-v-short.glb or female-round-short.glb into public/models/. KitLoom auto-normalizes scale and framing, and falls back to the built-in .nds model whenever no .glb is present." },
    ],
  },
];

const FAQ = [
  { q: "Where is my design saved?", a: "In this browser on this device. Use Settings › Download this design to keep a copy or move it to another computer." },
  { q: "Can we use our own CLO3D or Blender 3D jersey models?", a: "Yes. Drop a .glb file named jersey.glb (or cut-specific like male-v-short.glb) into public/models/ with the 7 part meshes (front, back, sleeveLeft, sleeveRight, sideLeft, sideRight, collar). KitLoom automatically loads it via useGLTF and preserves baked Normal and AO maps." },
  { q: "Why does a colour look different when printed?", a: "Screens glow; fabric reflects. Stick to the factory's colour swatches for the closest match, and ask the factory for a printed swatch card for important colours." },
  { q: "My image looks blurry on the jersey.", a: "The file is too small for its print size. Upload a larger file (at least 150 DPI at print size) or make the image smaller." },
  { q: "Can I use an IPL, ISL or brand logo?", a: "Only with permission from the owner. Factories may refuse to print logos you don't have rights to." },
  { q: "The page says storage is full.", a: "Big images fill the browser's storage. Use smaller images, or download the design and start a new one." },
  { q: "Which size chart does the cutting plan use?", a: "A typical Indian teamwear chart for men's and women's fits, XS to 3XL. Players with no size are cut as M. Factories should replace it with their own chart." },
  { q: "Why is fabric use around 60–70%?", a: "The cutting plan packs each piece's bounding box. Packing by the real curved shapes, planned next, typically saves another 10–15%." },
];

export default function HowToPage() {
  return (
    <div className="min-h-screen bg-chalk">
      <SiteHeader />
      <div className="mx-auto flex max-w-[1180px] flex-wrap gap-10 px-5 py-10">
        <nav aria-label="Guides" className="flex-[1_1_220px] lg:max-w-[260px]">
          <div className="flex flex-col gap-1 lg:sticky lg:top-24">
            {(["Teams", "Factories"] as const).map((who) => (
              <div key={who} className="mb-3">
                <p className="m-0 px-3 pb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">For {who.toLowerCase()}</p>
                {GUIDES.filter((g) => g.who === who).map((g) => (
                  <a key={g.id} href={`#${g.id}`} className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-white hover:text-ink">
                    {g.title}
                  </a>
                ))}
              </div>
            ))}
            <a href="#faq" className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-white hover:text-ink">Questions</a>
            <Link href="/settings" className="mt-2 block rounded-lg px-3 py-2 text-sm font-semibold text-teal-dark hover:bg-white">Settings →</Link>
          </div>
        </nav>

        <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-8">
          <div>
            <h1 className="m-0 text-[34px] font-bold tracking-tight">How to use KitLoom</h1>
            <p className="mt-2 max-w-[640px] text-[16px] leading-relaxed text-slate-600">
              Teams design a kit in 3D, collect sizes, approve it and share a squad poster. Factories get a cutting plan with every piece at each player's size. Start with the five steps below, or jump to a guide.
            </p>
          </div>

          <section aria-label="Quick start" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {QUICK_START.map((q) => (
              <Link key={q.n} href={q.href} className="flex flex-col gap-1.5 rounded-xl border border-line bg-white p-4 hover:border-ink">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-thread font-display text-sm font-bold text-ink">{q.n}</span>
                <span className="font-semibold">{q.title}</span>
                <span className="text-[13px] leading-snug text-slate-600">{q.body}</span>
              </Link>
            ))}
          </section>

          {GUIDES.map((g) => (
            <section key={g.id} id={g.id} className="scroll-mt-24 rounded-2xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${g.who === "Teams" ? "bg-teal-soft text-teal-dark" : "bg-orange-100 text-orange-800"}`}>{g.who}</span>
                  <h2 className="mb-0 mt-2.5 text-[22px] font-bold tracking-tight">{g.title}</h2>
                </div>
                {g.link && (
                  <Link href={g.link.href} className="rounded-full border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">
                    {g.link.label} →
                  </Link>
                )}
              </div>
              {g.image && (
                <figure className="mb-0 mt-5 overflow-hidden rounded-xl border border-line bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.image.src} alt={g.image.alt} loading="lazy" className="block h-auto w-full" />
                  <figcaption className="border-t border-line bg-white px-4 py-2.5 text-xs text-slate-600">
                    {g.image.caption}
                  </figcaption>
                </figure>
              )}
              <ol className="mb-0 mt-5 flex list-none flex-col gap-4 p-0">
                {g.steps.map((s, i) => (
                  <li key={s.title} className="flex gap-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink font-display text-sm font-bold text-white">{i + 1}</span>
                    <div>
                      <p className="m-0 font-semibold">{s.title}</p>
                      <p className="mt-1 text-[15px] leading-relaxed text-slate-600">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          <section id="faq" className="scroll-mt-24 rounded-2xl border border-line bg-white p-6">
            <h2 className="m-0 text-[22px] font-bold tracking-tight">Questions</h2>
            <div className="mt-3 flex flex-col">
              {FAQ.map((f) => (
                <details key={f.q} className="border-t border-line py-3.5 first:border-t-0">
                  <summary className="cursor-pointer font-semibold">{f.q}</summary>
                  <p className="mb-0 mt-2 text-[15px] leading-relaxed text-slate-600">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
