# Custom 3D Jersey Models (.glb)

Drop any cloth-simulated **CLO3D**, **Style3D**, or **Blender** `.glb` file into this folder (`public/models/`) to automatically upgrade the 3D viewer — no code changes needed. If no matching `.glb` is present, KitLoom seamlessly falls back to the built-in `.nds` models.

## File naming (checked in priority order)

1. `{fit}-{collar}-{sleeve}.glb` — e.g. `male-v-short.glb`, `female-round-long.glb`, `male-polo-short.glb`
2. `{fit}-{collar}.glb` — e.g. `male-v.glb`, `male-round.glb`
3. `{fit}.glb` — e.g. `male.glb`, `female.glb`
4. `jersey.glb` — universal fallback for all cuts & fits

Where:
- `fit`: `male` | `female`
- `collar`: `round` | `v` | `polo` | `mandarin` (matches `collarOf(spec)`)
- `sleeve`: `short` | `long` | `sleeveless` (matches `sleeveOf(spec)`)

## Mesh naming for the 7 selectable parts

Name each printable mesh (or its material) in Blender / CLO3D so KitLoom maps it automatically:

| KitLoom Part | Recommended Mesh Name | Also Recognized Automatically |
| --- | --- | --- |
| Front panel | `front` | `front_panel`, `torso_front`, `chest` |
| Back panel | `back` | `back_panel`, `torso_back`, `rear` |
| Left sleeve | `sleeveLeft` | `sleeve_l`, `left_sleeve`, `arm_l` |
| Right sleeve | `sleeveRight` | `sleeve_r`, `right_sleeve`, `arm_r` |
| Left side panel | `sideLeft` | `side_l`, `left_side`, `gusset_l` |
| Right side panel | `sideRight` | `side_r`, `right_side`, `gusset_r` |
| Collar | `collar` | `neck`, `neckband`, `neck_rib` |

Any extra meshes (such as a woven neck tag, buttons, or stitching details) are kept and rendered with their original `.glb` materials.

## Export tips for owayo-grade realism

- **Units / scale**: Any scale (mm, cm, or metres) works — KitLoom auto-normalizes the jersey height to `0.75 m` and centers it for the camera.
- **UVs**: Unwrap each part cleanly into `[0, 1] × [0, 1]` UV space (upright, right-side up) so patterns, logos, and player numbers align cleanly.
- **Baked Normal & AO maps**: Include a baked `normalMap` (cloth wrinkles + stitched hems) and optional `aoMap` in the `.glb` material — KitLoom automatically preserves them while applying live sublimation colours, patterns, and artwork on top.
