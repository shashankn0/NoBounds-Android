/// <reference types="jest" />

import { Palettes } from '@/constants/palettes';

function luminance(hex: string): number {
  const rgb = hex
    .replace('#', '')
    .match(/.{2}/g)!
    .map((channel) => parseInt(channel, 16) / 255)
    .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrast(a: string, b: string): number {
  const lighter = Math.max(luminance(a), luminance(b));
  const darker = Math.min(luminance(a), luminance(b));
  return (lighter + 0.05) / (darker + 0.05);
}

describe('dark palette text', () => {
  it('keeps error text readable on the background', () => {
    for (const palette of Object.values(Palettes)) {
      expect(contrast(palette.dark.destructive, palette.dark.background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('uses text-on-accent colors that meet 4.5:1 contrast', () => {
    for (const palette of Object.values(Palettes)) {
      expect(contrast(palette.dark.textOnAccent, palette.dark.accent)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
