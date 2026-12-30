# One Soumaya panel (owner-approved)

Mock-up: docs/design/soumaya-art/soumaya-panel-mockup.png on claude/soumaya-second-brain-v1-m4z4hc. Everything about her in one place, opened by her button.
Header: portrait, name, what she is doing now with progress, close.
Tabs: **Talk** (today's chat and its tools) · **Ship** (show her in the galaxy, camera, task label, fleet, missions,
defense, what she is working on, her log) · **Scout** (today's scout screen) · **Hangar** (hull, trail, music, figurines).
Moves out of: the Soumaya and Hangar tabs in Panels, "Her scout" in Tools, "her ship" in the Focus fan (the station,
fleet, beacons, visitors and figurines stay there). Money, Journeys, Mind and the rest stay in Panels.
Every control that exists today keeps working; nothing is removed, only moved. Reduced motion honoured; no meaning by colour alone.
Build order: shell + Talk, then Ship, Scout, Hangar, each checked at phone and laptop width.

## As built (2026-12-30)
- `ChatDock` takes `herTab`, `onHerTab`, `herPanes` and `activity`. With panes it shows the four tabs (role="tab",
  aria-selected, text label beside each icon) under the header, and the line under her name says what she is doing
  (`scoutHeadline`: "Flying out to X", "Scouting X", "Returning from X · 1 h left") or "Here with you".
- Talk stays mounted while another tab is open (hidden), so a half-typed message and a reply on its way survive.
- Ship = `HerShipPane`: "Show her in the galaxy" (the old 🛸 Focus target: closes the panel and follows her ship),
  then the old Soumaya tab exactly (her console, Fleet with missions, Fleet defense).
- Scout = `ScoutScreen embedded` (no screen of its own, no second close). The ◆ beacon opens this tab.
- Hangar = `HangarPanel` with the same props Panels gave it; "View in galaxy" closes her panel first.
- One redirect in App (layout effect): any request for the Soumaya or Hangar tab of Panels (toasts, Help, palette,
  number keys, notifications, Progress "Hangar →", a tap on her ship) opens her panel on Ship or Hangar instead.
- Closing her panel resets it to Talk, so her button always opens the chat.
