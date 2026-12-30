/** Colours a slider: green where the joint can go now, grey where something is in the way. */
export function zone(x: HTMLInputElement, [from, to]: [number, number]) {
  const lo = Number(x.min), hi = Number(x.max), at = (v: number) => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)).toFixed(1)}%`;
  x.classList.add('zone');
  x.style.setProperty('--from', at(from));
  x.style.setProperty('--to', at(to));
}
