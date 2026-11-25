const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Days left in the shop's one-time 30-day trial, rounded up so a partial
 * day still counts as a full day of access. Returns 0 once trialEndsAt
 * has passed, or if the shop has no trial window recorded at all.
 */
export function getRemainingTrialDays(trialEndsAt: Date | null): number {
  if (!trialEndsAt) return 0;
  const msRemaining = trialEndsAt.getTime() - Date.now();
  if (msRemaining <= 0) return 0;
  return Math.ceil(msRemaining / MS_PER_DAY);
}

/** Whether the shop is still inside its trial window right now. */
export function isWithinTrial(trialEndsAt: Date | null): boolean {
  if (!trialEndsAt) return false;
  return trialEndsAt.getTime() > Date.now();
}