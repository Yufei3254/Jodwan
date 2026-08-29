interface PaywallModalProps {
  onClose: () => void;
  onPurchase: () => void;
}

const PERKS = [
  { icon: '📄', text: 'หน้าเพิ่มไม่จำกัด (วันนี้)' },
  { icon: '🎨', text: 'ธีมกระดาษพิเศษ 12 แบบ' },
  { icon: '🌸', text: 'ชุดสติ๊กเกอร์ซีซัน' },
  { icon: '📅', text: 'ปลดล็อคตลอดไป' },
];

export default function PaywallModal({ onClose, onPurchase }: PaywallModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.55)' }}
      onClick={onClose}
    >
      <div
        className="relative rounded-3xl p-6 anim-spring max-w-sm w-full"
        style={{ background: '#FFFDF8', boxShadow: '0 24px 64px rgba(0,0,0,0.3)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Decorative tape */}
        <div
          className="absolute -top-3 left-1/2 -translate-x-1/2 w-16 h-5 rounded opacity-60"
          style={{ background: '#F5D57C' }}
        />

        {/* Header */}
        <div className="text-center mb-5">
          <div className="text-4xl mb-2">🔓</div>
          <h2 className="text-xl font-semibold" style={{ fontFamily: "'Charmonman', cursive", color: '#5C3D2E' }}>
            ปลดล็อคหน้าพิเศษ
          </h2>
          <p className="text-sm mt-1" style={{ color: '#9C8070' }}>
            คุณใช้ฟรีโควต้า 1 หน้าต่อวันแล้ว<br />
            ซื้อครั้งเดียว ใช้ได้ตลอดไป!
          </p>
        </div>

        {/* Perks list */}
        <div className="flex flex-col gap-2 mb-5">
          {PERKS.map(p => (
            <div key={p.text} className="flex items-center gap-2.5">
              <span className="text-lg">{p.icon}</span>
              <span className="text-sm" style={{ color: '#5C4433' }}>{p.text}</span>
            </div>
          ))}
        </div>

        {/* Price */}
        <button
          onClick={onPurchase}
          className="w-full py-3 rounded-2xl text-base font-semibold transition-all hover:opacity-90 active:scale-95"
          style={{ background: '#C9855A', color: '#fff', boxShadow: '0 4px 16px rgba(201,133,90,0.4)' }}
        >
          ปลดล็อค — ฿49 ครั้งเดียว
        </button>

        <button
          onClick={onClose}
          className="w-full mt-2 py-2 text-sm hover:opacity-60 transition-opacity"
          style={{ color: '#B0A090' }}
        >
          ไว้ทีหลัง
        </button>

        {/* Sticker decoration */}
        <div className="absolute -right-3 -top-3 text-2xl" style={{ transform: 'rotate(15deg)' }}>🌸</div>
        <div className="absolute -left-2 -bottom-2 text-xl" style={{ transform: 'rotate(-10deg)' }}>✨</div>
      </div>
    </div>
  );
}
