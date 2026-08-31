// Data model kept deliberately separate from UI state (per the brief's
// section 6). A page never carries item positions, and an item never
// carries page-rendering info — pageId is the only link between them, so
// switching pages / opening-closing the Tin Box never touches this data.

export type AssetKind = 'washi' | 'button' | 'emoji' | 'polaroid';

// A decoration available inside the Tin Box, before it's ever placed.
export interface TinAsset {
  id: string;
  kind: AssetKind;
  label: string;
  emoji?: string;
  color?: string;
  color2?: string;
  w: number;
  h: number;
}

// A single sticker/decoration actually placed on a page.
// x / y are percentages (0-100) of the page's own box — not raw pixels —
// so a position stays correct whether the page renders large or small.
export interface PlacedItem {
  id: string;
  assetId: string;
  pageId: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  z: number;
}

// A page's own look. Deliberately does not carry a background image —
// the desk behind the book is a separate global layer (see App.tsx),
// never something tied to page content.
export interface Page {
  id: string;
  tint: string;
}
