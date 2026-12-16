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
