import { useRef, useState, useEffect, useCallback } from 'react';
import { TinSticker, PageStyle } from './types';

interface TinBoxProps {
  currentSpread: number;
  totalSpreads: number;
  onSpreadChange: (n: number) => void;
  onAddSpread: () => void;
  tinColor: string;
  onTinColorChange: (c: string) => void;
  tinStickers: TinSticker[];
  onTinStickerUpdate: (stickers: TinSticker[]) => void;
  pageStyle: PageStyle;
  onPageStyleChange: (s: PageStyle) => void;
  mobile?: boolean; // render full-width for a mobile bottom sheet instead of the fixed desktop rail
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

export default function TinBox({
  currentSpread, totalSpreads, onSpreadChange, onAddSpread,
  tinColor, onTinColorChange, tinStickers, onTinStickerUpdate,
  pageStyle, onPageStyleChange, mobile = false,
}: TinBoxProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragTin | null>(null);
  const [selectedTin, setSelectedTin] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [lidAngle, setLidAngle] = useState(0); // 0=closed, 1=open (for CSS)
  const [tab, setTab] = useState<'decorate' | 'pages'>('decorate');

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

  return (
    <div
      className={mobile ? 'flex flex-col overflow-y-auto hide-scrollbar py-4 px-4 gap-4' : 'flex flex-col h-full overflow-y-auto hide-scrollbar py-4 px-3 gap-4'}
      style={mobile
        ? { width: '100%', maxHeight: '68vh', background: 'transparent' }
        : { width: 160, background: '#1A1208', borderLeft: '1px solid rgba(255,255,255,0.06)' }}
    >
      {/* Tin box */}
      <div
        className="flex flex-col items-center gap-0"
        style={{ cursor: 'pointer' }}
        onClick={() => setIsOpen(v => !v)}
        title={isOpen ? 'ปิดกล่องดีบุก' : 'เปิดกล่องดีบุก'}
      >
        {/* Lid — lifts when open */}
        <div
          onClick={e => { e.stopPropagation(); setIsOpen(v => !v); }}
          className="relative w-full rounded-t-xl overflow-hidden select-none"
          style={{
            height: 28,
            background: `linear-gradient(to bottom, ${shade.shine}, ${tinColor})`,
            transform: `perspective(200px) rotateX(${lidAngle * -38}deg)`,
            transformOrigin: 'bottom center',
            transition: 'none',
            boxShadow: '0 -2px 8px rgba(0,0,0,0.4)',
          }}
        >
          {/* Lid shine */}
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(255,255,255,0.25) 0%, transparent 60%)' }} />
          {/* Latch */}
          <div className="absolute left-1/2 -translate-x-1/2 bottom-1 w-6 h-2 rounded-full"
            style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.15)' }} />
        </div>

        {/* Body */}
        <div
          ref={surfaceRef}
          className="relative w-full overflow-hidden select-none"
          style={{
            height: 160,
            background: `linear-gradient(160deg, ${tinColor} 0%, ${shade.shine} 35%, ${tinColor} 70%, ${adjustColor(tinColor, -30)} 100%)`,
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.5)',
          }}
          onClick={() => setSelectedTin(null)}
        >
          {/* Metallic sheen lines */}
          <div className="absolute inset-0 pointer-events-none" style={{
            background: 'repeating-linear-gradient(90deg, transparent, transparent 20px, rgba(255,255,255,0.03) 20px, rgba(255,255,255,0.03) 21px)',
          }} />

          {/* App name engraved */}
          <div className="absolute bottom-3 left-0 right-0 text-center pointer-events-none"
            style={{
              fontFamily: "'Charmonman', cursive",
              fontSize: 13, fontWeight: 700,
              color: adjustColor(tinColor, -60),
              textShadow: `1px 1px 0 ${adjustColor(tinColor, 20)}`,
              opacity: 0.7,
            }}>
            จดหวาน
          </div>

          {/* Decoratable stickers on tin */}
          {tinStickers.map(s => (
            <div
              key={s.id}
              className="absolute"
              style={{
                left: `${s.x}%`, top: `${s.y}%`,
                fontSize: 20 * s.scale,
                transform: `rotate(${s.rotation}deg)`,
                cursor: 'grab',
                zIndex: selectedTin === s.id ? 5 : 1,
                filter: selectedTin === s.id ? 'drop-shadow(0 3px 8px rgba(0,0,0,0.5))' : 'none',
              }}
              onClick={e => e.stopPropagation()}
              onMouseDown={e => {
                e.stopPropagation();
                setSelectedTin(s.id);
                dragRef.current = { id: s.id, startX: e.clientX, startY: e.clientY, origX: s.x, origY: s.y };
              }}
              onDoubleClick={e => { e.stopPropagation(); removeTinSticker(s.id); }}
            >
              {s.emoji}
              {selectedTin === s.id && (
                <button
                  className="absolute flex items-center justify-center rounded-full text-white"
                  style={{ top: -8, right: -8, width: 14, height: 14, background: '#D94040', fontSize: 9, zIndex: 10 }}
                  onMouseDown={e => { e.stopPropagation(); removeTinSticker(s.id); }}
                >×</button>
              )}
            </div>
          ))}
        </div>

        {/* Base */}
        <div className="w-full rounded-b-lg" style={{ height: 10, background: adjustColor(tinColor, -50), boxShadow: '0 4px 12px rgba(0,0,0,0.5)' }} />
      </div>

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
