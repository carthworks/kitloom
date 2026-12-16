# KitLoom — validation, 2027 roadmap and build prompt

Dec 16, 2026 · tkarthikeyan@gmail.com

## Summary

Verdict: go, but as a B2B tool for manufacturers, not a consumer jersey store. KitLoom is a 3D jersey configurator plus an automated print-file pipeline, sold to Indian sublimation manufacturers who today take orders over WhatsApp and redraw every design by hand.

- **What the customer sees:** pick a cut, apply colours, patterns, gradients, logos, names and numbers on a live 3D jersey, share it with the team, collect sizes and pay.
- **What the factory gets:** print-ready panel files per player (300 DPI or vector, colour-profiled), a size and roster sheet, and an order in its dashboard.
- **Why it can win:** global leaders (owayo, Spized, Custom Ink) sell their own kits; configurator vendors (Threekit, Hapticmedia, Zakeke) price for EU/US brands. Thousands of Indian units in Tiruppur, Coimbatore, Karur, Ludhiana and Jalandhar have neither.
- **First market:** cricket, kabaddi, football, corporate leagues, college fests and esports teams in Tamil Nadu, reached through 5–10 partner factories.

## Market validation

Demand is real and growing; the gap is tooling for Indian manufacturers, not another storefront.

- **Sublimated sportswear:** estimated at $6.8B in 2026, projected to reach about $18B by 2035, roughly 11.4% a year ([MarkWide Research](https://markwideresearch.com/sublimated-sportswear-market)).
- **Online share:** industry coverage reports over 55% of custom jersey sales now happen through online stores, often in small batches or single-piece runs ([The Interline](https://www.theinterline.com/?p=38254)).
- **3D configurator software:** about $850M in 2025, projected $1.45B by 2034 ([Intel Market Research](https://www.intelmarketresearch.com/global-d-configurator-forecast-market-market-27045)).
- **India price band:** factories list sublimation jerseys at roughly ₹250–₹475 per piece on IndiaMart ([example listing](https://m.indiamart.com/aiogroup)); retail POD sells them at ₹800–₹1,500 ([Qikink](https://qikink.com/blog/sublimation-t-shirt-printing/4/)).

| Player | Model | 3D designer | India focus | Gap KitLoom fills |
| --- | --- | --- | --- | --- |
| [owayo](https://owayo.com) | Own factory, D2C | Yes, 152 colours, AI logos | No | Not available to other factories |
| [Spized](https://www.spized.com/en/ordering-process) | Own factory, D2C | Yes, own logo forced on kit | No | Same |
| [Custom Ink](https://www.customink.com/products/sublimated-team-jerseys/1063) | US retailer | 2D Design Lab | No | Same |
| [Hapticmedia](https://hapticmedia.com/use-cases/jersey-design-maker/) / [Threekit](https://www.threekit.com/blog/3d-configurator-for-jersey-customization-1) | Enterprise SaaS | Yes | No | Priced and built for global brands |
| Zakeke / Kickflip | Shopify plugins | Basic 3D | Partial | No print-file automation for sublimation panels |
| [Qikink](https://qikink.com/custom-jerseys/) / [Printo](https://printo.in/p/custom-soccer-jerseys) | Indian POD | 2D | Yes | Retail only; factories can't white-label |
| IndiaMart factories | WhatsApp + phone | None | Yes | Everything: design, approval, files |

## Customers and business model

The manufacturer pays; teams use it free. Prices below are starting hypotheses to test in the validation plan.

| Plan | Who | Price (hypothesis) | Includes |
| --- | --- | --- | --- |
| Starter | Small sublimation unit, 1–3 cuts | ₹2,999 / month | Hosted designer on a subdomain, 3 jersey cuts, 50 orders/month, print-file export |
| Growth | Mid-size factory | ₹7,999 / month | Own domain + Shopify/WooCommerce embed, 10 cuts, unlimited orders, roster and split payment, WhatsApp approvals |
| Factory Pro | Large exporter | ₹19,999+ / month | Custom 3D cuts modelled, ICC profile per printer, API, multi-branch |
| Per-order add-on | Any plan | ₹5–15 per jersey | AI design generation, logo vectorising, AR preview link |

**Users of the designer:** team captains, PE teachers, corporate HR running league days, college fest committees, esports clans, local clubs.

**Secondary revenue (later):** a marketplace where independent designers sell kit templates, with a revenue share.

## 2027 roadmap

Each quarter ends at a gate; the next quarter starts only once that gate is met.

| Quarter | Focus | Work | Gate to move on |
| --- | --- | --- | --- |
| Q1 (Jan–Mar) | Validate + MVP | 3 factory pilots; 3 cuts, core tools; print files by hand; Razorpay checkout | 3 paying factories |
| Q2 (Apr–Jun) | Team workflow | Roster + size links; WhatsApp approvals; auto print-file ZIP; Tamil + Hindi UI | 20 orders a month |
| Q3 (Jul–Sep) | AI + accuracy | Describe-your-kit AI; logo vectorise; ICC soft-proofing; AR preview links | 10 paying factories |
| Q4 (Oct–Dec) | Scale | Shopify/Woo embed; custom domains; template marketplace; new clusters: Punjab | 30 paying factories |

The moat is built in Q2: automated print files plus roster and payments make the tool hard to replace. AI features follow once the core loop works.

## Tech stack

One design document drives both the 3D preview and the print file, so what the captain approves is exactly what the factory prints.

| Layer | Choice | Why |
| --- | --- | --- |
| App framework | Next.js (App Router), TypeScript, Tailwind, shadcn/ui | Same base as BuildReal 3D; server actions for orders |
| 3D viewer | React Three Fiber + drei, three.js WebGPURenderer with WebGL2 fallback | Fast on mid-range Android phones |
| 3D assets | glTF per cut, Meshopt geometry, KTX2 textures; meshes built in CLO3D or Style3D from real sewing patterns | Texture layout matches the physical panels |
| Design surface | Konva (or Fabric.js) on an offscreen canvas in texture space, applied as the jersey texture | Single source of truth for preview and print |
| Design data | JSON design spec (zones, colours, pattern, logos, text, roster), versioned with Zod schema | Re-renderable at any resolution |
| Print pipeline | Job queue (Inngest or BullMQ) → Node worker with Skia (skia-canvas) for 300 DPI TIFF/PDF per panel, ICC conversion via ImageMagick/Ghostscript, vtracer for logo vectorising | Files a RIP can print without rework |
| Data and storage | Postgres (Supabase or Neon) + Drizzle; Cloudflare R2 for files | Cheap egress for large print files |
| Auth and tenants | Supabase Auth or Clerk; one tenant per manufacturer, custom domains | White-label |
| Payments | Razorpay (UPI, split links), GST invoices | Indian teams pay per player |
| Messaging | WhatsApp Business Cloud API for approvals and size collection | Where captains already are |
| AI | Hosted image model for pattern ideas; BiRefNet/rembg for background removal; LLM for "describe your kit" → design spec JSON | Fast enough for live users |
| AR | `<model-viewer>` with GLB (Android) and USDZ (iOS) | No app install |
| Hosting | Vercel for the app; Fly.io or Railway for print workers | Workers need long jobs and native libs |
| Analytics and quality | PostHog, Sentry, Playwright visual tests on renders | Catch broken textures before customers do |

## Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Factories won't change from WhatsApp workflows | No adoption | Start done-for-you: KitLoom makes their print files for a month, then hands over the tool |
| Screen colours differ from sublimated fabric | Returns, angry teams | Fixed printable palette per factory, ICC soft-proofing, physical swatch card shipped to partners |
| 3D model of each cut is costly | Slow onboarding | 6 standard cuts shared by all tenants; custom cuts only on Factory Pro |
| Customers upload IPL, ISL or brand logos | Legal exposure for factory and KitLoom | Logo-similarity check, terms that put liability on the uploader, manual review flag |
| Low-res logos | Blurry prints | Upload check with minimum DPI at print size, one-click vectorise |
| Big players enter India | Price pressure | Lock in factories with print pipeline, roster and payments, not just the 3D view |

## 30-day validation plan

Go ahead with the full build only if at least 3 factories pay for the pilot by day 30.

- [ ] Week 1: interview 10 sublimation units in Tiruppur, Coimbatore and Karur. Ask hours spent per order on artwork, revisions per order, and how orders arrive.
- [ ] Week 1: collect 20 real past orders (design brief + final print file) to learn their file formats and panel templates.
- [ ] Week 2: one landing page in KitLoom branding plus a clickable 3D demo of one cricket cut; share it with 30 team captains and college fest committees.
- [ ] Week 3: concierge pilot with 2–3 factories: teams design in the demo, KitLoom produces print files by hand, and the time saved is measured.
- [ ] Week 4: ask each pilot factory to pay ₹2,999 for month two.

| Metric | Target by day 30 |
| --- | --- |
| Factory interviews done | 10 |
| Factories saying artwork takes over 1 hour per order | 6 of 10 |
| Teams completing a design in the demo | 20 |
| Pilot factories paying for month two | 3 |

## Build prompt (vibe-code)

Paste the block below into Claude Code, Cursor, v0 or Lovable as the first message. The brand colours and fonts are a proposed KitLoom identity (the loom nods to the textile clusters it serves); swap the hex values if you settle on other colours.

```markdown
# Build: KitLoom (MVP)

You are a senior full-stack engineer and product designer. Build a production-quality MVP of
**KitLoom**: a white-label 3D jersey configurator for Indian sublimation manufacturers.
Teams design a jersey on a live 3D model, share it, collect player names, numbers and sizes,
and pay. The factory receives print-ready files per player.

## Brand: KitLoom
- Personality: confident, crafted, sporty, local. Built for India's textile clusters, global quality.
  Tagline: "Design the kit. We handle the print."
- Logo: wordmark "kitloom" in lowercase, bold geometric sans, with three woven thread lines
  forming a small jersey outline before the word. Build it as an inline SVG component <KitLoomLogo/>.
- Colours (CSS variables, light + dark themes):
  - --kl-ink: #111827 (primary text, dark bg)
  - --kl-teal: #0E7C7B (loom teal, primary brand colour, headers, selected states)
  - --kl-thread: #FF6B2C (thread orange, primary accent, CTAs)
  - --kl-lime: #C6F432 (signal lime, small highlights and badges only)
  - --kl-chalk: #FAFAF7 (off-white background)
  - --kl-line: #E5E7EB (borders, panels)
  - Success #16A34A, Warning #F59E0B, Error #DC2626
- Type: "Sora" for headings, "Inter" for UI, "Noto Sans Tamil" for Tamil text.
- Shape: 12px radius on cards, 999px on pills, 1px borders in --kl-line, no heavy shadows.
- Motion: quick (150-200ms) ease-out; a short thread-stitch underline animation on save/approve.
- UI copy: short, friendly, Indian English; Tamil and Hindi translations via next-intl.

## Tech stack (use exactly this)
- Next.js 15+ App Router, TypeScript strict, Tailwind CSS v4, shadcn/ui, lucide-react
- 3D: @react-three/fiber, @react-three/drei, three (WebGPURenderer with WebGL2 fallback)
- 2D texture editor: Konva (react-konva) on an offscreen canvas used as the jersey texture
- State: Zustand with undo/redo (history middleware)
- Validation: Zod; DB: Postgres + Drizzle ORM (Supabase); storage: Cloudflare R2 (S3 API)
- Auth: Supabase Auth (email OTP + Google), multi-tenant by manufacturer
- Payments: Razorpay (UPI, payment links per player)
- Jobs: Inngest for print-file generation; worker uses skia-canvas to render 300 DPI panels
- i18n: next-intl (en, ta, hi); analytics: PostHog; errors: Sentry

## Core data model
- Tenant(id, name, slug, customDomain, brandColors, printerIccProfile)
- Product(id, tenantId, sport, cutName, glbUrl, uvTemplateUrl, zones[], basePriceInr, moq)
- Zone(id, name: front|back|sleeveL|sleeveR|collar|sidePanel, uvRect)
- Design(id, productId, spec JSON, status: draft|shared|approved|ordered, version)
- DesignSpec = { zones: {zoneId: {fill: color|gradient|pattern, patternId?, scale, angle, colors[]}},
  logos: [{assetId, zoneId, x, y, scale, rotation}], texts: [{kind: name|number|custom, font,
  color, outline, zoneId, x, y, size}], roster: [{playerName, number, size, paid}] }
- Order(id, designId, tenantId, qty, amountInr, gstInr, status), PrintJob(id, orderId, status, files[])

## Screens
1. Landing page (KitLoom brand): hero with a rotating 3D jersey, "Design your team kit in 3D",
   sports chips (Cricket, Kabaddi, Football, Esports, Corporate), how-it-works in 3 steps, CTA.
2. Product picker: grid of cuts per sport with price per piece and MOQ.
3. Designer (the main screen), layout like a pro configurator:
   - Left icon rail: Design, Color, Pattern, Gradient, Number, Name, Text, Logo
   - Left panel: tools for the selected rail item (pattern grid, scale and angle sliders,
     colour swatches + custom picker, zone selector chips)
   - Centre: R3F canvas, orbit controls, front/back/side quick views, soft studio lighting,
     fabric normal map, auto-rotate toggle
   - Top bar: design name, undo/redo, Preview names & numbers, Share, Save
   - Bottom bar: unit price for N pieces in INR, quantity discount badge, estimated delivery
     date, primary "Continue" button in --kl-thread
   - Mobile: canvas on top, tools in a bottom sheet
4. Logo upload: drag-drop, auto background removal, low-DPI warning at print size,
   drag to place on the 3D model (raycast onto the mesh, map hit UV to the texture canvas)
5. Team roster: table with name, number, size; import CSV; "share link to collect sizes";
   preview each player's back on the 3D model
6. Share and approve: public read-only 3D link + WhatsApp share button; captain approves
7. Checkout: per-team or per-player Razorpay links, GST invoice
8. Factory dashboard (tenant admin): orders list, design preview, download print ZIP
   (one PDF/TIFF per panel per player + roster CSV + size summary), status updates

## Key technical rules
- ONE DesignSpec drives both the 3D preview texture and the print renderer. Never draw the
  preview separately.
- Texture canvas = UV template size (e.g. 4096x4096 preview, 300 DPI at real panel size for print).
- Patterns are SVG tiles recoloured with the chosen 2 colours; gradients are linear/radial per zone.
- Seams: respect zone uvRects; text and logos cannot cross a seam (snap and warn).
- Use a fixed printable palette per tenant; show a "may print differently" hint for custom colours.
- Lazy-load the 3D canvas; Draco/Meshopt + KTX2 assets; target 60fps on a mid-range Android.
- Autosave drafts every 5 seconds; keyboard shortcuts (Ctrl+Z / Ctrl+Y, R to rotate).
- Accessibility: all tools keyboard reachable, colour swatches have names, WCAG AA contrast.

## Seed data
- One tenant "KitLoom Demo Factory", 3 cuts: Cricket round-neck, Football V-neck, Kabaddi sleeveless.
- 12 patterns (stripes, chevrons, topography, cracked, halftone, kolam-inspired, camo, waves...).
- Use a placeholder jersey GLB with UVs if no model is supplied; structure code so real
  CLO3D exports drop in by replacing /public/models/*.glb and matching UV templates.

## Build order
1. Scaffold, brand tokens, logo, layout shell, landing page
2. 3D viewer + texture canvas + Color and Pattern tools (zone-based)
3. Gradient, Text, Name and Number tools, Logo upload and placement
4. Save/share/approve, roster, pricing bar
5. Razorpay checkout, factory dashboard, print-file worker
6. i18n (Tamil, Hindi), polish, tests (Vitest + Playwright screenshots of renders)

After each step, run the app, fix errors, and show me what changed before moving on.
Ask me before adding any paid third-party service not listed here.
```
