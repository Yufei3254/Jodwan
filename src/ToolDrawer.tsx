import { useState, useRef, useEffect } from 'react';
import { JournalElement, NowPlayingInfo } from './types';
import ColorWheel from './ColorWheel';

const STICKERS = [
  '🌸','🌺','🌼','🌻','🌷','💮','🏵️','🌹',
  '⭐','🌟','✨','💫','🌙','☀️','🌈','⛅',
  '🦋','🐝','🐞','🌿','🍀','🍃','🌾','🍁',
  '🎀','💝','💕','💗','💖','💞','💓','❤️',
  '🧸','🪆','🎨','📖','📝','✏️','☕','🧋',
  '🍰','🍡','🧁','🍓','🍑','🍒','🫧','🪩',
];

const POSTIT_COLORS = [
  '#FFEAA0','#FFD4A0','#FFB3BA','#FFCCE0',
  '#D4F0C0','#C0E8FF','#E0D4FF','#FFE0CC',
  '#FFF0D4','#E8FFD4','#D4E8FF','#F5D4FF',
];

const FONTS = [
  { name: 'Mali',       label: 'Mali',       sample: 'สวัสดี Aa', family: "'Mali', cursive" },
  { name: 'Sriracha',   label: 'Sriracha',   sample: 'สวัสดี Aa', family: "'Sriracha', cursive" },
  { name: 'Charmonman', label: 'Charmonman', sample: 'สวัสดี Aa', family: "'Charmonman', cursive" },
  { name: 'Charm',      label: 'Charm',      sample: 'สวัสดี Aa', family: "'Charm', cursive" },
  { name: 'Itim',       label: 'Itim',       sample: 'สวัสดี Aa', family: "'Itim', cursive" },
  { name: 'Caveat',     label: 'Caveat',     sample: 'Hello Aa',  family: "'Caveat', cursive" },
];

const DAILY_UPLOAD_LIMIT = 10;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function readUploadCount(): number {
  try {
    const raw = localStorage.getItem('jodwan_sticker_uploads');
    if (!raw) return 0;
    const { date, count } = JSON.parse(raw);
    return date === todayKey() ? count : 0;
  } catch { return 0; }
}

function writeUploadCount(count: number) {
  try {
    localStorage.setItem('jodwan_sticker_uploads', JSON.stringify({ date: todayKey(), count }));
  } catch { /* storage unavailable, upload still works, just unlimited for the session */ }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read failed'));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

interface ToolDrawerProps {
  open: boolean;
  onToggle: () => void;
  activeTab: 'stickers' | 'postit' | 'music' | 'background';
  onTabChange: (t: 'stickers' | 'postit' | 'music' | 'background') => void;
  postitColor: string;
  postitFont: string;
  onPostitColorChange: (c: string) => void;
  onPostitFontChange: (f: string) => void;
  nowPlaying: NowPlayingInfo | null;
  hasNowPlayingElement: boolean;
  onAddMusic: (ytId: string, rawInput: string) => void;
  onRemoveMusic: () => void;
  onAddElement: (el: Omit<JournalElement, 'id'>) => void;
  drawMode: boolean;
  onDrawModeChange: (v: boolean) => void;
  // background tab
  pageColor: string;
  recentColors: string[];
  onColorChange: (c: string) => void;
  bgImage?: string;
  onBgImageChange: (v: string | undefined) => void;
}

function extractYtId(url: string): string | null {
  const m = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export default function ToolDrawer({
  open, onToggle, activeTab, onTabChange,
  postitColor, postitFont, onPostitColorChange, onPostitFontChange,
  nowPlaying, hasNowPlayingElement, onAddMusic, onRemoveMusic, onAddElement, drawMode, onDrawModeChange,
  pageColor, recentColors, onColorChange, bgImage, onBgImageChange,
}: ToolDrawerProps) {
  const [ytInput, setYtInput] = useState('');
  const [ytError, setYtError] = useState('');
  const [stampSlots, setStampSlots] = useState<(string | null)[]>([null, null, null]);
  const [uploadCount, setUploadCount] = useState(0);
  const [uploadError, setUploadError] = useState('');

  const stickerFileRef = useRef<HTMLInputElement>(null);
  const stampFileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const pendingStampSlot = useRef<number | null>(null);

  useEffect(() => { setUploadCount(readUploadCount()); }, []);

  const addSticker = (emoji: string) => {
    onAddElement({
      type: 'sticker',
      x: 40 + Math.random() * 200,
      y: 40 + Math.random() * 200,
      width: 56,
      height: 56,
      rotation: (Math.random() - 0.5) * 20,
      content: emoji,
      page: 'right',
    });
  };

  const handleStickerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    if (uploadCount >= DAILY_UPLOAD_LIMIT) {
      setUploadError(`อัปโหลดครบโควต้าวันนี้แล้ว (${DAILY_UPLOAD_LIMIT} รูป/วัน)`);
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      onAddElement({
        type: 'sticker',
        x: 40 + Math.random() * 200,
        y: 40 + Math.random() * 200,
        width: 64,
        height: 64,
        rotation: (Math.random() - 0.5) * 16,
        content: '',
        imageSrc: dataUrl,
        page: 'right',
      });
      const next = uploadCount + 1;
      setUploadCount(next);
      writeUploadCount(next);
    } catch {
      setUploadError('อัปโหลดรูปไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
  };

  const openStampPicker = (i: number) => {
    pendingStampSlot.current = i;
    stampFileRef.current?.click();
  };

  const handleStampUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const i = pendingStampSlot.current;
    if (!file || i === null) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      setStampSlots(prev => prev.map((s, idx) => idx === i ? dataUrl : s));
    } catch { /* ignore */ }
  };

  const removeStamp = (i: number) => {
    setStampSlots(prev => prev.map((s, idx) => idx === i ? null : s));
  };

  const addPostit = () => {
    onAddElement({
      type: 'postit',
      x: 30 + Math.random() * 150,
      y: 30 + Math.random() * 150,
      width: 130,
      height: 90,
      rotation: (Math.random() - 0.5) * 12,
      content: '',
      font: postitFont,
      bgColor: postitColor,
      page: 'right',
    });
  };

  const handleAddMusic = () => {
    setYtError('');
    const id = extractYtId(ytInput);
    if (!id) { setYtError('ไม่พบลิงก์ YouTube ที่ถูกต้อง'); return; }
    onAddMusic(id, ytInput);
    setYtInput('');
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const result = ev.target?.result;
      if (typeof result === 'string') onBgImageChange(result);
    };
    reader.readAsDataURL(file);
  };

  const TABS: Array<{ key: 'stickers' | 'postit' | 'music' | 'background'; icon: string; label: string }> = [
    { key: 'stickers',   icon: '🌸', label: 'สติ๊กเกอร์' },
    { key: 'postit',     icon: '📝', label: 'โน้ต' },
    { key: 'music',      icon: '🎵', label: 'เพลง' },
    { key: 'background', icon: '🖼', label: 'พื้นหลัง' },
  ];

  return (
    <div style={{ background: '#F5EDE0', borderTop: '1px solid #E4D4C0' }}>
      {/* Toggle bar + tabs */}
      <div className="flex items-center flex-wrap" style={{ borderBottom: open ? '1px solid #E4D4C0' : 'none' }}>
        {TABS.map(t => (
          <button
            key={t.key}
            onClick={() => { onTabChange(t.key); if (!open) onToggle(); }}
            className="flex items-center gap-1.5 px-5 py-2.5 text-sm transition-all relative"
            style={{
              color: activeTab === t.key && open ? '#7A4A28' : '#9C8070',
              fontWeight: activeTab === t.key && open ? 600 : 400,
            }}
          >
            <span>{t.icon}</span>
            <span>{t.label}</span>
            {activeTab === t.key && open && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ background: '#C9855A' }} />
            )}
          </button>
        ))}

        <div className="flex-1" />

        {/* Draw mode toggle */}
        <button
          onClick={() => onDrawModeChange(!drawMode)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-full mx-2 my-1 text-sm transition-all"
          style={{
            background: drawMode ? '#7A4A28' : 'transparent',
            color: drawMode ? '#FFF8F0' : '#9C8070',
          }}
        >
          <span>✏️</span>
          <span>วาด</span>
        </button>

        {/* Collapse toggle */}
        <button
          onClick={onToggle}
          className="px-4 py-2.5 text-sm hover:opacity-70 transition-opacity"
          style={{ color: '#9C8070' }}
        >
          {open ? '▼' : '▲'}
        </button>
      </div>

      {/* Drawer content */}
      {open && (
        <div className="p-4 anim-slide-up">
          {activeTab === 'stickers' && (
            <div className="flex flex-col gap-4">
              {/* Sticker grid */}
              <div>
                <div className="text-xs font-medium mb-2" style={{ color: '#9C8070' }}>กดเพื่อเพิ่มสติ๊กเกอร์</div>
                <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))' }}>
                  {STICKERS.map(s => (
                    <button
                      key={s}
                      onClick={() => addSticker(s)}
                      className="flex items-center justify-center rounded-xl text-2xl hover:scale-110 active:scale-95 transition-transform"
                      style={{ aspectRatio: '1', background: '#EDE0CC' }}
                    >
                      {s}
                    </button>
                  ))}
                  {/* Upload sticker */}
                  <button
                    onClick={() => stickerFileRef.current?.click()}
                    className="flex flex-col items-center justify-center rounded-xl gap-0.5 hover:opacity-70 transition-opacity"
                    style={{ aspectRatio: '1', background: '#E4D4C0', color: '#9C8070', fontSize: 10 }}
                  >
                    <span className="text-lg">+</span>
                    <span>อัปโหลด</span>
                  </button>
                  <input ref={stickerFileRef} type="file" accept="image/*" className="hidden" onChange={handleStickerUpload} />
                </div>
                <div className="text-xs mt-1.5" style={{ color: uploadError ? '#C05050' : '#B0A090' }}>
                  {uploadError || `อัปโหลดวันนี้ ${uploadCount}/${DAILY_UPLOAD_LIMIT} รูป`}
                </div>
              </div>

              {/* Stamp zone */}
              <div>
                <div className="text-xs font-medium mb-2" style={{ color: '#9C8070' }}>แสตมป์ (สูงสุด 3 ดวง)</div>
                <div className="flex gap-2">
                  {stampSlots.map((slot, i) => (
                    <div
                      key={i}
                      className="relative group flex items-center justify-center rounded-xl border-2 border-dashed overflow-hidden"
                      style={{ width: 60, height: 60, borderColor: '#D4C0A8', background: slot ? '#EDE0CC' : 'transparent' }}
                    >
                      {slot ? (
                        <>
                          <img src={slot} alt={`stamp-${i}`} className="w-full h-full object-cover" />
                          {/* Edit / remove overlay */}
                          <div className="absolute inset-0 flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                            style={{ background: 'rgba(0,0,0,0.4)' }}>
                            <button
                              onClick={() => openStampPicker(i)}
                              className="w-6 h-6 rounded-full flex items-center justify-center text-xs"
                              style={{ background: 'rgba(255,255,255,0.9)', color: '#5C4433' }}
                              title="แก้ไขแสตมป์"
                            >✎</button>
                            <button
                              onClick={() => removeStamp(i)}
                              className="w-6 h-6 rounded-full flex items-center justify-center text-xs text-white"
                              style={{ background: '#D94040' }}
                              title="ลบแสตมป์"
                            >🗑</button>
                          </div>
                        </>
                      ) : (
                        <button
                          className="w-full h-full flex items-center justify-center hover:opacity-70 transition-opacity"
                          onClick={() => openStampPicker(i)}
                          title="เพิ่มแสตมป์"
                        >
                          <span style={{ color: '#C4B09A', fontSize: 20 }}>+</span>
                        </button>
                      )}
                    </div>
                  ))}
                  <input ref={stampFileRef} type="file" accept="image/*" className="hidden" onChange={handleStampUpload} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'postit' && (
            <div className="flex gap-6 flex-wrap">
              {/* Color picker */}
              <div>
                <div className="text-xs font-medium mb-2" style={{ color: '#9C8070' }}>สีโน้ต</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {POSTIT_COLORS.map(c => (
                    <button
                      key={c}
                      onClick={() => onPostitColorChange(c)}
                      className="w-9 h-9 rounded-lg border-2 hover:scale-110 transition-transform shadow-sm"
                      style={{ background: c, borderColor: postitColor === c ? '#7A4A28' : 'transparent' }}
                    />
                  ))}
                </div>
              </div>

              {/* Font picker */}
              <div className="flex-1" style={{ minWidth: 180 }}>
                <div className="text-xs font-medium mb-2" style={{ color: '#9C8070' }}>ฟอนต์</div>
                <div className="flex flex-col gap-1.5">
                  {FONTS.map(f => (
                    <button
                      key={f.name}
                      onClick={() => onPostitFontChange(f.name)}
                      className="flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-all"
                      style={{
                        background: postitFont === f.name ? '#E8D4BC' : '#EDE0CC',
                        border: postitFont === f.name ? '1.5px solid #C9A47A' : '1.5px solid transparent',
                      }}
                    >
                      <span className="text-xs w-16 font-medium" style={{ color: '#8A7060' }}>{f.label}</span>
                      <span style={{ fontFamily: f.family, fontSize: 16, color: '#4A3020' }}>{f.sample}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview + Add button */}
              <div className="flex flex-col items-center gap-3">
                <div className="text-xs font-medium" style={{ color: '#9C8070' }}>ตัวอย่าง</div>
                <div
                  className="rounded-lg shadow p-3 relative"
                  style={{ width: 120, minHeight: 90, background: postitColor }}
                >
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-3 rounded opacity-40" style={{ background: 'rgba(180,160,120,0.8)' }} />
                  <div style={{ fontFamily: FONTS.find(f => f.name === postitFont)?.family, fontSize: 13, color: '#3A2E1E', lineHeight: 1.5 }}>
                    เขียนบางอย่าง...
                  </div>
                </div>
                <button
                  onClick={addPostit}
                  className="px-5 py-2 rounded-full text-sm font-medium transition-all hover:opacity-80 active:scale-95"
                  style={{ background: '#7A4A28', color: '#FFF8F0' }}
                >
                  + เพิ่มโน้ต
                </button>
              </div>
            </div>
          )}

          {activeTab === 'music' && (
            <div className="flex flex-col gap-4 max-w-lg">
              <div>
                <div className="text-xs font-medium mb-2" style={{ color: '#9C8070' }}>ลิงก์ YouTube</div>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://youtube.com/watch?v=..."
                    value={ytInput}
                    onChange={e => setYtInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddMusic()}
                    className="flex-1 px-3 py-2 rounded-xl text-sm outline-none"
                    style={{ background: '#EDE0CC', color: '#4A3020', border: '1.5px solid #D4C0A8' }}
                  />
                  <button
                    onClick={handleAddMusic}
                    className="px-4 py-2 rounded-xl text-sm font-medium transition-all hover:opacity-80"
                    style={{ background: '#7A4A28', color: '#FFF8F0' }}
                  >
                    {hasNowPlayingElement ? 'เปลี่ยนเพลง' : 'เพิ่ม'}
                  </button>
                </div>
                {ytError && <div className="mt-1 text-xs" style={{ color: '#C05050' }}>{ytError}</div>}
                <div className="mt-1 text-xs" style={{ color: '#B0A090' }}>
                  {hasNowPlayingElement
                    ? 'หน้านี้มีการ์ดเพลงอยู่แล้ว — เพิ่มลิงก์ใหม่จะเปลี่ยนเพลงในการ์ดเดิม ไม่สร้างการ์ดซ้ำ'
                    : 'ระบบจะดึงรูปปกจาก YouTube โดยอัตโนมัติ'}
                </div>
              </div>

              {nowPlaying && hasNowPlayingElement && (
                <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: '#EDE0CC' }}>
                  <img
                    src={`https://img.youtube.com/vi/${nowPlaying.ytId}/default.jpg`}
                    className="w-12 h-9 object-cover rounded-lg"
                    alt="thumb"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate" style={{ color: '#4A3020' }}>{nowPlaying.title}</div>
                    <div className="text-xs" style={{ color: '#9C8070' }}>กำลังเล่น</div>
                  </div>
                  <button
                    onClick={onRemoveMusic}
                    className="text-xs px-2 py-1 rounded-lg hover:opacity-70"
                    style={{ background: '#D4C0A8', color: '#6B5540' }}
                  >
                    ลบ
                  </button>
                </div>
              )}

              <div className="text-xs" style={{ color: '#B0A090' }}>
                🎵 บัตรเพลงจะปรากฏบนหน้าสมุด ลากเพื่อจัดตำแหน่ง
              </div>
            </div>
          )}

          {activeTab === 'background' && (
            <div className="flex flex-col gap-4 max-w-xs">
              <div>
                <div className="text-xs font-medium mb-2" style={{ color: '#9C8070' }}>รูปพื้นหลัง</div>
                {bgImage ? (
                  <div className="relative rounded-xl overflow-hidden" style={{ height: 72 }}>
                    <img src={bgImage} alt="background" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.35)' }}>
                      <button
                        onClick={() => onBgImageChange(undefined)}
                        className="px-2 py-0.5 rounded-full text-white text-xs hover:opacity-80 transition-opacity"
                        style={{ background: 'rgba(200,60,60,0.8)' }}
                      >
                        ✕ ลบพื้นหลัง
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => bgFileRef.current?.click()}
                    className="w-full py-3 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 text-sm hover:opacity-70 transition-opacity"
                    style={{ borderColor: '#D4C0A8', color: '#9C8070' }}
                  >
                    <span>🖼</span>
                    <span>อัปโหลดพื้นหลัง</span>
                  </button>
                )}
                <input ref={bgFileRef} type="file" accept="image/*" className="hidden" onChange={handleBgUpload} />
              </div>

              <div>
                <div className="text-xs mb-2" style={{ color: '#9C8070' }}>
                  {bgImage ? 'โทนสีทับพื้นหลัง' : 'สีพื้นหน้า'}
                </div>
                <ColorWheel value={pageColor} onChange={onColorChange} recentColors={recentColors} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
