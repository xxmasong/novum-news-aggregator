import { expect, it } from 'vitest';
import { toolsLinks } from './toolsLinks';

it('lists four tools with distinct paths and non-empty labels', () => {
  expect(toolsLinks).toHaveLength(4);
  expect(new Set(toolsLinks.map(({ path }) => path)).size).toBe(4);
  for (const { label } of toolsLinks) {
    expect(label.trim()).not.toBe('');
  }
});
