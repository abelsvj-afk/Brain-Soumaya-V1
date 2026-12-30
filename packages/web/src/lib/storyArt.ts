/**
 * The Book's pictures (docs/specs/living-worlds-dialogue-2026-10-31.md S5): a painting beside an entry, shown ONLY once the entry is found. Web-sized copies (1024 px WebP, a few
 * dozen KB each) of the picks in docs/lore/art/ — the originals stay in the repo, out of the Docker image. Placement is not ratification: the Round 1-2 pictures were
 * approved by the owner/Claude's eye; the Sheet 3 section and the Sheets 7-9 section at the foot are King's provisional picks, placed under the owner's directives and marked inline,
 * awaiting Claude's ratification. An entry with none simply shows words. `alt` describes what is painted, never what it means.
 */
export const STORY_ART: Readonly<Record<string, { src: string; alt: string }>> = {
  "obj.sleepwalkers-lantern": { src: "/lore/obj.sleepwalkers-lantern.webp", alt: "A woman in a pale nightgown walks a misty harbor pier at dusk, holding a dark glass lantern in both hands." },
  "companion.dock-1": { src: "/lore/companion.dock-1.webp", alt: "A traveller sits on a crate on a night dock; a stranger's hand, in a brown cloak, holds out a flask beside two cups." },
  "sight.blank-nameplate": { src: "/lore/sight.blank-nameplate.webp", alt: "A sleek blue-white ship with a violet edge and a single blank rectangular plate on its flank." },
  "sight.lullaby-hollow": { src: "/lore/sight.lullaby-hollow.webp", alt: "A pale ship shaped like a swan with its neck curved, a long hollow along its side and petal-shaped vanes." },
  "sight.tamsins-ward": { src: "/lore/sight.tamsins-ward.webp", alt: "A woman in a green apron kneels with a bowl and spoon beside a half-transparent patient; rows of pale, watercolour-soft figures lie on narrow cots under hanging lanterns." },
  "obj.kiths-drawing": { src: "/lore/obj.kiths-drawing.webp", alt: "A small child in a patched dress holds up a torn crayon drawing of a faceless woman; behind her, adults at a long table hold fingers to their lips; one plate is set for no one." },
  "sight.long-room": { src: "/lore/sight.long-room.webp", alt: "A hooded figure seen from behind stands in a long stone hall of small rooms, each lit by a lantern; at the far end, one tall doorway opens onto pure white light." },
  "obj.follower-ribbon": { src: "/lore/obj.follower-ribbon.webp", alt: "A hooded figure in a small boat, seen from behind, reaches a note toward a ribbon tied round a mooring post on a dark harbor with lights beyond." },
  "echo.hymnal-gap": { src: "/lore/echo.hymnal-gap.webp", alt: "Rows of pale, mist-edged singers fill a great hall; at the centre one choir stall stands empty beneath a shaft of gold light." },
  "obj.choirmasters-breath": { src: "/lore/obj.choirmasters-breath.webp", alt: "An old woman in pale-gold choir robes, mouth closed, raises one hand in a ruined hall beside a hymnal with a torn page." },
  "obj.dorrows-page": { src: "/lore/obj.dorrows-page.webp", alt: "A heavy man in a burgundy velvet coat smiles behind an enormous open ledger among towering shelves and brass lamps." },
  "echo.eighth-bell": { src: "/lore/echo.eighth-bell.webp", alt: "A row of small keepers' emblems, each carrying a bell, along a stone ledge; at the end a hooded figure raises a fist to ring a bell that is not there, and rings of light spread out." },
  "sight.gatepost-lamp": { src: "/lore/sight.gatepost-lamp.webp", alt: "A weathered old woman in a long dark-green scarf pours oil into a lantern beside an iron gate-post on a night harbor wall, with a coil of rope and empty oil tins at her feet." },
  "relic.harbor-nail": { src: "/lore/relic.harbor-nail.webp", alt: "A travel-worn younger man in a ragged hooded cloak walks out of a tall narrow door standing alone on a harbor pier, an iron nail in his hand; beside the door a grey-haired, lined man in a many-coloured patchwork coat rests his palm on the frame." },
  "sight.locked-room": { src: "/lore/sight.locked-room.webp", alt: "A big stern man in a Warden's coat polishes a tin soldier in a long store-room lined with small belongings, each on a blank paper tag, under one hanging lamp." },
  "obj.linnets-coat": { src: "/lore/obj.linnets-coat.webp", alt: "Three panels: a long coat on a hook beside a child's drawing of a faceless woman; a half-transparent woman asleep on a narrow cot beside a bowl of soup; a small child, seen from behind, setting an extra place at a long table." },
  "sight.ruels-laugh": { src: "/lore/sight.ruels-laugh.webp", alt: "In a ward of narrow cots under ember lanterns, a half-transparent man sits up laughing, the laugh a ring of gold light; a woman in a green apron, a bowl in her hand, covers her mouth beside him." },
  "sight.aldous-at-rest": { src: "/lore/sight.aldous-at-rest.webp", alt: "A tall, faintly translucent old man in a pale-gold robe stands with his eyes closed in a vast archive between rows of empty choir stalls, holding a hymnal with a corner torn away; mist gathers on the floor around him." },
  "sight.ysmerels-hum": { src: "/lore/sight.ysmerels-hum.webp", alt: "A weathered woman in a pale-gold embroidered robe, eyes closed, a hand flat on her chest, stands before rows of silent pale singers; a small hooded figure in the aisle, seen from behind, faces a lit empty stall." },
  "obj.blank-line": { src: "/lore/obj.blank-line.webp", alt: "A heavy man in a burgundy velvet coat stands at an enormous open ledger among towering shelves and brass lamps, a pen held just above the empty space at the foot of the page, his eyes elsewhere in the room." },
  "obj.anonymous-payments": { src: "/lore/obj.anonymous-payments.webp", alt: "A young clerk in a dark brass-buttoned coat holds a berth-log under one arm and a small blank slip in his hand, looking out over a vast, swept, empty drydock cradle; a mooring ring on a post beside him glows faintly warm." },
  "sight.hung-star": { src: "/lore/sight.hung-star.webp", alt: "A hooded figure in a short jacket, seen only from behind, walks along a misty dock toward a single warm star whose light lies across the water in one long ribbon; a ribbon, a coin and a folded note rest on a bollard behind, and a dark skiff is moored nearby." },
  "account.tall-tale": { src: "/lore/account.tall-tale.webp", alt: "A wiry, dark-haired man in a many-pocketed patchwork coat stands on a crate and offers an open hand, a coin flipping beside it; a small crowd of travellers leans in, and a crooked patchwork ship with patchwork sails is berthed behind him." },
  "sight.lane-to-nowhere": { src: "/lore/sight.lane-to-nowhere.webp", alt: "A dark-haired, ink-stained woman draws with a pencil at a drafting table by a harbor window, a long chart unrolled before her: on the left sheet an ink lane runs like water, on the right sheet only faint pencil lines continue; a wide vessel floats outside." },
  "sight.marens-winter": { src: "/lore/sight.marens-winter.webp", alt: "A weathered woman in green-gold robes sleeps in the cradle of a great tree's roots, frost across the stone, a corked brass watering can beside her and new green shoots at the edge; far off on the terrace a small pale figure stands with its back turned." },
  "relic.dawn-leaf": { src: "/lore/relic.dawn-leaf.webp", alt: "A young gardener in a green shawl kneels at a raised bed, one hand reaching toward an empty patch of soil left unplanted; the flowers around it glow in dawn colours under a half-dark, starry sky." },
  "relic.thread-of-many": { src: "/lore/relic.thread-of-many.webp", alt: "A long single-file column of hooded travellers climbs a rocky path toward a tall luminous doorway, a glowing gold thread passing from hand to hand along the line; at the back a woman holds the end of the thread and looks toward a village of lit windows." },
  "relic.mooring-ring": { src: "/lore/relic.mooring-ring.webp", alt: "A heavy, grey-bearded man in a worn cloak sits calmly at the end of a long stone quay, one hand resting on a faintly glowing gold ring set in the stone; a coil of rope beside him trails off the quay and frays out in the water, with harbor lights far behind." },
  "relic.star-hanger": { src: "/lore/relic.star-hanger.webp", alt: "A hooded figure on a high rock reaches up with both hands to hang one small warm star on an iron hook; far below, a tiny traveller on a winding road looks up, and a long ribbon of pale cyan light falls toward them from the star." },
  "relic.stillness-seal": { src: "/lore/relic.stillness-seal.webp", alt: "In a lamp-lit stone alcove among shelves of scrolls, a tall hooded figure in dusk-violet robes with a round hollow through the chest showing stars sits with empty open hands opposite a young archivist with ink-stained fingers; between them on the floor lie a small round seal, a paper boat and a candle." },
  "obj.measurers-cord": { src: "/lore/obj.measurers-cord.webp", alt: "A single pale-gold cord with large knots stretches from a tiny station across a field of small planets, its far end coming undone in open space; at a pale gap at the right edge a tiny dark figure stands with her back turned inside a ring of long measuring arms." },
  "sight.missing-stratum": { src: "/lore/sight.missing-stratum.webp", alt: "A woman in a chalk-stained apron kneels before a vast layered cliff at dawn, a fingertip pressed to the strata as she counts, while a small child beside her holds chalk; one sheet of the cliff face peels away like a page." },
  "obj.sleepwalkers-cup": { src: "/lore/obj.sleepwalkers-cup.webp", alt: "A dark-haired woman in a pale nightgown holds a plain cup in both hands on a misty dock at dawn, gazing at the first light; a tended lantern burns on a post beside a second, empty cup." },
  "obj.orus-bead": { src: "/lore/obj.orus-bead.webp", alt: "A frail, white-haired old man in pale robes holds out a pearl-sized glowing bead on one open hand, the other hand at his forehead as if trying to remember; the half-erased golden outline of a younger figure reaches through the light toward a small hooded witness seen from behind." },
  "sight.ysmerel-at-the-edge": { src: "/lore/sight.ysmerel-at-the-edge.webp", alt: "A tall, weathered grey-haired woman in plain dark clothes sits in profile on a low stool at the edge of a misty plain, a folded white robe over her arm and one hand resting flat on the ground; a vast still pale wall of mist stands on the horizon, and a few other figures sit far off along the line." },
  "sight.missing-berth": { src: "/lore/sight.missing-berth.webp", alt: "A great ring-shaped harbor at dusk, ships moored in ordered rows and dockworkers walking its quays; in the foreground one empty rectangular basin with no ship in it, the workers passing it without looking in, and one warm window lit in a building beyond, under a vast still wall of pale mist." },
  // Sheet 3 (King, 2026-10-30): provisional picks placed under the owner's takeover directive while Claude is rate-limited; Claude's eye ratifies or swaps each when he returns. QA per set in docs/lore/art/IMAGE_QA_NOTES.md.
  "relic.witness-without-a-name": { src: "/lore/relic.witness-without-a-name.webp", alt: "A smooth, plain, opal-white ovoid rests at the edge of still water in a towering layered canyon; no figure is present." },
  "relic.witness-seed": { src: "/lore/relic.witness-seed.webp", alt: "A bare, matte, seed-shaped object sits at the base of a great tree on terraced ground at dawn, small seedlings crowding the soil around it." },
  "relic.first-light-shard": { src: "/lore/relic.first-light-shard.webp", alt: "A translucent shard with warm-white light held inside it rests on dark rock at a basin's rim, mirrored in still water below." },
  "relic.basin-stone": { src: "/lore/relic.basin-stone.webp", alt: "One dark stone ringed with shallow waterline marks sits alone on a vast empty basin floor." },
  "relic.lantern-of-keeping": { src: "/lore/relic.lantern-of-keeping.webp", alt: "A small sealed lantern with a quiet warm light stands in a low rock alcove above dark water, its light reflected once on the surface." },
  "relic.hearth-ember": { src: "/lore/relic.hearth-ember.webp", alt: "A single coal-like fragment with low amber light in its cracks lies in old ash inside a cold hearth; no flame burns." },
  "relic.sunward-compass": { src: "/lore/relic.sunward-compass.webp", alt: "A round instrument of bare metal with no needle rests on a dark stone plinth beside a vast bright road of light in open space; its centre is fixed, fine markings ring its rim, and a distant sun gilds one edge of the metal." },
  "relic.unopened-fold": { src: "/lore/relic.unopened-fold.webp", alt: "A folded object with brass fittings rests on a stone shelf in a vault of shelves; it is closed, and nothing of its contents shows." },
  "relic.unnumbered-fragment": { src: "/lore/relic.unnumbered-fragment.webp", alt: "A small translucent fragment drifts in dark open space, pale light held inside it, one face covered in fine markings worn past reading." },
  "sight.dead-bough": { src: "/lore/sight.dead-bough.webp", alt: "A colossal tree crowns a terraced hillside at dawn, its canopy green except for one great bare pale bough pointing outward, small new leaves at its tip; tiny travellers walk the path below." },
  "sight.open-alcove": { src: "/lore/sight.open-alcove.webp", alt: "A long archive wall of sealed alcoves with blank tags; one alcove stands open and lamplit with a folded letter inside, watched by a hooded figure seen from behind." },
  "obj.tin-soldier": { src: "/lore/obj.tin-soldier.webp", alt: "A small tin soldier with paint worn bright at the edges and one arm broken stands on a wooden shelf beside a folded polishing cloth, among kept belongings with blank tags." },
  "sight.second-seam": { src: "/lore/sight.second-seam.webp", alt: "A vast curved metal surface at night carries a thin unbroken line of white light along its seam; tiny lamp-lit workers stand below for scale." },
  "obj.faded-ticket": { src: "/lore/obj.faded-ticket.webp", alt: "An old voyage ticket lies face-up on a scarred wooden table in lamplight, its marks smudged unreadable; a folded coat and a cup sit nearby." },
  "obj.vesh-paper-boat": { src: "/lore/obj.vesh-paper-boat.webp", alt: "A small boat folded from archive paper rests on the stone edge of a basin in dusk light; at the frame's edge the violet-grey hem of a hooded robe turns away." },
  "obj.doorkeepers-nail": { src: "/lore/obj.doorkeepers-nail.webp", alt: "Above an old travel-worn open palm on a night harbour pier, a nail-shaped warmth shimmers in the air, amber and translucent with nothing inside it; beside it a tall door stands slightly open, light along its edge." },
  "sight.empty-chair": { src: "/lore/sight.empty-chair.webp", alt: "A lamplit home at dusk, its family table laid for one more than the household holds; the extra chair stands drawn up and empty, the harbour beyond the window." },
  "obj.dissenters-chart": { src: "/lore/obj.dissenters-chart.webp", alt: "A great chart on a draughtsman's table shows one perfect smooth circle with no coastline; its margins are filled with angry handwriting worn to strokes, and a hand lies flat at its edge." },
  "sight.unlooked-direction": { src: "/lore/sight.unlooked-direction.webp", alt: "Seen from behind, a vast all-white figure with no face and a thin golden ring behind his head fills the sky above a small planet far below; at the frame's right edge a great dark wedge of still sky stands empty, a tiny hooded figure beneath it." },
  "sight.ward-door": { src: "/lore/sight.ward-door.webp", alt: "A ward door stands ajar with warm light at its threshold; a soft half-transparent figure slips through the gap, cots and trimmed lanterns beyond." },
  "sight.ward-long-hall": { src: "/lore/sight.ward-long-hall.webp", alt: "Rows of made-up cots and evenly spaced lanterns run down a long hall into pale fog that never resolves into an end." },
  "sight.ward-lanterns": { src: "/lore/sight.ward-lanterns.webp", alt: "Lantern after lantern hangs at exactly the same height with the same even flame down an endless hall, over half-transparent resting figures on cots." },
  "obj.ward-bowl": { src: "/lore/obj.ward-bowl.webp", alt: "A small plain table in a ward aisle holds one bowl of soup with a thin curl of steam, lantern light pooled on the table, pale resting figures on cots either side." },
  "obj.ward-soldier": { src: "/lore/obj.ward-soldier.webp", alt: "A small tin soldier stands on the floor beside a small made bed with a child's dent in its pillow, facing the door, a cot-lantern burning low." },
  "sight.ward-window": { src: "/lore/sight.ward-window.webp", alt: "A faded quiet room with one tall window open to a kind night sky, its curtain moving; an empty resting-chair is turned toward the sky." },
  "obj.ward-button": { src: "/lore/obj.ward-button.webp", alt: "A middle-aged healer in a rolled-sleeve green apron walks ward rows mid-conversation, one hand turning loose buttons — brass, pearl, star-stamped, cloth-covered — in her apron pocket." },
  "sight.ward-blank-cot": { src: "/lore/sight.ward-blank-cot.webp", alt: "Among occupied cots, one cot is made up fresh with a blank paper tag at its foot and a plain coat on the hook above it." },
  "echo.ward-hum": { src: "/lore/echo.ward-hum.webp", alt: "A healer stands still in a ward aisle, head tilted, listening; one cot among the rows is lit from within, and the nearest lantern flames lean toward it." },
  "echo.ward-far-breath": { src: "/lore/echo.ward-far-breath.webp", alt: "A lamplit ward hall, still in the near ground; at its far end the mist swells slow and even between the last cots." },
  "echo.ward-count": { src: "/lore/echo.ward-count.webp", alt: "A healer in a green apron walks ward rows at night with two fingers raised mid-count, lips just moving, the cots running on past her." },
  "obj.ward-wake": { src: "/lore/obj.ward-wake.webp", alt: "A small polished tin soldier stands on the sill beside a ward door in the last lantern light, the dark resting hall behind him." },
  "sight.road-mouth": { src: "/lore/sight.road-mouth.webp", alt: "Under a great harbour station, a plain stone arch opens in the wall where the last dock lamp gives out, a road descending into quiet dark; dockhands cross toward it." },
  "sight.road-lamps": { src: "/lore/sight.road-lamps.webp", alt: "A road under the world with lamps at the same height along both walls, lit a little ahead of a lone hooded traveller seen small from behind." },
  "obj.road-nails": { src: "/lore/obj.road-nails.webp", alt: "Along the right-hand wall of an underground road at shoulder height, an iron nail at every stride, each head shimmering faintly amber, the line running straight into the distance." },
  "sight.road-chalk": { src: "/lore/sight.road-chalk.webp", alt: "Low on the left-hand wall of an empty road, a line of short chalk tally strokes in groups of five runs on for a very long way, one lamp's light raking across them." },
  "obj.road-doorframe": { src: "/lore/obj.road-doorframe.webp", alt: "A door-frame with no door in it stands against the wall of an underground road, its hinges bright and freshly oiled, lamplight on the polished metal." },
  "sight.road-post": { src: "/lore/sight.road-post.webp", alt: "An old iron post at the roadside under the world, beside it a bench worn pale in two places and the ground swept in clean arcs." },
  "sight.road-chalk-end": { src: "/lore/sight.road-chalk-end.webp", alt: "Low on a wall, a long line of chalk strokes ends mid-group, one last short stroke hanging alone; beyond, the bare wall and the road going on as before." },
  "echo.road-steps": { src: "/lore/echo.road-steps.webp", alt: "A lone hooded traveller stands stopped mid-road, head raised, listening; ahead on the empty lamplit road, footprints walk in front of him with no feet making them." },
  "obj.road-oil": { src: "/lore/obj.road-oil.webp", alt: "A small can of lamp oil with its lid screwed down and sides dry sits neatly against the wall of an underground road beneath a burning lamp." },
  "sight.road-far": { src: "/lore/sight.road-far.webp", alt: "Past an underground road's last lamp, the level floor goes on into fog that is lit from within, a soft glow with no source." },
  "sight.village-gate": { src: "/lore/sight.village-gate.webp", alt: "Across a village gate at dusk, a heavy wooden bar is cut with notches in rows that do not agree; amber window-light falls across it from the houses beyond." },
  "sight.village-windows": { src: "/lore/sight.village-windows.webp", alt: "A village street at dusk where every house's windows are lit amber; no one is seen at any window, the street lamps stand unlit, and the street is empty." },
  "obj.village-well": { src: "/lore/obj.village-well.webp", alt: "One stone well in a village square at dusk with a single bucket and two ropes over its beam: one worn smooth and dark, the other pale and nearly new." },
  "sight.village-chair": { src: "/lore/sight.village-chair.webp", alt: "At first light, outside one village door, a plain chair with a cloth over its back sits in the street facing the path that climbs the hill." },
  "sight.village-hearth": { src: "/lore/sight.village-hearth.webp", alt: "In a village square, a great hearth laid with many stones and a ring of plain empty seats around it, faint life in the ash, houses' windows lit amber beyond." },
  "obj.village-hooks": { src: "/lore/obj.village-hooks.webp", alt: "Along the path climbing a hill out of a village, small gold hooks stand one stride apart at the height of a held hand, rising toward a doorway at the top; partway up, the line bends." },
  "sight.village-door": { src: "/lore/sight.village-door.webp", alt: "At the top of a hill path, a tall stone-framed doorway of pale light shows nothing through it; far down the path a small hooded figure stands stopped, gold hooks glinting behind." },
  "obj.village-bread": { src: "/lore/obj.village-bread.webp", alt: "On a village window-sill in morning light, a loaf of bread steams faintly beside a knife, its slices set out in a careful row; the quiet street lies beyond." },
  "echo.village-count": { src: "/lore/echo.village-count.webp", alt: "A still evening at a village gate: the notched bar across it, lit windows and the square beyond, nothing in the frame moving." },
  "obj.village-thread-end": { src: "/lore/obj.village-thread-end.webp", alt: "Close in evening light, an older woman's weathered hands give a short length of gold thread to a small hooded figure seen from behind; the village square's warm windows are soft behind them." },
  // Sheets 6 & 10 (2026-11-15): settled single-pass QA picks — exactly one
  // variant passed per entry (docs/lore/art/QA_SHEETS_6_AND_10.md), so no
  // owner pick was needed for these six. The sheets' remaining entries are
  // wired in the Phase 2 section at the foot (recovered passes and redos,
  // 2026-12-28).
  "sight.unmade-standing": { src: "/lore/sight.unmade-standing.webp", alt: "A pale patch of floor, worn smooth and light, with a small unlit oil lamp with a glass chimney standing at its edge; no one is there." },
  "sight.unmade-frame": { src: "/lore/sight.unmade-frame.webp", alt: "A tall bright gold frame stands with no glass in it, the same pale floor continuing darker through the opening." },
  "obj.unmade-tally": { src: "/lore/obj.unmade-tally.webp", alt: "A low curved wall cut with groups of short upright strokes, each group closed by a short crossing line, except the last group at the far right, left open." },
  "sight.unmade-no-mark": { src: "/lore/sight.unmade-no-mark.webp", alt: "Only the shadow of a ship crosses a pale plank floor, the grain of the planks running clear; no track is left behind it." },
  "sight.fold-letter": { src: "/lore/sight.fold-letter.webp", alt: "A much-handled letter folded in thirds lies flat, its soft creases worn, unopened, blank paper with no writing." },
  "sight.fold-reader": { src: "/lore/sight.fold-reader.webp", alt: "A square cushion faces a letter lying flat and folded in thirds, the letter unopened and blank, in a pool of warm lamplight." },
  // Sheets 7, 8 & 9 (2026-12-28): provisional picks — these sets were
  // generated and QA'd in October (docs/lore/art/IMAGE_QA_NOTES.md) but no
  // canon pick was ever recorded, so the strongest QA variant of each set is
  // placed here under the owner's order to add the rest of the lore art,
  // awaiting Claude's ratification or swap. One pick was corrected on a hard
  // canon fact: sight.long-home §138 uses v1, not the QA-favoured v2 — v2
  // paints five posts and the entry is a home of four posts; v1 paints four.
  // The three formerly blocked entries (sight.siege-smile §116,
  // sight.siege-first-light §118, sight.long-fray §141) are wired in the
  // Phase 2 section below, from redo sets generated 2026-12-28.
  "sight.siege-edges": { src: "/lore/sight.siege-edges.webp", alt: "Pale crescent edges stand in rank on rank across a broad misty grey field under a dark starry sky, each tall and curved, all leaning the same way toward a thin gold horizon." },
  "obj.siege-cups": { src: "/lore/obj.siege-cups.webp", alt: "A line of grey stone cups of differing sizes stands on flat low stones along a rocky ledge, each cup holding a bright glow, under a dark cloudy sky with pale light at the horizon." },
  "sight.siege-small": { src: "/lore/sight.siege-small.webp", alt: "Hundreds of tiny pale crescent edges stand in exact rows on a sandy surface covering a large wooden table, lit by shafts of gold light falling from a dark swirling sky." },
  "sight.siege-vast": { src: "/lore/sight.siege-vast.webp", alt: "Translucent pale crescent edges fill the frame in dense rows, growing smaller and fainter through blue mist toward a distant gold horizon under a dark cloudy sky." },
  "sight.siege-blur": { src: "/lore/sight.siege-blur.webp", alt: "A soft swirling smear of pale gold light spreads across dark rocky ground in a mountain valley, one low crescent form lying at its centre, under heavy cloud and shafts of light." },
  "obj.siege-cord": { src: "/lore/obj.siege-cord.webp", alt: "A thick golden cord stretches straight between two wooden stakes across a misty rocky field, tied with neat knots at even stretches, its knot near the right stake frayed and unravelling." },
  "echo.siege-breath": { src: "/lore/echo.siege-breath.webp", alt: "An empty grass field stretches flat to a distant horizon under a dark starry sky, low mist hanging over brown grasses while pale and gold light falls in soft shafts." },
  "obj.siege-empty-cup": { src: "/lore/obj.siege-empty-cup.webp", alt: "Two large dark gloved hands hold a small plain white cup at the centre of the frame, its empty interior facing upward, against a swirling dark blue and gold cloudy sky." },
  "sight.yard-six": { src: "/lore/sight.yard-six.webp", alt: "Six long hulls lie on slips in a vast dim arched yard, their near ends finished in gold prows, pale plating, a feathered wing and round engines, and none shows a light." },
  "sight.yard-seventh": { src: "/lore/sight.yard-seventh.webp", alt: "A huge unplated hull frame fills the foreground, its curved ribs and central spine crossed by scaffold poles and hanging cables, with six small dark hulls in mist behind it." },
  "obj.yard-plates": { src: "/lore/obj.yard-plates.webp", alt: "Six tall brass plates hang by chains from a dark horizontal rail, each cut with groups of long and short strokes in vertical, horizontal and diagonal rows." },
  "sight.yard-blank-plate": { src: "/lore/sight.yard-blank-plate.webp", alt: "A smooth, bright brass plate with no cut marks lies flat on a worn wooden bench, a wood-handled graver resting beside its right edge under dark blue smoke." },
  "obj.yard-ledger": { src: "/lore/obj.yard-ledger.webp", alt: "A bare wooden desk in the foreground holds a single pen and a pale ring mark on its top, and a huge ribbed hull frame looms through mist in the opening beyond it." },
  "obj.yard-tools": { src: "/lore/obj.yard-tools.webp", alt: "Rows of mallets, axes, augers and planes lie in a neat grid on a dark wooden board, each tool with a differently carved, twisted or wrapped grip." },
  "sight.yard-lamps": { src: "/lore/sight.yard-lamps.webp", alt: "Eighteen dark lanterns with small white candles inside hang in three rows from a tall wooden rack, every lantern unlit, against a cloudy night sky." },
  "sight.yard-crane": { src: "/lore/sight.yard-crane.webp", alt: "A tall lattice crane stands at left with its jib over a ribbed hull frame, and an empty hook hangs from a chain above the frame against a dark cloudy sky." },
  "echo.yard-mallet": { src: "/lore/echo.yard-mallet.webp", alt: "A vast dark shipyard of gantries, bridges and cranes stretches into mist under a starry cloudy sky, with pale light on the far horizon and no figures in view." },
  "obj.yard-curl": { src: "/lore/obj.yard-curl.webp", alt: "A hand pinches a thin curl of bright gold metal that spirals at the top and sweeps into a small hook at the end, set against dark blue smoke." },
  "sight.long-record": { src: "/lore/sight.long-record.webp", alt: "A complete ring of tall, pale, pointed leaves stands in warm pearl-gold mist, each leaf ruled with fine horizontal lines and a central vein, with soft light glowing between them." },
  "obj.long-flake": { src: "/lore/obj.long-flake.webp", alt: "A tiny, bright, translucent flake rests on a low, round, flat-topped stone stand in a warm pearl-gold haze, with fine specks of light drifting in the empty air around it." },
  "sight.long-people": { src: "/lore/sight.long-people.webp", alt: "Tall columns of glowing cream light in varied heights rise from low mist and lean at slight angles, their soft, smoky edges fading against a dark indigo and charcoal background." },
  "sight.long-home": { src: "/lore/sight.long-home.webp", alt: "Four rough wooden posts carry heavy beams in a warm gold haze, a lit lantern hanging from a chain beneath the front beam, the pale sand around their bases raked in broad swept arcs." },
  "sight.long-stroke": { src: "/lore/sight.long-stroke.webp", alt: "A single straight groove cuts diagonally across a flat, pale gold plain under warm hazy light, its edges catching bright light and its line running out of sight at both ends." },
  "sight.long-pool": { src: "/lore/sight.long-pool.webp", alt: "A vast, round, stone-rimmed pool fills most of the frame, its still, pale gold surface reflecting bright light, with soft cloud and mist swirling above and around its rocky edge." },
  "sight.long-leaf": { src: "/lore/sight.long-leaf.webp", alt: "A single large, flat, pale leaf lies spread across the centre of a warm gold cloudy field, its surface ruled with fine straight lines and veins radiating from the centre, with no writing on it." },
  "echo.long-voice": { src: "/lore/echo.long-voice.webp", alt: "Broad, undulating waves of pale gold and cream light fill the whole frame, their fine, hair-like strands flowing in smooth curves under a soft, bright, cloudy upper field." },
  "obj.long-measure": { src: "/lore/obj.long-measure.webp", alt: "A hand holds a long, pale, unmarked rule level across the frame at a slight diagonal, its smooth surface bright against a swirling field of gold light and dark smoky edges." },
  // Phase 2 (2026-12-28): the final seventeen entries — PROVISIONAL picks,
  // awaiting Claude's ratification, same convention as the sections above.
  // Eight are wired from the recovered Sheet 6 & 10 originals (generated
  // 2026-11-15, QA'd in docs/lore/art/QA_SHEETS_6_AND_10.md; the originals
  // were recovered from an uncommitted worktree and are committed with this
  // change): the strongest passing variant of each set. The other nine were
  // generated fresh: redos of the three blocked sets (§116, §118, §141) and
  // of the zero-pass sets (§106, §108, §111, §145, §150, §151), QA'd in
  // docs/lore/art/IMAGE_QA_NOTES.md (Phase 2 section).
  "sight.siege-smile": { src: "/lore/sight.siege-smile.webp", alt: "A taller crescent edge stands on the ground in a pale field apart from rows of crescent edges, its inner curve lit warm gold under a dawn-grey sky." },
  "sight.siege-first-light": { src: "/lore/sight.siege-first-light.webp", alt: "A small round bead of warm light rests on a plain stone plinth, with rank on rank of tall pale crescent edges leaning toward it across a dawn-grey field." },
  "sight.long-fray": { src: "/lore/sight.long-fray.webp", alt: "A bright curve of light hangs across a warm pearl-gold field and ends mid-air, with a fainter curve of light visible beyond its end." },
  "sight.unmade-hollows": { src: "/lore/sight.unmade-hollows.webp", alt: "Rows of empty footstep-shaped hollows cross a pale lilac-grey floor in converging lines toward a thin cyan ring on the horizon under a dusk sky." },
  "sight.unmade-ring": { src: "/lore/sight.unmade-ring.webp", alt: "A thin pale ring line runs diagonally across a pale lilac-grey floor at dusk, with dense rows of shallow footstep-shaped hollows crowding up to it on one side and smooth untouched floor on the other." },
  "obj.unmade-hands": { src: "/lore/obj.unmade-hands.webp", alt: "Seven grey stone hands stand in a circle on a pale floor at dusk, palms up; six hold a small warm light and the seventh, in the foreground, holds nothing." },
  "sight.unmade-seam": { src: "/lore/sight.unmade-seam.webp", alt: "A single low step, one hand high, crosses a wide pale floor at dusk; the grain of the floor runs toward the viewer on the near side and across on the far side." },
  "echo.unmade-note": { src: "/lore/echo.unmade-note.webp", alt: "A column of pale light stands in a still stone hall, narrowing to a fine wisp at the top and widening where it meets the floor, with starry night showing through tall arched openings." },
  "obj.unmade-blank-leaf": { src: "/lore/obj.unmade-blank-leaf.webp", alt: "Two hands in dark brown leather gloves hold up a soft-edged blank leaf of cream paper against a dark star-flecked sky; the paper is empty." },
  "sight.fold-room": { src: "/lore/sight.fold-room.webp", alt: "A thick packet of cream paper folded in thirds lies closed on the stone floor of a bare room in a pool of warm light, with a wide opening onto a starry night sky." },
  "sight.fold-chair": { src: "/lore/sight.fold-chair.webp", alt: "A plain wooden chair stands drawn back from a small round table holding a single capped pen, under a dark swirling star-flecked sky." },
  "sight.fold-shelf": { src: "/lore/sight.fold-shelf.webp", alt: "A long dusted wooden shelf holds rows of folded letters standing upright, each with a thumb-press dent in its back, no two dents alike, and all the paper blank." },
  "sight.fold-lamp": { src: "/lore/sight.fold-lamp.webp", alt: "A low, wide brass oil bowl with a single flame at its centre and oil level with its brim stands on a dark wooden table beside a thick packet of cream paper folded in thirds, its layered folds and worn creases lit warm against a dark, empty room." },
  "sight.fold-door": { src: "/lore/sight.fold-door.webp", alt: "A dark wooden door in a stone wall stands open a crack, a narrow strip of starry night sky showing through the gap, with a lit lantern glowing on the wall inside." },
  "obj.fold-seat": { src: "/lore/obj.fold-seat.webp", alt: "A low wooden bench with a smooth polished top stands by an open door, warm light across its seat and a starry night beyond the doorway." },
  "echo.fold-paper": { src: "/lore/echo.fold-paper.webp", alt: "The shadow of a hand falls across a blank letter folded in vertical thirds on a dark surface, the finger shadows pressing along one of its folds." },
  "obj.fold-wax": { src: "/lore/obj.fold-wax.webp", alt: "A single hand in a white cloth glove holds up a smooth, unmarked disc of pale wax against a dark sky, its face plain and empty." },
};

/**
 * New art (Item 5): entries whose picture is newly illustrated — the Book
 * badges them in the sky and on their card and says so on first open, until
 * each is seen. An entry joins this list ONLY when it is wired with a settled
 * pick: exactly one on-brief variant passed QA (QA_SHEETS_6_AND_10.md), or the
 * owner/Claude picked one of several passes. Never a guess. The six below are
 * the Sheets 6 & 10 single-pass settles (all v1 except the letter and reader,
 * v2). The Phase 2 picks wired 2026-12-28 are provisional and do NOT join
 * this list until they are ratified.
 */
export const NEW_ART_ENTRIES: readonly string[] = [
  "sight.unmade-standing",
  "sight.unmade-frame",
  "obj.unmade-tally",
  "sight.unmade-no-mark",
  "sight.fold-letter",
  "sight.fold-reader",
];

/** Per-device seen-set for new art (localStorage): an entry leaves the unseen set when it is opened. */
const NEW_ART_SEEN_KEY = "book.newArtSeen";
export function readNewArtSeen(): ReadonlySet<string> {
  try {
    const raw = localStorage.getItem(NEW_ART_SEEN_KEY);
    if (!raw) return new Set();
    const arr: unknown = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}
export function markNewArtSeen(entryId: string): void {
  try {
    const seen = new Set(readNewArtSeen());
    seen.add(entryId);
    localStorage.setItem(NEW_ART_SEEN_KEY, JSON.stringify([...seen]));
  } catch {
    /* no storage: the notice just stays until it can be recorded */
  }
}

/** Word-form counts for the Book (the Book shows no digits anywhere, so a notice never renders a numeral). */
export function countWords(n: number): string {
  const ones = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
  if (n >= 0 && n <= 20) return ones[n]!;
  return "many";
}

/** Paintings already asked for this session, so reopening the Book downloads nothing twice. */
const preloaded = new Set<string>();

/** No speculative downloads on Data Saver or a 2G link (the same rule as the worlds' prefetch). */
function dataIsPrecious(): boolean {
  const c = (globalThis.navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection;
  return !!c && (c.saveData === true || c.effectiveType === "slow-2g" || c.effectiveType === "2g");
}

/**
 * Warm the paintings of FOUND entries so a card's picture is there the moment it opens (owner, 2026-12-30:
 * "just loaded slow"). Only found entries — an unfound entry's picture is never shown, so it is never fetched
 * either. One at a time, after the Book has drawn, so the Book's own requests go first. Returns the urls it
 * started (for tests).
 */
export function preloadStoryArt(foundIds: Iterable<string>, makeImage: () => HTMLImageElement = () => new Image()): string[] {
  if (dataIsPrecious()) return [];
  const urls: string[] = [];
  for (const id of foundIds) {
    const art = STORY_ART[id];
    if (art && !preloaded.has(art.src)) {
      preloaded.add(art.src);
      urls.push(art.src);
    }
  }
  const next = (i: number) => {
    if (i >= urls.length) return;
    const img = makeImage();
    img.decoding = "async";
    img.onload = img.onerror = () => next(i + 1);
    img.src = urls[i]!;
  };
  next(0);
  return urls;
}

/** Tests only: forget what was preloaded. */
export function _resetStoryArtPreloadForTests(): void {
  preloaded.clear();
}
