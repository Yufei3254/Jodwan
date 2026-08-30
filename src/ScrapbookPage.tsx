import { useRef, useState, useCallback, useEffect } from 'react';
import { PlacedItem, NowPlayingInfo, PageStyle } from './types';
import NowPlayingCard from './NowPlayingCard';
import DrawToolbar, { BrushType } from './DrawToolbar';
import PagePattern from './PagePattern';

interface ScrapbookPageProps {
  pageId: string;
  pageColor: string;
  pageStyle: PageStyle;
  pageNumber: number;
  items: PlacedItem[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, updates: Partial<PlacedItem>) => void;
  onDelete: (id: string) => void;
  onMoveToAdjacentPage: (id: string, direction: 'prev' | 'next', dropYFrac: number) => void;
  canGoPrev: boolean;
  canGoNext: boolean;
  nowPlaying: NowPlayingInfo | null;
  drawMode: boolean;
  onDrawModeChange: (v: boolean) => void;
  onSaveDrawing: (pageId: string, dataUrl: string) => void;
  initialDrawing?: string;
}

interface DragState {
  id: string;
  type: 'move' | 'rotate' | 'resize';
  startX: number; startY: number;
  origXFrac: number; origYFrac: number;
  origW: number; origH: number;
  elCx: number; elCy: number;
  pageW: number; pageH: number; // page box size at drag start, for px->fraction conversion
}

interface DrawPoint { x: number; y: number; pressure: number; }

function contrastColor(hex: string): string {
  try {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? '#2C1F14' : '#FFF8F0';
  } catch { return '#2C1F14'; }
}

const FONT_FAMILIES: Record<string, string> = {
  Mali: "'Mali', cursive",
  Sriracha: "'Sriracha', cursive",
  Charmonman: "'Charmonman', cursive",
  Charm: "'Charm', cursive",
  Itim: "'Itim', cursive",
  Caveat: "'Caveat', cursive",
};

function applyBrushStyle(
  ctx: CanvasRenderingContext2D,
  brushType: BrushType,
  baseThickness: number,
  pressure: number,
  color: string,
) {
  const pw = Math.max(0.5, baseThickness * (0.4 + pressure * 1.2));
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (brushType === 'pen') {
    ctx.lineWidth = pw;
    ctx.globalAlpha = Math.min(1, 0.85 + pressure * 0.15);
    ctx.shadowBlur = 0;
  } else if (brushType === 'brush') {
    ctx.lineWidth = pw * 2.8;
    ctx.globalAlpha = 0.35 + pressure * 0.2;
    ctx.shadowBlur = pw * 1.5;
    ctx.shadowColor = color;
  } else if (brushType === 'marker') {
    ctx.lineWidth = pw * 4;
    ctx.globalAlpha = 0.28 + pressure * 0.12;
    ctx.shadowBlur = 0;
  } else {
    ctx.lineWidth = pw * 0.75;
    ctx.globalAlpha = 0.55 + pressure * 0.3;
    ctx.shadowBlur = 0;
  }
}

function drawSmoothedSegment(
  ctx: CanvasRenderingContext2D,
  pts: DrawPoint[],
  brushType: BrushType,
  thickness: number,
  color: string,
) {
  if (pts.length < 2) return;
  const n = pts.length;
  const p1 = pts[n - 2];
  const p2 = pts[n - 1];
  const pressure = p2.pressure > 0 ? p2.pressure : 0.5;

  ctx.save();
  applyBrushStyle(ctx, brushType, thickness, pressure, color);
  ctx.beginPath();

  if (n === 2) {
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
  } else {
    const p0 = pts[n - 3];
    const mx0 = (p0.x + p1.x) / 2;
    const my0 = (p0.y + p1.y) / 2;
    const mx1 = (p1.x + p2.x) / 2;
    const my1 = (p1.y + p2.y) / 2;
    ctx.moveTo(mx0, my0);
    ctx.quadraticCurveTo(p1.x, p1.y, mx1, my1);
  }
  ctx.stroke();
  ctx.restore();
}

// Velocity-adaptive stabilizer — see Jod Wan dev notes: fast strokes stay
// responsive, slow/precise strokes get smoothed hard. Good for Apple Pencil.
const STABILIZER_MIN = 0.35;
const STABILIZER_MAX = 0.82;
const STABILIZER_SPEED_REF = 14;
function adaptiveStabilizer(dist: number): number {
  const t = Math.max(0, Math.min(1, dist / STABILIZER_SPEED_REF));
  return STABILIZER_MAX - (STABILIZER_MAX - STABILIZER_MIN) * t;
}

const EDGE_ZONE_WIDTH = 56; // px from the page edge that counts as a "move to adjacent page" drop

export default function ScrapbookPage({
  pageId, pageColor, pageStyle, pageNumber, items, selectedId, onSelect, onUpdate, onDelete,
  onMoveToAdjacentPage, canGoPrev, canGoNext,
  nowPlaying, drawMode, onDrawModeChange,
  onSaveDrawing, initialDrawing,
}: ScrapbookPageProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trashRef = useRef<HTMLDivElement>(null);

  const dragRef = useRef<DragState | null>(null);
  const [trashActive, setTrashActive] = useState(false);
  const [edgeActive, setEdgeActive] = useState<'prev' | 'next' | null>(null);
  const [isDraggingEl, setIsDraggingEl] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  const [brushType, setBrushType] = useState<BrushType>('pen');
  const [drawColor, setDrawColor] = useState('#2C1F14');
  const [thickness, setThickness] = useState(3);
  const [showPressure, setShowPressure] = useState(0.5);

  const isDrawingRef = useRef(false);
  const ptBuf = useRef<DrawPoint[]>([]);
  const anchor = useRef({ x: 0, y: 0 });
  const history = useRef<ImageData[]>([]);
  const prevPageId = useRef(pageId);

  const textColor = contrastColor(pageColor);

  // Load this page's drawing whenever the visible page changes. Saving happens
  // immediately after each stroke (see handleDrawEnd) rather than here — trying
  // to "save the outgoing page's canvas" at this point is a race: by the time
  // this effect sees the new pageId, the parent has already moved on to
  // treating that same new page as current, so a save callback fired from here
  // would silently overwrite the wrong page's drawing.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    prevPageId.current = pageId;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (initialDrawing) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, c.width, c.height);
      img.src = initialDrawing;
    }
    history.current = [];
    ptBuf.current = [];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId]);

  // Item drag + trash + edge-drop detection
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;

      if (d.type === 'move') {
        onUpdate(d.id, { x: d.origXFrac + dx / d.pageW, y: d.origYFrac + dy / d.pageH });

        const tr = trashRef.current?.getBoundingClientRect();
        const overTrash = !!tr && e.clientX >= tr.left && e.clientX <= tr.right && e.clientY >= tr.top && e.clientY <= tr.bottom;
        setTrashActive(overTrash);

        const pr = pageRef.current?.getBoundingClientRect();
        if (pr && !overTrash) {
          if (canGoPrev && e.clientX <= pr.left + EDGE_ZONE_WIDTH) setEdgeActive('prev');
          else if (canGoNext && e.clientX >= pr.right - EDGE_ZONE_WIDTH) setEdgeActive('next');
          else setEdgeActive(null);
        } else {
          setEdgeActive(null);
        }
      } else if (d.type === 'rotate') {
        const angle = Math.atan2(e.clientY - d.elCy, e.clientX - d.elCx) * 180 / Math.PI;
        onUpdate(d.id, { rotation: angle + 90 });
      } else if (d.type === 'resize') {
        const dist = Math.sqrt((e.clientX - d.elCx) ** 2 + (e.clientY - d.elCy) ** 2);
        const orig = Math.sqrt((d.startX - d.elCx) ** 2 + (d.startY - d.elCy) ** 2);
        const scale = Math.max(0.25, dist / Math.max(orig, 1));
        onUpdate(d.id, { width: Math.round(d.origW * scale), height: Math.round(d.origH * scale) });
      }
    };
    const onUp = (e: PointerEvent) => {
      if (dragRef.current?.type === 'move') {
        const id = dragRef.current.id;
        const tr = trashRef.current?.getBoundingClientRect();
        const overTrash = !!tr && e.clientX >= tr.left && e.clientX <= tr.right && e.clientY >= tr.top && e.clientY <= tr.bottom;
        if (overTrash) {
          onDelete(id);
        } else if (edgeActive) {
          const pr = pageRef.current?.getBoundingClientRect();
          const dropYFrac = pr ? Math.max(0, Math.min(1, (e.clientY - pr.top) / pr.height)) : 0.1;
          onMoveToAdjacentPage(id, edgeActive, dropYFrac);
        }
      }
      dragRef.current = null;
      setTrashActive(false);
      setEdgeActive(null);
      setIsDraggingEl(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [onUpdate, onDelete, onMoveToAdjacentPage, edgeActive, canGoPrev, canGoNext]);

  const startDrag = useCallback((e: React.PointerEvent, item: PlacedItem, type: 'move' | 'rotate' | 'resize') => {
    e.stopPropagation();
    e.preventDefault();
    const rect = pageRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      id: item.id, type,
      startX: e.clientX, startY: e.clientY,
      origXFrac: item.x, origYFrac: item.y, origW: item.width, origH: item.height,
      elCx: rect.left + item.x * rect.width + item.width / 2,
      elCy: rect.top + item.y * rect.height + item.height / 2,
      pageW: rect.width, pageH: rect.height,
    };
    onSelect(item.id);
    if (type === 'move') setIsDraggingEl(true);
  }, [onSelect]);

  const finishEdit = useCallback(() => {
    if (editingId) { onUpdate(editingId, { content: editText }); setEditingId(null); }
  }, [editingId, editText, onUpdate]);

  const canvasXY = (e: { clientX: number; clientY: number; pressure?: number }): DrawPoint | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
      pressure: (e as PointerEvent).pressure ?? 0.5,
    };
  };

  const saveSnapshot = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !canvasRef.current) return;
    history.current.push(ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height));
    if (history.current.length > 50) history.current.shift();
  };

  const handleDrawStart = (e: React.PointerEvent) => {
    if (!drawMode) return;
    e.stopPropagation();
    e.preventDefault();
    saveSnapshot();
    isDrawingRef.current = true;
    ptBuf.current = [];
    const pos = canvasXY(e);
    if (!pos) return;
    anchor.current = { x: pos.x, y: pos.y };
    ptBuf.current.push(pos);
    setShowPressure(pos.pressure || 0.5);
  };

  const handleDrawMove = (e: React.PointerEvent) => {
    if (!drawMode || !isDrawingRef.current) return;
    e.preventDefault();
    const events: PointerEvent[] = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [e.nativeEvent as PointerEvent];
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    for (const ev of events) {
      const raw = canvasXY(ev);
      if (!raw) continue;
      const a = anchor.current;
      const dist = Math.hypot(raw.x - a.x, raw.y - a.y);
      const stab = adaptiveStabilizer(dist);
      a.x += (raw.x - a.x) * (1 - stab);
      a.y += (raw.y - a.y) * (1 - stab);
      const stabilized: DrawPoint = { x: a.x, y: a.y, pressure: raw.pressure };
      ptBuf.current.push(stabilized);
      if (ptBuf.current.length > 64) ptBuf.current.shift();
      drawSmoothedSegment(ctx, ptBuf.current, brushType, thickness, drawColor);
      setShowPressure(raw.pressure > 0 ? raw.pressure : 0.5);
    }
  };

  const handleDrawEnd = () => {
    if (isDrawingRef.current && canvasRef.current) {
      onSaveDrawing(pageId, canvasRef.current.toDataURL());
    }
    isDrawingRef.current = false;
    ptBuf.current = [];
  };

  const handleUndo = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (history.current.length > 0 && ctx && canvasRef.current) {
      ctx.putImageData(history.current.pop()!, 0, 0);
      onSaveDrawing(pageId, canvasRef.current.toDataURL());
    }
  };

  const handleClear = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && canvasRef.current) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      history.current = [];
      onSaveDrawing(pageId, canvasRef.current.toDataURL());
    }
  };

  const renderItem = (el: PlacedItem) => {
    const isSelected = selectedId === el.id;
    const isBeingMoved = isDraggingEl && isSelected;
    const isEditing = editingId === el.id;
    const fontFamily = FONT_FAMILIES[el.font || 'Mali'] || "'Mali', cursive";

    return (
      <div
        key={el.id}
        className="anim-spring"
        style={{
          position: 'absolute', left: `${el.x * 100}%`, top: `${el.y * 100}%`,
          width: el.width,
          transform: `rotate(${el.rotation}deg) scale(${isBeingMoved ? 1.07 : 1})`,
          transformOrigin: 'center center',
          cursor: isEditing ? 'text' : drawMode ? 'default' : isBeingMoved ? 'grabbing' : 'grab',
          userSelect: 'none',
          zIndex: isSelected ? 10 : 2,
          filter: isBeingMoved
            ? 'drop-shadow(0 14px 26px rgba(0,0,0,0.4))'
            : isSelected ? 'drop-shadow(0 8px 22px rgba(0,0,0,0.32))' : 'drop-shadow(0 2px 6px rgba(0,0,0,0.14))',
          // No transition while actively dragging (must track the pointer with zero
          // lag) — everything else (picking up, settling back down, deselecting)
          // eases so it reads as a physical action instead of a teleport.
          transition: isBeingMoved ? 'filter 0.12s' : 'filter 0.12s, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), left 0.18s cubic-bezier(0.34,1.56,0.64,1), top 0.18s cubic-bezier(0.34,1.56,0.64,1)',
          touchAction: 'none',
        }}
        onPointerDown={e => { if (!isEditing && !drawMode) startDrag(e, el, 'move'); }}
        onDoubleClick={() => { if (el.type === 'postit') { setEditingId(el.id); setEditText(el.content); } }}
      >
        {el.type === 'sticker' && (
          el.imageSrc ? (
            <img
              src={el.imageSrc}
              alt="sticker"
              draggable={false}
              style={{ width: el.width, height: el.height, objectFit: 'contain', display: 'block', pointerEvents: 'none' }}
            />
          ) : (
            <div style={{ fontSize: el.width * 0.78, width: el.width, height: el.height,
              display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>
              {el.content}
            </div>
          )
        )}

        {el.type === 'postit' && (
          <div className="relative rounded-md" style={{
            width: el.width, minHeight: el.height,
            background: el.bgColor || '#FFEAA0',
            padding: '14px 10px 10px',
            fontFamily, color: '#3A2E1E', fontSize: 13, lineHeight: 1.55,
            boxShadow: '2px 4px 12px rgba(0,0,0,0.15)',
          }}>
            <div className="absolute rounded-sm" style={{
              top: -10, left: '50%', transform: 'translateX(-50%)',
              width: 36, height: 10, background: 'rgba(200,175,130,0.55)',
            }} />
            {isEditing ? (
              <textarea autoFocus value={editText}
                onChange={e => setEditText(e.target.value)}
                onBlur={finishEdit}
                onKeyDown={e => { if (e.key === 'Escape') finishEdit(); }}
                className="w-full bg-transparent border-none outline-none resize-none"
                style={{ fontFamily, color: '#3A2E1E', fontSize: 13, lineHeight: 1.55, minHeight: 56 }}
                onClick={e => e.stopPropagation()}
              />
            ) : (
              <div className="whitespace-pre-wrap break-words" style={{ minHeight: 48 }}>
                {el.content || <span style={{ opacity: 0.35 }}>เขียนบางอย่าง…</span>}
              </div>
            )}
          </div>
        )}

        {el.type === 'nowplaying' && nowPlaying && (
          <NowPlayingCard info={nowPlaying} pageColor={pageColor} />
        )}

        {isSelected && !isEditing && (
          <>
            <div className="absolute pointer-events-none" style={{ inset: -7, border: '1.5px dashed rgba(90,50,20,0.45)', borderRadius: 6 }} />
            <button
              className="absolute flex items-center justify-center rounded-full text-white shadow-lg"
              style={{ top: -14, right: -14, width: 24, height: 24, background: '#D94040', zIndex: 20, fontSize: 12 }}
              onPointerDown={e => { e.stopPropagation(); onDelete(el.id); }}
              title="ลบ"
            >🗑</button>
            <div className="absolute" style={{ top: -32, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 20, pointerEvents: 'none' }}>
              <div style={{ width: 1, height: 18, background: 'rgba(90,50,20,0.3)' }} />
              <div className="rounded-full border-2 border-white shadow" style={{ width: 14, height: 14, background: '#8A5C38', marginTop: -7, cursor: 'grab', pointerEvents: 'auto' }}
                onPointerDown={e => startDrag(e, el, 'rotate')} />
            </div>
            <div className="absolute rounded-full border-2 border-white shadow" style={{ bottom: -7, right: -7, width: 14, height: 14, background: '#8A5C38', zIndex: 20, cursor: 'se-resize' }}
              onPointerDown={e => startDrag(e, el, 'resize')} />
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center" style={{ width: '100%' }}>
      {/* Outer wrapper is deliberately NOT clipped, so the stacked-page layers
          behind can actually peek out — nesting them inside the page itself
          (which needs overflow:hidden for its own canvas/pattern) silently
          clipped them away entirely before. */}
      <div className="relative w-full">
        <div className="absolute rounded-md" style={{ inset: '9px -7px -7px 9px', background: '#EAE0D0', boxShadow: '0 14px 28px rgba(20,12,6,0.35)', transform: 'rotate(-0.8deg)', zIndex: 0 }} />
        <div className="absolute rounded-md" style={{ inset: '5px -4px -4px 5px', background: '#F2EADE', boxShadow: '0 10px 20px rgba(20,12,6,0.3)', transform: 'rotate(0.5deg)', zIndex: 1 }} />

        {/* The page itself — a real object: paper edge, layered shadow, slight depth */}
        <div
          ref={pageRef}
          className="paper-noise anim-page-enter relative w-full"
          style={{
            aspectRatio: '4 / 3',
            maxHeight: '100%',
            background: pageColor,
            borderRadius: 6,
            zIndex: 2,
            boxShadow: `
              0 1px 0 rgba(255,255,255,0.4) inset,
              0 22px 50px rgba(30,18,8,0.45),
              0 3px 10px rgba(30,18,8,0.25),
              0 0 0 1px rgba(30,18,8,0.08)
            `,
            cursor: drawMode ? 'crosshair' : 'default',
            touchAction: drawMode ? 'none' : 'auto',
            overflow: 'hidden',
          }}
          onPointerDown={e => { if (drawMode) handleDrawStart(e); else onSelect(null); }}
          onPointerMove={handleDrawMove}
          onPointerUp={handleDrawEnd}
          onPointerLeave={handleDrawEnd}
        >
          <PagePattern style={pageStyle} ink={textColor} idSuffix={pageId} />
        <canvas ref={canvasRef} className="absolute inset-0"
          style={{ width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}
          width={1000} height={750} />

        {drawMode && (
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs select-none flex items-center gap-1.5 z-30"
            style={{ background: 'rgba(0,0,0,0.1)', color: textColor }}>
            <span>✏️ วาด</span>
            <div className="w-12 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.15)' }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${showPressure * 100}%`, background: textColor, opacity: 0.6 }} />
            </div>
          </div>
        )}

        {items.map(renderItem)}

        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs select-none z-0"
          style={{ color: textColor, opacity: 0.18, fontFamily: "'Caveat', cursive" }}>{pageNumber}</div>

        {/* Edge drop zones — only meaningful while dragging an item */}
        {isDraggingEl && canGoPrev && (
          <div className="absolute inset-y-0 left-0 flex items-center justify-start pl-1.5 pointer-events-none z-30 transition-all"
            style={{ width: EDGE_ZONE_WIDTH, background: edgeActive === 'prev' ? 'linear-gradient(to right, rgba(122,74,40,0.35), transparent)' : 'linear-gradient(to right, rgba(122,74,40,0.1), transparent)' }}>
            <span style={{ fontSize: 20, opacity: edgeActive === 'prev' ? 1 : 0.5, transform: edgeActive === 'prev' ? 'scale(1.3)' : 'scale(1)', transition: 'all 0.15s' }}>‹</span>
          </div>
        )}
        {isDraggingEl && canGoNext && (
          <div className="absolute inset-y-0 right-0 flex items-center justify-end pr-1.5 pointer-events-none z-30 transition-all"
            style={{ width: EDGE_ZONE_WIDTH, background: edgeActive === 'next' ? 'linear-gradient(to left, rgba(122,74,40,0.35), transparent)' : 'linear-gradient(to left, rgba(122,74,40,0.1), transparent)' }}>
            <span style={{ fontSize: 20, opacity: edgeActive === 'next' ? 1 : 0.5, transform: edgeActive === 'next' ? 'scale(1.3)' : 'scale(1)', transition: 'all 0.15s' }}>›</span>
          </div>
        )}
        </div>
      </div>

      {/* Trash — persistent, subtle until relevant */}
      <div className="flex justify-center mt-2.5" style={{ minHeight: 36 }}>
        <div
          ref={trashRef}
          onClick={() => { if (selectedId && !isDraggingEl) onDelete(selectedId); }}
          className="flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium"
          style={{
            background: trashActive ? '#D94040' : isDraggingEl ? 'rgba(40,26,14,0.55)' : 'rgba(40,26,14,0.28)',
            color: trashActive ? '#fff' : 'rgba(255,240,220,0.7)',
            boxShadow: trashActive ? '0 0 0 3px rgba(217,64,64,0.4)' : 'none',
            transform: trashActive ? 'scale(1.1)' : isDraggingEl ? 'scale(1)' : 'scale(0.88)',
            opacity: isDraggingEl ? 1 : selectedId ? 0.85 : 0.45,
            cursor: selectedId && !isDraggingEl ? 'pointer' : 'default',
            transition: 'all 0.18s cubic-bezier(0.34,1.56,0.64,1)',
          }}
          title={selectedId ? 'ลบชิ้นที่เลือก หรือลากมาวางตรงนี้' : 'ลากของมาวางตรงนี้เพื่อลบ'}
        >
          <span style={{ fontSize: 15 }}>{trashActive ? '🗑️' : '🗑'}</span>
          <span>{isDraggingEl ? 'ลากมาวางเพื่อลบ' : 'ถังขยะ'}</span>
        </div>
      </div>

      {drawMode && (
        <DrawToolbar
          brushType={brushType} onBrushChange={setBrushType}
          color={drawColor} onColorChange={setDrawColor}
          thickness={thickness} onThicknessChange={setThickness}
          onUndo={handleUndo} onClear={handleClear}
          onClose={() => onDrawModeChange(false)}
        />
      )}
    </div>
  );
}
