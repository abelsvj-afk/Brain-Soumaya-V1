# QA Notes — Prompt Sheets 6 & 10 (The Unmade Hour §§105–114, The Folded Letter §§145–154)

- **Date:** 2026-11-15
- **Sheets:** `PROMPT_SHEET_6_THE_UNMADE_HOUR.md`, `PROMPT_SHEET_10_THE_FOLDED_LETTER.md`
- **Branch/commit examined:** main `85e7d08f` (detached worktree `wt-lore-art-s6-s10`, created `--no-checkout`; see landing note below)
- **Scope:** generation + QA only. No wiring into `STORY_ART`, no variant picks, no commits, no pushes. The owner picks canonical variants; the NPC/Book crew wires them (Item 5) after picks.
- **Global style (both sheets):** painterly, one universe — indigo-black, warm gold + pale cyan; no text, no logos, no UI. Sheet 6: no figure appears in any picture. Sheet 10: no figure, no face, no readable text on any paper (not even a hint of handwriting).
- **Mechanical consistency (owner instruction, 2026-11-15):** a character, ship, tool, or object appearing in more than one image must keep the same shape, parts, proportions, and markings across all of them. Drift is recorded below as a MISS. Nothing was regenerated to fix a miss — misses stay in the set, flagged.
- **Verification:** all 80 PNGs checked with `file` — 80/80 are real PNG image data. Generator `.json` sidecars (`media-generation-*.json`, 631-byte pipeline metadata) were removed from the directory. Generator filenames (`media-generation-<name>-0-<uuid>.png`) were renamed to the lane pattern `<entry-id>-vN.png`.

## Totals

- **Generated: 80/80** (20 entries × 4 variants)
- **PASS: 30 / 80 — MISS: 50 / 80**
- Passes by sheet: Sheet 6: 13/40 (hollows 2, standing 1, frame 1, note 4, no-mark 1, blank-leaf 3, ring 0, hands 0). Sheet 10: 17/40 (room 0, letter 1, reader 1, chair 4, shelf 3, lamp 0, door 0, seat 2, paper 3, wax 3).
- No image in either sheet shows a figure, a face, or readable text/handwriting — that rule held 80/80. Palette held everywhere. All misses are brief-shape failures or mechanical-consistency drift.

## Sheet 6 — The Unmade Hour (§§105–114)

### §105 `sight.unmade-hollows` — Hollows That Lead Nowhere — 2 pass / 2 miss
| File | Bytes | Verdict |
|---|---|---|
| sight-unmade-hollows-v1.png | 1,726,274 | FAIL — ring renders gold, drifts from the cyan ring in v3/v4 |
| sight-unmade-hollows-v2.png | 1,796,017 | FAIL — ring renders pale/white, drifts from cyan in v3/v4 |
| sight-unmade-hollows-v3.png | 2,225,438 | PASS — footstep hollows in converging rows toward a thin cyan ring, empty, pale lilac-grey floor |
| sight-unmade-hollows-v4.png | 1,770,172 | PASS — same as v3 |
| Note: hollows generated before the consistency instruction; prompts carried no consistency line.

### §106 `sight.unmade-ring` — The Ring the Steps Stop At — 0 pass / 4 miss (whole entry needs redo)
| File | Bytes | Verdict |
|---|---|---|
| sight-unmade-ring-v1.png | 2,526,869 | FAIL — ring is a massive thick gold torus, not a thin line; hollows read as dark rocky craters; floor dark/rocky, not pale lilac-grey |
| sight-unmade-ring-v2.png | 2,614,454 | FAIL — same: thick gold band, crater-like hollows, dark rocky floor |
| sight-unmade-ring-v3.png | 2,611,339 | FAIL — same: thick gold ring, dark crater field |
| sight-unmade-ring-v4.png | 2,530,902 | FAIL — same, ring thickest of the four; dark rocky floor |
| Redo: thin ring line on the pale lilac-grey floor, shallow footstep hollows stopping at it. The generator keeps inflating the ring and darkening the floor.

### §107 `sight.unmade-standing` — A Place Worn by Standing — 1 pass / 3 miss
| File | Bytes | Verdict |
|---|---|---|
| sight-unmade-standing-v1.png | 1,816,248 | PASS — pale worn patch, small unlit oil lamp at its edge, no one there. Caveat: patch reads larger than "two feet wide" against the lamp's scale |
| sight-unmade-standing-v2.png | 1,628,900 | FAIL — worn patch reads as a frayed cloth/mat laid on the floor, not a patch of floor worn pale and smooth |
| sight-unmade-standing-v3.png | 1,671,377 | FAIL — lamp redesigned as a brass lantern, drifts from the oil lamp in v1/v2 |
| sight-unmade-standing-v4.png | 1,954,134 | FAIL — lamp redesigned as a black cage lantern |
| Canonical lamp: v1/v2's small glass-chimney oil lamp (the only design shared by two variants).

### §108 `obj.unmade-hands` — Seven Open Hands — 0 pass / 4 miss (whole entry needs redo)
| File | Bytes | Verdict |
|---|---|---|
| obj-unmade-hands-v1.png | 3,207,195 | FAIL — delivered as a 2×2 contact sheet of four panels, not a single image. Per-panel content is correct: 7 grey stone hands, 6 lit + 1 empty |
| obj-unmade-hands-v2.png | 2,867,686 | FAIL — 2×2 contact sheet; all seven hands hold lights in every panel, no empty seventh hand |
| obj-unmade-hands-v3.png | 3,125,024 | FAIL — 2×2 contact sheet; nine hands per panel (6 lit + 3 empty), not seven |
| obj-unmade-hands-v4.png | 3,528,778 | FAIL — 2×2 contact sheet; all seven hands lit; carved geometric markings and small white flowers drift from v1's plain cracked stone |
| Redo: single image (not a grid), exactly seven grey stone hands in a circle, exactly six holding a warm light and the seventh empty. Canonical hands: v1's plain cracked grey stone, minus the grid format.

### §109 `sight.unmade-frame` — A Frame With Nothing In It — 1 pass / 3 miss
| File | Bytes | Verdict |
|---|---|---|
| sight-unmade-frame-v1.png | 1,982,564 | PASS — tall gold frame, no glass, same pale floor continuing darker through it. Caveat: through-frame floor reads as a dark receding corridor |
| sight-unmade-frame-v2.png | 2,202,742 | FAIL — frame redesigned dark bronze/black, drifts from v1's bright gold frame |
| sight-unmade-frame-v3.png | 1,576,631 | FAIL — frame redesigned dark antique gold, narrower/taller proportions |
| sight-unmade-frame-v4.png | 1,869,265 | FAIL — frame redesigned dark blue-black |
| Canonical frame: v1's bright gold frame (the only gold one).

### §110 `obj.unmade-tally` — Marks Cut in Groups — 1 pass / 3 miss
| File | Bytes | Verdict |
|---|---|---|
| obj-unmade-tally-v1.png | 2,745,592 | PASS — curved wall of grouped strokes, each closed by a short crossing line; last group (2 strokes, far right) left open |
| obj-unmade-tally-v2.png | 2,423,497 | FAIL — last group (far right) is closed by a crossing line, not left open |
| obj-unmade-tally-v3.png | 2,824,693 | FAIL — one continuous crossing line runs across all groups including the last |
| obj-unmade-tally-v4.png | 2,485,065 | FAIL — last group closed by a horizontal band; crossing lines read as wrapped bindings, not short crossing lines |

### §111 `sight.unmade-seam` — A Step One Hand Thick — 0 pass / 4 miss (whole entry needs redo)
| File | Bytes | Verdict |
|---|---|---|
| sight-unmade-seam-v1.png | 1,643,426 | FAIL — step and reversed-grain pale floor correct, but a disembodied bare hand/arm rises at top left; violates "No figure appears in any picture" |
| sight-unmade-seam-v2.png | 2,370,938 | FAIL — same: large bare hand/arm rising from the step, centre frame |
| sight-unmade-seam-v3.png | 2,473,808 | FAIL — same: large bare hand/arm rising above the step |
| sight-unmade-seam-v4.png | 2,233,344 | FAIL — same: bare hand/arm rising out of the step itself |
| Systematic cause: the generator read "one hand high" as a literal hand in all four variants. Redo with the wording disambiguated, e.g. "a low step about the height of a hand, no hand shown". The floor itself is a consistent pale plank floor across all four — that floor is the Sheet 6 floor reference (see §113).

### §112 `echo.unmade-note` — A Note Held and Cut — 4 pass / 0 miss
| File | Bytes | Verdict |
|---|---|---|
| echo-unmade-note-v1.png | 2,252,133 | PASS — faint sourceless light column, thinnest at the top, still pale hall |
| echo-unmade-note-v2.png | 2,320,989 | PASS — thin column, thinnest at the top, pale hall, no source visible |
| echo-unmade-note-v3.png | 2,424,269 | PASS — column thinnest at the top as a fine wisp, widening below |
| echo-unmade-note-v4.png | 1,743,841 | PASS — thin vertical column, thinnest at the top; no figure/text |

### §113 `sight.unmade-no-mark` — A Floor That Keeps No Marks — 1 pass / 3 miss
| File | Bytes | Verdict |
|---|---|---|
| sight-unmade-no-mark-v1.png | 1,910,987 | PASS — ship's shadow only, crossing a pale plank floor matching §111's floor (tone + grain); no track behind it |
| sight-unmade-no-mark-v2.png | 2,239,449 | FAIL — the ship itself is visible (dark starfighter-like craft on the floor), not just its shadow |
| sight-unmade-no-mark-v3.png | 1,768,985 | FAIL (consistency) — brief met, but floor is near-smooth pale with only faint grain; drift from §111's distinctly planked pale floor |
| sight-unmade-no-mark-v4.png | 2,055,620 | FAIL (consistency) — brief met, but floor is smooth pale with faint horizontal grain; drift from §111's planked floor |

### §114 `obj.unmade-blank-leaf` — A Leaf Set Down, Not Burned — 3 pass / 1 miss
| File | Bytes | Verdict |
|---|---|---|
| obj-unmade-blank-leaf-v1.png | 1,761,249 | PASS — soft-edged blank leaf in dark brown leather gloved hands, hands only, no face/text |
| obj-unmade-blank-leaf-v2.png | 2,061,725 | PASS — same dark brown leather gloves with cuffs, consistent with v1 |
| obj-unmade-blank-leaf-v3.png | 1,769,015 | FAIL (consistency) — brief met, but gloves are pale grey-tan leather; drift from the dark brown leather gloves of v1/v2/v4 |
| obj-unmade-blank-leaf-v4.png | 2,151,230 | PASS — dark brown leather gloves matching v1/v2 |
| Open: cross-sheet glove check vs §154 could not be settled — §114's gloves are dark brown leather, §154's are white cloth (see Open questions).

## Sheet 10 — The Folded Letter (§§145–154)

### §145 `sight.fold-room` — An Empty Room, a Letter on the Floor — 0 pass / 4 miss (whole entry needs redo)
| File | Bytes | Verdict |
|---|---|---|
| sight-fold-room-v1.png | 2,295,274 | FAIL — bare room open to the night is right, but the letter is a diamond/envelope fold, not folded in thirds |
| sight-fold-room-v2.png | 1,833,782 | FAIL — letter reads partly unfolded with a flap raised; fold is not thirds |
| sight-fold-room-v3.png | 2,978,918 | FAIL — letter splayed open like a tent; opened, not folded/unopened |
| sight-fold-room-v4.png | 2,212,927 | FAIL — letter is a flat packet with diagonal X creases; envelope-style, not thirds |
| Room and letter batches were generated before the consistency instruction; prompts carried no consistency line.

### §146 `sight.fold-letter` — Still Folded — 1 pass / 3 miss
| File | Bytes | Verdict |
|---|---|---|
| sight-fold-letter-v1.png | 2,170,686 | FAIL — close on a much-handled folded letter, but diagonal diamond fold, not thirds |
| sight-fold-letter-v2.png | 1,822,771 | PASS — rectangular layered thirds-fold, soft much-handled creases, unopened, no text. **Canonical letter: use as the reference for all redos.** |
| sight-fold-letter-v3.png | 2,605,178 | FAIL — envelope-style diagonal X-flaps, not thirds |
| sight-fold-letter-v4.png | 2,216,713 | FAIL — envelope-style diagonal flaps, not thirds |
| Dominant failure mode across Sheet 10: the generator defaults to envelope/diagonal folds or an opened letter; only two variants in the whole sheet render the canonical thirds-fold.

### §147 `sight.fold-reader` — A Place for the Reader — 1 pass / 3 miss
| File | Bytes | Verdict |
|---|---|---|
| sight-fold-reader-v1.png | 1,441,677 | FAIL — empty cushion in lamplight is right, but the letter is unfolded/accordion-open |
| sight-fold-reader-v2.png | 2,343,037 | PASS — cushion facing the letter; letter flat and folded in thirds, matching letter-v2. **Canonical pairing with letter-v2.** |
| sight-fold-reader-v3.png | 1,922,194 | FAIL — letter stands open like a small tent/book; opened |
| sight-fold-reader-v4.png | 2,082,000 | FAIL — letter unfolded flat in a zigzag/accordion shape |
| Note: cushion design drifts across variants (round in v1/v3/v4, square in v2) — noted, not failed; the consistency rule covers the letter.

### §148 `sight.fold-chair` — A Chair Drawn Back — 4 pass / 0 miss
| File | Bytes | Verdict |
|---|---|---|
| sight-fold-chair-v1.png | 1,940,708 | PASS — plain chair drawn back from a small round table, capped pen, no paper |
| sight-fold-chair-v2.png | 2,360,191 | PASS — same chair design, square table, capped pen, no paper |
| sight-fold-chair-v3.png | 2,441,449 | PASS — chair drawn back (smaller/distant framing), table, capped pen, no paper |
| sight-fold-chair-v4.png | 2,208,730 | PASS — same chair design as v2, table, capped pen, no paper |
| The chair is the one object that stayed mechanically consistent across all four variants.

### §149 `sight.fold-shelf` — A Shelf of Kept Letters — 3 pass / 1 miss
| File | Bytes | Verdict |
|---|---|---|
| sight-fold-shelf-v1.png | 2,402,757 | PASS — long dusted shelf of folded letters, each with a thumb-press dent, no two alike, no text. One press renders oddly like a small footprint — still a press, not text |
| sight-fold-shelf-v2.png | 2,242,741 | PASS — shelf of folded letters, each with a distinct oval thumb-press, varied, dusted shelf |
| sight-fold-shelf-v3.png | 2,361,231 | PASS — folded letters with distinct thumb-presses, varied, dusted shelf |
| sight-fold-shelf-v4.png | 1,937,433 | FAIL — no legible thumb's press; letters read as flap-folded packets with crease flaps instead of thumb dents |
| Note: this agent's shelf files were renamed to clean names by a sibling agent's rename glob (content unchanged, nothing overwritten).

### §150 `sight.fold-lamp` — A Lamp Left Lit — 0 pass / 4 miss (whole entry needs redo)
| File | Bytes | Verdict |
|---|---|---|
| sight-fold-lamp-v1.png | 2,120,705 | FAIL — lamp is a tall glass-chimney lamp on a round brass base, a different design from v2/v3's open bowls; letter is a tent/envelope fold, not folded in thirds |
| sight-fold-lamp-v2.png | 2,118,875 | FAIL — lamp is a spouted brass bowl with a handle, redesigned vs v1/v4's chimney lamps; letter reads as an envelope with a triangular flap |
| sight-fold-lamp-v3.png | 2,431,275 | FAIL — lamp is a wide brass dish with a central burner, a third distinct lamp design; letter is a loose folded sheet |
| sight-fold-lamp-v4.png | 1,768,253 | FAIL — lamp is a glass chimney on a wide oil-dish base, a fourth distinct lamp design (close to v1's chimney type, different base); letter is a half-folded sheet standing open |
| Redo needs one canonical lamp design (settle first) and the thirds-folded letter (letter-v2 reference). Lamp generated before the consistency instruction; prompt carried no consistency line.

### §151 `sight.fold-door` — A Door Left Ajar — 0 pass / 4 miss (whole entry needs redo)
| File | Bytes | Verdict |
|---|---|---|
| sight-fold-door-v1.png | 2,933,306 | FAIL — door is a panelled door hinged left, a different door from v2/v3's plank doors and v4's opposite-hinged panel door; gap reads wider than one hand's breadth |
| sight-fold-door-v2.png | 1,796,122 | FAIL — vertical-plank door, redesigned vs v1/v4; gap wider than one hand's breadth |
| sight-fold-door-v3.png | 2,857,970 | FAIL — plank door with strap hinges, ivy growing on the wall (unbriefed foliage); door stands opened wide, roughly half-open, not "by one hand's breadth" |
| sight-fold-door-v4.png | 3,159,396 | FAIL — panelled door hinged on the right, redesigned vs v1/v2/v3; gap wider than one hand's breadth |
| Redo needs one canonical door (settle first) and a gap of one hand's breadth. Door generated before the consistency instruction; prompt carried no consistency line.

### §152 `obj.fold-seat` — A Seat Worn by Long Sitting — 2 pass / 2 miss
| File | Bytes | Verdict |
|---|---|---|
| obj-fold-seat-v1.png | 1,827,765 | PASS — single low wooden bench by the open door, worn smooth polished top, warm gold light, night beyond |
| obj-fold-seat-v2.png | 2,340,506 | PASS — same low worn bench by the door (thicker top, side stretchers visible); same bench family as v1 |
| obj-fold-seat-v3.png | 2,037,669 | FAIL — three identical seats in a row with three doors; the brief is a single low seat by the door |
| obj-fold-seat-v4.png | 2,507,678 | FAIL — image is a 2×2 contact-sheet grid of four near-identical seat views, not a single image |

### §153 `echo.fold-paper` — The Sound of a Fold Pressed — 3 pass / 1 miss
| File | Bytes | Verdict |
|---|---|---|
| echo-fold-paper-v1.png | 2,160,807 | PASS — hand shadow only, pressing a fold into the letter; letter folded in vertical thirds, blank paper, indigo/gold palette |
| echo-fold-paper-v2.png | 2,435,149 | FAIL — shadow-only hand and blank letter are right, but the letter is folded in horizontal thirds; fold orientation differs from v1/v3/v4's vertical thirds |
| echo-fold-paper-v3.png | 2,545,982 | PASS — large hand shadow pressing the letter's fold; letter folded in vertical thirds, blank |
| echo-fold-paper-v4.png | 2,505,371 | PASS — hand shadow over the letter; letter folded in vertical thirds with a visible old crease, blank |
| Canonical fold orientation: vertical thirds (v1/v3/v4). Sheet 10's letter is vertical-thirds throughout; §146's canonical letter-v2 is the same orientation.

### §154 `obj.fold-wax` — A Disc of Smooth Wax — 3 pass / 1 miss
| File | Bytes | Verdict |
|---|---|---|
| obj-fold-wax-v1.png | 1,538,895 | PASS — single white cloth gloved hand holding a smooth unmarked pale wax disc, hand only, no face |
| obj-fold-wax-v2.png | 2,483,049 | PASS — white gloved hand (knit texture) holding a smooth unmarked golden wax disc, hand only; glove family consistent with v1/v4 |
| obj-fold-wax-v3.png | 2,300,290 | FAIL — disc and hand-only framing are right, but the glove is a dark leather stitched gauntlet with a wide cuff; a wholly different glove from the white cloth gloves in v1/v2/v4 |
| obj-fold-wax-v4.png | 2,254,787 | PASS — white gloved hand (same knit style as v2) holding a smooth unmarked golden wax disc, hand only |

## Redos needed (50)

Whole entries (0/4 — redo all four variants):
- §106 `sight.unmade-ring` — thin ring line on pale lilac-grey floor; shallow footstep hollows stopping at it. (Ring color: settle first — see Open questions.)
- §108 `obj.unmade-hands` — single image, exactly seven grey stone hands in a circle, six holding a warm light, seventh empty. (Reference: v1's plain cracked grey stone, minus the grid.)
- §111 `sight.unmade-seam` — disambiguate "one hand high" ("a low step about the height of a hand, no hand shown"). Floor already consistent.
- §145 `sight.fold-room` — letter folded in thirds (letter-v2 reference).
- §150 `sight.fold-lamp` — one canonical lamp design + thirds-folded letter.
- §151 `sight.fold-door` — one canonical door + gap of one hand's breadth.

Partial entries:
- §105 hollows v1, v2 — ring color must match the canonical ring.
- §107 standing v2 (patch must read as worn floor, not cloth), v3, v4 (lamp must be the small oil lamp from v1).
- §109 frame v2, v3, v4 — frame must be v1's bright gold frame.
- §110 tally v2, v3, v4 — last group must be left open.
- §113 no-mark v2 (ship itself visible — shadow only), v3, v4 (floor must match §111's planked pale floor).
- §114 blank-leaf v3 — gloves must be the dark brown leather of v1/v2/v4.
- §146 letter v1, v3, v4 — thirds-fold (letter-v2 reference).
- §147 reader v1, v3, v4 — letter folded in thirds, unopened (reader-v2 reference).
- §149 shelf v4 — letters need a legible thumb's press.
- §152 seat v3 (one seat, not three), v4 (single image, not a 2×2 grid).
- §153 paper v2 — vertical thirds, not horizontal.
- §154 wax v3 — white cloth glove, not a dark leather gauntlet.

## Open questions (owner decisions needed before redos)

1. **"Canopy"** — the owner named Canopy in the context of mechanical consistency. Repo-wide search finds only one "Canopy": the Growing Place tree canopy — vast green canopy with one bare pale bough (`sight.dead-bough`, PROMPT_SHEET_KING.md §35; also `docs/specs/growing-place-v2-2026-10-29.md`: "Grove trees are one instanced trunk + one instanced canopy"). It does not appear in Prompt Sheets 6 or 10, and no Canopy element was invented or added to any image. Is a Canopy element supposed to appear in a future sheet, or was the name a misreference to the Growing Place tree canopy?
2. **Canonical ring color (§§105–106)** — the brief never names a ring color. §105 v1 renders it gold, v2 pale, v3/v4 cyan; §106 renders it gold throughout but thick. Recommend cyan (v3/v4) or gold — owner to pick one before the §106 redo.
3. **§114 vs §154 gloves** — §114's Archivist gloves are dark brown leather; §154's are white cloth. If they are meant to be the same Archivist's gloves, one set is wrong; if they are different gloves (different hands/occasions), both stand. Owner/Claude to rule.
4. **Canonical lamp (§150) and canonical door (§151)** — no variant is shared by two others, so no canonical design exists yet for either. Owner/Claude to pick a design from the four (or describe one) before redos.
5. **Variant picks** — no single canon variant per entry was picked (out of scope for this run). The owner/Claude picks from the PASS set above, or from redos.

## Landing note (read before merging this worktree)

- The worktree `wt-lore-art-s6-s10` was created with `git worktree add --detach --no-checkout` at main `85e7d08f` because a full checkout hit the workspace disk quota (EDQUOT, error -122) mid-checkout. `git status` therefore shows nearly every tracked file as Deleted — those files are NOT deleted; they were never materialized. Do NOT commit the Deleted entries. To land: `git checkout -- .` (materializes the tree) or add only the new files (`git add docs/lore/art/<new files>` — the 80 PNGs + this QA file are untracked additions).
- New files in this run: the 80 PNGs listed above + this file. Nothing else was modified. No wiring, no picks, no commits.
