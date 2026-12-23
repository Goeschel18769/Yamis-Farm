export { hourAt, isDark } from '../core/clock';

// hour, colour the picture is multiplied with
const KEYS: [number, number, number, number][] = [
  [0, 158, 168, 222], [4.5, 158, 168, 222], [6, 255, 205, 178], [8, 255, 255, 255],
  [17.5, 255, 255, 255], [19.5, 255, 190, 150], [21.5, 158, 168, 222], [24, 158, 168, 222],
];

export function tintAt(hour: number): number {
  const i = KEYS.findIndex((k) => k[0] > hour);
  const [a, b] = [KEYS[i - 1], KEYS[i]];
  const t = (hour - a[0]) / (b[0] - a[0]);
  const mix = (k: 1 | 2 | 3): number => Math.round(a[k] + (b[k] - a[k]) * t);
  return (mix(1) << 16) | (mix(2) << 8) | mix(3);
}

export const clockText = (hour: number): string =>
  `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 6) * 10).padStart(2, '0')}`;
