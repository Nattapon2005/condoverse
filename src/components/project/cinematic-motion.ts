/** Each incoming image keeps the same camera position when it becomes current. */
export const TOUR_TRANSITION_START = 0.64;
export const TOUR_SCENE_SECONDS = 12;

export function getTourFrame(position: number, count: number) {
  const cycle = ((position % count) + count) % count;
  const current = Math.floor(cycle);
  const fraction = cycle - current;
  const overlap = 1 - TOUR_TRANSITION_START;
  const t = Math.min(1, Math.max(0, (fraction - TOUR_TRANSITION_START) / overlap));
  // Zero velocity and acceleration at both ends of the dissolve.
  const blend = count > 1 ? t * t * t * (t * (t * 6 - 15) + 10) : 0;
  return {
    current,
    next: (current + 1) % count,
    fraction,
    blend,
    currentTravel: (fraction + overlap) / (1 + overlap),
    nextTravel: Math.max(0, fraction - TOUR_TRANSITION_START) / (1 + overlap),
  };
}

export function cameraTransform(travel: number, index: number) {
  const direction = index % 2 ? -1 : 1;
  return `translate3d(${direction * (1.1 - travel * 2.2)}%, ${.4 - travel * .8}%, 0) scale(${1.075 + travel * .055})`;
}

/** A consistent response on 30, 60 and 120 Hz screens. */
export function dampCamera(current: number, target: number, elapsed: number, response = 4) {
  return current + (target - current) * (1 - Math.exp(-elapsed * response));
}
