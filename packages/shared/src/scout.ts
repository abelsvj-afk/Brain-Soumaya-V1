/** Soumaya's scout trips, as the app sees them. */
export interface ScoutTrip {
  destination: string;
  destinationName: string;
  reason: string;
  departedAt: string;
  endedAt: string | null;
  reached: boolean;
}

export interface ScoutView {
  stopped: boolean;
  /** False until the user has been to a world she may follow them into. */
  hasSomewhereToGo: boolean;
  out: ScoutTrip | null;
  trips: ScoutTrip[];
}
