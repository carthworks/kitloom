# KitLoom

**3D team-kit designer and print pipeline for India's sports teams and sublimation factories.**

Teams design a jersey on a real 3D body, collect every player's name, number and size, approve it and share a squad poster.
Factories get the order with a cutting plan: every piece at each player's own size, nested on their fabric roll, ready to print and cut.
Factories can put the designer on their own website under their own name (white-label, B2B).

---

## Screenshots

### Homepage & live 3D hero
![KitLoom homepage with live 3D jersey hero](./public/screenshots/home.png)

### 3D Jersey Designer
![3D jersey designer with templates, parts, and venue backdrop](./public/screenshots/design.png)

### Team Roster & Captain Approval
| Team Roster | Captain Approval |
| --- | --- |
| ![Team roster with sizes and back preview](./public/screenshots/roster.png) | ![Captain approval summary](./public/screenshots/approve.png) |

### Squad Lineup Poster
![Team lineup poster generator](./public/screenshots/poster.png)

### Factory Dashboard & Cutting Plan
| Factory Orders | Cutting Plan on Roll |
| --- | --- |
| ![Factory orders dashboard](./public/screenshots/factory.png) | ![Cutting plan nested on fabric roll](./public/screenshots/cutting-plan.png) |

---

## Run it

```bash
npm install
npm run models   # builds the encrypted 3D models (public/models/*.nds); already included, re-run after changing lib/body.ts or the key
npm run dev
# open http://localhost:3000
```

Needs Node.js 20 or newer.

**Per client (white-label):** put a different model key in `.env.local`, then run `npm run models` again:

```bash
NEXT_PUBLIC_KITLOOM_MODEL_KEY=some-long-random-string-for-this-client
KITLOOM_DATA_DIR=/var/kitloom-data   # optional: where saved designs are stored (default ./.data)
```

`npm run build` downloads Google Fonts (`next/font`), so the build machine needs internet.

---

## What's in the app

### For teams

| Page | What you can do |
| --- | --- |
| `/` | Homepage: live 3D hero (with Men/Women fit & Venue/Studio lighting toggles), 3D studio highlights, kit gallery, cutting plan, lineup poster, 3D cap designer callout, how it works, sports, factory section |
| `/design` | **3D designer.** 24 built-in men's and women's contoured cuts (4 collars: Round, V-neck, Polo, Mandarin × 3 sleeve cuts: Short, Cap, Sleeveless) built from 7 parts (front, back, 2 side panels, 2 sleeves, collar). PBR studio/stadium atmosphere (`StudioAtmosphere`), subtle cloth breeze, micro-knit bump texture, preview-only coverstitching, and a **Placement guides** toggle. Click a part to select it, then use the tabs: **Design** (picture templates such as Cross, City, Tackle, Nou Camp, plus "describe your kit"), **Colors**, **Text** (font and colours for names/numbers), **Logos** (Fabric.js editor: image fill, logos and text on any part, with a cut-piece guide), and **Pattern**, **Gradient**, **Names & #**. Cuts: cricket, football (V-neck), kabaddi (sleeveless), volleyball, esports, corporate. Undo/redo, autosave, WhatsApp share |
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

`/cap` (also linked as **Caps** in the jersey designer): a structured 6-panel cap in 3D with snapback or closed back. Click a part (front, side or back panels, brim, under brim, top button, strap) to colour it or give it a pattern; upload a front logo, add front and back text (embroidered look), pick the stitching and eyelet colour, and download a PNG. The cap model is built by `npm run models` into `public/models/cap-*.nds` like the jerseys (`lib/cap-model.ts`, build-time only).

### Designer extras

| Feature | Where |
| --- | --- |
| **Collars & Sleeves** | Toolbar: Round, V-neck, Polo, or Mandarin collars × Short, Cap, or Sleeveless cuts (24 encrypted `.nds` variants across Men's & Women's fits). Kabaddi starts sleeveless; any kit can switch |
| **3D studio & cloth realism** | Live 3D viewport: PBR softbox IBL, studio planar floor reflections (`MeshReflectorMaterial`), volumetric stadium/studio light beams, GPU-instanced air particles, subtle GPU cloth-breeze animation (`prefers-reduced-motion` aware), procedural micro-knit bump & sheen, and preview-only double-needle coverstitching & flatlock seams |
| **Placement guides** | Toolbar toggle overlays dashed chest logo, front number, back name/number, and sleeve patch guides in the 3D preview only (never printed) |
| **Gradients** | Gradient tab: 2 or 3 colours, linear (any angle) or radial; **Whole kit, seamless** runs one gradient from collar to hem across front, back, side panels and sleeves, matching at every seam |
| **Your own pattern** | Pattern tab: upload a repeating tile (PNG/JPG); scale and angle apply; transparent areas show the part colour |
| **Save & Open** | Header: saves the design to the backend (`/api/designs`), Open lists saved designs to load or delete |
| **Viewer mode** | Header eye button: only the 3D jersey (Esc to exit). Links: `/design?mode=viewer&design=<id>` opens a saved design in viewer mode; add `&embed=1` to hide the exit button (for embedding in a factory website) |
| **Export SVG** | Footer: every cut piece for one size (or one roster player's size) at true scale, 1 unit = 1 cm, artwork clipped to each piece, with a 10 cm check bar |
| **Custom `.glb` models** | Drop CLO3D / Style3D / Blender `.glb` jerseys into `public/models/` for automatic `useGLTF` loading with baked Normal & AO maps |

Designs autosave in the browser; **Save** also stores them on the server. Orders, roster and factory settings are still browser-only.

---

## How it fits together

One **DesignSpec** (`lib/design.ts`) drives everything: the 3D view, the flat previews, the poster and the print files. What the captain approves is exactly what the factory prints.

| File | Role |
| --- | --- |
| `lib/design.ts` | DesignSpec (Zod schema), parts, cuts (`PRODUCTS`), palette, roster checks |
| `lib/body.ts` | **Build-time only.** Parametric contoured men's/women's jersey with smooth shoulders and natural chest drape across 4 collars × 3 sleeve cuts (24 `.nds` models); each part its own surface with UVs and cut-piece outlines. Never shipped to the browser |
| `scripts/build-models.ts` | `npm run models`: runs `lib/body.ts` and writes `public/models/*.nds` and `lib/generated/garment-data.json` |
| `lib/nds.ts` | **NDS format** and `NDSLoader`: quantised geometry, deflate-compressed, AES-256-GCM encrypted |
| `lib/garment.ts`, `lib/garment-data.ts` | Loads the jersey with NDSLoader (cached per fit, collar, and sleeve); cut-piece outlines from the generated data |
| `lib/glb-garment.ts` | Resolves drop-in CLO3D / Blender `.glb` models in `public/models/`, maps meshes to the 7 parts, normalizes scale, and preserves baked `normalMap` / `aoMap` |
| `lib/cap.ts`, `lib/cap-model.ts`, `components/cap/CapViewer.tsx` | 6-panel 3D cap spec, build-time mesh generator (`cap-snapback.nds`, `cap-closed.nds`), and 3D cap viewer |
| `app/api/designs`, `lib/server/design-store.ts` | Save/load backend: validated designs stored as JSON files (swap for a database later) |
| `lib/svg-export.ts` | True-scale SVG export |
| `lib/painter.ts` | Paints a part (fill, pattern, seamless whole-kit gradients, chest text, names/numbers, and preview-only coverstitching & placement guides) at any resolution |
| `lib/overlays.ts` | Fabric.js artwork per part, rendered to transparent canvases |
| `components/designer/JerseyViewer.tsx` | React Three Fiber viewer with `useGLTF` `.glb` support (automatic `.nds` fallback), GPU cloth-breeze vertex shader, micro-knit bump & PBR sheen, click-to-select parts, soft shadows, and studio/venue backdrops |
| `components/three/StudioAtmosphere.tsx` | PBR softbox `<Environment>` IBL, studio planar floor reflections (`MeshReflectorMaterial`), Fresnel volumetric light beams, and GPU-instanced atmospheric particles |
| `components/three/FitView.tsx` | Auto-frames camera distance to fit `.nds` and `.glb` garments |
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

- Drop `jersey.glb` (universal) or cut-specific files like `male-v-short.glb`, `female-round-short.glb` into `public/models/`.
- Name the 7 printable meshes `front`, `back`, `sleeveLeft`, `sleeveRight`, `sideLeft`, `sideRight`, `collar` (common aliases like `front_panel`, `sleeve_l`, `neckband` are matched automatically).
- Baked `normalMap` and `aoMap` textures are preserved automatically while live colours, patterns, logos, and player numbers are painted on top. See [public/models/README.md](./public/models/README.md) for the full export guide.

---

## Placeholders to fill

- Prices, factory name, delivery, roll width, fabric price and printable colours: set them at `/factory/settings`.
- Size chart: replace the values in `lib/sizing.ts` with your factory's chart.
- Contact email and WhatsApp number in the homepage footer.

## Known limits (next steps)

1. **Storage**: designs can be saved to the server (JSON files, no login). Orders, rosters and factory settings are still in the browser. Next: Postgres + auth so each factory only sees its own designs.
2. **Payments**: UPI split per player with Razorpay is not wired yet.
3. **Print resolution**: the browser makes up to 150 DPI. Next: a server print worker (skia-canvas, 300 DPI, ICC colour profiles).
4. **Nesting**: packs each piece's bounding box (about 60–67% fabric use). Next: true-shape nesting (typically 75–80%).
5. **3D model assets**: `useGLTF` `.glb` loading with baked Normal and AO map support is ready; drop production CLO3D / Style3D / Blender `.glb` cuts into `public/models/` to replace the 24 built-in encrypted `.nds` fallback meshes. The browser key for `.nds` stops casual copying, not a determined reverse-engineer.
6. **Language**: Tamil and Hindi UI (next-intl) and an LLM-based "describe your kit".
