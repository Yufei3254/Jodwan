import { useState } from 'react';

interface CalendarWidgetProps {
  selectedDate: Date;
  onDateChange: (d: Date) => void;
  accentColor: string;
  journalDates?: string[]; // ISO date strings that have journal entries
}

const THAI_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];
const THAI_DAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function CalendarWidget({ selectedDate, onDateChange, accentColor, journalDates = [] }: CalendarWidgetProps) {
  const [viewMonth, setViewMonth] = useState(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));

  const buddhistYear = viewMonth.getFullYear() + 543;
  const month = viewMonth.getMonth();
  const year = viewMonth.getFullYear();

  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const todayStr = toISO(new Date());
  const selectedStr = toISO(selectedDate);

  const navigate = (dir: -1 | 1) => {
    setViewMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + dir, 1));
  };

  return (
    <div className="select-none">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => navigate(-1)}
          className="w-7 h-7 rounded-full flex items-center justify-center hover:opacity-70 transition-opacity"
          style={{ background: '#E8D9C4', color: '#6B5540' }}
        >
          ‹
        </button>
        <div className="text-center">
          <div className="text-sm font-medium" style={{ color: '#5C4433' }}>
            {THAI_MONTHS[month]} {buddhistYear}
          </div>
        </div>
        <button
          onClick={() => navigate(1)}
          className="w-7 h-7 rounded-full flex items-center justify-center hover:opacity-70 transition-opacity"
          style={{ background: '#E8D9C4', color: '#6B5540' }}
        >
          ›
        </button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 mb-1">
        {THAI_DAYS.map(d => (
          <div key={d} className="text-center text-xs font-medium py-1" style={{ color: '#9C8070' }}>
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((day, i) => {
          if (!day) return <div key={i} />;
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isToday = dateStr === todayStr;
          const isSelected = dateStr === selectedStr;
          const hasEntry = journalDates.includes(dateStr);

          return (
            <button
              key={i}
              onClick={() => onDateChange(new Date(year, month, day))}
              className="relative flex flex-col items-center justify-center py-0.5 rounded-lg transition-all"
              style={{
                background: isSelected ? accentColor : isToday ? '#F0E4D0' : 'transparent',
                color: isSelected ? '#fff' : isToday ? '#5C4433' : '#7A6455',
                fontWeight: isSelected || isToday ? 600 : 400,
              }}
            >
              <span className="text-xs leading-5">{day}</span>
              {hasEntry && (
                <span
                  className="absolute bottom-0.5 w-1 h-1 rounded-full"
                  style={{ background: isSelected ? '#fff' : accentColor }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
