import { useRef, useEffect, useCallback, useState } from 'react';

function hsvToHex(h: number, s: number, v: number): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    const val = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(val * 255);
  };
  return '#' + [f(5), f(3), f(1)].map(x => x.toString(16).padStart(2, '0')).join('');
}

function hexToHsv(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = ((h * 60) + 360) % 360;
  }
  return [h, max ? d / max : 0, max];
}

const PRESETS = [
  { label: 'ครีม', color: '#FFFDF8' },
  { label: 'พีช', color: '#FFE8D6' },
  { label: 'ลาเวนเดอร์', color: '#EDE0FF' },
  { label: 'เซจ', color: '#DFF0E4' },
  { label: 'สีฟ้า', color: '#D9EEFF' },
];

interface ColorWheelProps {
  value: string;
  onChange: (hex: string) => void;
  recentColors: string[];
}

const RING_W = 18;

export default function ColorWheel({ value, onChange, recentColors }: ColorWheelProps) {
  const wheelRef = useRef<HTMLCanvasElement>(null);
  const sqRef    = useRef<HTMLCanvasElement>(null);
  const [hsv, setHsv] = useState<[number, number, number]>(() => hexToHsv(value));
  const [hue, sat, val] = hsv;
  const dragging = useRef<null | 'ring' | 'sq'>(null);

  /* --- Draw hue ring --- */
  useEffect(() => {
    const canvas = wheelRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const size = canvas.width;
    const cx = size / 2, cy = size / 2, r = size / 2 - 2;
    ctx.clearRect(0, 0, size, size);
    for (let deg = 0; deg < 360; deg++) {
      const a0 = ((deg - 0.5) * Math.PI) / 180;
      const a1 = ((deg + 1.5) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = `hsl(${deg},100%,50%)`;
      ctx.fill();
    }
    // cut inner
    ctx.beginPath();
    ctx.arc(cx, cy, r - RING_W, 0, Math.PI * 2);
    ctx.fillStyle = '#F5EDE0';
    ctx.fill();
  }, []);

  /* --- Draw SB square --- */
  useEffect(() => {
    const canvas = sqRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const { width: w, height: h } = canvas;
    // white -> hue horizontal
    const hGrad = ctx.createLinearGradient(0, 0, w, 0);
    hGrad.addColorStop(0, '#fff');
    hGrad.addColorStop(1, `hsl(${hue},100%,50%)`);
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, w, h);
    // transparent -> black vertical
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0, 'transparent');
    vGrad.addColorStop(1, '#000');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);
  }, [hue]);

  const ringHueAt = (e: React.MouseEvent | MouseEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return ((Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI + 360) % 360;
  };

  const sqSatValAt = (e: React.MouseEvent | MouseEvent, canvas: HTMLCanvasElement): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    return [s, v];
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (dragging.current === 'ring') {
        const canvas = wheelRef.current!;
        const h = ringHueAt(e, canvas);
        const newHsv: [number, number, number] = [h, sat, val];
        setHsv(newHsv);
        onChange(hsvToHex(...newHsv));
      } else if (dragging.current === 'sq') {
        const canvas = sqRef.current!;
        const [s, v] = sqSatValAt(e, canvas);
        const newHsv: [number, number, number] = [hue, s, v];
        setHsv(newHsv);
        onChange(hsvToHex(...newHsv));
      }
    };
    const onUp = () => { dragging.current = null; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [hue, sat, val, onChange]);

  // Ring indicator position
  const ringR = 72;
  const rIndX = 80 + ringR * Math.cos(((hue - 90) * Math.PI) / 180);
  const rIndY = 80 + ringR * Math.sin(((hue - 90) * Math.PI) / 180);
  // SB square indicator
  const sqSize = 88;
  const sqIndX = sat * sqSize;
  const sqIndY = (1 - val) * sqSize;

  return (
    <div className="flex flex-col gap-3">
      {/* Wheel + SB */}
      <div className="relative flex items-center justify-center" style={{ width: 160, height: 160, margin: '0 auto' }}>
        {/* Hue ring */}
        <canvas
          ref={wheelRef}
          width={160} height={160}
          className="absolute inset-0 rounded-full cursor-crosshair"
          style={{ borderRadius: '50%' }}
          onMouseDown={e => {
            dragging.current = 'ring';
            const h = ringHueAt(e, wheelRef.current!);
            const newHsv: [number, number, number] = [h, sat, val];
            setHsv(newHsv);
            onChange(hsvToHex(...newHsv));
          }}
        />
        {/* Ring indicator */}
        <div
          className="absolute pointer-events-none rounded-full border-2 border-white shadow"
          style={{ width: 12, height: 12, left: rIndX - 6, top: rIndY - 6, background: `hsl(${hue},100%,50%)` }}
        />
        {/* SB square */}
        <div className="relative rounded overflow-hidden" style={{ width: sqSize, height: sqSize, zIndex: 1 }}>
          <canvas
            ref={sqRef}
            width={sqSize} height={sqSize}
            className="absolute inset-0 cursor-crosshair"
            onMouseDown={e => {
              dragging.current = 'sq';
              const [s, v] = sqSatValAt(e, sqRef.current!);
              const newHsv: [number, number, number] = [hue, s, v];
              setHsv(newHsv);
              onChange(hsvToHex(...newHsv));
            }}
          />
          {/* SB indicator */}
          <div
            className="absolute pointer-events-none rounded-full border-2 border-white shadow"
            style={{ width: 12, height: 12, left: sqIndX - 6, top: sqIndY - 6, background: hsvToHex(hue, sat, val) }}
          />
        </div>
      </div>

      {/* Current color swatch + hex input */}
      <div className="flex items-center gap-2 px-1">
        <div className="w-8 h-8 rounded-lg border border-black/10 shadow-sm flex-shrink-0" style={{ background: value }} />
        <input
          type="text"
          value={value}
          onChange={e => {
            const v = e.target.value;
            if (/^#[0-9a-fA-F]{6}$/.test(v)) {
              onChange(v);
              setHsv(hexToHsv(v));
            }
          }}
          className="flex-1 text-xs rounded-md px-2 py-1 border font-mono"
          style={{ background: '#F5EDE0', borderColor: '#DDD0BC', color: '#5C4433' }}
        />
      </div>

      {/* Presets */}
      <div className="flex gap-1.5 flex-wrap px-1">
        {PRESETS.map(p => (
          <button
            key={p.color}
            title={p.label}
            onClick={() => { onChange(p.color); setHsv(hexToHsv(p.color)); }}
            className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 shadow-sm"
            style={{
              background: p.color,
              borderColor: value === p.color ? '#B08060' : 'transparent',
              boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
            }}
          />
        ))}
      </div>

      {/* Recent colors */}
      {recentColors.length > 0 && (
        <div>
          <div className="text-xs mb-1 px-1" style={{ color: '#9C8070' }}>ใช้ล่าสุด</div>
          <div className="flex gap-1.5 px-1 flex-wrap">
            {recentColors.map((c, i) => (
              <button
                key={i}
                onClick={() => { onChange(c); setHsv(hexToHsv(c)); }}
                className="w-6 h-6 rounded-full border transition-transform hover:scale-110 shadow-sm"
                style={{ background: c, borderColor: value === c ? '#B08060' : '#DDD0BC' }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
