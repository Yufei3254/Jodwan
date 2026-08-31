import type { TinAsset } from './types';

export const ASSETS: TinAsset[] = [
  { id: 'washi-mint', kind: 'washi', label: 'washi tape', color: '#9DBFC7', color2: '#F3EEDD', w: 76, h: 26 },
  { id: 'washi-rose', kind: 'washi', label: 'washi tape', color: '#D98A93', color2: '#F3EEDD', w: 76, h: 26 },
  { id: 'washi-mustard', kind: 'washi', label: 'washi tape', color: '#E8C468', color2: '#F3EEDD', w: 76, h: 26 },
  { id: 'button-rose', kind: 'button', label: 'button', color: '#D98A93', w: 36, h: 36 },
  { id: 'button-mustard', kind: 'button', label: 'button', color: '#E8C468', w: 36, h: 36 },
  { id: 'button-sky', kind: 'button', label: 'button', color: '#9DBFC7', w: 36, h: 36 },
  { id: 'bow', kind: 'emoji', label: 'bow', emoji: '\u{1F380}', w: 40, h: 40 },
  { id: 'heart', kind: 'emoji', label: 'heart', emoji: '\u2764\uFE0F', w: 36, h: 36 },
  { id: 'star', kind: 'emoji', label: 'star', emoji: '\u2B50', w: 36, h: 36 },
  { id: 'clip', kind: 'emoji', label: 'paperclip', emoji: '\u{1F4CE}', w: 34, h: 34 },
  { id: 'pin', kind: 'emoji', label: 'pin', emoji: '\u{1F4CC}', w: 34, h: 34 },
  { id: 'flower', kind: 'emoji', label: 'flower', emoji: '\u{1F338}', w: 38, h: 38 },
  { id: 'polaroid', kind: 'polaroid', label: 'polaroid', w: 58, h: 68 },
];

export const ASSET_MAP: Record<string, TinAsset> = Object.fromEntries(ASSETS.map((a) => [a.id, a]));
