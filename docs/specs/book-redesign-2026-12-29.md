# The Sixteenth's Book: redesign (2026-12-29)

Owner request: "redesign the book in app". This spec covers layout and presentation only. The lore rules stay the same:
no counts or digits, nothing locked, shape and not colour, fading is a cue, the server is the only authority. There
are no server, schema, shared-type or backup changes.

## 1. What is wrong today (measured headless, 412×915 and 1280×800, owner preview on)

1. **Tapping a light shows nothing on a phone.** The card renders under a 440 px sky that already starts about 380 px
   down the panel, so the card lands below the screen. You have to scroll to find what you tapped.
2. **The sticky section bar covers content.** It sits over the sky and hid the card's title ("The Blank Nameplate")
   in the capture.
3. **The Book is one 4,720 px scroll** (about five phone screens). It stacks the sky, card, Roads, Lines, the owner's
   voice console and the reading settings.
4. **The sky reads as an even polka-dot field.** 137 near-identical marks sit in 15 equal 24° wedges with no
   boundary. The spacing pass pushed 28% of entries out of their own world's wedge, so the grouping by world that
   the layout intends cannot be seen. The "new" text labels on newly illustrated lights collide with each other.
5. **The owner's Voices console is inside every reader's Book**, among the reading controls (it renders nothing for
   others, but it sets the page order for everyone).

## 2. The design

**Pages, not one scroll.** The panel has a fixed height (it fits the viewport under the HUD) and a real tab row
(`role="tablist"`, arrow keys move between tabs, each tab 44 px). One page shows at a time:

| Tab | Holds |
| --- | --- |
| **Sky** | the sky, the open entry, the foreword ("How this book works"), the new-art notice, the owner's preview switch |
| **Roads** | the roads you took (`BookRoads`, unchanged) |
| **Lines** | the Lines of keeping (`BookLines`, unchanged) |
| **Reading** | which narrator voice you get and why, "Read the lore to me", "Let the telling lean toward me" |
| **Voices** | owner only (`book.owner`): the Owner Voices console. Others never see the tab |

Only the page body scrolls. The tabs and the header never cover content because they are not sticky inside a
scrolling page: they sit above it.

**The entry opens beside the sky, never below it.**
- Phone/portrait: the Sky page splits. The sky shrinks to the top part (it scales and stays whole) and the entry fills
  the rest with its own scroll. You can tap another light without closing anything. A ✕ ("Close this entry") returns
  the sky to full size.
- Wide screens (≥ 900 px): the panel widens and the entry sits in a column to the right of the sky.

While you lay one light beside another, a line above the sky says "Choose another light to lay beside it", with a
Cancel button.

**The sky shows its worlds without naming them.** Each world keeps its own wedge of the ring, sized by how many
entries it holds (Great Station's 15 get more room than Eternity's 3). Entries are held inside their wedge, and faint
dividers mark the wedges. **Wedges carry no names.** Writing a world's name would say *where* an unfound shape is,
which the Book never does (Draft 4 §10; pinned by "a silhouette tells you only what kind of thing it is, never
where"). A found light names its world in its own entry, as it already does. Measured with the new layout
(`skyLayout`, 137 entries): the smallest gap is 27.9 units (unchanged from before), every world entry stays in its
wedge (up from 72%), and all points are in bounds. The layout is still deterministic and the same for everyone. It
moves once, with this change.

Found lights get a soft glow, and unfound shapes stay as dashed outlines. Newly illustrated lights keep their small
gold dot, but the overlapping "new" text is gone; the dot is a shape, and the light's spoken label still says "newly
illustrated". Under reduced motion nothing twinkles.

**The voice line moves next to Listen.** The entry shows which narrator will read it ("Narrator: the studio voice." /
"this device's voice — why"), the same sentence the Reading page shows. That way the reason sits where the choice is
made.

**Look.** It keeps the night sky (canon: "a night sky, not a list"). The title is in a book serif, with a thin gold
double rule under the header, and the page body has quiet paper-dark panels. Nothing new depends on colour alone.

## 3. Unchanged

These stay exactly as they are:
- every rule of finding, linking, notes, recall and preview (read-only)
- narration and its fallback
- Flavour
- the art gating (found entries only)
- the new-art pop-up and its count in words
- Escape closes the Book; focus is trapped (`useDialogA11y`)
- `REVEAL_EVENT` opens the Book on an entry

## 4. Tests

Kept unchanged:
- no digits anywhere
- silhouettes say kind, never where
- art only when found
- new art announced in words and badged in the sky
- lit/unlit laying
- the owner preview is a view only

Replaced, because the layout they pinned is the one this spec removes:
- "sticky mini-nav" becomes **tabs**: one page at a time, the owner-only Voices tab, arrow keys.
- "card directly under the sky" becomes **the entry opens on the Sky page with the sky still tappable**, plus Close
  this entry.

Roads/Lines tests open their tab first. New tests:
- `skyLayout` keeps every world's entries in its wedge, with a gap of at least 26
- laying shows the cancel line

## 5. Done when

- `npm test`, `npm run typecheck` and the web build are green.
- Headless at 412×915 and 1280×800:
  - tapping a light shows its entry on screen with no scroll
  - nothing overlaps the entry's title
  - the panel never exceeds the viewport
  - zero page errors

Not seen on a real phone until the owner looks.
