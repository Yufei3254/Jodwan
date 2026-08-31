import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import ScrapbookPage from './ScrapbookPage';
import TinBox from './TinBox';
import StickerVisual from './StickerVisual';
import { ASSET_MAP } from './assets';
import type { Page, PlacedItem, TinAsset } from './types';

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const INITIAL_PAGES: Page[] = [
  { id: 'page-1', tint: '#FBF3E3' },
  { id: 'page-2', tint: '#F7ECDA' },
  { id: 'page-3', tint: '#FBF0E0' },
];

const INITIAL_ITEMS: PlacedItem[] = [
  { id: 'seed-1', assetId: 'washi-rose', pageId: 'page-1', x: 22, y: 14, rotation: -6, scale: 1, z: 2 },
  { id: 'seed-2', assetId: 'flower', pageId: 'page-1', x: 78, y: 20, rotation: 10, scale: 1, z: 3 },
  { id: 'seed-3', assetId: 'polaroid', pageId: 'page-1', x: 50, y: 55, rotation: -4, scale: 1, z: 4 },
];

const PAGE_TINTS = ['#FBF3E3', '#F7ECDA', '#FBF0E0', '#F4ECD8', '#F9F1DE'];

type DragInfo =
  | { kind: 'new'; assetId: string; startX: number; startY: number; moved: boolean }
  | { kind: 'move'; itemId: string; startX: number; startY: number; origX: number; origY: number; moved: boolean }
  | { kind: 'rotate'; itemId: string; cx: number; cy: number }
  | { kind: 'resize'; itemId: string; cx: number; cy: number; startDist: number; startScale: number };

export default function App() {
  const [pages, setPages] = useState<Page[]>(INITIAL_PAGES);
  const [pageIndex, setPageIndex] = useState(0);
  const [placedItems, setPlacedItems] = useState<PlacedItem[]>(INITIAL_ITEMS);
  const [tinOpen, setTinOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragInfo, setDragInfo] = useState<DragInfo | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [edgeHover, setEdgeHover] = useState<'left' | 'right' | null>(null);
  const [enteringId, setEnteringId] = useState<string | null>(null);

  const zCounter = useRef(10);
  const pageRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);

  const currentPage = pages[pageIndex];
  const itemsOnPage = placedItems.filter((it) => it.pageId === currentPage.id);

  const bringToFront = (id: string) => {
    zCounter.current += 1;
    const z = zCounter.current;
    setPlacedItems((items) => items.map((it) => (it.id === id ? { ...it, z } : it)));
  };

  const deselectAll = () => setSelectedId(null);

  /* ---------------- start a drag ---------------- */

  const handleTinAssetPointerDown = (asset: TinAsset, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setDragInfo({ kind: 'new', assetId: asset.id, startX: e.clientX, startY: e.clientY, moved: false });
    setGhostPos({ x: e.clientX, y: e.clientY });
  };

  const handlePlacedPointerDown = (item: PlacedItem, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    bringToFront(item.id);
    setSelectedId(item.id);
    setDragInfo({
      kind: 'move',
      itemId: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
      moved: false,
    });
  };

  const handleRotatePointerDown = (item: PlacedItem, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const rect = pageRef.current!.getBoundingClientRect();
    const cx = rect.left + (item.x / 100) * rect.width;
    const cy = rect.top + (item.y / 100) * rect.height;
    setDragInfo({ kind: 'rotate', itemId: item.id, cx, cy });
  };

  const handleResizePointerDown = (item: PlacedItem, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const rect = pageRef.current!.getBoundingClientRect();
    const cx = rect.left + (item.x / 100) * rect.width;
    const cy = rect.top + (item.y / 100) * rect.height;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy) || 1;
    setDragInfo({ kind: 'resize', itemId: item.id, cx, cy, startDist: dist, startScale: item.scale });
  };

  const addItem = (assetId: string, xPct: number, yPct: number) => {
    zCounter.current += 1;
    const id = `${assetId}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const rotation = Math.round(Math.random() * 16 - 8);
    setPlacedItems((items) => [
      ...items,
      { id, assetId, pageId: currentPage.id, x: xPct, y: yPct, rotation, scale: 1, z: zCounter.current },
    ]);
    setEnteringId(id);
    window.setTimeout(() => setEnteringId(null), 20);
    setSelectedId(id);
  };

  const removeItem = (id: string) => {
    setPlacedItems((items) => items.filter((it) => it.id !== id));
    setSelectedId((sel) => (sel === id ? null : sel));
  };

  /* ---------------- global pointer move/up while dragging ---------------- */

  useEffect(() => {
    if (!dragInfo) return;

    const onMove = (e: PointerEvent) => {
      if (dragInfo.kind === 'new') {
        setGhostPos({ x: e.clientX, y: e.clientY });
        const dx = e.clientX - dragInfo.startX;
        const dy = e.clientY - dragInfo.startY;
        if (!dragInfo.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
          setDragInfo({ ...dragInfo, moved: true });
        }
        return;
      }

      if (dragInfo.kind === 'move') {
        const dx = e.clientX - dragInfo.startX;
        const dy = e.clientY - dragInfo.startY;
        const moved = Math.abs(dx) > 4 || Math.abs(dy) > 4;
        if (moved && !dragInfo.moved) setDragInfo({ ...dragInfo, moved: true });

        const rect = pageRef.current!.getBoundingClientRect();
        const newX = clamp(dragInfo.origX + (dx / rect.width) * 100, 4, 96);
        const newY = clamp(dragInfo.origY + (dy / rect.height) * 100, 4, 94);
        setPlacedItems((items) => items.map((it) => (it.id === dragInfo.itemId ? { ...it, x: newX, y: newY } : it)));

        if (bookRef.current) {
          const bRect = bookRef.current.getBoundingClientRect();
          const EDGE = 34;
          if (e.clientX < bRect.left + EDGE) setEdgeHover('left');
          else if (e.clientX > bRect.right - EDGE) setEdgeHover('right');
          else setEdgeHover(null);
        }
        return;
      }

      if (dragInfo.kind === 'rotate') {
        const angle = (Math.atan2(e.clientX - dragInfo.cx, -(e.clientY - dragInfo.cy)) * 180) / Math.PI;
        setPlacedItems((items) =>
          items.map((it) => (it.id === dragInfo.itemId ? { ...it, rotation: Math.round(angle) } : it)),
        );
        return;
      }

      if (dragInfo.kind === 'resize') {
        const dist = Math.hypot(e.clientX - dragInfo.cx, e.clientY - dragInfo.cy) || 1;
        const newScale = clamp((dist / dragInfo.startDist) * dragInfo.startScale, 0.5, 2.2);
        setPlacedItems((items) =>
          items.map((it) => (it.id === dragInfo.itemId ? { ...it, scale: newScale } : it)),
        );
      }
    };

    const onUp = (e: PointerEvent) => {
      if (dragInfo.kind === 'new') {
        const asset = ASSET_MAP[dragInfo.assetId];
        const rect = pageRef.current?.getBoundingClientRect();
        const overPage =
          !!rect &&
          e.clientX >= rect.left &&
          e.clientX <= rect.right &&
          e.clientY >= rect.top &&
          e.clientY <= rect.bottom;

        if (dragInfo.moved && overPage && rect) {
          const xPct = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
          const yPct = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 94);
          addItem(asset.id, xPct, yPct);
        } else if (!dragInfo.moved) {
          // A click without a drag places the item on the current page
          // right away, cascaded a little so repeated clicks don't stack
          // exactly on top of each other.
          const count = itemsOnPage.length;
          const jitterX = (count % 4) * 6;
          const jitterY = Math.floor(count / 4) * 6;
          addItem(asset.id, clamp(38 + jitterX, 8, 88), clamp(38 + jitterY, 8, 88));
        }
      } else if (dragInfo.kind === 'move' && dragInfo.moved) {
        if (edgeHover === 'left' && pageIndex > 0) {
          const targetPage = pages[pageIndex - 1];
          setPlacedItems((items) =>
            items.map((it) => (it.id === dragInfo.itemId ? { ...it, pageId: targetPage.id, x: 90 } : it)),
          );
          setSelectedId(null);
        } else if (edgeHover === 'right' && pageIndex < pages.length - 1) {
          const targetPage = pages[pageIndex + 1];
          setPlacedItems((items) =>
            items.map((it) => (it.id === dragInfo.itemId ? { ...it, pageId: targetPage.id, x: 10 } : it)),
          );
          setSelectedId(null);
        }
      }

      setDragInfo(null);
      setGhostPos(null);
      setEdgeHover(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragInfo, edgeHover, pageIndex, pages, itemsOnPage.length]);

  /* ---------------- delete via keyboard ---------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        const tag = (e.target as HTMLElement | null)?.tagName ?? '';
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        removeItem(selectedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  /* ---------------- page navigation ---------------- */

  const goPrev = () => {
    setPageIndex((i) => Math.max(0, i - 1));
    deselectAll();
  };
  const goNext = () => {
    setPageIndex((i) => Math.min(pages.length - 1, i + 1));
    deselectAll();
  };
  const addPage = () => {
    const n = pages.length + 1;
    setPages((p) => [...p, { id: `page-${n}`, tint: PAGE_TINTS[n % PAGE_TINTS.length] }]);
  };

  const toggleTin = () => {
    if (dragInfo) return;
    setTinOpen((o) => !o);
  };

  return (
    <div className="jw-root">
      <div className="jw-scene">
        <div className="jw-book" ref={bookRef}>
          <div className="jw-book-stack" />
          <div className="jw-book-stack two" />
          <div className="jw-book-cover">
            <ScrapbookPage
              ref={pageRef}
              tint={currentPage.tint}
              items={itemsOnPage}
              selectedId={selectedId}
              draggingId={dragInfo?.kind === 'move' ? dragInfo.itemId : null}
              enteringId={enteringId}
              edgeHover={edgeHover}
              onBackgroundPointerDown={deselectAll}
              onItemPointerDown={handlePlacedPointerDown}
              onRotatePointerDown={handleRotatePointerDown}
              onResizePointerDown={handleResizePointerDown}
              onDeleteClick={(item, e) => {
                e.stopPropagation();
                removeItem(item.id);
              }}
            />
          </div>
        </div>

        <TinBox open={tinOpen} onToggle={toggleTin} onAssetPointerDown={handleTinAssetPointerDown} />
      </div>

      <div className="jw-nav">
        <button onClick={goPrev} disabled={pageIndex === 0} aria-label="หน้าก่อนหน้า">
          <ChevronLeft size={18} />
        </button>
        <span className="jw-page-indicator">
          {pageIndex + 1} / {pages.length}
        </span>
        <button onClick={goNext} disabled={pageIndex === pages.length - 1} aria-label="หน้าถัดไป">
          <ChevronRight size={18} />
        </button>
        <button className="jw-add-page" onClick={addPage} aria-label="เพิ่มหน้า">
          <Plus size={13} />
        </button>
      </div>

      {ghostPos && dragInfo?.kind === 'new' && (
        <div className="jw-ghost" style={{ left: ghostPos.x, top: ghostPos.y }}>
          <StickerVisual asset={ASSET_MAP[dragInfo.assetId]} />
        </div>
      )}
    </div>
  );
}
