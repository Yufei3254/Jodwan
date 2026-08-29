import { useState, useCallback } from 'react';
import BookSpread from './BookSpread';
import ToolDrawer from './ToolDrawer';
import CalendarWidget from './CalendarWidget';
import PaywallModal from './PaywallModal';
import TinBox from './TinBox';
import { JournalElement, NowPlayingInfo, Spread, TinSticker, TinAsset, PageStyle } from './types';

const FREE_PAGES_PER_DAY = 1;

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const makeSpread = (id: string, pageColor = '#FFFDF8', pageStyle: PageStyle = 'lined', dateKey?: string): Spread => ({
  id, pageColor, pageStyle, elements: [], drawLeft: '', drawRight: '', dateKey,
});

const INITIAL_SPREADS: Spread[] = [
  {
    ...makeSpread('s1', '#FFFDF8', 'lined', '2026-08-27'),
    elements: [
      { id: 'd1', type: 'sticker', page: 'left',  x: 18,  y: 22,  width: 52, height: 52, rotation: -12, content: '🌸' },
      { id: 'd2', type: 'sticker', page: 'left',  x: 200, y: 14,  width: 44, height: 44, rotation: 8,   content: '⭐' },
      { id: 'd3', type: 'sticker', page: 'left',  x: 100, y: 140, width: 38, height: 38, rotation: -5,  content: '🦋' },
      { id: 'd4', type: 'sticker', page: 'right', x: 30,  y: 50,  width: 48, height: 48, rotation: 14,  content: '💕' },
      { id: 'd5', type: 'sticker', page: 'right', x: 190, y: 200, width: 42, height: 42, rotation: -8,  content: '🌙' },
      { id: 'd6', type: 'sticker', page: 'right', x: 80,  y: 20,  width: 36, height: 36, rotation: 6,   content: '✨' },
      { id: 'd7', type: 'postit', page: 'left',  x: 60, y: 80, width: 140, height: 100, rotation: -3,
        content: 'วันนี้อากาศดีมาก\nไปกินข้าวกับเพื่อน\nแล้วก็ซื้อดอกไม้ด้วย 🌷', font: 'Mali', bgColor: '#FFEAA0' },
      { id: 'd8', type: 'postit', page: 'right', x: 90, y: 100, width: 130, height: 90, rotation: 5,
        content: 'อย่าลืม!\n• ทำการบ้าน\n• โทรหาคุณแม่\n• ซื้อนมสด', font: 'Itim', bgColor: '#C0E8FF' },
    ],
  },
  makeSpread('s2', '#FFF4F8', 'dotted', '2026-08-22'),
  makeSpread('s3', '#F4FFF8', 'grid', '2026-08-10'),
];

const INITIAL_TIN_STICKERS: TinSticker[] = [
  { id: 't1', emoji: '🌸', x: 20, y: 25, rotation: -12, scale: 1 },
  { id: 't2', emoji: '⭐', x: 65, y: 40, rotation: 8, scale: 0.85 },
];

type ToolTab = 'stickers' | 'postit' | 'music' | 'background';

export default function App() {
  const [spreads, setSpreads] = useState<Spread[]>(INITIAL_SPREADS);
  const [currentSpreadIdx, setCurrentSpreadIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ToolTab>('stickers');

  const [postitColor, setPostitColor] = useState('#FFEAA0');
  const [postitFont, setPostitFont] = useState('Mali');

  const [nowPlaying, setNowPlaying] = useState<NowPlayingInfo | null>(null);
  const [drawMode, setDrawMode] = useState(false);

  const [recentColors, setRecentColors] = useState<string[]>([
    '#FFFDF8', '#FFE8D6', '#EDE0FF', '#DFF0E4', '#D9EEFF',
  ]);
  const [selectedDate, setSelectedDate] = useState(new Date('2026-08-27'));

  const [tinColor, setTinColor] = useState('#6B9E8C');
  const [tinStickers, setTinStickers] = useState<TinSticker[]>(INITIAL_TIN_STICKERS);
  const [tinAssets, setTinAssets] = useState<TinAsset[]>([]);

  const [mobileSheet, setMobileSheet] = useState(false);
  const [mobileCalOpen, setMobileCalOpen] = useState(false);
  const [mobileTinOpen, setMobileTinOpen] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  const spread = spreads[currentSpreadIdx] ?? spreads[0];
  const journalDates = spreads.map(s => s.dateKey).filter((d): d is string => !!d);

  // Spread updater
  const updateSpread = useCallback(<K extends keyof Spread>(key: K, value: Spread[K]) => {
    setSpreads(prev => prev.map((s, i) => i === currentSpreadIdx ? { ...s, [key]: value } : s));
  }, [currentSpreadIdx]);

  const handleColorChange = useCallback((color: string) => {
    updateSpread('pageColor', color);
    setRecentColors(prev => [color, ...prev.filter(c => c !== color)].slice(0, 6));
  }, [updateSpread]);

  const addElement = useCallback((el: Omit<JournalElement, 'id'>) => {
    const id = Math.random().toString(36).slice(2, 10);
    setSpreads(prev => prev.map((s, i) =>
      i === currentSpreadIdx ? { ...s, elements: [...s.elements, { ...el, id }] } : s
    ));
    setSelectedId(id);
    return id;
  }, [currentSpreadIdx]);

  const updateElement = useCallback((id: string, updates: Partial<JournalElement>) => {
    setSpreads(prev => prev.map((s, i) =>
      i === currentSpreadIdx
        ? { ...s, elements: s.elements.map(el => el.id === id ? { ...el, ...updates } : el) }
        : s
    ));
  }, [currentSpreadIdx]);

  const deleteElement = useCallback((id: string) => {
    setSpreads(prev => prev.map((s, i) =>
      i === currentSpreadIdx ? { ...s, elements: s.elements.filter(el => el.id !== id) } : s
    ));
    setSelectedId(null);
  }, [currentSpreadIdx]);

  // There should only ever be one "now playing" card per spread. Adding a new
  // link updates that card in place instead of stacking a second one that
  // would just mirror the same global nowPlaying state.
  const existingNowPlayingId = spread.elements.find(el => el.type === 'nowplaying')?.id ?? null;

  const handleAddMusic = useCallback((ytId: string, rawInput: string) => {
    const title = `♪ ${rawInput.slice(0, 30)}...`;
    if (existingNowPlayingId) {
      updateElement(existingNowPlayingId, { content: ytId });
      setNowPlaying(prev => ({ ytId, title, isPlaying: false, progress: 0, volume: prev?.volume ?? 0.7 }));
    } else {
      addElement({ type: 'nowplaying', x: 20, y: 20, width: 240, height: 160, rotation: 0, content: ytId, page: 'right' });
      setNowPlaying({ ytId, title, isPlaying: false, progress: 0, volume: 0.7 });
    }
  }, [existingNowPlayingId, addElement, updateElement]);

  const handleRemoveMusic = useCallback(() => {
    if (existingNowPlayingId) deleteElement(existingNowPlayingId);
    setNowPlaying(null);
  }, [existingNowPlayingId, deleteElement]);

  // Calendar <-> spread linking + quota.
  // Tapping a day that already has a page just navigates there — free, no quota
  // spent. Tapping an empty day creates its first page (that's the 1 free
  // page/day). Only explicitly adding an *extra* page for a day that already
  // has one (via the tin box "+") checks the quota and can trigger the paywall.
  const countSpreadsForDate = useCallback(
    (key: string) => spreads.filter(s => s.dateKey === key).length,
    [spreads],
  );

  const handleDateChange = useCallback((d: Date) => {
    const key = toISO(d);
    const existingIdx = spreads.findIndex(s => s.dateKey === key);
    if (existingIdx >= 0) {
      setCurrentSpreadIdx(existingIdx);
      setSelectedId(null);
      setSelectedDate(d);
      return;
    }
    // First page for this day — always allowed, this is the free daily page.
    const id = `s${Date.now()}`;
    const newSpread = makeSpread(id, '#FFFDF8', 'lined', key);
    setSpreads(prev => {
      const next = [...prev, newSpread];
      setCurrentSpreadIdx(next.length - 1);
      return next;
    });
    setSelectedId(null);
    setSelectedDate(d);
  }, [spreads]);

  const handleSaveDrawing = useCallback((left: string, right: string) => {
    setSpreads(prev => prev.map((s, i) =>
      i === currentSpreadIdx ? { ...s, drawLeft: left, drawRight: right } : s
    ));
  }, [currentSpreadIdx]);

  const handleAddSpread = useCallback(() => {
    const key = toISO(selectedDate);
    if (countSpreadsForDate(key) >= FREE_PAGES_PER_DAY) {
      setShowPaywall(true);
      return;
    }
    const id = `s${Date.now()}`;
    const newSpread = makeSpread(id, '#FFFDF8', 'lined', key);
    setSpreads(prev => [...prev, newSpread]);
    setCurrentSpreadIdx(prev => prev + 1);
    setSelectedId(null);
  }, [selectedDate, countSpreadsForDate]);

  const handleSpreadChange = useCallback((n: number) => {
    setCurrentSpreadIdx(n);
    setSelectedId(null);
  }, []);

  const BookArea = (
    <div
      className="book-workspace flex-1 flex flex-col items-center justify-center min-h-0 relative"
      onClick={() => setSelectedId(null)}
      style={spread.bgImage ? { backgroundImage: `url(${spread.bgImage})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
    >
      <BookSpread
        pageColor={spread.pageColor}
        bgImage={spread.bgImage}
        pageStyle={spread.pageStyle}
        elements={spread.elements}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onUpdate={updateElement}
        onDelete={deleteElement}
        onAddElement={addElement}
        nowPlaying={nowPlaying}
        onPlayingChange={setNowPlaying}
        drawMode={drawMode}
        onDrawModeChange={setDrawMode}
        spreadId={spread.id}
        onSaveDrawing={handleSaveDrawing}
        initialDrawLeft={spread.drawLeft}
        initialDrawRight={spread.drawRight}
      />
      <nav className="desk-page-nav hidden md:flex" aria-label="Page navigation">
        <button onClick={() => handleSpreadChange(Math.max(0, currentSpreadIdx - 1))} disabled={currentSpreadIdx === 0} aria-label="Previous page">‹</button>
        <span>{currentSpreadIdx + 1} / {spreads.length}</span>
        <button onClick={() => currentSpreadIdx < spreads.length - 1 ? handleSpreadChange(currentSpreadIdx + 1) : handleAddSpread()} aria-label="Next page">{currentSpreadIdx < spreads.length - 1 ? '›' : '+'}</button>
      </nav>
    </div>
  );

  const toolDrawerShared = {
    postitColor, postitFont,
    onPostitColorChange: setPostitColor,
    onPostitFontChange: setPostitFont,
    nowPlaying,
    hasNowPlayingElement: !!existingNowPlayingId,
    onAddMusic: handleAddMusic,
    onRemoveMusic: handleRemoveMusic,
    onAddElement: addElement,
    drawMode,
    onDrawModeChange: setDrawMode,
    pageColor: spread.pageColor,
    recentColors,
    onColorChange: handleColorChange,
    bgImage: spread.bgImage,
    onBgImageChange: (v: string | undefined) => updateSpread('bgImage', v),
  };

  return (
    <div className="flex flex-col h-full jodwan-app" style={{ background: '#241910' }}>

      {/* ── Desktop ── */}
      <div className="hidden md:flex flex-1 min-h-0 desktop-workspace scrapbook-desk">
        <div className="desk-wordmark">JOD WAN <i>little memories</i></div>
        <div className="flex-1 flex flex-col min-w-0 min-h-0 desk-book-column">
          {BookArea}
          <ToolDrawer
            open={drawerOpen}
            onToggle={() => setDrawerOpen(v => !v)}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            {...toolDrawerShared}
          />
        </div>

        {/* Tin box panel */}
        <TinBox
          currentSpread={currentSpreadIdx}
          totalSpreads={spreads.length}
          onSpreadChange={handleSpreadChange}
          onAddSpread={handleAddSpread}
          tinColor={tinColor}
          onTinColorChange={setTinColor}
          tinStickers={tinStickers}
          onTinStickerUpdate={setTinStickers}
          tinAssets={tinAssets}
          onTinAssetsChange={setTinAssets}
          onAddElement={addElement}
          pageStyle={spread.pageStyle}
          onPageStyleChange={s => updateSpread('pageStyle', s as PageStyle)}
          minimal
        />
      </div>

      {/* ── Mobile ── */}
      <div className="flex md:hidden flex-col h-full min-h-0">
        <div className="flex items-center justify-between px-4 py-2.5 flex-shrink-0"
          style={{ background: '#261D12', borderBottom: '1px solid #3C3020' }}>
          <span style={{ fontFamily: "'Charmonman', cursive", color: '#F5E6C8', fontSize: 20, fontWeight: 700 }}>
            จดหวาน
          </span>
          <div className="flex items-center gap-2">
            <span style={{ fontFamily: "'Caveat', cursive", color: '#9C8070', fontSize: 13 }}>
              {selectedDate.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}
            </span>
            <button className="px-3 py-1 rounded-full text-xs font-medium"
              style={{ background: '#3C3020', color: '#C5A87A' }}
              onClick={() => setMobileTinOpen(true)}
              title="กล่องดีบุก / เปลี่ยนหน้า">
              🥫
            </button>
            <button className="px-3 py-1 rounded-full text-xs font-medium"
              style={{ background: '#3C3020', color: '#C5A87A' }}
              onClick={() => setMobileCalOpen(true)}>
              📅
            </button>
          </div>
        </div>

        {BookArea}

        <div className="flex flex-shrink-0" style={{ background: '#261D12', borderTop: '1px solid #3C3020' }}>
          {([
            { tab: 'stickers',   icon: '🌸', label: 'สติ๊กเกอร์' },
            { tab: 'postit',     icon: '📝', label: 'โน้ต' },
            { tab: 'music',      icon: '🎵', label: 'เพลง' },
            { tab: 'background', icon: '🖼', label: 'พื้นหลัง' },
            { tab: 'draw',       icon: '✏️', label: 'วาด' },
          ] as const).map(({ tab, icon, label }) => {
            const active = tab === 'draw' ? drawMode : (activeTab === tab && mobileSheet);
            return (
              <button key={tab}
                className="flex-1 py-3 flex flex-col items-center gap-0.5 transition-colors"
                style={{ color: active ? '#F5D57C' : '#7A6A5A' }}
                onClick={() => {
                  if (tab === 'draw') { setDrawMode(v => !v); return; }
                  setActiveTab(tab as ToolTab);
                  setMobileSheet(true);
                }}>
                <span className="text-xl">{icon}</span>
                <span className="text-xs">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile: tool bottom sheet */}
      {mobileSheet && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setMobileSheet(false)}>
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.45)' }} />
          <div className="absolute bottom-0 left-0 right-0 rounded-t-2xl anim-sheet-up overflow-y-auto hide-scrollbar"
            style={{ background: '#F5EDE0', maxHeight: '72vh' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex justify-center pt-3 pb-0.5">
              <div className="w-10 h-1 rounded-full" style={{ background: '#C4B09A' }} />
            </div>
            <ToolDrawer open onToggle={() => setMobileSheet(false)}
              activeTab={activeTab} onTabChange={setActiveTab}
              {...toolDrawerShared} />
          </div>
        </div>
      )}

      {/* Mobile: calendar bottom sheet */}
      {mobileCalOpen && (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setMobileCalOpen(false)}>
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.45)' }} />
          <div className="absolute bottom-0 left-0 right-0 rounded-t-2xl p-5 anim-sheet-up"
            style={{ background: '#F5EDE0' }} onClick={e => e.stopPropagation()}>
            <div className="flex justify-center mb-4">
              <div className="w-10 h-1 rounded-full" style={{ background: '#C4B09A' }} />
            </div>
            <CalendarWidget selectedDate={selectedDate}
              onDateChange={d => { handleDateChange(d); setMobileCalOpen(false); }}
              accentColor="#C9855A" journalDates={journalDates} />
          </div>
        </div>
      )}

      {/* Mobile: tin box bottom sheet (page nav, page style, decorate) */}
      {mobileTinOpen && (
        <div className="fixed inset-0 z-50 md:hidden" onClick={() => setMobileTinOpen(false)}>
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.45)' }} />
          <div className="absolute bottom-0 left-0 right-0 rounded-t-2xl pb-4 anim-sheet-up overflow-y-auto hide-scrollbar"
            style={{ background: '#1A1208', maxHeight: '80vh' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.2)' }} />
            </div>
            <TinBox
              mobile
              currentSpread={currentSpreadIdx}
              totalSpreads={spreads.length}
              onSpreadChange={n => { handleSpreadChange(n); }}
              onAddSpread={handleAddSpread}
              tinColor={tinColor}
              onTinColorChange={setTinColor}
              tinStickers={tinStickers}
              onTinStickerUpdate={setTinStickers}
              tinAssets={tinAssets}
              onTinAssetsChange={setTinAssets}
              onAddElement={addElement}
              pageStyle={spread.pageStyle}
              onPageStyleChange={s => updateSpread('pageStyle', s as PageStyle)}
            />
          </div>
        </div>
      )}

      {showPaywall && (
        <PaywallModal onClose={() => setShowPaywall(false)} onPurchase={() => setShowPaywall(false)} />
      )}
    </div>
  );
}
