# The Hold: a screen and a shop for Credits (2026-12-30)

**Status:** the owner approved the list and adding the Hold screen to build step 3, on two conditions: every name fits the lore, and
each item says what generated art it needs. The names below are Claude's; the owner approved the step 3 names (Longshore Net, the
Wreck-Teller's Word, the Bloom, Ember and Dawn Wakes) on 2027-01-01. Not built.

## Rules
- Nothing here is ever needed to finish anything. Supplies never expire.
- Credits never buy fuel, Lumen, stats, endings or faction standing. Remedies for the Static's strains stay sold for Lumen.
- Trails, hulls and music already earned by playing stay earned (`shared/src/unlockables.ts`). The shop sells only new looks.
- Prices live in one shared file. Each DLC region adds its own rows; it never changes old ones.
- Meaning never by colour alone, and every effect has a still version for reduced motion.

## The list
Prices are first guesses: a full 20-unit haul of raw goods sells for about 80 to 240 Credits today.
"King" is a still painting. "Kling" is a generated clip, which costs credits and needs the owner's OK each time.

| Name | What it is | Why it fits | Credits | Art needed | Build |
|---|---|---|---|---|---|
| Longshore Net | 10 more spaces for one gathering run | The Great Station is a working harbor | 60 | King: item picture | Step 3 |
| The Wreck-Teller's Word | Shows which wreck holds the most today | Harbor gossip, bought at the dock | 30 | King: item picture | Step 3 |
| Ilsabet's Storm Leaf | Shows where this week's Static sits | She draws the charts, and they change when unrolled | 80 | King: item picture. Kling: a short loop of ink moving on a chart | Step 6 |
| Riding-Lamp | One safe resting spot placed on a trip | The Lamplighters' own small lamps | 120 | King: item picture. The flame is drawn in code | Step 6 |
| Homing Bell | Marks where her Wisp dropped its Lumen | A harbor bell for finding the way back | 100 | King: item picture. The swing and ring are code | Step 6 |
| Bloom, Ember and Dawn Wakes | Three engine trails | Her ship echoes the Slow Bloom, the Ember Ark and the Dawnward | 400 each | None: her painted flame, tinted | Step 3 |
| First Light, Hearth and Rest Glows | Three Wisp glows; blue-white stays the default | Three of the Seven Hours | 500 each | None: code | Step 6 |
| Harbor Lights | Lights along her hull; the nameplate stays blank | The Station's lamps, worn on the ship | 700 | None: code. Refit when she gets her new ship | Step 3 |
| Hearth Cushion, Terrace Planter, Basin Lamp | Decorations for your berth | From the Hearths, the Growing Place and the First Light basin | 300, 800, 1,500 | King: item pictures. One 3D model each | Step 3 |
| Ward Wool | A gift for Tamsin | Blankets for the ward. Soup is already her road | 40 | King: gift and keepsake pictures | Step 3 |
| Margin Paper | A gift for Ilsabet | She draws past the edge of the page | 80 | King: gift and keepsake pictures | Step 3 |
| Coat Thread | A gift for Calend | He keeps it and never sews it: his last patch stays unfinished, as the lore says | 80 | King: gift and keepsake pictures | Step 3 |

**The shop itself:** one King painting of a counter at the Great Station. Optional Kling clip: the same counter with lamps swaying.

**Total:** 15 King pictures (5 supplies, 3 decorations, 3 gifts, 3 keepsakes, 1 counter), 3 small 3D models, and 2 Kling clips, one of them optional.

## Checked against the lore
Every new name was searched for in `docs/lore`, the plan and `packages/shared/src` and is unused, except "riding-lamp", which is the lore's own
word for the Lamplighters' lamps. Dropped: lamp oil for Calend (the Wayfarer gives it to the player), soup (Tamsin's road), and gold and purple
trails (already earned in the app).

## Before building
The Hold screen, the purchases table and the exact server rules need their own section here first. A new table needs a backup version from the crew board.
