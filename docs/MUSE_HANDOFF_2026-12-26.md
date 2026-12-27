# Handoff to Muse (King): deep-dive fixes, 2026-12-26

**Owner-approved.** On 2026-12-26 the owner asked for all 16 findings from the desktop deep dive to
be fixed, with Claude choosing the easier ones for Muse. For the five jobs below this replaces the
"Muse does not implement" takeover rule in `CLAUDE.md`. It changes nothing else in that rule.

You made this app's imagery. Where a job touches how something looks, your eye decides, inside the
owner's standing rule: **the galaxy itself stays exactly as it is** (nebulae, bodies, colours, glow).
These jobs are about panels, buttons and words.

## Who has what

| # | Problem | Owner |
|---|---|---|
| 1 | Backups fail when any feature is unused | Claude |
| 2 | Duplicate clean-up deletes reminders | Claude |
| 3 | Research Mode overwrites memory text | Claude |
| 4 | Offline notes lost or doubled | Claude |
| 5 | Old backup copies never deleted | Claude |
| **6** | **Great Station screen is a mess** | **Muse** |
| 7 | Desktop layout is the phone's | Claude |
| 8 | Memory names pile up on the sun | Claude |
| **9a** | **Esc doesn't close some windows** | **Muse** |
| 9b | Keyboard movement in worlds | Claude |
| **10** | **Three pop-ups in a row for new players** | **Muse** |
| 11 | Eternity reachable in ten minutes | Claude |
| 12 | Only three brains can ever hold the Witness | Claude |
| 13 | Relics that never count, or can't be found again | Claude |
| **14** | **Codex can't reach 100%** | **Muse** |
| 15 | Fuel stops mattering | Claude |
| **16** | **People gate unexplained; Help skips the game** | **Muse** |

## Ground rules

- Branch from the latest `main` as `muse/deep-dive-fixes`. One commit per job. Don't push to `main`
  or to Claude's branch `fix/galaxy-fullscreen-resize`.
- Hosting is **Railway**, not Fly. GitHub's deployment records show Railway production running
  `main`, so treat a merge to `main` as a deploy. The owner merges.
- Before each push: `npm run typecheck`, `npm test`, `npm run build -w @brain/web`. Say plainly if
  you could not run one of them.
- We are both editing three files. Stay in your part and git will merge them cleanly:
  - `components/WorldsSurface.tsx`: yours is the JSX from `<header className="worlds-surface-bar">`
    down. Claude has everything above it.
  - `App.tsx`: yours is the first-run legend effect and the `showLegend` render.
  - `index.css`: yours are the `.worlds-*`, `.toast*` and `.legend-*` rules. Claude has `.dock`,
    `.panel` and desktop media queries.
- Off limits: `packages/shared`, `packages/server`, `web/src/api/client.ts`, `web/src/graph`.
- Never put a space ID in code, commits or chat. Test with an ordinary throwaway account: an owner
  account skips every gate, which hides jobs 14 and 16.

All paths below are under `packages/web/src/`. Line numbers are from `main` at `69288bc3`.

## Job 6: the Great Station screen (do this first)

**Seen at 1440x900 after warping to the Great Station:** the "Something glimmers..." lines print on
top of each other, "Look closer", "Feel for it" and "Captains" are plain white browser buttons, and
pop-up messages cover "← Galaxy" and the middle of the dock.

**Cause of the overlap (read from the code):** `.worlds-glimmers` (`index.css` ~7390) stacks its
rows correctly, but `RelicHuntControls.tsx:47` renders each row as
`<p className="worlds-surface-fallback">`, which is `position: absolute`. Every row escapes the
stack and lands in the same spot. Its text is also dark, meant for light scenes.

**Fix:**
1. Give the `RelicHuntControls` root the existing `worlds-glimmer-row` class instead.
2. Style its buttons, and the "Captains" button (`WorldsSurface.tsx:3820`), like the other world
   controls such as `.worlds-surface-back`. Keep tap targets at least 44px and a visible focus ring.
3. While a world is open, place pop-ups below the world bar and dock (`--worlds-bar-h` already holds
   that height). Keep `.toast-wrap` at z-index 150; the comment there explains why.

**Done when:** at 1440x900 and 412x915 no glimmer rows overlap, nothing is an unstyled white
button, and "← Galaxy" can be clicked while three pop-ups are showing.

## Job 9a: Esc closes windows

**Seen:** nine Esc presses did not close the galaxy legend.

**Fix:** use the existing `hooks/useDialogA11y.ts` hook, as `CommandPalette` and other dialogs do.
`Legend.tsx` is confirmed. A search also found no Esc handling inside `ConnectionsPanel`,
`LensesPanel`, `GardenGroveSheet`, `GardenRecallSheet`, `GardenTendSheet`, `MemoryAttachments` and
`NoticingCard`. **Check each one in the app first:** its parent may already handle Esc.

**Done when:** Esc closes each one and focus returns to the button that opened it. Add a test for
the legend.

## Job 10: calmer first run

**Seen:** a new player gets Welcome, then the Observatory briefing, then the full legend, before
touching the galaxy.

**Fix:** keep Welcome and the Observatory. Stop the legend opening by itself (`App.tsx` ~1617-1630).
Show one small dismissible pointer to Tools → Legend instead, once per brain, reusing the
`brain.legendSeen.<id>` key. Then remove `legendPending` if nothing needs it; it also pauses
pop-ups (~1564) and hides the performance suggestion (~2486), so check both still behave.

**Done when:** a new account closes two windows and is in the galaxy, and the legend still opens
from Tools.

## Job 14: the Codex can reach 100%

**Problem:** five relics are marked `discoverable: false`, so nobody can find them, but
`relicEntries` (`components/codex.ts:375`) still counts them. The "Galactic Atlas" award is
therefore impossible. Their hint says the world "hasn't opened yet", which is false for Scale and
Quiet/Archive.

**Fix:** keep showing those five, with a truthful hint such as "Not placed in the worlds yet", but
leave them out of `codexProgress` totals unless already found. Check how `achievements.ts` works out
the award so both agree. Don't change `discoverable` itself.

Two more relics (Dawn Leaf, Mooring Ring) never register as found. That is a server bug in Claude's
job 13, so 100% needs both.

**Done when:** a test shows every findable entry found gives 100%, and an unfindable relic changes
neither the count nor the total.

## Job 16: say how People opens, and explain the game

**People gate.** The rule: at least three people with two linked memories each, plus one memory
shared between two of them. Today it only appears in a server refusal that players never reach,
because the travel board hides People until it is open. Show a locked People row on the travel board
with that rule and no travel buttons. Don't list the secret story worlds or Eternity; those are
meant to be discovered. Start at `lib/routeBoard.ts:141` and `TravelPanel.tsx`. Some tests expect
People to be absent, so update them on purpose.

**Claude has since built "What next?"** (`GuidePanel.tsx`, `shared/src/guide.ts`,
`docs/specs/what-next-guide-2026-12-26.md`): one next step per lane, plus story clues. It already states the People rule
with the player's own numbers. Your locked row and Help cards are still wanted; use the same wording for the rule. Please
leave the guide's files to Claude, and don't put story clues or where to find them in Help.

**Help.** In the "Playing the game" section of `HelpPanel.tsx` (~240):
- Add short cards for travel and fuel, finding and holding relics, the Station's commissions, the
  Book, Captains and Fleet Defense. **Open each feature and describe what it does today.**
- The overview promises "Resurface a memory in Deep Past". The audit found no such action. Check,
  and remove the claim if it isn't there.
- Point the section's button (`CATEGORY_TRY_IT.play`) at Travel instead of Journeys.
- Don't quote fuel prices, earn rates or Eternity's requirements. Claude is changing them in jobs
  11 and 15.

**Done when:** a new player can learn how to open People without being refused first, and every Help
card matches the app.

## Reporting back

For each job, report the commit, what you saw before and after at both sizes (with screenshots for
job 6), the test results, and anything you left out. Claude reviews the branch before the owner
merges it.
