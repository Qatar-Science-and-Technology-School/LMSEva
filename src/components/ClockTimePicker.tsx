'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock, X, Check, RotateCcw } from 'lucide-react';

export interface ParsedTime {
  hour12: number; // 1..12
  minute: number; // 0..59
  period: 'AM' | 'PM';
}

export interface ClockTimePickerProps {
  value?: string;
  onChange: (value: string) => void;
  mode?: 'range' | 'single';
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const HOUR_NUMBERS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTE_NUMBERS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function pad2(n: number): string {
  return String(Math.max(0, Math.min(99, Math.floor(n)))).padStart(2, '0');
}

function formatArabicTime(t: ParsedTime): string {
  return `${pad2(t.hour12)}:${pad2(t.minute)} ${t.period === 'AM' ? 'ص' : 'م'}`;
}

function parseSingleTime(raw?: string, fallbackPeriod: 'AM' | 'PM' = 'AM'): ParsedTime | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const m = cleaned.match(/(\d{1,2})\s*:\s*(\d{1,2})/);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = Math.max(0, Math.min(59, parseInt(m[2], 10)));
  if (Number.isNaN(h) || Number.isNaN(min)) return null;

  let period: 'AM' | 'PM' = fallbackPeriod;
  if (/ص|am|صباح/i.test(cleaned)) period = 'AM';
  else if (/م|pm|مساء/i.test(cleaned)) period = 'PM';
  else if (h >= 13 && h <= 23) {
    period = 'PM';
    h -= 12;
  } else if (h === 0) {
    period = 'AM';
    h = 12;
  } else if (h >= 1 && h <= 6) {
    // School afternoon hours like "1:30 - 3:00" naturally mean PM
    period = 'PM';
  }

  if (h === 12 && !/ص|م|am|pm/i.test(cleaned)) period = 'PM';
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return { hour12: Math.max(1, Math.min(12, hour12)), minute: min, period };
}

function parseTimeValue(
  value: string | undefined,
  mode: 'range' | 'single'
): { start: ParsedTime; end: ParsedTime } {
  const defaultStart: ParsedTime = { hour12: 9, minute: 0, period: 'AM' };
  const defaultEnd: ParsedTime = { hour12: 10, minute: 30, period: 'AM' };
  if (!value || !value.trim()) return { start: defaultStart, end: defaultEnd };

  if (mode === 'single') {
    const s = parseSingleTime(value, 'AM') || defaultStart;
    return { start: s, end: defaultEnd };
  }

  const parts = value.split(/\s*[-–—إلى]+\s*/).filter(Boolean);
  const s = parseSingleTime(parts[0], 'AM') || defaultStart;
  const e = parseSingleTime(parts[1], s.period) || {
    hour12: s.hour12 === 12 ? 1 : s.hour12 + 1,
    minute: s.minute,
    period: s.hour12 === 11 && s.period === 'AM' ? 'PM' : s.period,
  };
  return { start: s, end: e };
}

function toMinutes24(t: ParsedTime): number {
  let h = t.hour12 % 12;
  if (t.period === 'PM') h += 12;
  return h * 60 + t.minute;
}

function computeDurationLabel(start: ParsedTime, end: ParsedTime): string | null {
  let diff = toMinutes24(end) - toMinutes24(start);
  if (diff <= 0) return null;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hrs > 0 && mins > 0) return `${hrs} ساعة و ${mins} دقيقة`;
  if (hrs > 0) return hrs === 1 ? 'ساعة واحدة' : hrs === 2 ? 'ساعتان' : `${hrs} ساعات`;
  return `${mins} دقيقة`;
}

/**
 * Tactile, zero-typing Analog Clock Time Picker (selection only — click/tap clock dial).
 * Works in 'range' mode ("09:00 ص - 10:30 ص") or 'single' mode ("09:00 ص").
 */
export function ClockTimePicker({
  value = '',
  onChange,
  mode = 'range',
  placeholder,
  disabled = false,
  className,
  style,
}: ClockTimePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTarget, setActiveTarget] = useState<'start' | 'end'>('start');
  const [dialMode, setDialMode] = useState<'hour' | 'minute'>('hour');
  const [startTime, setStartTime] = useState<ParsedTime>({ hour12: 9, minute: 0, period: 'AM' });
  const [endTime, setEndTime] = useState<ParsedTime>({ hour12: 10, minute: 30, period: 'AM' });
  const dialRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const openPicker = () => {
    if (disabled) return;
    const parsed = parseTimeValue(value, mode);
    setStartTime(parsed.start);
    setEndTime(parsed.end);
    setActiveTarget('start');
    setDialMode('hour');
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const currentTime = activeTarget === 'start' ? startTime : endTime;
  const setCurrentTime = (patch: Partial<ParsedTime>) => {
    if (activeTarget === 'start') {
      setStartTime((prev) => ({ ...prev, ...patch }));
    } else {
      setEndTime((prev) => ({ ...prev, ...patch }));
    }
  };

  const applyAngleFromClient = (clientX: number, clientY: number, commit: boolean) => {
    const el = dialRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;

    if (dialMode === 'hour') {
      const step = Math.round(deg / 30) % 12;
      const pickedHour = step === 0 ? 12 : step;
      setCurrentTime({ hour12: pickedHour });
      if (commit) setDialMode('minute');
    } else {
      const pickedMinute = Math.round(deg / 6) % 60;
      setCurrentTime({ minute: pickedMinute });
      if (commit && mode === 'range' && activeTarget === 'start') {
        setActiveTarget('end');
        setDialMode('hour');
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    applyAngleFromClient(e.clientX, e.clientY, false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    applyAngleFromClient(e.clientX, e.clientY, false);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    applyAngleFromClient(e.clientX, e.clientY, true);
  };

  const handleSelectHourClick = (h: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentTime({ hour12: h });
    setDialMode('minute');
  };

  const handleSelectMinuteClick = (m: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentTime({ minute: m });
    if (mode === 'range' && activeTarget === 'start') {
      setTimeout(() => {
        setActiveTarget('end');
        setDialMode('hour');
      }, 140);
    }
  };

  const handleConfirm = () => {
    const out =
      mode === 'single'
        ? formatArabicTime(startTime)
        : `${formatArabicTime(startTime)} - ${formatArabicTime(endTime)}`;
    onChange(out);
    setIsOpen(false);
  };

  const handleClear = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onChange('');
    setIsOpen(false);
  };

  // Clock hand geometry (240x240 dial, center 120, radius 92 for numbers)
  const DIAL_SIZE = 240;
  const CENTER = DIAL_SIZE / 2;
  const NUMBER_RADIUS = 92;
  const handAngleDeg =
    dialMode === 'hour' ? (currentTime.hour12 % 12) * 30 : currentTime.minute * 6;
  const handRad = ((handAngleDeg - 90) * Math.PI) / 180;
  const handTipX = CENTER + Math.cos(handRad) * NUMBER_RADIUS;
  const handTipY = CENTER + Math.sin(handRad) * NUMBER_RADIUS;

  const durationLabel = mode === 'range' ? computeDurationLabel(startTime, endTime) : null;
  const hasValue = Boolean(value && value.trim().length > 0);
  const displayPlaceholder =
    placeholder ||
    (mode === 'single' ? 'اضغط لاختيار الوقت من الساعة' : 'اضغط لاختيار وقت البداية والنهاية من الساعة');

  return (
    <>
      {/* Zero-typing trigger button */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={openPicker}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openPicker();
          }
        }}
        className={className}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          width: '100%',
          minHeight: '38px',
          padding: '0.5rem 0.7rem',
          borderRadius: '8px',
          border: '1.5px solid #CBD5E1',
          background: disabled ? '#F1F5F9' : '#FFFFFF',
          color: hasValue ? '#0F2044' : '#64748B',
          fontWeight: hasValue ? 800 : 600,
          fontSize: '0.84rem',
          cursor: disabled ? 'not-allowed' : 'pointer',
          userSelect: 'none',
          boxSizing: 'border-box',
          ...style,
        }}
        title="اختيار الوقت من الساعة (بدون كتابة)"
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
          <Clock size={16} color="#0284C7" style={{ flexShrink: 0 }} />
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              direction: 'rtl',
            }}
          >
            {hasValue ? value : displayPlaceholder}
          </span>
        </span>
        {hasValue && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            style={{
              background: '#FEE2E2',
              color: '#DC2626',
              border: 'none',
              borderRadius: '999px',
              width: '20px',
              height: '20px',
              minWidth: '20px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              padding: 0,
            }}
            title="مسح الوقت"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {/* Modal Analog Clock Dialog */}
      {isOpen && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 32, 68, 0.62)',
            zIndex: 15000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setIsOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '370px',
              background: '#FFFFFF',
              borderRadius: '22px',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(15, 32, 68, 0.35)',
              direction: 'rtl',
              fontFamily: "'IBM Plex Sans Arabic', 'Segoe UI', Arial, sans-serif",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0F2044 0%, #1E3A8A 100%)',
                color: '#FFFFFF',
                padding: '1rem 1.25rem',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '0.7rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 900, fontSize: '0.95rem' }}>
                  <Clock size={18} color="#38BDF8" />
                  <span>{mode === 'range' ? 'اختر الوقت من الساعة' : 'تحديد الوقت'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  style={{
                    background: 'rgba(255,255,255,0.16)',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    width: '28px',
                    height: '28px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Start / End Selector Tabs */}
              {mode === 'range' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTarget('start');
                      setDialMode('hour');
                    }}
                    style={{
                      padding: '0.45rem 0.6rem',
                      borderRadius: '10px',
                      border: activeTarget === 'start' ? '1.5px solid #38BDF8' : '1px solid rgba(255,255,255,0.2)',
                      background: activeTarget === 'start' ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.08)',
                      color: '#FFFFFF',
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', opacity: 0.85, fontWeight: 700 }}>من (وقت البدء)</div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 900, marginTop: '2px' }}>
                      {formatArabicTime(startTime)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTarget('end');
                      setDialMode('hour');
                    }}
                    style={{
                      padding: '0.45rem 0.6rem',
                      borderRadius: '10px',
                      border: activeTarget === 'end' ? '1.5px solid #34D399' : '1px solid rgba(255,255,255,0.2)',
                      background: activeTarget === 'end' ? 'rgba(52,211,153,0.22)' : 'rgba(255,255,255,0.08)',
                      color: '#FFFFFF',
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.68rem', opacity: 0.85, fontWeight: 700 }}>إلى (وقت الانتهاء)</div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 900, marginTop: '2px' }}>
                      {formatArabicTime(endTime)}
                    </div>
                  </button>
                </div>
              )}

              {/* Active Digital Readout (Hour : Minute + AM/PM) */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', direction: 'ltr' }}>
                <button
                  type="button"
                  onClick={() => setDialMode('hour')}
                  style={{
                    fontSize: '1.9rem',
                    fontWeight: 900,
                    padding: '0.2rem 0.65rem',
                    borderRadius: '10px',
                    border: 'none',
                    background: dialMode === 'hour' ? '#38BDF8' : 'rgba(255,255,255,0.12)',
                    color: dialMode === 'hour' ? '#0F2044' : '#FFFFFF',
                    cursor: 'pointer',
                    minWidth: '64px',
                  }}
                >
                  {pad2(currentTime.hour12)}
                </button>
                <span style={{ fontSize: '1.8rem', fontWeight: 900, opacity: 0.8 }}>:</span>
                <button
                  type="button"
                  onClick={() => setDialMode('minute')}
                  style={{
                    fontSize: '1.9rem',
                    fontWeight: 900,
                    padding: '0.2rem 0.65rem',
                    borderRadius: '10px',
                    border: 'none',
                    background: dialMode === 'minute' ? '#38BDF8' : 'rgba(255,255,255,0.12)',
                    color: dialMode === 'minute' ? '#0F2044' : '#FFFFFF',
                    cursor: 'pointer',
                    minWidth: '64px',
                  }}
                >
                  {pad2(currentTime.minute)}
                </button>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginLeft: '0.35rem' }}>
                  <button
                    type="button"
                    onClick={() => setCurrentTime({ period: 'AM' })}
                    style={{
                      padding: '0.22rem 0.55rem',
                      borderRadius: '7px',
                      border: 'none',
                      fontSize: '0.72rem',
                      fontWeight: 900,
                      cursor: 'pointer',
                      background: currentTime.period === 'AM' ? '#FDE047' : 'rgba(255,255,255,0.14)',
                      color: currentTime.period === 'AM' ? '#0F2044' : '#FFFFFF',
                    }}
                  >
                    ص (AM)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentTime({ period: 'PM' })}
                    style={{
                      padding: '0.22rem 0.55rem',
                      borderRadius: '7px',
                      border: 'none',
                      fontSize: '0.72rem',
                      fontWeight: 900,
                      cursor: 'pointer',
                      background: currentTime.period === 'PM' ? '#FDE047' : 'rgba(255,255,255,0.14)',
                      color: currentTime.period === 'PM' ? '#0F2044' : '#FFFFFF',
                    }}
                  >
                    م (PM)
                  </button>
                </div>
              </div>

              {durationLabel && (
                <div style={{ textAlign: 'center', fontSize: '0.72rem', color: '#BAE6FD', marginTop: '0.5rem', fontWeight: 700 }}>
                  المدة المحتسبة: {durationLabel}
                </div>
              )}
              {mode === 'range' && !durationLabel && (
                <div style={{ textAlign: 'center', fontSize: '0.7rem', color: '#FCA5A5', marginTop: '0.5rem', fontWeight: 700 }}>
                  تنبيه: وقت الانتهاء يسبق أو يساوي وقت البدء
                </div>
              )}
            </div>

            {/* Interactive Analog Clock Dial */}
            <div style={{ padding: '1rem 1.25rem 0.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#475569', marginBottom: '0.55rem' }}>
                {dialMode === 'hour' ? 'اضغط لاختيار الساعة' : 'اضغط لاختيار الدقائق'}
              </div>

              <div
                ref={dialRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={() => {
                  draggingRef.current = false;
                }}
                style={{
                  position: 'relative',
                  width: `${DIAL_SIZE}px`,
                  height: `${DIAL_SIZE}px`,
                  borderRadius: '50%',
                  background: '#F1F5F9',
                  border: '2px solid #CBD5E1',
                  boxShadow: 'inset 0 2px 10px rgba(15, 32, 68, 0.08)',
                  userSelect: 'none',
                  touchAction: 'none',
                  cursor: 'pointer',
                }}
              >
                {/* Clock Hand SVG */}
                <svg
                  width={DIAL_SIZE}
                  height={DIAL_SIZE}
                  style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
                >
                  <line
                    x1={CENTER}
                    y1={CENTER}
                    x2={handTipX}
                    y2={handTipY}
                    stroke={activeTarget === 'start' ? '#0284C7' : '#059669'}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={CENTER}
                    cy={CENTER}
                    r="4.5"
                    fill={activeTarget === 'start' ? '#0284C7' : '#059669'}
                  />
                  <circle
                    cx={handTipX}
                    cy={handTipY}
                    r="18"
                    fill={activeTarget === 'start' ? '#0284C7' : '#059669'}
                    opacity="0.92"
                  />
                </svg>

                {/* Dial Numbers */}
                {(dialMode === 'hour' ? HOUR_NUMBERS : MINUTE_NUMBERS).map((num, idx) => {
                  const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = CENTER + Math.cos(angleRad) * NUMBER_RADIUS;
                  const y = CENTER + Math.sin(angleRad) * NUMBER_RADIUS;
                  const isSelected =
                    dialMode === 'hour' ? currentTime.hour12 === num : currentTime.minute === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onPointerUp={(e) => e.stopPropagation()}
                      onClick={(e) =>
                        dialMode === 'hour'
                          ? handleSelectHourClick(num, e)
                          : handleSelectMinuteClick(num, e)
                      }
                      style={{
                        position: 'absolute',
                        left: `${x - 18}px`,
                        top: `${y - 18}px`,
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        border: 'none',
                        background: 'transparent',
                        color: isSelected ? '#FFFFFF' : '#0F2044',
                        fontWeight: isSelected ? 900 : 700,
                        fontSize: '0.88rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 0,
                      }}
                    >
                      {dialMode === 'minute' ? pad2(num) : num}
                    </button>
                  );
                })}
              </div>

              {/* Quick Minute Selection Row (00 / 15 / 30 / 45) */}
              <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.7rem', alignItems: 'center' }}>
                {[0, 15, 30, 45].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setDialMode('minute');
                      setCurrentTime({ minute: m });
                    }}
                    style={{
                      padding: '0.25rem 0.65rem',
                      borderRadius: '8px',
                      border: `1px solid ${currentTime.minute === m ? '#0284C7' : '#CBD5E1'}`,
                      background: currentTime.minute === m ? '#E0F2FE' : '#F8FAFC',
                      color: currentTime.minute === m ? '#0369A1' : '#334155',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    :{pad2(m)}
                  </button>
                ))}
              </div>
            </div>

            {/* Footer Actions */}
            <div
              style={{
                padding: '0.85rem 1.15rem',
                borderTop: '1px solid #E2E8F0',
                background: '#F8FAFC',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <button
                type="button"
                onClick={handleClear}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  background: '#FFFFFF',
                  color: '#DC2626',
                  border: '1px solid #FECACA',
                  padding: '0.48rem 0.85rem',
                  borderRadius: '9px',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={14} /> مسح
              </button>

              <div style={{ display: 'flex', gap: '0.45rem' }}>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  style={{
                    background: '#FFFFFF',
                    color: '#475569',
                    border: '1px solid #CBD5E1',
                    padding: '0.48rem 0.95rem',
                    borderRadius: '9px',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    background: '#0F2044',
                    color: '#FFFFFF',
                    border: 'none',
                    padding: '0.48rem 1.2rem',
                    borderRadius: '9px',
                    fontSize: '0.82rem',
                    fontWeight: 900,
                    cursor: 'pointer',
                  }}
                >
                  <Check size={15} /> تأكيد
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
