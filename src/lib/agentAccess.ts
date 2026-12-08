/** Collaborator ("agent") rules mirrored from the database policies, for display only. */
export const AGENT_DELETE_WINDOW_HOURS = 24;

/** A collaborator may delete a listing they posted only during the first 24 hours. */
export function canAgentDelete(createdAt: string | Date, now: Date = new Date()): boolean {
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return now.getTime() - created < AGENT_DELETE_WINDOW_HOURS * 3600_000;
}

/** Listings a collaborator is allowed to decide on. */
export const REVIEWABLE_STATUSES = ['pending', 'reviewing', 'corrections'] as const;
