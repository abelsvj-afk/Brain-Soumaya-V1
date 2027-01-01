# The Static's art (docs/specs/static-swells-and-first-knot-2027-01-01.md)

The app finds these by file name (`packages/web/src/components/StaticLooks.tsx`, `StaticArt`). A missing file falls back to
the drawn look, so a new file dropped here in the same name shows with no code change.

All from King's Duet set (`art/gamification-2026-12-30`, `docs/lore/art/static-duet-2027-01-01/`, owner-approved keepers).

| Name | Still | Loop | Used for |
| --- | --- | --- | --- |
| `regard-leak` | frame of the loop | `static-regard-leak-clip.mp4` | A world's Static card, and the veil over a world under Static |
| `strain-siphon` | pick v4 | `strain-siphon-clip.mp4` | The strain on the card and on her trip |
| `strain-haze` | pick v1 | `strain-haze-clip.mp4` | 〃 |
| `strain-drag` | pick v2 | `strain-drag-clip.mp4` | 〃 |
| `strain-crackle` | pick v1 | `strain-crackle-clip.mp4` | 〃 |
| `strain-greying` | pick v4 | `strain-greying-clip.mp4` | 〃 |
| `knot-grip` | pick v1 | `knot-grip-clip.mp4` | The Grip on the card |

**Loops** are cropped to the centre 1600×900 of each 1920×1080 clip (owner, 2027-01-01: "Crop them … Just do it"), which
also cuts away the corner marks, scaled to 854×480, 24 fps, no sound, with the last 0.6 s cross-faded into the first so they
loop without a jump. VP9 `-crf 40` webm and H.264 `-crf 30 -preset slow -movflags +faststart` mp4. **Stills** are 960 px
wide webp at quality 70. To replace one, drop a file with the same name here.
