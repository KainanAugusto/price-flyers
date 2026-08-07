import type { MediaKind, PixelRegionSchema } from '@price-flyers/contracts';
import type { z } from 'zod';

export type PlannedRegion = z.infer<typeof PixelRegionSchema> & {
  kind: MediaKind;
};

const MAX_FULL_AXIS = 1350;
const TARGET_TILE_AXIS = 1300;
const OVERLAP_RATIO = 0.12;

function axisRegions(length: number): Array<{ start: number; size: number }> {
  if (length <= MAX_FULL_AXIS) return [{ start: 0, size: length }];
  const count = Math.ceil(length / TARGET_TILE_AXIS);
  const core = length / count;
  const overlap = Math.round(core * OVERLAP_RATIO);
  return Array.from({ length: count }, (_, index) => {
    const coreStart = Math.round(index * core);
    const coreEnd = Math.round((index + 1) * core);
    const start = Math.max(0, coreStart - (index > 0 ? overlap : 0));
    const end = Math.min(length, coreEnd + (index < count - 1 ? overlap : 0));
    return { start, size: end - start };
  });
}

export function planMediaRegions(
  width: number,
  height: number,
): PlannedRegion[] {
  if (width <= MAX_FULL_AXIS && height <= MAX_FULL_AXIS) {
    return [{ x: 0, y: 0, width, height, kind: 'page' }];
  }
  const xs = axisRegions(width);
  const ys = axisRegions(height);
  return ys.flatMap((vertical) =>
    xs.map((horizontal) => ({
      x: horizontal.start,
      y: vertical.start,
      width: horizontal.size,
      height: vertical.size,
      kind: 'crop' as const,
    })),
  );
}
