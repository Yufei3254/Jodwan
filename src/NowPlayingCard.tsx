import { useEffect, useRef, useState } from 'react';
import { NowPlayingInfo } from './types';

interface NowPlayingCardProps {
  info: NowPlayingInfo;
  pageColor: string;
}

// YouTube IFrame API loads once and is shared by every card instance.
let ytApiPromise: Promise<any> | null = null;
function loadYouTubeAPI(): Promise<any> {
  const w = window as any;
  if (w.YT && w.YT.Player) return Promise.resolve(w.YT);
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise(resolve => {
    const prevCb = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => { prevCb?.(); resolve(w.YT); };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

function tintColor(hex: string, darken = 0.6): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.round(r * (1 - darken) + 10)},${Math.round(g * (1 - darken) + 8)},${Math.round(b * (1 - darken) + 6)})`;
}

function fmt(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

// Best-effort: pull the video's real title (public oEmbed, no key needed) so
// the card shows an actual song name instead of the raw pasted link, then try
// a free lyrics lookup from a guessed "Artist - Track". Any failure at any
// step just means less info shows up — never an error the person has to see.
async function tryFetchTitleAndLyrics(ytId: string): Promise<{ title: string | null; lyrics: string | null }> {
  try {
    const oembedRes = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}`);
    if (!oembedRes.ok) return { title: null, lyrics: null };
    const data = await oembedRes.json();
    const rawTitle: string = data.title || '';
    if (!rawTitle) return { title: null, lyrics: null };
    const cleaned = rawTitle.replace(/[([].*?[)\]]/g, '').trim();
    let artist: string = data.author_name || '';
    let track = cleaned;
    const parts = cleaned.split(/\s+-\s+/);
    if (parts.length >= 2) { artist = parts[0].trim(); track = parts.slice(1).join(' - ').trim(); }
    if (!artist || !track) return { title: rawTitle, lyrics: null };
    try {
      const lyricsRes = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(track)}`);
      if (!lyricsRes.ok) return { title: rawTitle, lyrics: null };
      const lyricsData = await lyricsRes.json();
      return { title: rawTitle, lyrics: typeof lyricsData.lyrics === 'string' ? lyricsData.lyrics.trim() : null };
    } catch {
      return { title: rawTitle, lyrics: null };
    }
  } catch {
    return { title: null, lyrics: null };
  }
}

export default function NowPlayingCard({ info, pageColor }: NowPlayingCardProps) {
  const mountId = useRef(`ytplayer-${Math.random().toString(36).slice(2)}`).current;
  const playerRef = useRef<any>(null);
  const pollRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playerError, setPlayerError] = useState(false);
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [fetchedTitle, setFetchedTitle] = useState<string | null>(null);
  const [showLyrics, setShowLyrics] = useState(false);

  // Create (or recreate) the real YouTube player whenever the track changes.
  useEffect(() => {
    let cancelled = false;
    setIsPlaying(false); setDuration(0); setCurrentTime(0); setPlayerError(false);

    loadYouTubeAPI().then(YT => {
      if (cancelled) return;
      if (playerRef.current) { try { playerRef.current.destroy(); } catch { /* ignore */ } playerRef.current = null; }
      playerRef.current = new YT.Player(mountId, {
        videoId: info.ytId,
        playerVars: { controls: 0, modestbranding: 1, rel: 0, playsinline: 1 },
        events: {
          onReady: (e: any) => { if (!cancelled) setDuration(e.target.getDuration() || 0); },
          onStateChange: (e: any) => {
            if (cancelled) return;
            setIsPlaying(e.data === 1);
            if (e.data === 1) setDuration(e.target.getDuration() || 0);
          },
          onError: () => { if (!cancelled) setPlayerError(true); },
        },
      });
    }).catch(() => { if (!cancelled) setPlayerError(true); });

    return () => {
      cancelled = true;
      if (playerRef.current) { try { playerRef.current.destroy(); } catch { /* ignore */ } playerRef.current = null; }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.ytId]);

  // Poll playback position while playing — the source of truth is the real
  // player, not any state we push around ourselves.
  useEffect(() => {
    if (!isPlaying) return;
    pollRef.current = window.setInterval(() => {
      const p = playerRef.current;
      if (p?.getCurrentTime) setCurrentTime(p.getCurrentTime());
    }, 400);
    return () => { if (pollRef.current) window.clearInterval(pollRef.current); };
  }, [isPlaying]);

  useEffect(() => {
    let cancelled = false;
    setLyrics(null); setFetchedTitle(null); setShowLyrics(false);
    tryFetchTitleAndLyrics(info.ytId).then(({ title, lyrics }) => {
      if (cancelled) return;
      setFetchedTitle(title);
      setLyrics(lyrics);
    });
    return () => { cancelled = true; };
  }, [info.ytId]);

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p) return;
    if (isPlaying) p.pauseVideo?.(); else p.playVideo?.();
  };
  const seekToFraction = (frac: number) => {
    const p = playerRef.current;
    if (!p || !duration) return;
    const t = Math.max(0, Math.min(duration, frac * duration));
    p.seekTo?.(t, true);
    setCurrentTime(t);
  };
  const skip = (deltaSec: number) => {
    const p = playerRef.current;
    if (!p) return;
    const now = p.getCurrentTime?.() ?? currentTime;
    const t = Math.max(0, Math.min(duration || now + deltaSec, now + deltaSec));
    p.seekTo?.(t, true);
    setCurrentTime(t);
  };

  const bg = tintColor(pageColor, 0.72);

  return (
    <div className="rounded-2xl overflow-hidden shadow-xl flex flex-col" style={{ width: 240, background: bg, color: '#f0f0f0' }}>
      <div className="flex items-center justify-between px-3 pt-3 pb-1">
        <div className="text-xs font-semibold truncate flex-1 mr-2" style={{ fontFamily: "'Mitr', sans-serif" }}>
          {fetchedTitle || info.title}
        </div>
        {lyrics && (
          <button onClick={() => setShowLyrics(v => !v)} className="opacity-70 hover:opacity-100 text-xs shrink-0" title="เนื้อเพลง">📜</button>
        )}
      </div>

      <div className="px-3 pb-3">
        <div className="rounded-lg overflow-hidden mb-2" style={{ width: '100%', aspectRatio: '16 / 9', background: '#000' }}>
          <div id={mountId} style={{ width: '100%', height: '100%' }} />
        </div>

        {playerError ? (
          <div className="text-xs opacity-70 text-center py-2">เล่นวิดีโอนี้ไม่ได้ ลองลิงก์อื่น</div>
        ) : showLyrics && lyrics ? (
          <div className="rounded-lg p-2 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed" style={{ maxHeight: 110, background: 'rgba(0,0,0,0.25)' }}>
            {lyrics}
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1.5 mb-1.5">
              <span className="text-xs opacity-50 w-8 text-right">{fmt(currentTime)}</span>
              <div className="flex-1 h-1 rounded-full overflow-hidden cursor-pointer" style={{ background: 'rgba(255,255,255,0.2)' }}
                onClick={e => { const r = e.currentTarget.getBoundingClientRect(); seekToFraction((e.clientX - r.left) / r.width); }}>
                <div className="h-full rounded-full" style={{ width: duration ? `${(currentTime / duration) * 100}%` : '0%', background: '#fff' }} />
              </div>
              <span className="text-xs opacity-50 w-8">{fmt(duration)}</span>
            </div>
            <div className="flex items-center justify-center gap-4">
              <button onClick={() => skip(-10)} className="opacity-70 hover:opacity-100 text-sm" title="ย้อน 10 วินาที">⏪</button>
              <button onClick={togglePlay} className="w-9 h-9 rounded-full flex items-center justify-center shadow text-sm"
                style={{ background: 'rgba(255,255,255,0.9)', color: '#222' }}>
                {isPlaying ? '⏸' : '▶'}
              </button>
              <button onClick={() => skip(10)} className="opacity-70 hover:opacity-100 text-sm" title="ข้ามไป 10 วินาที">⏩</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
