# Soumaya has a face (owner, 2026-12-30)

The eye is replaced by the portrait the owner picked, with five short looks (`packages/web/public/soumaya/`,
made with Kling). The lore gives her ship's colours and blank nameplate but no body; this face is the owner's choice.

## Rules (owner's words, condensed)
- One moving Soumaya at a time: in the chat header when the chat is open, on the HUD when it is closed.
- He can take her off the HUD (her ✕) and put her back (button in the chat header). Remembered on the device.
- Her face follows what she is doing: `thinking` while she works; `ready` for a moment as the reply lands;
  then `happy` or `concerned` from the reply's mood; otherwise `calm`.
- Her lips never move as speech. `ready` is the games way without lip-sync: lips closed, brows and head move, a
  small nod and a soft glow. Three takes, cut from one closed-lips clip, rotate and never repeat back to back.
- HUD: hidden whenever a panel or overlay is up. While her scout is out, her spot says so instead.
- Reduced motion: the still picture only. State is also in words (label), never only in the picture.

Smaller places that drew the eye (login, welcome, Observatory, side panel) show the still portrait.
`SoumayaEye` keeps its name and props so those call sites do not change. No server, schema or data changes.

## Revision (same day, owner)
On the main screen and in worlds she **is** the chat button (bottom right, 60px), not a separate portrait at the top.
"Show on screen" in the chat header turns that off and the plain Chat button returns. The separate ✕ is gone.
