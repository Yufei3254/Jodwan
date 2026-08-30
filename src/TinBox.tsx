import { useRef, useState, useEffect, useCallback } from 'react';
import { TinSticker, PageStyle, TinAsset } from './types';

interface TinBoxProps {
  tinColor: string;
  onTinColorChange: (c: string) => void;
  tinStickers: TinSticker[];
  onTinStickerUpdate: (stickers: TinSticker[]) => void;
  pageStyle: PageStyle;
  onPageStyleChange: (s: PageStyle) => void;
  postitColor: string;
  postitFont: string;
  onPostitColorChange: (c: string) => void;
  onPostitFontChange: (f: string) => void;
  hasNowPlayingOnPage: boolean;
  nowPlayingTitle?: string;
  onAddMusic: (ytId: string, rawInput: string) => void;
  onRemoveMusic: () => void;
  // Placing an asset directly (click, no drag) onto the current page's center
  onPlaceAsset: (asset: TinAsset, extra?: { bgColor?: string; font?: string }) => void;
  // Dragging an asset out and releasing it at a screen point — App hit-tests
  // against the visible page and places it there if the drop landed on paper
  onDropAssetAt: (asset: TinAsset, clientX: number, clientY: number, extra?: { bgColor?: string; font?: string }) => void;
}

const TIN_COLORS: { label: string; value: string; shine: string }[] = [
  { label: 'สีเขียว',   value: '#6B9E8C', shine: '#94C4B4' },
  { label: 'สีชมพู',    value: '#C47A95', shine: '#E4A4B8' },
  { label: 'สีน้ำเงิน', value: '#7A94C8', shine: '#A4B8E8' },
  { label: 'สีทอง',     value: '#B8994A', shine: '#D8C070' },
  { label: 'สีม่วง',    value: '#9A7ABE', shine: '#BCA4DC' },
  { label: 'สีส้ม',     value: '#C87A50', shine: '#E8A070' },
];

const PAGE_STYLES: { style: PageStyle; icon: string; label: string }[] = [
  { style: 'lined',      icon: '≡', label: 'บรรทัด' },
  { style: 'dotted',     icon: '∷', label: 'จุด' },
  { style: 'grid',       icon: '⊞', label: 'ตาราง' },
  { style: 'blank',      icon: '□', label: 'ว่าง' },
  { style: 'kraft',      icon: '╱', label: 'คราฟต์' },
  { style: 'watercolor', icon: '◍', label: 'น้ำสี' },
];

const POSTIT_COLORS = ['#FFEAA0','#FFD4A0','#FFB3BA','#FFCCE0','#D4F0C0','#C0E8FF','#E0D4FF','#FFE0CC'];
const FONTS = [
  { name: 'Mali', family: "'Mali', cursive" }, { name: 'Sriracha', family: "'Sriracha', cursive" },
  { name: 'Charmonman', family: "'Charmonman', cursive" }, { name: 'Charm', family: "'Charm', cursive" },
  { name: 'Itim', family: "'Itim', cursive" }, { name: 'Caveat', family: "'Caveat', cursive" },
];

const STICKER_EMOJIS = [
  '🌸','🌺','🌼','🌻','⭐','🌟','✨','🌙','🦋','🐝','🐞','🌿',
  '🎀','💕','💗','❤️','🧸','☕','🧋','🍰','🍓','🫧','🪩','🔖',
];

const DAILY_UPLOAD_LIMIT = 10;
function todayKey() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`; }
function readUploadCount(): number {
  try { const raw = localStorage.getItem('jodwan_sticker_uploads'); if (!raw) return 0;
    const { date, count } = JSON.parse(raw); return date === todayKey() ? count : 0; } catch { return 0; }
}
function writeUploadCount(n: number) {
  try { localStorage.setItem('jodwan_sticker_uploads', JSON.stringify({ date: todayKey(), count: n })); } catch { /* ok */ }
}
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => typeof r.result === 'string' ? res(r.result) : rej(new Error('read failed'));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });
}
function extractYtId(url: string): string | null {
  const m = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}
function adjustColor(hex: string, amount: number): string {
  try {
    const r = Math.max(0, Math.min(255, parseInt(hex.slice(1, 3), 16) + amount));
    const g = Math.max(0, Math.min(255, parseInt(hex.slice(3, 5), 16) + amount));
    const b = Math.max(0, Math.min(255, parseInt(hex.slice(5, 7), 16) + amount));
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch { return hex; }
}

interface DragTin { id: string; startX: number; startY: number; origX: number; origY: number; }
interface DragAsset { asset: TinAsset; startX: number; startY: number; lastX: number; moved: boolean; extra?: { bgColor?: string; font?: string } }

type Tab = 'stickers' | 'notes' | 'music' | 'decorate';

export default function TinBox({
  tinColor, onTinColorChange, tinStickers, onTinStickerUpdate,
  pageStyle, onPageStyleChange,
  postitColor, postitFont, onPostitColorChange, onPostitFontChange,
  hasNowPlayingOnPage, nowPlayingTitle, onAddMusic, onRemoveMusic,
  onPlaceAsset, onDropAssetAt,
}: TinBoxProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const dragTinRef = useRef<DragTin | null>(null);
  const dragAssetRef = useRef<DragAsset | null>(null);

  const [selectedTin, setSelectedTin] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [lidAngle, setLidAngle] = useState(0);
  const [tab, setTab] = useState<Tab>('stickers');
  const [dragPreview, setDragPreview] = useState<{ x: number; y: number; label: string; wobble: number } | null>(null);

  const [ytInput, setYtInput] = useState('');
  const [ytError, setYtError] = useState('');
  const [stampSlots, setStampSlots] = useState<(string | null)[]>([null, null, null]);
  const [uploadCount, setUploadCount] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const stickerFileRef = useRef<HTMLInputElement>(null);
  const stampFileRef = useRef<HTMLInputElement>(null);
  const pendingStampSlot = useRef<number | null>(null);

  const shade = TIN_COLORS.find(c => c.value === tinColor) ?? TIN_COLORS[0];

  useEffect(() => { setUploadCount(readUploadCount()); }, []);

  // Lid animation — short, soft spring (~250ms feel), not a big bounce
  useEffect(() => {
    const target = isOpen ? 1 : 0;
    let raf: number;
    const step = () => {
      setLidAngle(cur => {
        const next = cur + (target - cur) * 0.22;
        if (Math.abs(next - target) > 0.004) raf = requestAnimationFrame(step);
        return next;
      });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  // Decorate: dragging stickers already placed on the tin lid/body
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragTinRef.current;
      if (!d || !surfaceRef.current) return;
      const rect = surfaceRef.current.getBoundingClientRect();
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top) / rect.height) * 100;
      onTinStickerUpdate(tinStickers.map(s => s.id === d.id ? { ...s, x: Math.max(0, Math.min(90, xPct)), y: Math.max(0, Math.min(90, yPct)) } : s));
    };
    const onUp = () => { dragTinRef.current = null; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [tinStickers, onTinStickerUpdate]);

  // Dragging an asset OUT of the tin tray onto the page
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragAssetRef.current;
      if (!d) return;
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6) d.moved = true;
      if (d.moved) {
        const vx = e.clientX - d.lastX;
        d.lastX = e.clientX;
        const wobble = Math.max(-18, Math.min(18, vx * 1.4));
        setDragPreview({ x: e.clientX, y: e.clientY, label: d.asset.emoji || d.asset.label, wobble });
      }
    };
    const onUp = (e: PointerEvent) => {
      const d = dragAssetRef.current;
      if (d) {
        if (d.moved) onDropAssetAt(d.asset, e.clientX, e.clientY, d.extra);
        else onPlaceAsset(d.asset, d.extra);
      }
      dragAssetRef.current = null;
      setDragPreview(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [onDropAssetAt, onPlaceAsset]);

  const startAssetDrag = (e: React.PointerEvent, asset: TinAsset, extra?: { bgColor?: string; font?: string }) => {
    e.stopPropagation();
    dragAssetRef.current = { asset, startX: e.clientX, startY: e.clientY, lastX: e.clientX, moved: false, extra };
  };

  const addStickerToTin = useCallback((emoji: string) => {
    const id = Math.random().toString(36).slice(2, 9);
    onTinStickerUpdate([...tinStickers, { id, emoji, x: 15 + Math.random() * 65, y: 15 + Math.random() * 65, rotation: (Math.random() - 0.5) * 30, scale: 0.9 + Math.random() * 0.4 }]);
  }, [tinStickers, onTinStickerUpdate]);

  const removeTinSticker = useCallback((id: string) => {
    onTinStickerUpdate(tinStickers.filter(s => s.id !== id));
    setSelectedTin(null);
  }, [tinStickers, onTinStickerUpdate]);

  const handleStickerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setUploadError('');
    if (uploadCount >= DAILY_UPLOAD_LIMIT) { setUploadError(`ครบโควต้าวันนี้แล้ว (${DAILY_UPLOAD_LIMIT} รูป/วัน)`); return; }
    try {
      const dataUrl = await fileToDataUrl(file);
      onPlaceAsset({ id: `up-${Date.now()}`, type: 'sticker', imageSrc: dataUrl, label: 'อัปโหลด' });
      const next = uploadCount + 1; setUploadCount(next); writeUploadCount(next);
    } catch { setUploadError('อัปโหลดไม่สำเร็จ ลองใหม่'); }
  };

  const openStampPicker = (i: number) => { pendingStampSlot.current = i; stampFileRef.current?.click(); };
  const handleStampUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    const i = pendingStampSlot.current;
    if (!file || i === null) return;
    try { const dataUrl = await fileToDataUrl(file); setStampSlots(prev => prev.map((s, idx) => idx === i ? dataUrl : s)); } catch { /* ok */ }
  };
  const removeStamp = (i: number) => setStampSlots(prev => prev.map((s, idx) => idx === i ? null : s));

  const handleAddMusic = () => {
    setYtError('');
    const id = extractYtId(ytInput);
    if (!id) { setYtError('ไม่พบลิงก์ YouTube ที่ถูกต้อง'); return; }
    onAddMusic(id, ytInput);
    setYtInput('');
  };

  const TABS: Array<{ key: Tab; icon: string; label: string }> = [
    { key: 'stickers', icon: '🌸', label: 'สติ๊กเกอร์' },
    { key: 'notes',    icon: '📝', label: 'โน้ต' },
    { key: 'music',    icon: '🎵', label: 'เพลง' },
    { key: 'decorate', icon: '🎨', label: 'ตกแต่งกล่อง' },
  ];

  return (
    <div className="flex flex-col items-center select-none" style={{ width: 190 }}>
      {/* The tin box itself — click anywhere on it to toggle. No separate button. */}
      <div
        onClick={() => setIsOpen(v => !v)}
        className="flex flex-col items-center w-full"
        style={{ cursor: 'pointer' }}
        title={isOpen ? 'ปิดกล่อง' : 'เปิดกล่อง'}
      >
        <div
          className="relative w-full rounded-t-xl overflow-hidden"
          style={{
            height: 26,
            background: `linear-gradient(to bottom, ${shade.shine}, ${tinColor})`,
            transform: `perspective(220px) rotateX(${lidAngle * -42}deg)`,
            transformOrigin: 'bottom center',
            transition: 'none',
            boxShadow: '0 -2px 8px rgba(0,0,0,0.4)',
          }}
        >
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(255,255,255,0.25) 0%, transparent 60%)' }} />
          <div className="absolute left-1/2 -translate-x-1/2 bottom-1 w-6 h-2 rounded-full" style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.15)' }} />
        </div>

        <div
          ref={surfaceRef}
          className="relative w-full overflow-hidden"
          style={{
            height: 118,
            background: `linear-gradient(160deg, ${tinColor} 0%, ${shade.shine} 35%, ${tinColor} 70%, ${adjustColor(tinColor, -30)} 100%)`,
            boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.5)',
          }}
          onClick={e => { if (selectedTin) { e.stopPropagation(); setSelectedTin(null); } }}
        >
          <div className="absolute inset-0 pointer-events-none" style={{ background: 'repeating-linear-gradient(90deg, transparent, transparent 20px, rgba(255,255,255,0.03) 20px, rgba(255,255,255,0.03) 21px)' }} />
          <div className="absolute bottom-3 left-0 right-0 text-center pointer-events-none"
            style={{ fontFamily: "'Charmonman', cursive", fontSize: 12, fontWeight: 700, color: adjustColor(tinColor, -60), textShadow: `1px 1px 0 ${adjustColor(tinColor, 20)}`, opacity: 0.7 }}>
            จดหวาน
          </div>
          {tinStickers.map(s => (
            <div key={s.id} className="absolute"
              style={{ left: `${s.x}%`, top: `${s.y}%`, fontSize: 18 * s.scale, transform: `rotate(${s.rotation}deg)`, cursor: 'grab', zIndex: selectedTin === s.id ? 5 : 1, filter: selectedTin === s.id ? 'drop-shadow(0 3px 8px rgba(0,0,0,0.5))' : 'none' }}
              onMouseDown={e => { e.stopPropagation(); setSelectedTin(s.id); dragTinRef.current = { id: s.id, startX: e.clientX, startY: e.clientY, origX: s.x, origY: s.y }; }}
              onDoubleClick={e => { e.stopPropagation(); removeTinSticker(s.id); }}
            >
              {s.emoji}
              {selectedTin === s.id && (
                <button className="absolute flex items-center justify-center rounded-full text-white"
                  style={{ top: -8, right: -8, width: 13, height: 13, background: '#D94040', fontSize: 8, zIndex: 10 }}
                  onMouseDown={e => { e.stopPropagation(); removeTinSticker(s.id); }}>×</button>
              )}
            </div>
          ))}
        </div>

        <div className="w-full rounded-b-lg" style={{ height: 9, background: adjustColor(tinColor, -50), boxShadow: '0 4px 12px rgba(0,0,0,0.5)' }} />
      </div>

      {/* Tray — appears while open. Clicks inside never bubble up to the toggle. */}
      {(isOpen || lidAngle > 0.02) && (
        <div
          onClick={e => e.stopPropagation()}
          className="w-full rounded-xl overflow-hidden mt-2 relative"
          style={{
            background: '#241A10',
            boxShadow: '0 12px 30px rgba(0,0,0,0.5), inset 0 14px 22px -10px rgba(0,0,0,0.65)',
            opacity: lidAngle,
            transform: `translateY(${(1 - lidAngle) * -8}px) scale(${0.96 + lidAngle * 0.04})`,
            maxHeight: 340,
            overflowY: 'auto',
          }}
        >
          {/* Underside-of-lid shadow strip — reinforces that you're looking down into an open box */}
          <div className="absolute top-0 left-0 right-0 pointer-events-none" style={{ height: 16, background: 'linear-gradient(to bottom, rgba(0,0,0,0.5), transparent)', zIndex: 5 }} />

          <div className="flex" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            {TABS.map(t => (
              <button key={t.key} onClick={() => setTab(t.key)}
                className="flex-1 py-2 flex flex-col items-center gap-0.5"
                style={{ background: tab === t.key ? 'rgba(201,133,90,0.25)' : 'transparent', color: tab === t.key ? '#F5E6C8' : 'rgba(255,255,255,0.35)' }}>
                <span style={{ fontSize: 14 }}>{t.icon}</span>
                <span style={{ fontSize: 8 }}>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="p-3">
            {tab === 'stickers' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-4 gap-1.5">
                  {STICKER_EMOJIS.map(s => (
                    <div key={s}
                      onPointerDown={e => startAssetDrag(e, { id: `emoji-${s}`, type: 'sticker', emoji: s, label: s })}
                      className="flex items-center justify-center rounded-lg text-xl cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
                      style={{ aspectRatio: '1', background: 'rgba(255,255,255,0.07)' }}
                    >{s}</div>
                  ))}
                  <button onClick={() => stickerFileRef.current?.click()}
                    className="flex flex-col items-center justify-center rounded-lg gap-0.5"
                    style={{ aspectRatio: '1', background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.4)', fontSize: 9 }}>
                    <span style={{ fontSize: 14 }}>+</span><span>อัปโหลด</span>
                  </button>
                  <input ref={stickerFileRef} type="file" accept="image/*" className="hidden" onChange={handleStickerUpload} />
                </div>
                <div style={{ fontSize: 9, color: uploadError ? '#E88' : 'rgba(255,255,255,0.3)' }}>
                  {uploadError || `อัปโหลดวันนี้ ${uploadCount}/${DAILY_UPLOAD_LIMIT}`}
                </div>

                <div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.35)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>แสตมป์</div>
                  <div className="flex gap-1.5">
                    {stampSlots.map((slot, i) => (
                      <div key={i} className="relative group flex items-center justify-center rounded-lg border overflow-hidden"
                        style={{ width: 44, height: 44, borderColor: 'rgba(255,255,255,0.15)', borderStyle: 'dashed', background: slot ? 'rgba(255,255,255,0.08)' : 'transparent' }}>
                        {slot ? (
                          <>
                            <img src={slot} alt="" className="w-full h-full object-cover" draggable={false}
                              onPointerDown={e => startAssetDrag(e, { id: `stamp-${i}`, type: 'sticker', imageSrc: slot, label: 'แสตมป์' })} />
                            <div className="absolute inset-0 flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100" style={{ background: 'rgba(0,0,0,0.45)' }}>
                              <button onClick={() => openStampPicker(i)} className="w-5 h-5 rounded-full flex items-center justify-center text-xs" style={{ background: 'rgba(255,255,255,0.9)' }}>✎</button>
                              <button onClick={() => removeStamp(i)} className="w-5 h-5 rounded-full flex items-center justify-center text-xs text-white" style={{ background: '#D94040' }}>🗑</button>
                            </div>
                          </>
                        ) : (
                          <button className="w-full h-full flex items-center justify-center" onClick={() => openStampPicker(i)}>
                            <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 16 }}>+</span>
                          </button>
                        )}
                      </div>
                    ))}
                    <input ref={stampFileRef} type="file" accept="image/*" className="hidden" onChange={handleStampUpload} />
                  </div>
                </div>
                <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)' }}>คลิกเพื่อวางตรงกลางหน้า หรือลากออกไปวางตำแหน่งที่ต้องการ</div>
              </div>
            )}

            {tab === 'notes' && (
              <div className="flex flex-col gap-3">
                <div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.35)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>สีโน้ต</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {POSTIT_COLORS.map(c => (
                      <button key={c} onClick={() => onPostitColorChange(c)}
                        className="w-full aspect-square rounded-md border-2"
                        style={{ background: c, borderColor: postitColor === c ? '#F5E6C8' : 'transparent' }} />
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.35)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>ฟอนต์</div>
                  <div className="flex flex-col gap-1">
                    {FONTS.map(f => (
                      <button key={f.name} onClick={() => onPostitFontChange(f.name)}
                        className="px-2 py-1.5 rounded-md text-left"
                        style={{ background: postitFont === f.name ? 'rgba(201,133,90,0.3)' : 'rgba(255,255,255,0.05)', fontFamily: f.family, color: '#F0E4D4', fontSize: 13 }}>
                        สวัสดี Aa
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  onPointerDown={e => startAssetDrag(e, { id: 'note-blank', type: 'postit', label: 'โน้ต' }, { bgColor: postitColor, font: postitFont })}
                  className="rounded-lg p-2 cursor-grab active:cursor-grabbing flex items-center justify-center"
                  style={{ background: postitColor, minHeight: 50, fontFamily: FONTS.find(f => f.name === postitFont)?.family, color: '#3A2E1E', fontSize: 11 }}
                >เขียนบางอย่าง...</div>
                <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)' }}>คลิกหรือลากโน้ตด้านบนไปวางบนหน้า</div>
              </div>
            )}

            {tab === 'music' && (
              <div className="flex flex-col gap-2.5">
                <input type="url" placeholder="ลิงก์ YouTube..." value={ytInput}
                  onChange={e => setYtInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddMusic()}
                  className="px-2.5 py-2 rounded-lg text-xs outline-none"
                  style={{ background: 'rgba(255,255,255,0.08)', color: '#F0E4D4', border: '1px solid rgba(255,255,255,0.12)' }} />
                <button onClick={handleAddMusic} className="py-1.5 rounded-lg text-xs font-medium" style={{ background: '#C9855A', color: '#2A1B0E' }}>
                  {hasNowPlayingOnPage ? 'เปลี่ยนเพลงในการ์ดนี้' : 'เพิ่มการ์ดเพลง'}
                </button>
                {ytError && <div style={{ fontSize: 9, color: '#E88' }}>{ytError}</div>}
                {hasNowPlayingOnPage && (
                  <div className="flex items-center justify-between px-2 py-1.5 rounded-lg" style={{ background: 'rgba(255,255,255,0.06)' }}>
                    <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)' }} className="truncate">{nowPlayingTitle || 'กำลังเล่น'}</span>
                    <button onClick={onRemoveMusic} style={{ fontSize: 9, color: '#E88' }}>ลบ</button>
                  </div>
                )}
                <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)' }}>หน้านี้มีการ์ดเพลงได้ 1 การ์ด</div>
              </div>
            )}

            {tab === 'decorate' && (
              <div className="flex flex-col gap-3">
                <div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.35)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>สีกล่อง</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {TIN_COLORS.map(c => (
                      <button key={c.value} title={c.label} onClick={() => onTinColorChange(c.value)}
                        className="rounded-lg h-6"
                        style={{ background: `linear-gradient(135deg, ${c.shine}, ${c.value})`, border: tinColor === c.value ? '2px solid rgba(255,255,255,0.7)' : '1.5px solid rgba(255,255,255,0.1)' }} />
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.35)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>สติ๊กเกอร์บนกล่อง</div>
                  <div className="grid grid-cols-6 gap-1">
                    {STICKER_EMOJIS.slice(0, 12).map(s => (
                      <button key={s} onClick={() => addStickerToTin(s)} className="flex items-center justify-center rounded-md text-sm hover:scale-110 transition-transform"
                        style={{ aspectRatio: '1', background: 'rgba(255,255,255,0.07)' }}>{s}</button>
                    ))}
                  </div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.2)', marginTop: 4 }}>ดับเบิลคลิกเพื่อลบสติ๊กเกอร์บนกล่อง</div>
                </div>
                <div>
                  <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.35)', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>รูปแบบหน้ากระดาษ</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {PAGE_STYLES.map(p => (
                      <button key={p.style} onClick={() => onPageStyleChange(p.style)}
                        className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-left"
                        style={{ background: pageStyle === p.style ? 'rgba(201,133,90,0.3)' : 'rgba(255,255,255,0.05)' }}>
                        <span style={{ fontSize: 13, color: pageStyle === p.style ? '#F5D57C' : 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>{p.icon}</span>
                        <span style={{ fontSize: 10, color: pageStyle === p.style ? '#F5E6C8' : 'rgba(255,255,255,0.45)' }}>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating drag preview — a slight wobble while it follows the cursor, like it's actually being carried */}
      {dragPreview && (
        <div className="fixed pointer-events-none z-50 flex items-center justify-center"
          style={{
            left: dragPreview.x - 24, top: dragPreview.y - 24, width: 48, height: 48, fontSize: 28,
            filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.45))',
            transform: `scale(1.15) rotate(${dragPreview.wobble}deg)`,
            transition: 'transform 0.08s ease-out',
          }}>
          {dragPreview.label.length <= 2 ? dragPreview.label : '📌'}
        </div>
      )}
    </div>
  );
}
