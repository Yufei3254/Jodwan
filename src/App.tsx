import { useState, useCallback, useRef, useEffect, ComponentProps } from 'react';
import ScrapbookPage from './ScrapbookPage';
import TinBox from './TinBox';
import CalendarWidget from './CalendarWidget';
import PaywallModal from './PaywallModal';
import ColorWheel from './ColorWheel';
import { PlacedItem, NowPlayingInfo, Page, TinSticker, PageStyle, TinAsset } from './types';

const FREE_PAGES_PER_DAY = 1;
const DEFAULT_ITEM_SIZE: Record<string, { w: number; h: number }> = {
  sticker: { w: 56, h: 56 },
  postit: { w: 140, h: 100 },
  nowplaying: { w: 240, h: 160 },
};

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const makePage = (id: string, pageColor = '#FFFDF8', pageStyle: PageStyle = 'lined', dateKey?: string): Page => ({
  id, pageColor, pageStyle, dateKey,
});

const INITIAL_PAGES: Page[] = [
  makePage('p1', '#FFFDF8', 'lined', '2026-08-27'),
  makePage('p2', '#FFF4F8', 'dotted', '2026-08-22'),
  makePage('p3', '#F4FFF8', 'grid', '2026-08-10'),
];

const INITIAL_ITEMS: PlacedItem[] = [
  { id: 'd1', type: 'sticker', pageId: 'p1', x: 0.048, y: 0.055, width: 50, height: 50, rotation: -12, content: '🌸' },
  { id: 'd2', type: 'sticker', pageId: 'p1', x: 0.351, y: 0.038, width: 40, height: 40, rotation: 8, content: '⭐' },
  { id: 'd3', type: 'sticker', pageId: 'p1', x: 0.686, y: 0.085, width: 38, height: 38, rotation: -8, content: '🌙' },
  { id: 'd4', type: 'postit', pageId: 'p1', x: 0.096, y: 0.213, width: 150, height: 100, rotation: -3,
    content: 'วันนี้อากาศดีมาก\nไปกินข้าวกับเพื่อน\nแล้วก็ซื้อดอกไม้ด้วย 🌷', font: 'Mali', bgColor: '#FFEAA0' },
  { id: 'd5', type: 'postit', pageId: 'p1', x: 0.526, y: 0.34, width: 140, height: 90, rotation: 5,
    content: 'อย่าลืม!\n• ทำการบ้าน\n• โทรหาคุณแม่', font: 'Itim', bgColor: '#C0E8FF' },
];

const INITIAL_TIN_STICKERS: TinSticker[] = [
  { id: 't1', emoji: '🌸', x: 20, y: 25, rotation: -12, scale: 1 },
  { id: 't2', emoji: '⭐', x: 65, y: 40, rotation: 8, scale: 0.85 },
];

export default function App() {
  const [pages, setPages] = useState<Page[]>(INITIAL_PAGES);
  const [placedItems, setPlacedItems] = useState<PlacedItem[]>(INITIAL_ITEMS);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [postitColor, setPostitColor] = useState('#FFEAA0');
  const [postitFont, setPostitFont] = useState('Mali');
  const [nowPlaying, setNowPlaying] = useState<NowPlayingInfo | null>(null);
  const [drawMode, setDrawMode] = useState(false);

  const [tinColor, setTinColor] = useState('#6B9E8C');
  const [tinStickers, setTinStickers] = useState<TinSticker[]>(INITIAL_TIN_STICKERS);

  // Desk background — a global layer, deliberately separate from any page's own paper color/art.
  const [deskColor, setDeskColor] = useState('#3D2E1F');
  const [deskImage, setDeskImage] = useState<string | undefined>(undefined);
  const [deskRecentColors, setDeskRecentColors] = useState<string[]>(['#3D2E1F', '#2A3B32', '#3A2F44', '#4A3324']);

  const [selectedDate, setSelectedDate] = useState(new Date('2026-08-27'));
  const [showPaywall, setShowPaywall] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showDeskSettings, setShowDeskSettings] = useState(false);

  const pageAreaRef = useRef<HTMLDivElement>(null);

  const page = pages[currentPageIdx] ?? pages[0];
  const pageItems = placedItems.filter(it => it.pageId === page.id);
  const journalDates = pages.map(p => p.dateKey).filter((d): d is string => !!d);

  const updatePage = useCallback(<K extends keyof Page>(key: K, value: Page[K]) => {
    setPages(prev => prev.map(p => p.id === page.id ? { ...p, [key]: value } : p));
  }, [page.id]);

  const handleColorChange = useCallback((color: string) => updatePage('pageColor', color), [updatePage]);

  const addItemToPage = useCallback((pageId: string, item: Omit<PlacedItem, 'id' | 'pageId'>) => {
    const id = Math.random().toString(36).slice(2, 10);
    setPlacedItems(prev => [...prev, { ...item, id, pageId }]);
    setSelectedId(id);
    return id;
  }, []);

  const updateItem = useCallback((id: string, updates: Partial<PlacedItem>) => {
    setPlacedItems(prev => prev.map(it => it.id === id ? { ...it, ...updates } : it));
  }, []);

  const deleteItem = useCallback((id: string) => {
    setPlacedItems(prev => prev.filter(it => it.id !== id));
    setSelectedId(null);
  }, []);

  // Only one "now playing" card per page — adding a new link updates the
  // existing card instead of stacking a duplicate that would mirror the same
  // playback state.
  const existingNowPlayingId = pageItems.find(it => it.type === 'nowplaying')?.id ?? null;

  // Keep the visible now-playing card in sync when switching pages: pull in
  // this page's card if it has one, or hide the card if it doesn't.
  useEffect(() => {
    const item = pageItems.find(it => it.type === 'nowplaying');
    if (item) {
      if (!nowPlaying || nowPlaying.ytId !== item.content) {
        setNowPlaying(prev => ({ ytId: item.content, title: prev?.ytId === item.content ? prev.title : '♪ เพลงที่บันทึกไว้', isPlaying: false, progress: 0, volume: prev?.volume ?? 0.7 }));
      }
    } else if (nowPlaying) {
      setNowPlaying(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.id]);

  const handleAddMusic = useCallback((ytId: string, rawInput: string) => {
    const title = `♪ ${rawInput.slice(0, 30)}...`;
    if (existingNowPlayingId) {
      updateItem(existingNowPlayingId, { content: ytId });
      setNowPlaying(prev => ({ ytId, title, isPlaying: false, progress: 0, volume: prev?.volume ?? 0.7 }));
    } else {
      addItemToPage(page.id, { type: 'nowplaying', x: 40, y: 40, width: 240, height: 160, rotation: 0, content: ytId });
      setNowPlaying({ ytId, title, isPlaying: false, progress: 0, volume: 0.7 });
    }
  }, [existingNowPlayingId, addItemToPage, updateItem, page.id]);

  const handleRemoveMusic = useCallback(() => {
    if (existingNowPlayingId) deleteItem(existingNowPlayingId);
    setNowPlaying(null);
  }, [existingNowPlayingId, deleteItem]);

  // Calendar <-> page linking + quota. Tapping a day with a page already just
  // navigates there for free. Tapping an empty day creates its first page
  // (the 1 free page/day). An *extra* page for a day that already has one
  // goes through the paywall.
  const countPagesForDate = useCallback((key: string) => pages.filter(p => p.dateKey === key).length, [pages]);

  const handleDateChange = useCallback((d: Date) => {
    const key = toISO(d);
    const existingIdx = pages.findIndex(p => p.dateKey === key);
    if (existingIdx >= 0) {
      setCurrentPageIdx(existingIdx);
      setSelectedId(null);
      setSelectedDate(d);
      return;
    }
    const id = `p${Date.now()}`;
    const newPage = makePage(id, '#FFFDF8', 'lined', key);
    setPages(prev => {
      const next = [...prev, newPage];
      setCurrentPageIdx(next.length - 1);
      return next;
    });
    setSelectedId(null);
    setSelectedDate(d);
  }, [pages]);

  const handleAddPage = useCallback(() => {
    const key = toISO(selectedDate);
    if (countPagesForDate(key) >= FREE_PAGES_PER_DAY) { setShowPaywall(true); return; }
    const id = `p${Date.now()}`;
    setPages(prev => [...prev, makePage(id, '#FFFDF8', 'lined', key)]);
    setCurrentPageIdx(prev => prev + 1);
    setSelectedId(null);
  }, [selectedDate, countPagesForDate]);

  const goToPage = useCallback((idx: number) => { setCurrentPageIdx(idx); setSelectedId(null); }, []);

  // Item dragged to the page edge -> moves to the previous/next page (created
  // on demand if it doesn't exist yet), landing near the opposite edge.
  const handleMoveToAdjacentPage = useCallback((id: string, direction: 'prev' | 'next', dropYFrac: number) => {
    if (direction === 'prev' && currentPageIdx === 0) return;
    setPages(prevPages => {
      let targetIdx = currentPageIdx + (direction === 'next' ? 1 : -1);
      let nextPages = prevPages;
      if (direction === 'next' && targetIdx >= prevPages.length) {
        nextPages = [...prevPages, makePage(`p${Date.now()}`, '#FFFDF8', 'lined')];
        targetIdx = nextPages.length - 1;
      }
      const targetId = nextPages[targetIdx].id;
      setPlacedItems(prevItems => prevItems.map(it =>
        it.id === id ? { ...it, pageId: targetId, x: direction === 'next' ? 0.04 : 0.86, y: dropYFrac } : it
      ));
      setCurrentPageIdx(targetIdx);
      return nextPages;
    });
  }, [currentPageIdx]);

  const handleSaveDrawing = useCallback((dataUrl: string) => updatePage('drawing', dataUrl), [updatePage]);

  // Place a Tin Box asset onto the current page — either dead center (click)
  // or at a specific dropped screen point (drag out), hit-tested against the
  // visible page area so a drop that misses the paper is simply ignored.
  const placeAssetAtCenter = useCallback((asset: TinAsset, extra?: { bgColor?: string; font?: string }) => {
    const size = DEFAULT_ITEM_SIZE[asset.type] ?? { w: 56, h: 56 };
    const rect = pageAreaRef.current?.getBoundingClientRect();
    const xFrac = rect ? 0.5 - (size.w / 2) / rect.width : 0.4;
    const yFrac = rect ? 0.5 - (size.h / 2) / rect.height : 0.4;
    addItemToPage(page.id, {
      type: asset.type, x: xFrac, y: yFrac, width: size.w, height: size.h,
      rotation: (Math.random() - 0.5) * 10,
      content: asset.emoji || '', imageSrc: asset.imageSrc,
      bgColor: extra?.bgColor, font: extra?.font,
    });
  }, [addItemToPage, page.id]);

  const dropAssetAtPoint = useCallback((asset: TinAsset, clientX: number, clientY: number, extra?: { bgColor?: string; font?: string }) => {
    const rect = pageAreaRef.current?.getBoundingClientRect();
    if (!rect) return;
    const inside = clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
    if (!inside) return; // dropped off the page — do nothing, item stays in the tin
    const size = DEFAULT_ITEM_SIZE[asset.type] ?? { w: 56, h: 56 };
    addItemToPage(page.id, {
      type: asset.type,
      x: (clientX - rect.left - size.w / 2) / rect.width,
      y: (clientY - rect.top - size.h / 2) / rect.height,
      width: size.w, height: size.h, rotation: (Math.random() - 0.5) * 10,
      content: asset.emoji || '', imageSrc: asset.imageSrc,
      bgColor: extra?.bgColor, font: extra?.font,
    });
  }, [addItemToPage, page.id]);

  const handleDeskBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { if (typeof ev.target?.result === 'string') setDeskImage(ev.target.result); };
    reader.readAsDataURL(file);
  };

  const desk_bgStyle = deskImage
    ? { backgroundImage: `url(${deskImage})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: `radial-gradient(ellipse at 50% 0%, ${deskColor}, #14100A 85%)` };

  return (
    <div className="flex flex-col h-full relative" style={desk_bgStyle}>
      {/* Ambient desk texture, subtle — never fights readability or dragging */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(circle at 50% 30%, transparent 40%, rgba(0,0,0,0.35) 100%)' }} />

      {/* Minimal top-corner controls — calendar + desk settings, not a dashboard */}
      <div className="absolute top-3 right-3 flex gap-2 z-40">
        <button onClick={() => { setShowDeskSettings(v => !v); setShowCalendar(false); }}
          className="w-9 h-9 rounded-full flex items-center justify-center text-base backdrop-blur-sm"
          style={{ background: 'rgba(0,0,0,0.35)', color: '#F0E4D4' }} title="โต๊ะ/พื้นหลัง">🖼</button>
        <button onClick={() => { setShowCalendar(v => !v); setShowDeskSettings(false); }}
          className="w-9 h-9 rounded-full flex items-center justify-center text-base backdrop-blur-sm"
          style={{ background: 'rgba(0,0,0,0.35)', color: '#F0E4D4' }} title="ปฏิทิน">📅</button>
      </div>

      {showDeskSettings && (
        <div className="absolute top-14 right-3 z-40 rounded-xl p-3 w-64" style={{ background: '#241A10', boxShadow: '0 12px 30px rgba(0,0,0,0.5)' }}>
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>พื้นหลังโต๊ะ</div>
          {deskImage ? (
            <div className="relative rounded-lg overflow-hidden mb-2" style={{ height: 60 }}>
              <img src={deskImage} alt="" className="w-full h-full object-cover" />
              <button onClick={() => setDeskImage(undefined)} className="absolute inset-0 flex items-center justify-center text-xs text-white" style={{ background: 'rgba(0,0,0,0.4)' }}>✕ ลบรูป</button>
            </div>
          ) : (
            <label className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs mb-2 cursor-pointer" style={{ border: '1.5px dashed rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.5)' }}>
              <span>🖼 อัปโหลดรูปโต๊ะ</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleDeskBgUpload} />
            </label>
          )}
          <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', margin: '8px 0' }}>{deskImage ? 'สีทับพื้นหลัง' : 'สีโต๊ะ'}</div>
          <ColorWheel value={deskColor} onChange={c => { setDeskColor(c); setDeskRecentColors(prev => [c, ...prev.filter(x => x !== c)].slice(0, 6)); }} recentColors={deskRecentColors} />
        </div>
      )}

      {showCalendar && (
        <div className="absolute top-14 right-3 z-40 rounded-xl p-3" style={{ background: '#F5EDE0', boxShadow: '0 12px 30px rgba(0,0,0,0.5)' }}>
          <CalendarWidget selectedDate={selectedDate} onDateChange={d => { handleDateChange(d); setShowCalendar(false); }}
            accentColor="#C9855A" journalDates={journalDates} />
        </div>
      )}

      {/* The desk scene: scrapbook as the visual focus, Tin Box beside it as an object */}
      <div className="flex-1 flex items-center justify-center gap-6 md:gap-10 px-4 md:px-10 py-8 min-h-0" onClick={() => setSelectedId(null)}>
        <div ref={pageAreaRef} className="flex flex-col items-center justify-center min-h-0 w-[88vw] sm:w-[62vw]" style={{ maxWidth: 640 }} onClick={e => e.stopPropagation()}>
          <ScrapbookPage
            pageId={page.id}
            pageColor={page.pageColor}
            pageStyle={page.pageStyle}
            pageNumber={currentPageIdx + 1}
            items={pageItems}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onUpdate={updateItem}
            onDelete={deleteItem}
            onMoveToAdjacentPage={handleMoveToAdjacentPage}
            canGoPrev={currentPageIdx > 0}
            canGoNext={true}
            nowPlaying={nowPlaying}
            onPlayingChange={setNowPlaying}
            drawMode={drawMode}
            onDrawModeChange={setDrawMode}
            onSaveDrawing={handleSaveDrawing}
            initialDrawing={page.drawing}
          />
        </div>

        <div className="hidden sm:flex flex-shrink-0" onClick={e => e.stopPropagation()}>
          <TinBox
            tinColor={tinColor} onTinColorChange={setTinColor}
            tinStickers={tinStickers} onTinStickerUpdate={setTinStickers}
            pageStyle={page.pageStyle} onPageStyleChange={s => updatePage('pageStyle', s as PageStyle)}
            postitColor={postitColor} postitFont={postitFont}
            onPostitColorChange={setPostitColor} onPostitFontChange={setPostitFont}
            hasNowPlayingOnPage={!!existingNowPlayingId} nowPlayingTitle={nowPlaying?.title}
            onAddMusic={handleAddMusic} onRemoveMusic={handleRemoveMusic}
            onPlaceAsset={placeAssetAtCenter}
            onDropAssetAt={dropAssetAtPoint}
          />
        </div>
      </div>

      {/* Draw toggle — small, out of the way, doesn't compete with the tin box */}
      <button onClick={() => setDrawMode(v => !v)}
        className="sm:hidden absolute bottom-3 right-3 z-30 w-11 h-11 rounded-full flex items-center justify-center text-lg"
        style={{ background: drawMode ? '#7A4A28' : 'rgba(0,0,0,0.4)', color: '#F5E6C8' }}>✏️</button>

      {/* Page navigation — minimal floating pill, doesn't cover the page */}
      <div className="flex justify-center pb-4 flex-shrink-0 z-30">
        <div className="flex items-center gap-3 px-4 py-1.5 rounded-full backdrop-blur-sm"
          style={{ background: 'rgba(0,0,0,0.4)' }}>
          <button onClick={() => goToPage(Math.max(0, currentPageIdx - 1))} disabled={currentPageIdx === 0}
            className="w-7 h-7 rounded-full flex items-center justify-center text-sm"
            style={{ color: currentPageIdx === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.85)' }}>‹</button>
          <span style={{ fontFamily: "'Caveat', cursive", fontSize: 17, color: '#F5E6C8' }}>
            {currentPageIdx + 1} / {pages.length}
          </span>
          <button onClick={() => currentPageIdx < pages.length - 1 ? goToPage(currentPageIdx + 1) : handleAddPage()}
            className="w-7 h-7 rounded-full flex items-center justify-center text-sm"
            style={{ color: 'rgba(255,255,255,0.85)' }}>{currentPageIdx < pages.length - 1 ? '›' : '+'}</button>
        </div>
      </div>

      {/* Mobile: Tin Box as a floating object, bottom sheet when opened */}
      <TinBoxMobile
        tinColor={tinColor} onTinColorChange={setTinColor}
        tinStickers={tinStickers} onTinStickerUpdate={setTinStickers}
        pageStyle={page.pageStyle} onPageStyleChange={s => updatePage('pageStyle', s as PageStyle)}
        postitColor={postitColor} postitFont={postitFont}
        onPostitColorChange={setPostitColor} onPostitFontChange={setPostitFont}
        hasNowPlayingOnPage={!!existingNowPlayingId} nowPlayingTitle={nowPlaying?.title}
        onAddMusic={handleAddMusic} onRemoveMusic={handleRemoveMusic}
        onPlaceAsset={placeAssetAtCenter} onDropAssetAt={dropAssetAtPoint}
      />

      {showPaywall && <PaywallModal onClose={() => setShowPaywall(false)} onPurchase={() => setShowPaywall(false)} />}
    </div>
  );
}

// On narrow screens the Tin Box moves to a floating round object bottom-left
// (still click-to-toggle, no separate buttons) so it never squeezes the page.
function TinBoxMobile(props: ComponentProps<typeof TinBox>) {
  const [open, setOpen] = useState(false);
  return (
    <div className="sm:hidden">
      <button onClick={() => setOpen(true)}
        className="fixed bottom-3 left-3 z-30 w-12 h-12 rounded-full flex items-center justify-center text-xl shadow-lg"
        style={{ background: props.tinColor }}>🥫</button>
      {open && (
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)}>
          <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.45)' }} />
          <div className="absolute bottom-0 left-0 right-0 flex justify-center pb-6" onClick={e => e.stopPropagation()}>
            <TinBox {...props} />
          </div>
        </div>
      )}
    </div>
  );
}
