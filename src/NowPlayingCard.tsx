import { useState } from 'react';
import { NowPlayingInfo } from './types';

interface NowPlayingCardProps {
  info: NowPlayingInfo;
  pageColor: string;
  onUpdate: (updates: Partial<NowPlayingInfo>) => void;
}

function tintColor(hex: string, darken = 0.6): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.round(r * (1 - darken) + 10)},${Math.round(g * (1 - darken) + 8)},${Math.round(b * (1 - darken) + 6)})`;
}

export default function NowPlayingCard({ info, pageColor, onUpdate }: NowPlayingCardProps) {
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const thumb = `https://img.youtube.com/vi/${info.ytId}/hqdefault.jpg`;
  const bg = tintColor(pageColor, 0.72);

  const togglePlay = () => onUpdate({ isPlaying: !info.isPlaying });

  const formatTime = (frac: number, total = 180) => {
    const s = Math.round(frac * total);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  if (orientation === 'portrait') {
    return (
      <div
        className="rounded-2xl overflow-hidden shadow-xl flex flex-col"
        style={{ width: 180, background: bg, color: '#f0f0f0' }}
      >
        {/* Cover art */}
        <div className="relative" style={{ aspectRatio: '1' }}>
          <img src={thumb} alt="cover" className="w-full h-full object-cover" />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, transparent 60%, rgba(0,0,0,0.4))' }} />
        </div>

        <div className="p-3 flex flex-col gap-2">
          {/* Title row */}
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold truncate flex-1 mr-2" style={{ fontFamily: "'Mitr', sans-serif" }}>
              {info.title}
            </div>
            <button onClick={() => setOrientation('landscape')} className="opacity-60 hover:opacity-100 text-xs" title="หมุนบัตร">⤢</button>
          </div>

          {/* Progress */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs opacity-50">{formatTime(info.progress)}</span>
            <div
              className="flex-1 h-1 rounded-full overflow-hidden cursor-pointer"
              style={{ background: 'rgba(255,255,255,0.2)' }}
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                onUpdate({ progress: (e.clientX - rect.left) / rect.width });
              }}
            >
              <div className="h-full rounded-full" style={{ width: `${info.progress * 100}%`, background: '#fff' }} />
            </div>
            <span className="text-xs opacity-50">-{formatTime(1 - info.progress)}</span>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-4">
            <button className="opacity-70 hover:opacity-100">⏮</button>
            <button
              onClick={togglePlay}
              className="w-9 h-9 rounded-full flex items-center justify-center shadow"
              style={{ background: 'rgba(255,255,255,0.9)', color: '#222' }}
            >
              {info.isPlaying ? '⏸' : '▶'}
            </button>
            <button className="opacity-70 hover:opacity-100">⏭</button>
          </div>

          {/* Volume */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs opacity-50">🔈</span>
            <div
              className="flex-1 h-1 rounded-full overflow-hidden cursor-pointer"
              style={{ background: 'rgba(255,255,255,0.2)' }}
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                onUpdate({ volume: (e.clientX - rect.left) / rect.width });
              }}
            >
              <div className="h-full rounded-full" style={{ width: `${info.volume * 100}%`, background: 'rgba(255,255,255,0.7)' }} />
            </div>
            <span className="text-xs opacity-50">🔊</span>
          </div>
        </div>
      </div>
    );
  }

  // Landscape
  return (
    <div
      className="rounded-2xl overflow-hidden shadow-xl flex flex-col"
      style={{ width: 240, background: bg, color: '#f0f0f0' }}
    >
      {/* Top row */}
      <div className="flex items-center justify-between px-3 pt-3 pb-1">
        <div className="text-xs font-semibold truncate flex-1 mr-2" style={{ fontFamily: "'Mitr', sans-serif" }}>
          {info.title}
        </div>
        <button onClick={() => setOrientation('portrait')} className="opacity-60 hover:opacity-100 text-xs shrink-0" title="หมุนบัตร">⤢</button>
      </div>

      {/* Content row */}
      <div className="flex gap-2 px-3 pb-2">
        {/* Thumb */}
        <div className="rounded-lg overflow-hidden flex-shrink-0" style={{ width: 52, height: 52 }}>
          <img src={thumb} alt="cover" className="w-full h-full object-cover" />
        </div>

        <div className="flex-1 flex flex-col justify-center gap-1.5">
          {/* Progress */}
          <div className="flex items-center gap-1">
            <span className="text-xs opacity-50 w-6 text-right">{formatTime(info.progress)}</span>
            <div
              className="flex-1 h-1 rounded-full overflow-hidden cursor-pointer"
              style={{ background: 'rgba(255,255,255,0.2)' }}
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                onUpdate({ progress: (e.clientX - rect.left) / rect.width });
              }}
            >
              <div className="h-full rounded-full" style={{ width: `${info.progress * 100}%`, background: '#fff' }} />
            </div>
            <span className="text-xs opacity-50 w-6">-{formatTime(1 - info.progress)}</span>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-3">
            <button className="opacity-70 hover:opacity-100 text-sm">⏮</button>
            <button
              onClick={togglePlay}
              className="w-8 h-8 rounded-full flex items-center justify-center shadow text-sm"
              style={{ background: 'rgba(255,255,255,0.9)', color: '#222' }}
            >
              {info.isPlaying ? '⏸' : '▶'}
            </button>
            <button className="opacity-70 hover:opacity-100 text-sm">⏭</button>
          </div>

          {/* Volume */}
          <div className="flex items-center gap-1">
            <span className="text-xs opacity-40">🔈</span>
            <div
              className="flex-1 h-1 rounded-full overflow-hidden cursor-pointer"
              style={{ background: 'rgba(255,255,255,0.2)' }}
              onClick={e => {
                const rect = e.currentTarget.getBoundingClientRect();
                onUpdate({ volume: (e.clientX - rect.left) / rect.width });
              }}
            >
              <div className="h-full rounded-full" style={{ width: `${info.volume * 100}%`, background: 'rgba(255,255,255,0.7)' }} />
            </div>
            <span className="text-xs opacity-40">🔊</span>
          </div>
        </div>
      </div>
    </div>
  );
}
