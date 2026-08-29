import { useRef, useState, useEffect, useCallback } from 'react';
import { TinSticker, TinAsset, PageStyle, JournalElement } from './types';

interface TinBoxProps {
  currentSpread: number;
  totalSpreads: number;
  onSpreadChange: (n: number) => void;
  onAddSpread: () => void;
  tinColor: string;
  onTinColorChange: (c: string) => void;
  tinStickers: TinSticker[];
  onTinStickerUpdate: (stickers: TinSticker[]) => void;
  tinAssets: TinAsset[];
  onTinAssetsChange: (assets: TinAsset[]) => void;
  onAddElement: (el: Omit<JournalElement, 'id'>) => string;
  pageStyle: PageStyle;
  onPageStyleChange: (s: PageStyle) => void;
  mobile?: boolean; // render full-width for a mobile bottom sheet instead of the fixed desktop rail
  minimal?: boolean; // object-only version used on the scrapbook desk
}

const TIN_COLORS: { label: string; value: string; shine: string }[] = [
  { label: 'สีเขียว',    value: '#6B9E8C', shine: '#94C4B4' },
  { label: 'สีชมพู',     value: '#C47A95', shine: '#E4A4B8' },
  { label: 'สีน้ำเงิน',  value: '#7A94C8', shine: '#A4B8E8' },
  { label: 'สีทอง',      value: '#B8994A', shine: '#D8C070' },
  { label: 'สีม่วง',     value: '#9A7ABE', shine: '#BCA4DC' },
  { label: 'สีส้ม',      value: '#C87A50', shine: '#E8A070' },
];

const PAGE_STYLES: { style: PageStyle; icon: string; label: string }[] = [
  { style: 'lined',      icon: '≡',  label: 'บรรทัด' },
  { style: 'dotted',     icon: '∷',  label: 'จุด' },
  { style: 'grid',       icon: '⊞',  label: 'ตาราง' },
  { style: 'blank',      icon: '□',  label: 'ว่าง' },
  { style: 'kraft',      icon: '╱',  label: 'คราฟต์' },
  { style: 'watercolor', icon: '◍',  label: 'น้ำสี' },
];

const QUICK_STICKERS = ['🌸','⭐','🦋','💕','✨','🌙','🌈','🍒','🎀','🌻','🐞','🪩'];

interface DragTin {
  id: string;
  startX: number; startY: number;
  origX: number; origY: number;
}

interface InventoryDrag {
  asset: TinAsset;
  startX: number;
  startY: number;
  moved: boolean;
}

export default function TinBox({
  currentSpread, totalSpreads, onSpreadChange, onAddSpread,
  tinColor, onTinColorChange, tinStickers, onTinStickerUpdate, tinAssets, onTinAssetsChange, onAddElement,
  pageStyle, onPageStyleChange, mobile = false, minimal = false,
}: TinBoxProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragTin | null>(null);
  const inventoryDragRef = useRef<InventoryDrag | null>(null);
  const [selectedTin, setSelectedTin] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [lidAngle, setLidAngle] = useState(0); // 0=closed, 1=open (for CSS)
  const [tab, setTab] = useState<'decorate' | 'pages'>('decorate');
  const [dragGhost, setDragGhost] = useState<{ asset: TinAsset; x: number; y: number } | null>(null);

  const shade = TIN_COLORS.find(c => c.value === tinColor) ?? TIN_COLORS[0];

  // Animate lid when isOpen changes
  useEffect(() => {
    const target = isOpen ? 1 : 0;
    let current = lidAngle;
    const step = () => {
      current += (target - current) * 0.12;
      setLidAngle(current);
      if (Math.abs(current - target) > 0.005) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Sticker drag on tin surface
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d || !surfaceRef.current) return;
      const rect = surfaceRef.current.getBoundingClientRect();
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top)  / rect.height) * 100;
      onTinStickerUpdate(tinStickers.map(s =>
        s.id === d.id ? { ...s, x: Math.max(0, Math.min(90, xPct)), y: Math.max(0, Math.min(90, yPct)) } : s
      ));
    };
    const onUp = () => { dragRef.current = null; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [tinStickers, onTinStickerUpdate]);

  const addStickerToTin = useCallback((emoji: string) => {
    const id = Math.random().toString(36).slice(2, 9);
    onTinStickerUpdate([...tinStickers, {
      id, emoji,
      x: 15 + Math.random() * 65,
      y: 15 + Math.random() * 65,
      rotation: (Math.random() - 0.5) * 30,
      scale: 0.9 + Math.random() * 0.4,
    }]);
  }, [tinStickers, onTinStickerUpdate]);

  const removeTinSticker = useCallback((id: string) => {
    onTinStickerUpdate(tinStickers.filter(s => s.id !== id));
    setSelectedTin(null);
  }, [tinStickers, onTinStickerUpdate]);

  const spread = currentSpread + 1;
  const inventory = [...QUICK_STICKERS.map((emoji) => ({ id: `emoji-${emoji}`, emoji })), ...tinAssets];

  const addAssetToPage = useCallback((asset: TinAsset, page: 'left' | 'right' = 'left', x = 70, y = 70) => {
    onAddElement({
      type: 'sticker', page, x, y, width: asset.imageSrc ? 96 : 58, height: asset.imageSrc ? 96 : 58,
      rotation: (Math.random() - 0.5) * 16, content: asset.emoji ?? '', imageSrc: asset.imageSrc,
    });
  }, [onAddElement]);

  // Pointer dragging works on mouse, trackpad, and touch. It avoids the
  // browser-only HTML drag API so objects can leave the Tin Box naturally.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const active = inventoryDragRef.current;
      if (!active) return;
      if (Math.hypot(event.clientX - active.startX, event.clientY - active.startY) > 6) active.moved = true;
      if (active.moved) setDragGhost({ asset: active.asset, x: event.clientX, y: event.clientY });
    };
    const onUp = (event: PointerEvent) => {
      const active = inventoryDragRef.current;
      if (!active) return;
      if (active.moved) {
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-jodwan-page]');
        if (target) {
          const rect = target.getBoundingClientRect();
          const size = active.asset.imageSrc ? 96 : 58;
          const page = target.dataset.jodwanPage === 'right' ? 'right' : 'left';
          addAssetToPage(active.asset, page, Math.max(0, Math.min(rect.width - size, event.clientX - rect.left - size / 2)), Math.max(0, Math.min(rect.height - size, event.clientY - rect.top - size / 2)));
        }
      }
      inventoryDragRef.current = null;
      setDragGhost(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [addAssetToPage]);

  const handleInventoryPointerDown = (event: React.PointerEvent, asset: TinAsset) => {
    event.stopPropagation();
    inventoryDragRef.current = { asset, startX: event.clientX, startY: event.clientY, moved: false };
  };

  const handleInventoryClick = (event: React.MouseEvent, asset: TinAsset) => {
    event.stopPropagation();
    if (!inventoryDragRef.current?.moved) addAssetToPage(asset);
  };

  const handleAssetUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      onTinAssetsChange([...tinAssets, { id: `photo-${Date.now()}`, imageSrc: reader.result }]);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className={minimal ? 'tin-floating' : mobile ? 'flex flex-col overflow-y-auto hide-scrollbar py-4 px-4 gap-4' : 'tin-rail flex flex-col h-full overflow-y-auto hide-scrollbar py-5 px-4 gap-4'}
      style={minimal ? undefined : mobile ? { width: '100%', maxHeight: '68vh', background: 'transparent' } : { width: 260, background: 'rgba(28,18,10,0.82)', borderLeft: '1px solid rgba(255,255,255,0.08)' }}
    >
      {/* Tin box — the object itself is the control. */}
      <div className={`tin-object ${isOpen ? 'is-open' : 'is-closed'}`}>
        <button
          type="button"
          aria-label={isOpen ? 'ปิดกล่องดีบุก' : 'เปิดกล่องดีบุก'}
          onClick={() => setIsOpen(v => !v)}
          className="tin-click-area"
        >
          <div className="tin-lid" style={{ background: `linear-gradient(145deg, ${shade.shine}, ${tinColor} 55%, ${adjustColor(tinColor,-25)})` }}>
            <span className="tin-brand">จดหวาน</span>
            <span className="tin-latch" />
          </div>
          <div className="tin-rim" style={{ background: adjustColor(tinColor, -42) }} />
        </button>

        <div
          ref={surfaceRef}
          className="tin-inside"
          onClick={() => setSelectedTin(null)}
          style={{ background: `linear-gradient(145deg, ${adjustColor(tinColor,-38)}, #24170D 70%)` }}
        >
          <div className="tin-paper" />
          <div className="tin-inventory-label">STICKERS</div>
          <div className="tin-inventory-grid">
            {inventory.map((asset) => (
              <div
                key={asset.id}
                className="tin-inventory-item"
                title="ลากออกไปวางบนสมุด หรือคลิกเพื่อวางทันที"
                onPointerDown={(event) => handleInventoryPointerDown(event, asset)}
                onClick={(event) => handleInventoryClick(event, asset)}
              >{asset.imageSrc ? <img src={asset.imageSrc} alt="uploaded sticker" /> : asset.emoji}</div>
            ))}
          </div>
          <label className="tin-upload">
            <input type="file" accept="image/*" onChange={handleAssetUpload} />
            ＋ add photo to tin
          </label>
          <div className="tin-hint">ลากออกไปวางบนสมุด หรือคลิกเพื่อวางทันที</div>
        </div>

        <div className="tin-body" style={{ background: `linear-gradient(160deg, ${tinColor}, ${shade.shine} 35%, ${adjustColor(tinColor,-28)})` }}>
          <div className="tin-body-shine" />
          <div className="tin-sticker-layer">
            {tinStickers.map(s => (
              <div key={s.id} className="tin-decoration" style={{ left: `${s.x}%`, top: `${s.y}%`, fontSize: 20 * s.scale, transform: `rotate(${s.rotation}deg)` }}
                onPointerDown={e => { e.stopPropagation(); setSelectedTin(s.id); dragRef.current = { id: s.id, startX: e.clientX, startY: e.clientY, origX: s.x, origY: s.y }; }}
                onDoubleClick={e => { e.stopPropagation(); removeTinSticker(s.id); }}>
                {s.emoji}
                {selectedTin === s.id && <button onPointerDown={e => { e.stopPropagation(); removeTinSticker(s.id); }} className="tin-delete">×</button>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {dragGhost && (
        <div className="tin-drag-ghost" style={{ left: dragGhost.x, top: dragGhost.y }}>
          {dragGhost.asset.imageSrc ? <img src={dragGhost.asset.imageSrc} alt="" /> : dragGhost.asset.emoji}
        </div>
      )}

      {!minimal && <>
      {/* Page navigation */}
      <div className="flex flex-col gap-2">
        <div className="text-xs uppercase tracking-wide" style={{ color: 'rgba(255,255,255,0.3)', fontSize: 9 }}>หน้า</div>
        <div className="flex items-center justify-between">
          <button
            onClick={() => onSpreadChange(Math.max(0, currentSpread - 1))}
            disabled={currentSpread === 0}
            className="w-7 h-7 rounded-full flex items-center justify-center text-sm transition-all hover:scale-110 active:scale-95"
            style={{ background: currentSpread === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.12)', color: currentSpread === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.7)' }}
          >‹</button>

          <div className="text-center">
            <div className="font-semibold" style={{ color: '#F5E6C8', fontFamily: "'Caveat', cursive", fontSize: 16 }}>
              {spread * 2 - 1}–{spread * 2}
            </div>
            <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 9 }}>{spread}/{totalSpreads}</div>
          </div>

          <button
            onClick={() => {
              if (currentSpread < totalSpreads - 1) onSpreadChange(currentSpread + 1);
              else onAddSpread();
            }}
            className="w-7 h-7 rounded-full flex items-center justify-center text-sm transition-all hover:scale-110 active:scale-95"
            style={{ background: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.7)' }}
          >
            {currentSpread < totalSpreads - 1 ? '›' : '+'}
          </button>
        </div>

        {/* Spread thumbnails strip */}
        <div className="flex gap-1 overflow-x-auto hide-scrollbar py-1">
          {Array.from({ length: totalSpreads }, (_, i) => (
            <button
              key={i}
              onClick={() => onSpreadChange(i)}
              className="flex-shrink-0 rounded overflow-hidden transition-all hover:scale-105"
              style={{
                width: 28, height: 20,
                background: currentSpread === i ? '#C9855A' : 'rgba(255,255,255,0.08)',
                border: currentSpread === i ? '1.5px solid rgba(201,133,90,0.8)' : '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <div className="w-full h-full flex items-center justify-center text-xs"
                style={{ color: currentSpread === i ? '#fff' : 'rgba(255,255,255,0.3)', fontSize: 7 }}>
                {i * 2 + 1}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Tabs: Decorate / Pages */}
      <div className="flex rounded-lg overflow-hidden" style={{ background: 'rgba(255,255,255,0.06)' }}>
        {(['decorate', 'pages'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="flex-1 py-1.5 text-xs transition-all"
            style={{
              background: tab === t ? 'rgba(201,133,90,0.5)' : 'transparent',
              color: tab === t ? '#F5E6C8' : 'rgba(255,255,255,0.35)',
            }}
          >
            {t === 'decorate' ? '🎨 ตกแต่ง' : '📄 สไตล์'}
          </button>
        ))}
      </div>

      {/* Decorate tab */}
      {tab === 'decorate' && (
        <div className="flex flex-col gap-3 anim-slide-up">
          {/* Tin color */}
          <div>
            <div className="text-xs mb-1.5" style={{ color: 'rgba(255,255,255,0.35)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.05em' }}>สีกล่อง</div>
            <div className="grid grid-cols-3 gap-1.5">
              {TIN_COLORS.map(c => (
                <button
                  key={c.value}
                  title={c.label}
                  onClick={() => onTinColorChange(c.value)}
                  className="rounded-lg transition-transform hover:scale-105"
                  style={{
                    height: 24,
                    background: `linear-gradient(135deg, ${c.shine}, ${c.value})`,
                    border: tinColor === c.value ? '2px solid rgba(255,255,255,0.7)' : '1.5px solid rgba(255,255,255,0.1)',
                    boxShadow: tinColor === c.value ? '0 0 8px rgba(255,255,255,0.2)' : 'none',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Quick stickers for tin */}
          <div>
            <div className="text-xs mb-1.5" style={{ color: 'rgba(255,255,255,0.35)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.05em' }}>สติ๊กเกอร์กล่อง</div>
            <div className="grid grid-cols-4 gap-1">
              {QUICK_STICKERS.map(s => (
                <button
                  key={s}
                  onClick={() => addStickerToTin(s)}
                  className="flex items-center justify-center rounded-md text-lg hover:scale-110 active:scale-95 transition-transform"
                  style={{ aspectRatio: '1', background: 'rgba(255,255,255,0.07)' }}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.2)', fontSize: 9 }}>ดับเบิลคลิกสติ๊กเกอร์เพื่อลบ</div>
          </div>
        </div>
      )}

      {/* Page style tab */}
      {tab === 'pages' && (
        <div className="flex flex-col gap-2 anim-slide-up">
          <div className="text-xs mb-1" style={{ color: 'rgba(255,255,255,0.35)', fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.05em' }}>รูปแบบหน้า</div>
          {PAGE_STYLES.map(p => (
            <button
              key={p.style}
              onClick={() => onPageStyleChange(p.style)}
              className="flex items-center gap-2.5 px-2 py-2 rounded-lg text-left transition-all hover:scale-[1.02]"
              style={{
                background: pageStyle === p.style ? 'rgba(201,133,90,0.3)' : 'rgba(255,255,255,0.05)',
                border: pageStyle === p.style ? '1px solid rgba(201,133,90,0.6)' : '1px solid rgba(255,255,255,0.06)',
              }}
            >
              <span style={{ fontSize: 16, color: pageStyle === p.style ? '#F5D57C' : 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>
                {p.icon}
              </span>
              <span className="text-xs" style={{ color: pageStyle === p.style ? '#F5E6C8' : 'rgba(255,255,255,0.45)' }}>
                {p.label}
              </span>
            </button>
          ))}
        </div>
      )}
      </>}
    </div>
  );
}

function adjustColor(hex: string, amount: number): string {
  try {
    const r = Math.max(0, Math.min(255, parseInt(hex.slice(1, 3), 16) + amount));
    const g = Math.max(0, Math.min(255, parseInt(hex.slice(3, 5), 16) + amount));
    const b = Math.max(0, Math.min(255, parseInt(hex.slice(5, 7), 16) + amount));
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch { return hex; }
}
