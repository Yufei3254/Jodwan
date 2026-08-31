import type { TinAsset } from './types';

export default function StickerVisual({ asset }: { asset: TinAsset }) {
  if (asset.kind === 'washi') {
    return (
      <div
        style={{
          width: asset.w,
          height: asset.h,
          background: `repeating-linear-gradient(45deg, ${asset.color}, ${asset.color} 7px, ${asset.color2} 7px, ${asset.color2} 14px)`,
          borderRadius: 3,
          boxShadow: '0 1px 3px rgba(40,30,15,0.35)',
          border: '1px solid rgba(255,255,255,0.4)',
        }}
      />
    );
  }

  if (asset.kind === 'button') {
    return (
      <div
        style={{
          width: asset.w,
          height: asset.h,
          borderRadius: '50%',
          background: `radial-gradient(circle at 35% 30%, #fff8 0%, ${asset.color} 65%)`,
          boxShadow: 'inset 0 -3px 4px rgba(0,0,0,0.28), 0 2px 3px rgba(0,0,0,0.35)',
          position: 'relative',
        }}
      >
        {[
          [-4, -4],
          [4, -4],
          [-4, 4],
          [4, 4],
        ].map(([dx, dy], i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              width: 3,
              height: 3,
              borderRadius: '50%',
              background: 'rgba(60,45,30,0.55)',
              top: `calc(50% + ${dy}px)`,
              left: `calc(50% + ${dx}px)`,
              transform: 'translate(-50%,-50%)',
            }}
          />
        ))}
      </div>
    );
  }

  if (asset.kind === 'polaroid') {
    return (
      <div
        style={{
          width: asset.w,
          height: asset.h,
          background: '#fffdf8',
          padding: '4px 4px 12px 4px',
          boxShadow: '0 2px 5px rgba(40,30,15,0.4)',
          border: '1px solid rgba(0,0,0,0.06)',
        }}
      >
        <div
          style={{
            width: '100%',
            height: asset.h - 20,
            background: 'linear-gradient(135deg,#cdd7c2,#a9b89a)',
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ fontSize: asset.w, lineHeight: 1, filter: 'drop-shadow(0 1px 2px rgba(40,30,15,0.35))' }}>
      {asset.emoji}
    </div>
  );
}
