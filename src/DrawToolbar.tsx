import { useRef } from 'react';

export type BrushType = 'pen' | 'brush' | 'marker' | 'pencil';

interface DrawToolbarProps {
  brushType: BrushType;
  onBrushChange: (b: BrushType) => void;
  color: string;
  onColorChange: (c: string) => void;
  thickness: number;
  onThicknessChange: (t: number) => void;
  onUndo: () => void;
  onClear: () => void;
  onClose: () => void;
}

const BRUSHES: { type: BrushType; icon: string; label: string }[] = [
  { type: 'pen',    icon: '🖊️', label: 'ปากกา' },
  { type: 'brush',  icon: '🖌️', label: 'พู่กัน' },
  { type: 'marker', icon: '🖍️', label: 'มาร์กเกอร์' },
  { type: 'pencil', icon: '✏️', label: 'ดินสอ' },
];

const COLORS = ['#2C1F14','#5C3D2E','#C05050','#D4855A','#E0B854','#5C8A5C','#4A7AB0','#7A5CB0','#B04A7A','#000000','#888888','#FFFFFF'];

export default function DrawToolbar({
  brushType, onBrushChange, color, onColorChange,
  thickness, onThicknessChange, onUndo, onClear, onClose,
}: DrawToolbarProps) {
  const colorInputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="flex items-center gap-3 px-4 py-2 anim-slide-up"
      style={{ background: '#EDE0CC', borderTop: '1px solid #D4C0A8' }}
    >
      {/* Brush types */}
      <div className="flex gap-1">
        {BRUSHES.map(b => (
          <button
            key={b.type}
            title={b.label}
            onClick={() => onBrushChange(b.type)}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-lg transition-all hover:scale-110"
            style={{
              background: brushType === b.type ? '#7A4A28' : '#D8C8B4',
              boxShadow: brushType === b.type ? '0 2px 8px rgba(122,74,40,0.4)' : 'none',
            }}
          >
            {b.icon}
          </button>
        ))}
      </div>

      <div className="w-px h-6 self-center" style={{ background: '#C4B09A' }} />

      {/* Stroke preview */}
      <div className="flex items-center gap-2">
        <div
          className="rounded-full"
          style={{
            width: thickness * 2 + 4,
            height: thickness * 2 + 4,
            background: color,
            minWidth: 6,
            maxWidth: 28,
            border: '1px solid rgba(0,0,0,0.15)',
          }}
        />
        <input
          type="range" min={1} max={12} value={thickness}
          onChange={e => onThicknessChange(Number(e.target.value))}
          className="w-20"
          style={{ accentColor: '#7A4A28' }}
        />
      </div>

      {/* Color swatches */}
      <div className="flex gap-1 flex-wrap" style={{ maxWidth: 180 }}>
        {COLORS.map(c => (
          <button
            key={c}
            onClick={() => onColorChange(c)}
            className="w-5 h-5 rounded-full border transition-transform hover:scale-110"
            style={{
              background: c,
              borderColor: color === c ? '#7A4A28' : c === '#FFFFFF' ? '#CCC' : 'transparent',
              boxShadow: color === c ? '0 0 0 2px rgba(122,74,40,0.4)' : 'none',
            }}
          />
        ))}
        {/* Custom color */}
        <button
          className="w-5 h-5 rounded-full border border-dashed flex items-center justify-center text-xs hover:scale-110 transition-transform"
          style={{ borderColor: '#C4B09A', color: '#9C8070' }}
          onClick={() => colorInputRef.current?.click()}
          title="สีอื่น"
        >
          +
          <input
            ref={colorInputRef}
            type="color"
            className="absolute opacity-0 w-0 h-0"
            value={color}
            onChange={e => onColorChange(e.target.value)}
          />
        </button>
      </div>

      <div className="flex-1" />

      {/* Undo / Clear */}
      <button
        onClick={onUndo}
        className="px-3 py-1.5 rounded-lg text-sm hover:opacity-70 transition-opacity"
        style={{ background: '#D8C8B4', color: '#6B5540' }}
      >
        ↩ เลิกทำ
      </button>
      <button
        onClick={onClear}
        className="px-3 py-1.5 rounded-lg text-sm hover:opacity-70 transition-opacity"
        style={{ background: '#D8C8B4', color: '#6B5540' }}
      >
        🗑 ล้าง
      </button>

      <button
        onClick={onClose}
        className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all hover:opacity-80"
        style={{ background: '#7A4A28', color: '#FFF8F0' }}
      >
        เสร็จ
      </button>
    </div>
  );
}
