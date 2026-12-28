/**
 * `search_sightings`: what Soumaya herself has seen in the worlds, further back
 * than the chat snapshot carries. Her log holds world facts only, never the
 * user's memories. Read-only; the space comes from the server, not the model.
 */
import type { Tool, ToolContext, ToolInvocation, ToolResult } from "./types.js";
import { searchSightings } from "../../soumaya/scout.js";

export const searchSightingsTool: Tool = {
  name: "search_sightings",
  description:
    "Search what YOU saw in the worlds, on your own scouting trips or together with the user, going back up to 90 days. " +
    "Use when asked whether you have seen someone, what was happening somewhere, or anything older than your last few trips. " +
    "Search by a character's name, a place or a word; leave query empty for the latest. State only what it returns; " +
    "no result means you have no record of it, not that it did not happen.",
  parameters: {
    type: "object",
    properties: { query: { type: "string", description: "A name, world or word. Empty for the latest sightings." } },
    additionalProperties: false,
  },

  detect(_tc: ToolContext): ToolInvocation[] {
    return [];
  },

  async run(tc: ToolContext, args: Record<string, unknown>): Promise<ToolResult> {
    const found = searchSightings(tc.ctx.handle, tc.spaceId, String(args.query ?? ""));
    return { ok: true, summary: `search_sightings: ${found.length} sightings`, message: JSON.stringify({ sightings: found }) };
  },
};
