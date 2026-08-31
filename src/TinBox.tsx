import { ASSETS } from './assets';
import StickerVisual from './StickerVisual';
import type { TinAsset } from './types';

interface TinBoxProps {
  open: boolean;
  onToggle: () => void;
  onAssetPointerDown: (asset: TinAsset, e: React.PointerEvent) => void;
}

// Closed: reads as a decorative object on the desk (no Open/Close button —
// clicking the box itself is the only way to toggle it, per the brief).
// Open: the top "lid" flips up on a hinge (rotateX), revealing the tray of
// stickers underneath. Clicking a sticker never closes the box, because
// each sticker's pointerdown stops propagation before it reaches the box.
// Assets have very different natural sizes (a 76px-wide washi strip vs. a
// 34px emoji) — scaling each down to a common footprint keeps every tray
// slot the same size, so the grid never overflows the tin.
const TRAY_SLOT = 32;
const traySc = (asset: TinAsset) => Math.min(1, TRAY_SLOT / Math.max(asset.w, asset.h));

export default function TinBox({ open, onToggle, onAssetPointerDown }: TinBoxProps) {
  return (
    <div className="jw-tin-wrap">
      <span className="jw-tin-tag">what's in my tin box</span>
      <div className="jw-tin">
        <div className="jw-tin-shadow" />
        <div className="jw-tin-tray">
          <div className="jw-tin-grid">
            {ASSETS.map((asset) => (
              <div
                key={asset.id}
                className="jw-tin-item"
                onPointerDown={(e) => onAssetPointerDown(asset, e)}
                title={asset.label}
              >
                <div style={{ transform: `scale(${traySc(asset)})` }}>
                  <StickerVisual asset={asset} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={`jw-tin-closed-face ${open ? 'open' : ''}`} onClick={onToggle}>
          <span className="jw-tin-label">tin box</span>
        </div>
      </div>
    </div>
  );
}
