export const WALK_SPEED_MPS = 1.2;
/** Walking time in whole minutes (minimum 1). */
export const minutes = (m) => Math.max(1, Math.round(m / WALK_SPEED_MPS / 60));
