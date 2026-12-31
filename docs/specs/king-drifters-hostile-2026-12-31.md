# Handoff to King: the drifters are hostile (2026-12-31)

**Owner-approved:** HUD story audit `docs/AUDIT_HUD_STORY_2026-12-31.md` §3, Proposal A. The owner answered: *"yes they skip
booking, call them drifters"*. By his rule ("light task we can delegate to King if it's working in systems already built")
this is yours: it changes **words and one UI column, web only**, in a system that already ships. Claim it on the crew board
before you start; Claude signs off "Verified" after.

## Why

The same 👽 craft are written as friendly guests in one place ("Luminous Traveler … loiters a while to bask") and as
"hostile drifters" in the fleet's lore. The owner ruled:
- **they are hostile;**
- **they never book in at the Station;**
- **in the UI they are called drifters.**

"Visitor" is kept for the **people** who book in at the Station (step 3 of the gamification plan), so the aliens must stop
being called visitors anywhere a player reads.

## Rules for the words

- **Hostile and watchful, never warm.** No "basks", "loiters", "visit", "welcome", "drawn to your most interesting memories",
  "attract attention".
- **Say only what is seen:** unbooked, circling, watching, driven off. Do **not** invent where they come from, what they want,
  or a tie to the Static or the Rending. That is the owner's canon to write.
- **No meaning by colour alone.** The words carry the threat; the red glow is only a second signal.

## Changes (web only)

| # | File | Change |
|---|---|---|
| 1 | `packages/web/src/graph/visitors.ts` | **Display names** of the three kinds become kinds of threat: `Luminous Traveler` → **"Watcher"**, `Drifter` → **"Prowler"**, `Void Wanderer` → **"Raider"**. Header comment: drop "basks / warm memories draw a luminous traveler", say hostile + unbooked. **Keep the internal choice logic as is** (which kind appears where); only the words change. |
| 2 | `packages/web/src/graph/sceneIdentity.ts` | `VISITOR_LORE` rewritten per kind, e.g. Watcher: *"An unbooked drifter. It hangs at a distance and watches."* Prowler: *"An unbooked drifter that circles a star and won't settle."* Raider: *"A heavy unbooked drifter. It keeps clear of the Aura beacons, whose beams foul its bearings."* `visitorCard().line` becomes `Circling “X”` (or `Slipping through your galaxy` with no target). The card's title shows the kind's name plus "· drifter". |
| 3 | `packages/web/src/graph/objectLore.ts` (~line 234–238) | Replace *"A visitor drawn to your most interesting memories … It loiters near …"* with the same hostile wording: unbooked, circling `{hub}`, *"the Defender breaks it off when it strays too close"*. |
| 4 | `packages/web/src/components/GalaxyHud.tsx` (`visitorLineText`, chip title) | The chip reads `👽 Prowler — circling “X” · +1`. Chip title (tooltip) "Jump to the visitor" → **"Fly to the drifter"**. |
| 5 | `packages/web/src/components/NodeList.tsx` (~line 354) | **Remove the `· 👽 {visits}` count** from Browse rows, and the "visitor info" wording in the failure notice (→ "drifter info", or drop it if nothing else uses that fetch). Leave the server's visit tracking alone. |
| 6 | `packages/web/src/components/HelpPanel.tsx` (lines ~141, 182, 183) | Browse entry: drop "each row's 👽 visitor count". Fleet entry: drop the "Visitor activity … 👽 counts in Browse" sentence. Visitors entry → **"Drifters (hostile craft)"**: *"Unbooked alien craft slip past the Station and circle your stars. They are hostile; the Defender breaks them off and the Aura beacons scare them away. Tap one in the 3D view to see what kind it is."* Update its tags (keep "visitors" as a search tag so old searches still find it). |
| 7 | `packages/web/src/components/Legend.tsx` (~line 189–191) | `Visitors — drifters drawn to your most interesting memories` → **`Drifters — hostile, unbooked craft that circle your stars`**. |
| 8 | `packages/web/src/App.helpers.ts` (`fanTargetCaption("visitor")`) | `"Visitor"` → **`"Drifter"`**. |
| 9 | `packages/web/src/components/ObjectLoreCard.tsx` | Any 👽 "visitor" wording → drifter, same rules. |

## Added by the owner the same day

**"Drifts are also attracted to the static, observatory."**

| # | File | Change |
|---|---|---|
| 10 | `packages/web/src/graph/visitors.ts` (attraction score, ~line 172–200) | Drifters are drawn to **the Static, which gathers on cooled memories**. Today the score *favours* recently tended memories (`recencyFactor`, 7-day decay), which is backwards. Replace that term with a **cold term**: the node's `entropy` (0..1, already on graph nodes; the same value that dims a star) at about the same weight (×1.2), so cooled stars draw them most. Keep the other terms, the revisit penalty and the beacon avoidance. Wording in items 2/3/6/7 may then say *"drawn to where the Static gathers, the stars you haven't looked at in a while"*. Invent nothing else about the Static. |
| 11 | `ActionRail.tsx` (rail caption), `ToolsMenu.tsx` (label), `Observatory.tsx` ("Gathering your arrival briefing…") and any test pinning them | The arrival screen has **one name: Observatory**. The 🔭 button and the Tools entry read "Observatory". Keep "briefing" as a search keyword so old habits still find it. Help and the Guide already say Observatory; check they still match. |

**Done-when for 10.** A throwaway `npx tsx` script feeds a synthetic graph (half warm, half cold, equal otherwise) through the
targeting and prints how often each half is picked: cold must win clearly (state the numbers in the PR). Delete the script after.

## Leave alone (not yours in this task)

- **The server.** Do not touch `server/src/repositories/visitors.repo.ts`, `api/routes/visitors.ts`, the table, or the
  stored type strings ("Drifter", "Void Wanderer", "Luminous Traveler"): older rows keep their names. If the web shows a
  stored type name anywhere, map it to the new display name in the web, not in the database.
- Code identifiers (`visitors.ts`, `getActiveVisitors`, `followVisitor`): leave them. This is a words change, not a rename.
- `WorldCredits.tsx` "Eternity's visitor fleet": a different set of craft (Eternity's world), out of scope.
- Any behaviour: what they do, where they go and how the Defender reacts stays exactly as it is.

## Done when

1. `grep -rn -i "loiter\|bask\|Luminous Traveler\|Void Wanderer" packages/web/src --include=*.tsx --include=*.ts | grep -v test`
   finds nothing in player-facing strings (code comments that describe old data are fine if they say so).
2. No player-facing string calls the alien craft a "visitor" (Help's search tags excepted).
3. Browse rows show no 👽 count.
4. Tests updated where they pinned the old words (`GalaxyHud.test.tsx`, `sceneIdentity.test.ts`), each changed to pin the
   **new** words. None skipped or deleted.
5. The gate passes: `npm run typecheck`, the server, web and shared vitest suites, and `npm run build -w @brain/web`.
6. One screenshot at 412×915 showing the drifter chip on the HUD, posted with the PR. PR base: `main`.
7. Posted on the crew board: claimed, then PR opened. Claude then audits and signs off.
