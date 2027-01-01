# The Society, upgraded: easier to read, tied to the lore, useful in the worlds (2026-12-31)

**Status: Slices A, B and C APPROVED by the owner as written (2026-12-31, "Approve all three"), which includes the gentle offer (§3) and faction history drafted for his line-by-line approval before it ships. Slice D (the economy, §9) added on the owner's word ("takeover economy with this as well same factors") and APPROVED with the yields (2026-12-31). Art for the market goods goes to King (owner: "king can generate the stills needed … and their small animations"), §9 art.** Owner, 2026-12-31: *"inside tools. audit the society section for ui ux upgrade and
usability and relation to lore and make it better and also deeper with real use in the world and user tools for gamification."*
New systems stay with Claude (owner, 2026-12-31). Nothing is built until the owner answers §8.

**Not duplicated:** happy-rubin's step 3 spec (`docs/specs/step-3-visitors-factions-hold-2026-12-31.md`, on
`claude/happy-rubin-uffh7y`, not merged) already owns **Soumaya's faction (3a)**, **visitors and favours (3b)** and **faction
ground (3c)**, all shown in this panel. This spec redesigns the panel around them and leaves them where they are: it gives each one a
place on the page and builds none of them.

## 1. The audit: what is wrong today

Measured in a real headless browser against a 300-memory test brain at 412×915 and 1440×900 (0 page errors).

### Usability and layout

| # | Finding | Evidence |
|---|---|---|
| U1 | **Three phone screens of text, and nothing to tap.** One scroll of five sections; no names, worlds or factions can be tapped. | Panel 2,772 px tall on a phone, 2,427 px on a laptop; ~4,000 characters. |
| U2 | **The ordinance list repeats itself.** All 15 worlds are listed, including ones you have never reached, and the same sentence appears several times. | Phone screenshot: "A Festival of the Hours…" ×5, "Open Hands Day…" ×4, in one list. |
| U3 | **"Right now" is a wall.** Every cast member in every world, ten lines for the Station alone. | 25 lines on the test brain. |
| U4 | **Toasts sit on top of the panel**, covering the lede and the header. | Toasts are z 150, the panel's scrim z 74; seen at both sizes. |
| U5 | **World names are lower-case mid-line** ("the Great Station (The Wardens) — …") and the governing faction reads as a parenthesis. | Screenshot. |
| U6 | **On a laptop it is a 520 px column** with the galaxy controls showing on both sides. Other big panels already use the wide layout. | 1440×900 screenshot. |

### Meaning

| # | Finding | Evidence |
|---|---|---|
| M1 | **Standing is almost always "low", so the word tells you nothing.** It is an absolute 0..1 that real brains rarely lift. | Measured with `factionStanding`: test brain 0.05–0.09 for all five; a neutral brain's best is 0.42 ("middling"); only a devout brain reaches "high". |
| M2 | **"Faith runs high" next to five "Standing low" lines** reads as a contradiction. | Same screen. |
| M3 | **"Your colour today" is a swatch with no meaning attached.** The currents below it carry the real information; the swatch is decoration labelled as information. | Code comment in `shared/society.ts` says so. |
| M4 | **No sense of change.** You see today's weather but never whether something is rising or easing, which is the part a second brain could actually use. | The server reads one 90-day window only. |
| M5 | **Ordinances make promises the world does not keep.** "Docking fees waived", "the stalls stay shut", "fuel and goods change hands": none of it changes anything. | `ORDINANCES` only biases NPC activity captions. |

### Lore

| # | Finding | Evidence |
|---|---|---|
| L1 | **The panel still treats the factions as placeholders.** The locked drafts have since given them history: Nuaré founded the Open Hand; the Choir silenced Aldous Fenn and cut a verse; Dorrow Quint is the Ledger's Grandmaster; Hesk is Warden-General. The panel shows a one-line tagline and nothing of this. | `CONTINUITY_BIBLE.md`, Draft 7 §4 (the Lines), Draft 8. |
| L2 | **Every cast member is named, met or not.** Elsewhere the game holds people back until you meet them (King's ruling: you can't fly to someone you haven't met; the Book never names an unfound person). | "Members" lists all 26 names. |
| L3 | **No path from the Society into the Book**, the talk panel or the worlds, though each faction has entries, roads and people there. | No links in the panel. |
| L4 | **"Mirror, not a verdict" is said but not shown.** The lede tells you the rule; nothing in the design makes it obvious why your galaxy looks the way it does. | Lede + a hidden "Why?" at the bottom. |

### Gamification

| # | Finding | Evidence |
|---|---|---|
| G1 | **You can do nothing here except turn it off.** The only control is the reflection switch. | Code. |
| G2 | **Callings are flavour only.** Each faction's daily calling ("Feed the weary", "Ask the hard questions") moves NPC captions and nothing you can answer. | `dailyCalling` → `societyLife.ts` only. |

## 2. Principles (kept from the original spec, sharpened)

1. **A mirror, never a verdict.** Nothing scores or labels the person. New: every number the panel shows is either a count of
   things *you chose to do* (step 3's ground, §5's petitions) or a reading of *weather*, and the two are never mixed on one line.
2. **Only true promises.** If an ordinance says something happens in a world, it happens (§4), or the words change.
3. **Discovery first.** People you have not met are shapes, not names; a faction's history opens as you find its entries.
4. **One signpost per job.** Step 3 makes favours share the daily-card slots. The Society adds no third to-do list: petitions (§5)
   are a choice about the world, not a chore.
5. **Accessibility:** every colour paired with a word or shape; 44 px targets; reduced motion stills every new motion.

## 3. Slice A: the panel, redesigned (no new tables, no new routes)

### Layout

A fixed-height sheet with four pages, like the Book after its redesign (`docs/specs/book-redesign-2026-12-29.md`), instead of one
scroll:

| Page | What it holds |
|---|---|
| **Today** | The headline ("Your galaxy has carried *ambition* and *reverence* lately; the Ledger leads"), the currents, what is rising or easing (§3 "Change"), the day's three most notable things in the worlds (a debate, a festival, a rally) |
| **Factions** | One card per faction, ranked by today's lead; tap to open its page (charter, history found so far, people, its calling, where it governs) |
| **Worlds** | Only worlds you have reached: governor, today's ordinance and its real effect (§4), who is there now; tap a world to plan the trip |
| **People** | People you have met, grouped by where they are now; unmet people as unnamed shapes under their faction |

- The reflection switch and "Why does it show this?" stay, at the bottom of **Today**.
- Phone: tabs across the top, the sheet ≤ 85 % of the height, its body scrolls. Laptop (≥ 1100 px): the wide panel layout the
  other big panels use, Today beside Factions.
- Toasts are held while the Society is open, the same way the first-run calm holds them over the Observatory (fixes U4).

### Standing that means something (fixes M1, M2)
- Keep the absolute number for the NPCs' behaviour (it drives activity weights and nothing else changes there).
- Show the factions **ranked**, with words drawn from the gaps between them: *leads*, *close behind*, *in the middle*, *faint here*.
  A 0.05 vs 0.09 brain then still says something true: "the Ledger leads, the Choir close behind".
- Faith keeps its own line, worded as the worlds' belief, never a faction's standing: "Across the worlds, most believe in Eternity
  today."

### Change over time (fixes M4) — real use for a second brain
- The server already reads 90 days. It also scores the **last 7 days** in the same pass (same memories, no new read) and returns,
  per current, *rising*, *steady* or *easing* (7-day vs 90-day, with a dead band so a single note does not flip it).
- Today shows at most two: "Weight has been rising this week. Peace is easing." Words only, an arrow shape beside them, never a
  chart of the person.
- **One gentle offer, never a nudge loop:** when *weight* is rising, the Today page offers "Talk it through with Soumaya" (opens her
  chat with nothing pre-filled). When *peace* or *giving* is rising, it says so and offers nothing. No push, no badge.
- Reflection off: no change is read, the section is absent.

### The colour (fixes M3)
The swatch stays as the galaxy's colour but is captioned with what made it: "Gold and amber today: mostly reverence and ambition."

### Lore on the faction page (fixes L1, L2, L3)
- **Charter and founding**, written from the locked drafts (Nuaré and the Open Hand, the Choir and Aldous, Dorrow's Great Book,
  Hesk's Wardens, the Undertow's question). Each paragraph opens only once you have found a Book entry tied to it, otherwise it
  reads "There is more to the Open Hand than its charter." No counts (the Book's own rule).
- **People:** met members by name with "Talk" (opens their card in their world if you are there; otherwise says where they are
  now and offers the trip); unmet members as ◌ shapes. Met is read from the existing local meeting record (the talk panel already
  uses it).
- **Where it governs**, and its **calling** today, with what the calling makes its people do (from `societyLife.ts`).
- **"In the Book"**: a link that opens the Book on the faction's Line (Draft 7 §4's Lines view already exists).
- Step 3 slots (empty until those slices merge): "Soumaya stands with them, since…" (3a), "You've stood with them N times" (3c).

### Worlds page (fixes U2, U5)
- Reached worlds only, title-cased names, the governor as a small label with its mark.
- Tap a world: if you are elsewhere, opens the Travel sheet with that world chosen; if you are in it, closes the panel.
- An ordinance shows its effect line under it when §4 is built ("Warps here cost 1 less fuel today").

### Done when (Slice A)
- At 412×915, 360×640 and 1440×900: no page taller than the sheet; tabs reachable; toasts held; 0 page errors.
- Tests: ranking words for the measured brains above; rising/easing with the dead band; unmet people never named; reached-only
  worlds; reflection off → no change section and no read.

## 4. Slice B: ordinances that keep their word (owner pick, §8 Q3)

Each ordinance gets **one small, real effect in its world for the day**, or its words lose the claim. All effects are small, only
helpful, never required, and read from the same pure `ordinanceFor` the server and web already share, so nothing new is stored.

| Ordinance | Real effect in that world, today |
|---|---|
| Open Hands Day | Warps to this world cost 1 less fuel (min 1) |
| Market Day | The Hold sells at a small discount here (once the Hold exists, step 3d); until then: one extra fuel for a warp arrival |
| The Quiet Watch | Lore sightings here answer on any day, not only good days (the once-a-day limit stays) |
| Festival of the Hours | The Choir's people here say one extra thread line |
| Day of Fasting | Nothing is sold here today (affects the Hold only once it exists) |
| Free Berth Charter | Drift here is a little faster |
| Tightened Lanes | Warps here cost 1 more fuel, and the berth-board shows who was turned back |
| A common day | none |

- Fuel effects go through the existing `warpCost` and economy guard (Red Zone: mine). The travel board and the map already read one
  function, so the price shown is the price charged.
- The text of each ordinance is rewritten so it promises only its real effect.

### 4a. As built (2026-12-31)

- `Ordinance` carries `effect` and `effectWords`; `warpFare(from, to, ordinances)` = `warpCost` ± the destination's toll or
  easing (free legs stay free, priced legs never below 1). The server charges with it at the cancel window's close; the board,
  the world map, the tours and the harbor controller all quote it.
- The server is the authority: `worldOrdinances()` fixes a brain's ordinances for its local day (the first reading of the day;
  held in memory, so a restart reads the day once more). They go out in the travel state and in `GET /api/society`
  (`society.ordinances`), and `societyLife` uses them, so Slice C's petitions can change them in one place.
- Market Day: +1 fuel on a priced warp's arrival there (still less than the fare: a 2-fuel warp gives 2 back at most).
- The Quiet Watch: the world's stillness answers on any day and any Hour, still once a day per world.
- Festival of the Hours: Choir members in that world open their thread one meeting sooner; the talk panel says why (♪ line).
- Free Berth Charter: a drift there is 32 s instead of 45 s (the drift bonus still needs 30 s).
- Day of Fasting: `stallsShut`, read by the Hold once it exists; today it changes only what the people there do.
- Tightened Lanes: +1 fuel. The "berth-board shows who was turned back" part is not built (no berth-board record exists).
- Measured over 90 days × 15 worlds: neutral brain — festival 28%, open hands 27%, market 13%, fasting 12%, common 9%,
  quiet watch 6%, tightened lanes 5%; a high-friction brain — tightened lanes 16%, free berth under 1%.
- Tests: the server's test setup pins every world to a common day (`setOrdinancesForTests`) so tests about other things don't
  change with the calendar (before this, 2–6 existing tests failed on a day with a toll or easing).

## 5. Slice C: petitions — your voice in the worlds (owner pick, §8 Q4)

The one new mechanic. It answers G1 and G2 without adding a to-do list.

- **Once a day**, in a world you have **reached**, you may **back one faction's calling** there. It is a choice, not a task: one
  tap on the Worlds page or on that faction's page.
- **Tomorrow**, that world's ordinance is drawn with that faction favoured (the same `ordinanceFor` with one more weight), so your
  backing shows up as a real effect from §4 the next day. The world remembers who asked: the governor's people mention it.
- **Earned, not bought:** you may back a faction only if you have met at least one of its people, so the Society opens as you play.
- **Step 3c link:** when ground exists, a petition that lands is recorded as ground (`source = 'petition'`). Until then it is only
  remembered in its own table.
- **Table:** `society_petitions (space_id, day_key, world, faction, at)`, one row per brain per day, in backups and account deletion
  (backup version claimed on the crew board at build time).
- **Route:** `PUT /api/society/petition` (validated: reached world, met faction, today only, once). `GET /api/society` returns
  today's and yesterday's petition.
- **Never:** petitions cannot shut a world, raise a price above the normal one, or touch another brain.
- Reflection off: petitions still work (they read nothing of yours).

### 5a. As built (2026-12-31)

- **The draw:** `ordinanceFor(world, currents, dayKey, backed?)` adds `PETITION_WEIGHT` (1.1) to the backed faction's one kind decree
  (`petitionAsks`: Choir → Festival, Open Hand → Open Hands Day, Ledger → Market Day, Undertow → Free Berth, Wardens → Quiet Watch).
  Tightened Lanes, the Fast and the common day (`PETITION_NEVER`) get no weight, so a petition can never be why a toll or a shut market
  wins (adding weight only to the others cannot change a winner into one of them; pinned by a test over 90 days × every world × 5
  factions × 3 brains). Measured over the same grid: the ask lands 87% of days (Undertow 78%, Choir 98%); at 0.9 it was 67%, at 1.4
  99%. The panel says "likely" in its words, never "will": the confirm line says they *will ask*.
- **The day:** a petition made on a local day is in force the next day only. `worldOrdinances` reads yesterday's row, so the day's fix
  (Slice B) stays fixed: today's petition cannot move today's fares.
- **Met:** checked on the server from `npc_knows_you` (kind `met`, which the talk panel already reports), not from the device.
- **Table:** `society_petitions (space_id, day_key, world, faction, at)`, primary key (space, day). Backup **v29** (v28 is claimed by
  `station_visitors`), legacy claim and brain deletion lists.
- **Route:** `PUT /api/society/petition { world, faction }` → 400 bad body · 400 `UNKNOWN_FACTION` / `NOT_GOVERNED` · 403 `NOT_REACHED` /
  `NOT_MET` · 409 `ALREADY_PETITIONED` · else the new reading. `GET /api/society` adds `petitions { today, inForce, canBack }`.
- **Panel:** Worlds page: under each reached, governed world, "Back a faction here tomorrow" → pick a met faction → "Back … tomorrow? They
  will ask its governors for Market Day. You can ask once a day." Back / Not today. Afterwards: "You backed the Ledger here for
  tomorrow", with its mark settling in (0.6 s) and then breathing softly (still under reduced motion). The next day the line says
  honestly whether the governors agreed. A faction's page offers the same, or "Meet one of its people to back it in a world."
- **The people:** in that world the next day, the backed faction's people and the governor's say "They say you asked the Ledger to speak
  for you here." plus the answer, in the talk panel.
- **Not built:** ground (3c doesn't exist yet), the banner on the world's landmark (§7 row 2), petitions in Slice D's market (that
  comes with D).

## 6. What this is in the story

- The worlds' governance is real: each world has a governing faction and a decree for the day (already true in the data).
- Petitioning is the sixteenth's oldest courtesy: a traveller who has been seen in a world may ask its governors for one kindness
  tomorrow. The governors don't always agree with each other (a Free Berth Charter in a Warden world is a rally, not a law), which
  is why backing the Undertow in the Station gives a rally, not a decree.
- Ordinances' effects are how the player *feels* governance; the Society panel is where they read it.

## 7. Production specs (owner's rule: four per piece)

| Piece | Clean asset | Animation layer | Length | Interaction |
|---|---|---|---|---|
| Faction marks | five small marks drawn in code (the 24×24 icon style), one per faction, always beside the name | none | static | none |
| Ordinance banner in its world | a small banner on the world's existing landmark, in the governor's mark (code-drawn, no new model) | a slow sway; still under reduced motion | live all day | tap: the ordinance and its effect in one line |
| Rising/easing marks | ▲ ▼ – shapes with words | none | static | none |
| Petition | no new art | the backed faction's mark settles on the world in the Worlds page | ~0.6 s; instant under reduced motion | one tap, "Back the Open Hand here tomorrow?" with Back / Not today |

## 8. Questions for the owner (A–C answered 2026-12-31: all yes)

1. **Slice A (the redesign):** build it as described: four pages, ranked standing, rising/easing, lore that opens with the Book,
   met-only names?
2. **The gentle offer:** when weight is rising this week, may the Today page offer "Talk it through with Soumaya" (no push, no
   badge)? Or show the words only?
3. **Slice B (ordinances that keep their word):** give them the small real effects in §4, or rewrite their words so they promise
   nothing?
4. **Slice C (petitions):** build the once-a-day petition, needing one person met in the faction?
5. **Faction history paragraphs:** may I write them from the locked drafts, for your approval line by line before they ship?
6. **Order:** A first, then B, then C, each merged on your OK? (C waits for B, since a petition's effect is an ordinance's effect.)

## 9. Slice D: the worlds' economy, moved by the same factors (owner, 2026-12-31: "takeover economy with this as well same factors")

**Lane:** the economy's society-driven side moves to this spec. On the crew board: happy-rubin keeps the Hold *screen and items*
(step 3d), and they read their prices through the function below; the "faction buffs" happy-rubin's spec held back for later move
here. Fuel and Credits stay separate ledgers (the G1 wall O-1: nothing converts one into the other).

**What exists:** Fuel (travel energy, `shared/economy.ts`) and Credits (the G1 Hold economy, `shared/gameEconomy.ts` +
`server/game/economy.ts`): gather ore/salvage/data, refine, sell to five Station buyers at **fixed** posted prices. Its own
requirements name moving prices as a later step (G4). This slice is that step, driven by the society.

**One pure function, server authority.** `marketDay(society, world)` in a new `shared/societyEconomy.ts` turns the day's
currents, the factions' ranked standing and the world's ordinance (including a petition's effect from §5) into a few bounded
multipliers. The server computes every price (G1 invariant I-1: a request never carries a price); the web only shows them.

| Piece | Moved by | Bound |
|---|---|---|
| **Warp fares** (Fuel) | the destination's ordinance (§4: Open Hands −1, Tightened Lanes +1) | ±1 fuel, never below 1 |
| **Buyers' posted prices** (Credits) | each buyer answers to a faction: Exchange and Foundry → the Ledger, Salvage Yard → the Undertow, Archive Broker → the Choir, Fleet Quartermaster → the Wardens. Its faction leading lifts its premiums; Market Day lifts the Ledger's buyers | 0.85×–1.25× of the premium price; the Exchange never pays below base (the never-punish floor stays) |
| **Buyers' daily demand caps** | the same faction's place in the ranking | ±25 % |
| **Belt and signal yields** | ambition lifts ore, reverence lifts data, weight makes the belts a little leaner (wrecks unchanged) | ±20 % |

- **Prices are fixed for the local day** (computed once per brain per day, like the ordinance), so a sale never races a
  change, and the G1 idempotency rules hold unchanged.
- **A mirror, not a verdict, still:** nothing rewards or punishes a kind of memory. Every number is bounded, and the floor never
  moves, so no reading of your galaxy can make the Hold worse than its G1 prices for the Exchange route.
- **Visible where it matters:** the Society's Worlds page shows the Station's market for today ("The Ledger leads: the Foundry
  pays more for ore today ▲") with an arrow shape and words, never colour alone. The Hold screen (step 3d) shows the same prices.
- **Petitions reach the market:** backing the Ledger at the Station makes tomorrow's Market Day likelier, which lifts its
  buyers (through the ordinance, no separate rule).
- **Faction buffs** (step 3's "later" item, Soumaya's faction giving a small fading edge) are specced here once 3a has run a
  few weeks, as that spec says. Not in this slice.

**Tests:** every multiplier within its bound for random currents; the Exchange floor never below base; a sale's price equals the
day's posted price; prices identical on a reload within the day; reflection off gives the neutral day's prices.

**Questions for the owner (Slice D):**
1. Build Slice D after C, with the bounds above (prices 0.85×–1.25×, caps ±25 %, yields ±20 %)?
2. Include the yields, or keep it to prices and caps for now?

**Owner, 2026-12-31:** "yes with yields". **Art (King, on the crew board):** one still per good (ore, salvage, data, component,
circuit) and a short seamless loop of each (a few seconds; the still is the reduced-motion fallback), plus one still per buyer's
stall (the five Station buyers). Shown on the market rows in the Society's Worlds page and on the Hold screen; until they land the
rows use code-drawn icons.

### 9a. As built (2027-01-01)

- **`shared/societyEconomy.ts`**: `marketDay(society, stationOrdinance, sellBonus)` → each buyer's `priceMult` (0.85–1.25), `capMult`
  (±25 %) and `open`, and the day's belt/signal `yields` (±20 %); `dayPrice` / `dayCap` give the numbers. A buyer's lift is its
  faction's standing against the mean, full swing at ±0.4 (measured over 5,000 random days: 90 % of standings sit within ±0.4 of the
  mean). The price bound leans generous: a leader's buyers reach +25 %, the faintest's −15 %. Market Day adds +0.10 to the Ledger's
  buyers, inside the bound. Belts: ambition lifts, weight (only when heavier than the neutral world) leans them; signals: reverence.
- **Measured** (5,000 random days, currents 0.15–0.85): prices p10 0.88–0.94, median 0.99–1.01, p90 1.07–1.21 by buyer; belts 17 / 20 /
  23, signals 13 / 15 / 17. Reflection off (the neutral world): the Archive Broker +10 % (the Choir leads a neutral day), others within
  ±3 %.
- **Floors:** the Exchange never pays below base and is never shut; every specialist price stays above base at the lowest bound.
- **Day of Fasting at the Station** (`stallsShut`): the four specialist stalls are shut (`stall_shut`, and they leave the guide); the
  Exchange still buys, so a haul is never unsellable. The Fast's words changed to "The stalls stay shut today; the Station Exchange
  still buys." (they read "Nothing is sold here today", which would now be untrue).
- **Soumaya's Ledger gift** (`creditsSellBonus`, +10 %, fading when she leaves) is added after the floor, on every sale. It is her
  gift, so it sits outside the market's bounds, and the panel names it first ("Soumaya stands with the Ledger: every sale here pays a
  little more"), so a price above the bound is never a mystery.
- **Checked in a real headless browser at 412×915** (a test brain with an ambitious season, Soumaya with the Ledger, and yesterday's
  Slice C petition for the Ledger at the Station): the server chose Market Day at the Station; the Buyer's Guide paid the Exchange 6
  for ore (base 4 × 1.25 × her 1.1) and the Foundry 8; the Worlds page showed three lines under the Station (her gift, Market Day,
  weak signals) above the petition's answer; 0 page errors.
- **Server** (`society/market.ts`): `marketFor` fixes a brain's market for its local day (keyed by the day, the Station's ordinance
  and the reflection switch), like the ordinances; held in memory. `game/economy.ts` prices every sale, the Buyer's Guide, demand
  caps and the belt/signal refills from it. Server tests pin the G1 market (`setMarketForTests(neutralMarket())` in `testSetup.ts`).
- **Society panel:** under the Station on the Worlds page, at most three lines (the largest moves, grouped by faction), each an
  arrow shape + words; ▲ drifts up, ▼ drifts down, ✕ dims; still under reduced motion. `GET /api/society` adds `market`.
- **Not built:** NPC captains still trade at G1 prices from their own pool (`captains/npcEconomy.ts`); moving them is a separate
  change. King's art for the goods and stalls is not wired yet (the lines carry no per-good icons). The Hold screen (step 3d) reads
  the same prices from the Buyer's Guide.
