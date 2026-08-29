import { useRef, useState, useCallback, useEffect } from 'react';
import { JournalElement, NowPlayingInfo, PageStyle } from './types';
import NowPlayingCard from './NowPlayingCard';
import DrawToolbar, { BrushType } from './DrawToolbar';
import PagePattern from './PagePattern';

interface BookSpreadProps {
  pageColor: string;
  bgImage?: string;
  pageStyle: PageStyle;
  elements: JournalElement[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, updates: Partial<JournalElement>) => void;
  onDelete: (id: string) => void;
  onAddElement: (el: Omit<JournalElement, 'id'>) => string;
  nowPlaying: NowPlayingInfo | null;
  onPlayingChange: (info: NowPlayingInfo | null) => void;
  drawMode: boolean;
  onDrawModeChange: (v: boolean) => void;
  spreadId: string;
  onSaveDrawing: (left: string, right: string) => void;
  initialDrawLeft?: string;
  initialDrawRight?: string;
}

interface DragState {
  id: string;
  type: 'move' | 'rotate' | 'resize';
  startX: number; startY: number;
  origX: number; origY: number;
  origW: number; origH: number;
  elCx: number; elCy: number;
  startPage: CanvasPage;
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

function adjustColor(hex: string, amount: number): string {
  try {
    const r = Math.max(0, Math.min(255, parseInt(hex.slice(1, 3), 16) + amount));
    const g = Math.max(0, Math.min(255, parseInt(hex.slice(3, 5), 16) + amount));
    const b = Math.max(0, Math.min(255, parseInt(hex.slice(5, 7), 16) + amount));
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch { return hex; }
}

const FONT_FAMILIES: Record<string, string> = {
  Mali: "'Mali', cursive",
  Sriracha: "'Sriracha', cursive",
  Charmonman: "'Charmonman', cursive",
  Charm: "'Charm', cursive",
  Itim: "'Itim', cursive",
  Caveat: "'Caveat', cursive",
};

// Stroke smoothing: quadratic bezier through midpoints with pressure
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
  } else { // pencil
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

// Stabilizer: smooth anchor trails cursor with exponential decay.
// Fixed decay feels laggy on fast pencil strokes and jittery on slow ones, so the
// factor is derived per-move from how far the raw point jumped: small, careful
// movements (tablet pen resting, fine detail) get pulled in hard; fast strokes
// are allowed to keep up so the line doesn't feel like it's dragging behind the tip.
const STABILIZER_MIN = 0.35; // fast strokes: mostly raw position, minimal lag
const STABILIZER_MAX = 0.82; // slow/precise strokes: heavy smoothing, kills micro-jitter
const STABILIZER_SPEED_REF = 14; // px/event distance considered "fast" for this scaling

function adaptiveStabilizer(dist: number): number {
  const t = Math.max(0, Math.min(1, dist / STABILIZER_SPEED_REF));
  return STABILIZER_MAX - (STABILIZER_MAX - STABILIZER_MIN) * t;
}

type CanvasPage = 'left' | 'right';

export default function BookSpread({
  pageColor, bgImage, pageStyle, elements, selectedId, onSelect, onUpdate, onDelete, onAddElement,
  nowPlaying, onPlayingChange, drawMode, onDrawModeChange,
  spreadId, onSaveDrawing, initialDrawLeft, initialDrawRight,
}: BookSpreadProps) {
  const leftRef  = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const leftCanvasRef  = useRef<HTMLCanvasElement>(null);
  const rightCanvasRef = useRef<HTMLCanvasElement>(null);
  const trashRef = useRef<HTMLDivElement>(null);

  const dragRef = useRef<DragState | null>(null);
  const [trashActive, setTrashActive] = useState(false);
  const [isDraggingEl, setIsDraggingEl] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  // Draw state
  const [brushType, setBrushType] = useState<BrushType>('pen');
  const [drawColor, setDrawColor] = useState('#2C1F14');
  const [thickness, setThickness] = useState(3);
  const [showPressure, setShowPressure] = useState(0.5);

  const isDrawingRef    = useRef(false);
  const activePageRef   = useRef<CanvasPage>('left');
  // Per-page point buffers with stabilization anchor
  const ptBuf   = useRef<Record<CanvasPage, DrawPoint[]>>({ left: [], right: [] });
  const anchor  = useRef<Record<CanvasPage, { x: number; y: number }>>({ left: { x: 0, y: 0 }, right: { x: 0, y: 0 } });
  // Stroke history for undo
  const history = useRef<Record<CanvasPage, ImageData[]>>({ left: [], right: [] });
  const prevSpreadId = useRef(spreadId);

  const textColor  = contrastColor(pageColor);
  const spineColor = adjustColor(pageColor, -28);

  // Restore canvas data when spreadId changes
  useEffect(() => {
    if (prevSpreadId.current !== spreadId) {
      // Save outgoing
      const save = (ref: React.RefObject<HTMLCanvasElement | null>) => {
        const c = ref.current;
        return c ? c.toDataURL() : '';
      };
      onSaveDrawing(save(leftCanvasRef), save(rightCanvasRef));
      prevSpreadId.current = spreadId;
    }
    // Restore incoming
    const restore = (ref: React.RefObject<HTMLCanvasElement | null>, data?: string) => {
      const c = ref.current;
      if (!c || !data) {
        // clear
        c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
        return;
      }
      const ctx = c.getContext('2d')!;
      ctx.clearRect(0, 0, c.width, c.height);
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, c.width, c.height);
      img.src = data;
    };
    restore(leftCanvasRef, initialDrawLeft);
    restore(rightCanvasRef, initialDrawRight);
    history.current = { left: [], right: [] };
    ptBuf.current = { left: [], right: [] };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spreadId]);

  // Element drag + trash detection
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;

      if (d.type === 'move') {
        // While dragging, detect which paper the pointer is currently over.
        // This makes an element a true movable scrapbook object rather than
        // being permanently trapped on the page where it was created.
        const leftRect = leftRef.current?.getBoundingClientRect();
        const rightRect = rightRef.current?.getBoundingClientRect();
        let targetPage: CanvasPage = d.startPage;
        let targetRect = d.startPage === 'left' ? leftRect : rightRect;
        if (rightRect && e.clientX >= rightRect.left && e.clientX <= rightRect.right && e.clientY >= rightRect.top && e.clientY <= rightRect.bottom) {
          targetPage = 'right'; targetRect = rightRect;
        } else if (leftRect && e.clientX >= leftRect.left && e.clientX <= leftRect.right && e.clientY >= leftRect.top && e.clientY <= leftRect.bottom) {
          targetPage = 'left'; targetRect = leftRect;
        }
        if (targetRect) {
          const x = Math.max(0, Math.min(targetRect.width - d.origW, e.clientX - targetRect.left - d.origW / 2));
          const y = Math.max(0, Math.min(targetRect.height - d.origH, e.clientY - targetRect.top - d.origH / 2));
          onUpdate(d.id, { x, y, page: targetPage });
        }
        // Check trash hover
        const tr = trashRef.current?.getBoundingClientRect();
        if (tr) {
          const over = e.clientX >= tr.left && e.clientX <= tr.right &&
                       e.clientY >= tr.top  && e.clientY <= tr.bottom;
          setTrashActive(over);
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
        const tr = trashRef.current?.getBoundingClientRect();
        if (tr) {
          const over = e.clientX >= tr.left && e.clientX <= tr.right &&
                       e.clientY >= tr.top  && e.clientY <= tr.bottom;
          if (over && dragRef.current) {
            onDelete(dragRef.current.id);
          }
        }
      }
      dragRef.current = null;
      setTrashActive(false);
      setIsDraggingEl(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [onUpdate, onDelete]);

  const startDrag = useCallback((e: React.PointerEvent, el: JournalElement, type: 'move' | 'rotate' | 'resize') => {
    e.stopPropagation();
    e.preventDefault();
    const ref = el.page === 'left' ? leftRef : rightRef;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      id: el.id, type,
      startX: e.clientX, startY: e.clientY,
      origX: el.x, origY: el.y, origW: el.width, origH: el.height,
      elCx: rect.left + el.x + el.width / 2,
      elCy: rect.top  + el.y + el.height / 2,
      startPage: el.page,
    };
    onSelect(el.id);
    if (type === 'move') setIsDraggingEl(true);
  }, [onSelect]);

  const finishEdit = useCallback(() => {
    if (editingId) { onUpdate(editingId, { content: editText }); setEditingId(null); }
  }, [editingId, editText, onUpdate]);

  // Canvas helpers
  const getCtx = (page: CanvasPage) => {
    const ref = page === 'left' ? leftCanvasRef : rightCanvasRef;
    return ref.current?.getContext('2d') ?? null;
  };

  const canvasXY = (e: { clientX: number; clientY: number; pressure?: number }, page: CanvasPage): DrawPoint | null => {
    const ref = page === 'left' ? leftCanvasRef : rightCanvasRef;
    const canvas = ref.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top)  * (canvas.height / rect.height),
      pressure: (e as PointerEvent).pressure ?? 0.5,
    };
  };

  const saveSnapshot = (page: CanvasPage) => {
    const ctx = getCtx(page);
    const ref = page === 'left' ? leftCanvasRef : rightCanvasRef;
    if (!ctx || !ref.current) return;
    const snap = ctx.getImageData(0, 0, ref.current.width, ref.current.height);
    history.current[page].push(snap);
    if (history.current[page].length > 50) history.current[page].shift();
  };

  // Draw start
  const handleDrawStart = (e: React.PointerEvent, page: CanvasPage) => {
    if (!drawMode) return;
    e.stopPropagation();
    e.preventDefault();
    saveSnapshot(page);
    isDrawingRef.current = true;
    activePageRef.current = page;
    ptBuf.current[page] = [];

    const pos = canvasXY(e, page);
    if (!pos) return;
    // Initialize anchor at cursor
    anchor.current[page] = { x: pos.x, y: pos.y };
    ptBuf.current[page].push(pos);
    setShowPressure(pos.pressure || 0.5);
  };

  // Draw move — uses coalesced events + stabilizer
  const handleDrawMove = (e: React.PointerEvent, page: CanvasPage) => {
    if (!drawMode || !isDrawingRef.current || activePageRef.current !== page) return;
    e.preventDefault();

    // Coalesced events for Apple Pencil high-frequency input
    const events: PointerEvent[] = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [e.nativeEvent as PointerEvent];

    const ctx = getCtx(page);
    if (!ctx) return;

    for (const ev of events) {
      const raw = canvasXY(ev, page);
      if (!raw) continue;

      // Stabilization: anchor exponentially approaches cursor, but how hard it
      // pulls depends on how fast the tip is moving right now (see adaptiveStabilizer).
      const a = anchor.current[page];
      const dist = Math.hypot(raw.x - a.x, raw.y - a.y);
      const stab = adaptiveStabilizer(dist);
      a.x += (raw.x - a.x) * (1 - stab);
      a.y += (raw.y - a.y) * (1 - stab);

      const stabilized: DrawPoint = { x: a.x, y: a.y, pressure: raw.pressure };
      ptBuf.current[page].push(stabilized);
      // Keep buffer bounded
      if (ptBuf.current[page].length > 64) ptBuf.current[page].shift();

      drawSmoothedSegment(ctx, ptBuf.current[page], brushType, thickness, drawColor);
      setShowPressure(raw.pressure > 0 ? raw.pressure : 0.5);
    }
  };

  const handleDrawEnd = () => {
    isDrawingRef.current = false;
    ptBuf.current.left = [];
    ptBuf.current.right = [];
  };

  const handleUndo = () => {
    for (const page of ['left', 'right'] as CanvasPage[]) {
      const hist = history.current[page];
      const ctx  = getCtx(page);
      const ref  = page === 'left' ? leftCanvasRef : rightCanvasRef;
      if (hist.length > 0 && ctx && ref.current) ctx.putImageData(hist.pop()!, 0, 0);
    }
  };

  const handleClear = () => {
    for (const page of ['left', 'right'] as CanvasPage[]) {
      const ctx = getCtx(page);
      const ref = page === 'left' ? leftCanvasRef : rightCanvasRef;
      if (ctx && ref.current) ctx.clearRect(0, 0, ref.current.width, ref.current.height);
      history.current[page] = [];
    }
  };

  // Page event handlers
  const pageEvents = (page: CanvasPage) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (drawMode) handleDrawStart(e, page);
      else onSelect(null);
    },
    onPointerMove: (e: React.PointerEvent) => handleDrawMove(e, page),
    onPointerUp: handleDrawEnd,
    onPointerLeave: handleDrawEnd,
  });

  const renderElement = (el: JournalElement) => {
    const isSelected = selectedId === el.id;
    const isEditing  = editingId === el.id;
    const fontFamily = FONT_FAMILIES[el.font || 'Mali'] || "'Mali', cursive";

    return (
      <div
        key={el.id}
        style={{
          position: 'absolute', left: el.x, top: el.y,
          width: el.width,
          transform: `rotate(${el.rotation}deg)`,
          transformOrigin: 'center center',
          cursor: isEditing ? 'text' : drawMode ? 'default' : 'grab',
          userSelect: 'none',
          zIndex: isSelected ? 10 : 2,
          filter: isSelected ? 'drop-shadow(0 8px 22px rgba(0,0,0,0.32))' : 'drop-shadow(0 2px 6px rgba(0,0,0,0.12))',
          transition: 'filter 0.12s',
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
          <NowPlayingCard info={nowPlaying} pageColor={pageColor}
            onUpdate={u => onPlayingChange({ ...nowPlaying, ...u })} />
        )}

        {isSelected && !isEditing && (
          <>
            <div className="absolute pointer-events-none" style={{
              inset: -7, border: '1.5px dashed rgba(90,50,20,0.45)', borderRadius: 6,
            }} />
            <button
              className="absolute flex items-center justify-center rounded-full text-white shadow-lg"
              style={{ top: -14, right: -14, width: 24, height: 24, background: '#D94040', zIndex: 20, fontSize: 12 }}
              onPointerDown={e => { e.stopPropagation(); onDelete(el.id); }}
              title="ลบ"
            >🗑</button>
            {/* Rotate handle */}
            <div className="absolute" style={{ top: -32, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 20, pointerEvents: 'none' }}>
              <div style={{ width: 1, height: 18, background: 'rgba(90,50,20,0.3)' }} />
              <div className="rounded-full border-2 border-white shadow" style={{
                width: 14, height: 14, background: '#8A5C38', marginTop: -7,
                cursor: 'grab', pointerEvents: 'auto',
              }}
                onPointerDown={e => startDrag(e, el, 'rotate')} />
            </div>
            {/* Resize handle */}
            <div className="absolute rounded-full border-2 border-white shadow" style={{
              bottom: -7, right: -7, width: 14, height: 14, background: '#8A5C38',
              zIndex: 20, cursor: 'se-resize',
            }}
              onPointerDown={e => startDrag(e, el, 'resize')} />
          </>
        )}
      </div>
    );
  };

  const leftElements  = elements.filter(e => e.page === 'left');
  const rightElements = elements.filter(e => e.page === 'right');

  const pageBase = {
    position: 'relative' as const,
    flex: 1,
    overflow: 'hidden',
    cursor: drawMode ? 'crosshair' : 'default',
    touchAction: drawMode ? 'none' : 'auto',
  };

  const pageBg = { background: pageColor };

  return (
    <div className="flex flex-col w-full h-full min-h-0 book-shell" style={bgImage ? { backgroundImage: `url(${bgImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
      {/* Book */}
      <div className="flex flex-1 min-h-0" style={{
        boxShadow: '0 28px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(0,0,0,0.25)',
        borderRadius: 5, overflow: 'hidden',
      }}>
        {/* Left page */}
        <div ref={leftRef} data-jodwan-page="left" className="paper-noise" style={{ ...pageBase, ...pageBg, borderRight: `1.5px solid ${spineColor}` }}
          onDragOver={e => { if (e.dataTransfer.types.includes('text/jodwan-sticker')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
          onDrop={e => { const emoji = e.dataTransfer.getData('text/jodwan-sticker'); if (!emoji) return; e.preventDefault(); const r = leftRef.current?.getBoundingClientRect(); if (!r) return; onAddElement({ type:'sticker', page:'left', x:Math.max(0, Math.min(r.width-58, e.clientX-r.left-29)), y:Math.max(0, Math.min(r.height-58, e.clientY-r.top-29)), width:58, height:58, rotation:(Math.random()-.5)*14, content:emoji }); }}
          {...pageEvents('left')}>
          <PagePattern style={pageStyle} ink={textColor} idSuffix="l" />
          <canvas ref={leftCanvasRef} className="absolute inset-0"
            style={{ width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}
            width={800} height={560} />
          {leftElements.map(renderElement)}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs select-none"
            style={{ color: textColor, opacity: 0.18, fontFamily: "'Caveat', cursive" }}>1</div>
        </div>

        {/* Spine */}
        <div className="flex-shrink-0 relative" style={{
          width: 20,
          background: `linear-gradient(to right, ${adjustColor(pageColor,-42)}, ${adjustColor(pageColor,-14)}, ${adjustColor(pageColor,-42)})`,
        }}>
          <div className="absolute inset-y-0 left-0 w-3" style={{ background: 'linear-gradient(to right,rgba(0,0,0,0.2),transparent)' }} />
          <div className="absolute inset-y-0 right-0 w-3" style={{ background: 'linear-gradient(to left,rgba(0,0,0,0.2),transparent)' }} />
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-px" style={{ background: 'rgba(0,0,0,0.1)' }} />
        </div>

        {/* Right page */}
        <div ref={rightRef} data-jodwan-page="right" className="paper-noise" style={{ ...pageBase, ...pageBg, borderLeft: `1.5px solid ${spineColor}` }}
          onDragOver={e => { if (e.dataTransfer.types.includes('text/jodwan-sticker')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
          onDrop={e => { const emoji = e.dataTransfer.getData('text/jodwan-sticker'); if (!emoji) return; e.preventDefault(); const r = rightRef.current?.getBoundingClientRect(); if (!r) return; onAddElement({ type:'sticker', page:'right', x:Math.max(0, Math.min(r.width-58, e.clientX-r.left-29)), y:Math.max(0, Math.min(r.height-58, e.clientY-r.top-29)), width:58, height:58, rotation:(Math.random()-.5)*14, content:emoji }); }}
          {...pageEvents('right')}>
          <PagePattern style={pageStyle} ink={textColor} idSuffix="r" />
          <canvas ref={rightCanvasRef} className="absolute inset-0"
            style={{ width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}
            width={800} height={560} />
          {drawMode && (
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs select-none flex items-center gap-1.5"
              style={{ background: 'rgba(0,0,0,0.1)', color: textColor }}>
              <span>✏️ วาด</span>
              {/* Pressure bar */}
              <div className="w-12 h-1 rounded-full overflow-hidden" style={{ background: 'rgba(0,0,0,0.15)' }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${showPressure * 100}%`, background: textColor, opacity: 0.6 }} />
              </div>
            </div>
          )}
          {rightElements.map(renderElement)}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs select-none"
            style={{ color: textColor, opacity: 0.18, fontFamily: "'Caveat', cursive" }}>2</div>
        </div>
      </div>

      {/* Trash — always present so you can either drag a sticker onto it, or just
          tap it while something is selected. It only grows/lights up once it's
          actually relevant (dragging, or something selected), so it stays out
          of the way the rest of the time. */}
      <div className="flex justify-center mt-2" style={{ minHeight: 40 }}>
        <div
          ref={trashRef}
          onClick={() => { if (selectedId && !isDraggingEl) onDelete(selectedId); }}
          className="flex items-center gap-2 px-5 py-2 rounded-full text-sm font-medium"
          style={{
            background: trashActive ? '#D94040' : isDraggingEl ? 'rgba(80,40,20,0.7)' : 'rgba(80,40,20,0.35)',
            color: trashActive ? '#fff' : 'rgba(255,240,220,0.75)',
            boxShadow: trashActive ? '0 0 0 3px rgba(217,64,64,0.4)' : 'none',
            transform: trashActive ? 'scale(1.12)' : isDraggingEl ? 'scale(1)' : 'scale(0.9)',
            opacity: isDraggingEl ? 1 : selectedId ? 0.85 : 0.5,
            cursor: selectedId && !isDraggingEl ? 'pointer' : 'default',
            transition: 'all 0.18s cubic-bezier(0.34,1.56,0.64,1)',
          }}
          title={selectedId ? 'ลบชิ้นที่เลือก หรือลากมาวางตรงนี้' : 'ลากสติ๊กเกอร์มาวางตรงนี้เพื่อลบ'}
        >
          <span style={{ fontSize: 18 }}>{trashActive ? '🗑️' : '🗑'}</span>
          <span>{isDraggingEl ? 'ลากมาวางเพื่อลบ' : 'ถังขยะ'}</span>
        </div>
      </div>

      {/* Draw toolbar */}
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
