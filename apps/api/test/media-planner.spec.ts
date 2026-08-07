import { describe, expect, it } from 'vitest';

import { detectSupportedDocument } from '../src/media/file-signature';
import { planMediaRegions } from '../src/media/media-planner';

describe('media planning', () => {
  it('keeps a compact page whole', () => {
    expect(planMediaRegions(1080, 1350)).toEqual([
      { x: 0, y: 0, width: 1080, height: 1350, kind: 'page' },
    ]);
  });

  it('uses only crops for a dense landscape flyer', () => {
    const regions = planMediaRegions(2171, 1440);
    expect(regions).toHaveLength(4);
    expect(regions.every((region) => region.kind === 'crop')).toBe(true);
  });

  it('recognizes image magic bytes independently of the filename', () => {
    expect(
      detectSupportedDocument(Buffer.from([0xff, 0xd8, 0xff, 0x00])),
    ).toEqual({ mimeType: 'image/jpeg', extension: 'jpg' });
  });
});
