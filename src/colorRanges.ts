export type ColorRange = { min: number; max: number; opacity: number };

export function defaultRanges(): ColorRange[] {
  return [
    { min: 0, max: 149, opacity: 0.44 },
    { min: 150, max: 399, opacity: 0.6 },
    { min: 400, max: 749, opacity: 0.76 },
    { min: 750, max: 1499, opacity: 0.92 },
    { min: 1500, max: Infinity, opacity: 1 }
  ];
}

export function heatmapLevel(count: number, ranges: ColorRange[]): number {
  return count === 0 ? -1 : ranges.findIndex(range => count >= range.min && count <= range.max);
}

export function validRanges(ranges: ColorRange[]): boolean {
  return ranges.length > 0 && ranges.every(({ min, max, opacity }, index) =>
    Number.isSafeInteger(min) && min === (index ? ranges[index - 1].max + 1 : 0) &&
    (index === ranges.length - 1 ? max === Infinity : Number.isSafeInteger(max) && min <= max) &&
    Number.isFinite(opacity) && opacity >= 0 && opacity <= 1);
}

export function changeBoundary(ranges: ColorRange[], index: number, max: number): void {
  ranges[index].max = max;
  ranges[index + 1].min = max + 1;
}
