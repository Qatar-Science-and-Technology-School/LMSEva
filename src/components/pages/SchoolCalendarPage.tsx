'use client';

import React, { useState } from 'react';
import {
  OFFICIAL_SCHOOL_CALENDARS,
  validateSchoolWorkday,
  SEMESTER_META,
  type CalendarEventCategory,
} from '@/lib/schoolCalendar';
import { SchoolDateInput } from '@/components/SchoolDateInput';
import { Printer } from 'lucide-react';

interface Props {
  selectedYear?: string;
}

const CAT_BADGE: Record<CalendarEventCategory, { label: string; bg: string; color: string }> = {
  holiday: { label: '🚫 عطلة رسمية (مُستثنى من المدخلات)', bg: '#FEE2E2', color: '#991B1B' },
  exam: { label: '📝 فترة اختبارات', bg: '#FEF3C7', color: '#92400E' },
  term_boundary: { label: '📌 محطة فصل دراسي', bg: '#E0F2FE', color: '#0369A1' },
};

export default function SchoolCalendarPage({ selectedYear }: Props) {
  const [viewYear, setViewYear] = useState<string>(
    selectedYear && OFFICIAL_SCHOOL_CALENDARS[selectedYear] ? selectedYear : '2026-2027'
  );
  const [testDate, setTestDate] = useState<string>('2026-10-25');
  const [filterCat, setFilterCat] = useState<'all' | CalendarEventCategory>('all');

  const entries = (OFFICIAL_SCHOOL_CALENDARS[viewYear] || []).filter(
    (e) => filterCat === 'all' || e.category === filterCat
  );
  const testRes = validateSchoolWorkday(testDate);

  return (
    <div style={{ padding: '1.25rem', maxWidth: '1280px', margin: '0 auto', direction: 'rtl' }}>
      <div
        style={{
          background: 'linear-gradient(135deg, #0F2044 0%, #8A1538 100%)',
          color: '#FFFFFF',
          borderRadius: '16px',
          padding: '1.5rem 1.75rem',
          marginBottom: '1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.35rem', fontWeight: 900 }}>
            📅 التقويم السنوي الرسمي للمدارس — دولة قطر ({viewYear})
          </h2>
          <p style={{ margin: 0, fontSize: '0.84rem', opacity: 0.92 }}>
            الفصل الأول: {SEMESTER_META.s1.rangeLabel} · الفصل الثاني: {SEMESTER_META.s2.rangeLabel} · تُستثنى أيام الجمعة والسبت والعطل الرسمية تلقائياً من جميع المدخلات والورش والفعاليات.
          </p>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {Object.keys(OFFICIAL_SCHOOL_CALENDARS).map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setViewYear(y)}
              style={{
                background: viewYear === y ? '#FFFFFF' : 'rgba(255,255,255,0.18)',
                color: viewYear === y ? '#0F2044' : '#FFFFFF',
                border: '1px solid rgba(255,255,255,0.35)',
                borderRadius: '8px',
                padding: '0.45rem 0.95rem',
                fontWeight: 800,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              العام {y}
            </button>
          ))}
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              background: '#00B4D8',
              color: '#0F2044',
              border: 'none',
              borderRadius: '8px',
              padding: '0.45rem 0.95rem',
              fontWeight: 800,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <Printer size={15} /> طباعة بالترويسة الرسمية
          </button>
        </div>
      </div>

      {/* Live Date Validator Card */}
      <div
        className="no-print"
        style={{
          background: '#FFFFFF',
          borderRadius: '14px',
          border: '1px solid #E2E8F0',
          padding: '1rem 1.25rem',
          marginBottom: '1.25rem',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1rem',
          alignItems: 'center',
        }}
      >
        <div>
          <strong style={{ display: 'block', fontSize: '0.9rem', color: '#0F2044', marginBottom: '0.2rem' }}>
            🔎 أداة التحقق الفوري من صلاحية أي تاريخ لإدخال فعالية أو ورشة
          </strong>
          <span style={{ fontSize: '0.78rem', color: '#64748B' }}>
            يتحقق النظام تلقائياً من أيام الجمعة والسبت وكافة العطل الرسمية لعامي 2026/2027 و 2027/2028.
          </span>
        </div>
        <SchoolDateInput
          value={testDate}
          onChange={(e) => setTestDate(e.target.value)}
          onQuickFixDate={(d) => setTestDate(d)}
          style={{ padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1.5px solid #CBD5E1', fontSize: '0.88rem', fontWeight: 700 }}
        />
        {testDate && testRes.valid && (
          <div style={{ background: '#DCFCE7', border: '1px solid #86EFAC', color: '#166534', borderRadius: '8px', padding: '0.55rem 0.85rem', fontSize: '0.8rem', fontWeight: 800 }}>
            ✅ يوم دوام رسمي مسموح ({testRes.weekdayAr} {testRes.isoDate})
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="no-print" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        {[
          { id: 'all', label: `الكل (${(OFFICIAL_SCHOOL_CALENDARS[viewYear] || []).length})` },
          { id: 'holiday', label: '🚫 الإجازات الرسمية المستثناة' },
          { id: 'exam', label: '📝 فترات الاختبارات' },
          { id: 'term_boundary', label: '📌 محطات الفصول الدراسية' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilterCat(f.id as any)}
            style={{
              background: filterCat === f.id ? '#0F2044' : '#FFFFFF',
              color: filterCat === f.id ? '#FFFFFF' : '#334155',
              border: '1px solid #CBD5E1',
              borderRadius: '8px',
              padding: '0.45rem 0.9rem',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Official Calendar Table */}
      <div style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
          <thead>
            <tr style={{ background: '#0F2044', color: '#FFFFFF' }}>
              <th style={{ padding: '0.7rem', textAlign: 'center', width: '40px' }}>#</th>
              <th style={{ padding: '0.7rem', textAlign: 'right' }}>البيان الرسمي</th>
              <th style={{ padding: '0.7rem', textAlign: 'center', width: '130px' }}>من تاريخ</th>
              <th style={{ padding: '0.7rem', textAlign: 'center', width: '130px' }}>إلى تاريخ</th>
              <th style={{ padding: '0.7rem', textAlign: 'center', width: '210px' }}>التصنيف / الحالة</th>
              <th style={{ padding: '0.7rem', textAlign: 'right' }}>ملاحظات</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, idx) => {
              const badge = CAT_BADGE[entry.category];
              return (
                <tr key={entry.id} style={{ borderBottom: '1px solid #E2E8F0', background: entry.category === 'holiday' ? '#FFF5F5' : idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC' }}>
                  <td style={{ padding: '0.6rem', textAlign: 'center', fontWeight: 700, color: '#64748B' }}>{idx + 1}</td>
                  <td style={{ padding: '0.6rem', fontWeight: 800, color: '#0F2044' }}>{entry.title}</td>
                  <td style={{ padding: '0.6rem', textAlign: 'center', fontWeight: 700, direction: 'ltr' }}>{entry.start}</td>
                  <td style={{ padding: '0.6rem', textAlign: 'center', fontWeight: 700, direction: 'ltr' }}>{entry.end}</td>
                  <td style={{ padding: '0.6rem', textAlign: 'center' }}>
                    <span style={{ background: badge.bg, color: badge.color, padding: '0.2rem 0.6rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                      {badge.label}
                    </span>
                  </td>
                  <td style={{ padding: '0.6rem', fontSize: '0.76rem', color: '#475569' }}>{entry.notes || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
