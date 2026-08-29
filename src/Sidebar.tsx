import { useRef } from 'react';
import CalendarWidget from './CalendarWidget';
import ColorWheel from './ColorWheel';

interface SidebarProps {
  pageColor: string;
  backgroundColor: string;
  recentColors: string[];
  onColorChange: (c: string) => void;
  selectedDate: Date;
  onDateChange: (d: Date) => void;
  journalDates?: string[];
  bgImage?: string;
  onBgImageChange: (dataUrl: string | undefined) => void;
}

const DEMO_DATES = ['2026-08-10', '2026-08-15', '2026-08-22', '2026-08-27', '2026-08-28'];

export default function Sidebar({
  pageColor, backgroundColor, recentColors, onColorChange,
  selectedDate, onDateChange, journalDates = DEMO_DATES,
  bgImage, onBgImageChange,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const result = ev.target?.result;
      if (typeof result === 'string') onBgImageChange(result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className="flex flex-col h-full w-52 flex-shrink-0 overflow-y-auto hide-scrollbar py-5 px-4 gap-5"
      style={{ background: '#F5EDE0', borderRight: '1px solid #E4D4C0' }}
    >
      {/* Logo */}
      <div className="flex flex-col items-center gap-0.5 pb-2" style={{ borderBottom: '1px solid #E4D4C0' }}>
        <span className="text-2xl font-bold" style={{ fontFamily: "'Charmonman', cursive", color: '#5C3D2E' }}>
          จดหวาน
        </span>
        <span className="text-xs" style={{ color: '#9C8070', fontFamily: "'Caveat', cursive" }}>
          Jod Wan ✦ my journal
        </span>
      </div>

      {/* Calendar */}
      <section>
        <div className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: '#9C8070' }}>
          ปฏิทิน
        </div>
        <CalendarWidget
          selectedDate={selectedDate}
          onDateChange={onDateChange}
          accentColor="#C9855A"
          journalDates={journalDates}
        />
      </section>

      {/* Page background */}
      <section>
        <div className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: '#9C8070' }}>
          พื้นหลัง
        </div>

        {/* Background image upload */}
        <div className="mb-3">
          {bgImage ? (
            <div className="relative rounded-xl overflow-hidden" style={{ height: 64 }}>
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
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 rounded-xl border-2 border-dashed flex items-center justify-center gap-2 text-sm hover:opacity-70 transition-opacity"
              style={{ borderColor: '#D4C0A8', color: '#9C8070' }}
            >
              <span>🖼</span>
              <span>อัปโหลดพื้นหลัง</span>
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {/* Color wheel — only when no bg image */}
        {!bgImage && (
          <ColorWheel value={backgroundColor} onChange={onColorChange} recentColors={recentColors} />
        )}

        {/* With bg image — color tint overlay */}
        {bgImage && (
          <div>
            <div className="text-xs mb-1" style={{ color: '#9C8070' }}>โทนสีพื้นหลัง</div>
            <ColorWheel value={backgroundColor} onChange={onColorChange} recentColors={recentColors} />
          </div>
        )}
      </section>

      {/* Quick nav */}
      <section className="mt-auto pt-3" style={{ borderTop: '1px solid #E4D4C0' }}>
        <div className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: '#9C8070' }}>เมนู</div>
        {[
          { icon: '📖', label: 'สมุดของฉัน' },
          { icon: '🛍️', label: 'ร้านค้า' },
          { icon: '⚙️', label: 'ตั้งค่า' },
        ].map(item => (
          <button key={item.label}
            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm hover:opacity-80 transition-opacity"
            style={{ color: '#6B5540' }}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </section>
    </div>
  );
}
