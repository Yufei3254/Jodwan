export type ElementType = 'sticker' | 'postit' | 'nowplaying';

// A single sticker/note/etc actually placed on a page. Position is state,
// not CSS — pageId is what makes an item belong to a specific page, so
// switching pages never loses or resets other pages' items.
export interface PlacedItem {
  id: string;
  assetId?: string;    // which Tin Box asset this came from, if any
  type: ElementType;
  pageId: string;       // which page this item lives on — the single source of truth
  x: number;            // fraction (0-1) of the page's own width — NOT raw pixels, so
  y: number;            // position stays correct no matter how large the page renders
  width: number;        // px — physical sticker/note size, constant regardless of page scale
  height: number;
  rotation: number;
  content: string;
  font?: string;
  bgColor?: string;
  imageSrc?: string;    // data URL for an uploaded sticker/stamp image (overrides emoji `content`)
}

export interface NowPlayingInfo {
  ytId: string;
  title: string;
  isPlaying: boolean;
  progress: number;
  volume: number;
}

export type PageStyle = 'lined' | 'dotted' | 'grid' | 'blank' | 'kraft' | 'watercolor';

// A page's own look (paper color/texture/drawing). Deliberately does NOT carry
// a background image — the desk behind the book is a separate global layer,
// not something tied to page content.
export interface Page {
  id: string;
  pageColor: string;
  pageStyle: PageStyle;
  drawing?: string;    // canvas toDataURL
  dateKey?: string;    // ISO date (YYYY-MM-DD) this page belongs to, for calendar linking
}

export interface TinSticker {
  id: string;
  emoji: string;
  x: number;  // % of tin lid surface width
  y: number;  // % of tin lid surface height
  rotation: number;
  scale: number;
}

// A decoration asset available inside the Tin Box, before it's placed on a page.
export interface TinAsset {
  id: string;
  type: ElementType;
  emoji?: string;
  imageSrc?: string;
  label: string;
}
