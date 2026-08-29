export type ElementType = 'sticker' | 'postit' | 'nowplaying';

export interface JournalElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  content: string;
  font?: string;
  bgColor?: string;
  page: 'left' | 'right';
  imageSrc?: string; // data URL for an uploaded sticker/stamp image (overrides emoji `content`)
}

export interface NowPlayingInfo {
  ytId: string;
  title: string;
  isPlaying: boolean;
  progress: number;
  volume: number;
}

export type PageStyle = 'lined' | 'dotted' | 'grid' | 'blank' | 'kraft' | 'watercolor';

export interface Spread {
  id: string;
  pageColor: string;
  pageStyle: PageStyle;
  bgImage?: string;   // data URL
  elements: JournalElement[];
  drawLeft?: string;  // canvas toDataURL
  drawRight?: string;
  dateKey?: string;   // ISO date (YYYY-MM-DD) this spread belongs to, for calendar linking
}

export interface TinSticker {
  id: string;
  emoji: string;
  x: number;  // % of tin surface width
  y: number;  // % of tin surface height
  rotation: number;
  scale: number;
}

export interface TinAsset {
  id: string;
  emoji?: string;
  imageSrc?: string;
}
