/**
 * Errands: the questions her scout can carry to a character, and what comes back.
 * DRAFT WRITING: nine replies for the owner to judge before any more are written.
 * A reply points and hints; it never states a clue's answer, counts as a meeting
 * or find, or unlocks anything.
 */
export interface Errand {
  id: string;
  /** Cast id. */
  npc: string;
  /** The Book entry the user must have found before this can be asked. */
  needs: string;
  question: string;
  reply: string;
}

export const ERRANDS: readonly Errand[] = [
  { id: "hesk.soldier", npc: "hesk", needs: "obj.tin-soldier", question: "Who polishes the tin soldier?", reply: "I polish what is put in front of me. Ask why my hand knows where the arm should be. I cannot." },
  { id: "hesk.door", npc: "hesk", needs: "sight.locked-room", question: "Why is the door kept locked?", reply: "A lock is for things that might be asked for. Nobody has asked. I keep it ready all the same." },
  { id: "hesk.drawing", npc: "hesk", needs: "obj.kiths-drawing", question: "Have you seen the drawing of the woman with no face?", reply: "Children draw what the table is set for. Count the chairs before you count the faces." },
  { id: "tamsin.count", npc: "tamsin", needs: "sight.tamsins-ward", question: "Why does your count come out one higher?", reply: "I count the ones who are warm. The cots are only the cots. Try it yourself some evening, slowly." },
  { id: "tamsin.drawing", npc: "tamsin", needs: "obj.kiths-drawing", question: "Who is the woman in the drawing?", reply: "Ask where she sits, not who she is. A child always knows which end of the table is kind." },
  { id: "tamsin.bread", npc: "tamsin", needs: "obj.village-bread", question: "Who is the extra slice for?", reply: "Bread cut before it is needed is a sort of manners. Someone taught me that, and I have not found out who." },
  { id: "calend.ticket", npc: "wayfarer", needs: "obj.faded-ticket", question: "Where was the ticket meant to go?", reply: "Tickets remember the thumb better than the road. Look at what was written after, not what was printed first." },
  { id: "calend.nail", npc: "wayfarer", needs: "obj.doorkeepers-nail", question: "Why is the nail always warm?", reply: "Things that are held stay warm. Think less about the nail and more about who has not put it down." },
  { id: "calend.oldman", npc: "wayfarer", needs: "sight.siege-blur", question: "Who is the old man beside the pale light?", reply: "He loses mornings kindly. If you find him, give him one of yours and ask nothing back." },
];

export const errandById = (id: string): Errand | undefined => ERRANDS.find((e) => e.id === id);
