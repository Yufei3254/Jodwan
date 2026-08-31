import { forwardRef } from 'react';
import { X, RotateCw } from 'lucide-react';
import StickerVisual from './StickerVisual';
import { ASSET_MAP } from './assets';
import type { PlacedItem } from './types';

interface ScrapbookPageProps {
  tint: string;
  items: PlacedItem[];
  selectedId: string | null;
  draggingId: string | null;
  enteringId: string | null;
  edgeHover: 'left' | 'right' | null;
  onBackgroundPointerDown: (e: React.PointerEvent) => void;
  onItemPointerDown: (item: PlacedItem, e: React.PointerEvent) => void;
  onRotatePointerDown: (item: PlacedItem, e: React.PointerEvent) => void;
  onResizePointerDown: (item: PlacedItem, e: React.PointerEvent) => void;
  onDeleteClick: (item: PlacedItem, e: React.MouseEvent) => void;
}

// A single page. Only the current page's items are ever rendered — the
// other pages' items still exist in state (see App.tsx), they're just not
// mounted right now, which is what keeps them from resetting or bleeding
// across pages when the user navigates.
const ScrapbookPage = forwardRef<HTMLDivElement, ScrapbookPageProps>(function ScrapbookPage(
  {
    tint,
    items,
    selectedId,
    draggingId,
    enteringId,
    edgeHover,
    onBackgroundPointerDown,
    onItemPointerDown,
    onRotatePointerDown,
    onResizePointerDown,
    onDeleteClick,
  },
  ref,
) {
  return (
    <div
      ref={ref}
      className="jw-page"
      style={{ background: tint }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onBackgroundPointerDown(e);
      }}
    >
      <div className={`jw-edge-zone left ${edgeHover === 'left' ? 'active' : ''}`} />
      <div className={`jw-edge-zone right ${edgeHover === 'right' ? 'active' : ''}`} />

      {items.map((item) => {
        const asset = ASSET_MAP[item.assetId];
        if (!asset) return null;
        const isSelected = selectedId === item.id;
        const isDragging = draggingId === item.id;
        const isEntering = enteringId === item.id;

        return (
          <div
            key={item.id}
            className={[
              'jw-sticker',
              isSelected ? 'selected-outline' : '',
              isDragging ? 'dragging' : '',
              isEntering ? 'entering' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
              transform: `translate(-50%,-50%) rotate(${item.rotation}deg) scale(${item.scale})`,
              zIndex: item.z,
            }}
            onPointerDown={(e) => onItemPointerDown(item, e)}
          >
            <StickerVisual asset={asset} />
            {isSelected && (
              <>
                <div
                  className="jw-handle-del"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => onDeleteClick(item, e)}
                  aria-label="ลบ"
                >
                  <X size={12} />
                </div>
                <div
                  className="jw-handle-rotate"
                  onPointerDown={(e) => onRotatePointerDown(item, e)}
                  aria-label="หมุน"
                >
                  <RotateCw size={11} />
                </div>
                <div
                  className="jw-handle-resize"
                  onPointerDown={(e) => onResizePointerDown(item, e)}
                  aria-label="ปรับขนาด"
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
});

export default ScrapbookPage;
