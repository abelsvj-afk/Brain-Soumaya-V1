/** Traces of her (docs/specs/traces-of-her-2026-12-30.md): a light beside an old memory, brought home by rereading it. */
export interface MemoryTrace {
  id: number;
  nodeId: number;
  label: string;
  content: string;
  createdAt: string;
}

export interface TraceKept {
  id: number;
  nodeId: number;
  label: string;
}

export interface TraceCollected {
  ok: true;
  nodeId: number;
  fuelEarned: number;
  streakAdvanced: boolean;
}

export interface TraceLineKept {
  ok: true;
  newNodeId: number | null;
  fuelEarned: number;
}

export const TRACE_LINE_MAX = 500;
