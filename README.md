# KitLoom

**3D team-kit designer and print pipeline for India's sports teams and sublimation factories.**

Teams design a jersey on a real 3D body, collect every player's name, number and size, approve it and share a squad poster.
Factories get the order with a cutting plan: every piece at each player's own size, nested on their fabric roll, ready to print and cut.
Factories can put the designer on their own website under their own name (white-label, B2B).

---

## Screenshots

### Homepage & live 3D hero
![KitLoom homepage with live 3D jersey hero](./03_demo/03_prototype/kitloom-app/public/screenshots/home.png)

### 3D Jersey Designer
![3D jersey designer with templates, parts, and venue backdrop](./03_demo/03_prototype/kitloom-app/public/screenshots/design.png)

### Team Roster & Captain Approval
| Team Roster | Captain Approval |
| --- | --- |
| ![Team roster with sizes and back preview](./03_demo/03_prototype/kitloom-app/public/screenshots/roster.png) | ![Captain approval summary](./03_demo/03_prototype/kitloom-app/public/screenshots/approve.png) |

### Squad Lineup Poster
![Team lineup poster generator](./03_demo/03_prototype/kitloom-app/public/screenshots/poster.png)

### Factory Dashboard & Cutting Plan
| Factory Orders | Cutting Plan on Roll |
| --- | --- |
| ![Factory orders dashboard](./03_demo/03_prototype/kitloom-app/public/screenshots/factory.png) | ![Cutting plan nested on fabric roll](./03_demo/03_prototype/kitloom-app/public/screenshots/cutting-plan.png) |

---

## Run it

```bash
cd 03_demo/03_prototype/kitloom-app
npm install
npm run dev
# open http://localhost:3000
```

Needs Node.js 20 or newer. `npm run build` downloads Google Fonts (`next/font`), so the build machine needs internet.

---

## What's in the app

### For teams

| Page | What you can do |
| --- | --- |
| `/` | Homepage: live 3D hero over a blurred venue, kit gallery, the cutting plan and lineup poster, how it works, sports, factory section |
| `/design` | **3D designer.** Men's and women's fit on a body-shaped jersey built from 7 parts (front, back, 2 side panels, 2 sleeves, collar). Click a part to select it, then use the tabs: **Design** (picture templates such as Cross, City, Tackle, Nou Camp, plus "describe your kit"), **Colors**, **Text** (font and colours for names/numbers), **Logos** (Fabric.js editor: image fill, logos and text on any part, with a cut-piece guide), and **Pattern**, **Gradient**, **Names & #**. Cuts: cricket, football (V-neck), kabaddi (sleeveless), volleyball, esports, corporate. Blurred venue background per sport. Undo/redo, autosave, WhatsApp share |
| `/roster` | Player table (name, number, size, phone, paid), CSV import, WhatsApp size link, size summary, duplicate-number and missing-size checks, back preview per player |
| `/approve` | Captain approval: front and back, fit, sizes, price, total with GST, delivery dates, note to the factory |
| `/poster` | **Team lineup poster**: the kit's front plus every player's back in 3D with their own name and number, over the sport's venue. Square, Instagram portrait and story sizes; download PNG or share to WhatsApp/Instagram |
| `/settings` | Preferences (default fit, venue background, match sleeves/side panels, tips, print quality); download, open or start a new design; storage used |
| `/how-to` | Quick start and step-by-step guides for teams and factories, plus common questions |

### For factories

| Page | What you can do |
| --- | --- |
| `/factory` | Orders dashboard: status, filters, **Cutting plan** per order, and a per-player print ZIP (one PNG per piece, roster.csv, sizes.txt, design.json) |
| `/factory/nest` | **Cutting plan**: every piece at each player's size (size chart in `lib/sizing.ts`), nested on the roll width. Shows fabric metres, utilisation and cost. Download print sheets ZIP: a PNG per sheet with cut lines and labels, `cutting_map.svg` (opens in CorelDRAW), `cut_list.csv`, `summary.txt` |
| `/factory/settings` | **White-label setup**: factory name, logo, "Powered by KitLoom", price tiers, GST, minimum order, delivery days, roll width, fabric ₹/metre, and the colours the factory can print |

### Cap designer (headwear)

`/cap` (also linked as **Caps** in the jersey designer): a structured 6-panel cap in 3D with snapback or closed back. Click a part (front, side or back panels, brim, under brim, top button, strap) to colour it or give it a pattern; upload a front logo, add front and back text (embroidered look), pick the stitching and eyelet colour, and download a PNG.

### Designer extras

| Feature | Where |
| --- | --- |
| **Sleeves & Collars** | Toolbar: Short, Cap, or Sleeveless cuts; Round, V-neck, Polo, and Mandarin collars |
| **Gradients** | Gradient tab: 2 or 3 colours, linear (any angle) or radial; **Whole kit, seamless** flows across front, back, side panels, and sleeves |
| **Your own pattern** | Pattern tab: upload a repeating tile (PNG/JPG) with scale and angle controls |
| **Save & Open** | Header: saves the design to the backend (`/api/designs`) to load or delete anytime |
| **Viewer / Embed mode** | `/design?mode=viewer&design=<id>&embed=1` for embedding on a factory website |
| **Export SVG** | Footer: true-scale SVG (`1 unit = 1 cm`) with clipped artwork and a 10 cm calibration bar |
| **Custom `.glb` models** | Drop CLO3D / Style3D / Blender `.glb` jerseys into `public/models/` for automatic `useGLTF` loading with baked Normal & AO maps |

Designs autosave in the browser; **Save** also stores them on the server. Orders, roster and factory settings are still browser-only.

---

## How it fits together

One **DesignSpec** (`lib/design.ts`) drives everything: the 3D view, the flat previews, the poster and the print files. What the captain approves is exactly what the factory prints.

| File | Role |
| --- | --- |
| `lib/design.ts` | DesignSpec (Zod schema), parts, cuts (`PRODUCTS`), palette, roster checks |
| `lib/garment.ts` | Loads built-in encrypted `.nds` jersey models per fit, collar, and sleeve |
| `lib/glb-garment.ts` | Resolves drop-in CLO3D / Blender `.glb` models in `public/models/`, maps meshes to the 7 parts, normalizes scale, and preserves baked `normalMap` / `aoMap` |
| `lib/painter.ts` | Paints a part (fill, pattern, chest text, names/numbers, optional print-zone guides) at any resolution |
| `lib/overlays.ts` | Fabric.js artwork per part, rendered to transparent canvases |
| `components/designer/JerseyViewer.tsx` | React Three Fiber viewer with `useGLTF` `.glb` support (automatic `.nds` fallback), click-to-select parts, soft shadows, and venue backdrops |
| `components/designer/FabricEditor.tsx` | Fabric.js 2D editor for the selected part |
| `components/designer/ToolPanels.tsx` | Designer tabs and panels |
| `lib/backdrops.ts` | Blurred venue scenes per sport, drawn in code |
| `lib/sizing.ts` | Size chart (XS–3XL, men's and women's) and graded cut pieces in cm |
| `lib/nesting.ts` | Skyline nesting on the roll, multiple sheets, optional 90° rotation |
| `lib/marker.ts` | Cutting plan: print sheets, cutting map SVG, cut list |
| `lib/render3d.ts`, `lib/poster.ts` | Still 3D renders per player and the poster layout |
| `lib/print-zip.ts` | Per-player print ZIP |
| `lib/describe.ts` | Templates and rule-based "describe your kit" |
| `lib/factory.ts`, `lib/prefs.ts`, `lib/store.ts` | Factory settings, user preferences, design/order store with undo |

---

## Custom 3D Models (.glb)

KitLoom supports real cloth-simulated **CLO3D**, **Style3D**, or **Blender** `.glb` jerseys out of the box via `useGLTF`:

- Drop `jersey.glb` (universal) or cut-specific files like `male-v-short.glb`, `female-round-short.glb` into `03_demo/03_prototype/kitloom-app/public/models/`.
- Name the 7 printable meshes `front`, `back`, `sleeveLeft`, `sleeveRight`, `sideLeft`, `sideRight`, `collar` (common aliases like `front_panel`, `sleeve_l`, `neckband` are matched automatically).
- Baked `normalMap` and `aoMap` textures are preserved automatically while live colours, patterns, logos, and player numbers are painted on top. See [public/models/README.md](./03_demo/03_prototype/kitloom-app/public/models/README.md) for the full export guide.

---

## Placeholders to fill

- Prices, factory name, delivery, roll width, fabric price and printable colours: set them at `/factory/settings`.
- Size chart: replace the values in `lib/sizing.ts` with your factory's chart.
- Contact email and WhatsApp number in the homepage footer.

## Known limits (next steps)

1. **Storage**: everything is in the browser. Next: Supabase (Postgres + Auth) for designs, rosters and multi-tenant factories.
2. **Payments**: UPI split per player with Razorpay is not wired yet.
3. **Print resolution**: the browser makes up to 150 DPI. Next: a server print worker (skia-canvas, 300 DPI, ICC colour profiles).
4. **Nesting**: packs each piece's bounding box (about 60–67% fabric use). Next: true-shape nesting (typically 75–80%).
5. **3D model assets**: `.glb` loader (`useGLTF`) with baked Normal/AO map support is ready; drop production CLO3D / Style3D `.glb` cuts into `public/models/` to replace the built-in `.nds` fallback meshes.
6. **Language**: Tamil and Hindi UI (next-intl) and an LLM-based "describe your kit".
