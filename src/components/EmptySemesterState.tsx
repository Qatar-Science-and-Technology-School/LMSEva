'use client';

import React from 'react';
import { getActiveAcademicYear, getActiveSemester } from '@/lib/semesterContext';
import { SEMESTER_META } from '@/lib/schoolCalendar';

interface EmptySemesterStateProps {
  pageTitle: string;
  description?: string;
  academicYear?: string;
  semester?: 's1' | 's2';
  onSwitchToS1?: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Unified clean empty state shown whenever the user switches to an academic
 * year or semester that has no recorded activity data yet (e.g. Semester 2).
 */
export default function EmptySemesterState({
  pageTitle,
  description,
  academicYear,
  semester,
  onSwitchToS1,
  actionLabel,
  onAction,
}: EmptySemesterStateProps) {
  const yr = academicYear || getActiveAcademicYear();
  const sem = semester || getActiveSemester();
  const semInfo = SEMESTER_META[sem];

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1.5px dashed #CBD5E1',
        borderRadius: '16px',
        padding: '2.5rem 2rem',
        textAlign: 'center',
        maxWidth: '760px',
        margin: '2rem auto',
        boxShadow: '0 4px 16px rgba(15,32,68,0.04)',
        direction: 'rtl',
      }}
    >
      <div
        style={{
          width: '68px',
          height: '68px',
          borderRadius: '50%',
          background: 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '2rem',
          margin: '0 auto 1rem',
        }}
      >
        📂
      </div>
      <div
        style={{
          display: 'inline-block',
          background: '#0F2044',
          color: '#FFFFFF',
          padding: '0.25rem 0.85rem',
          borderRadius: '999px',
          fontSize: '0.75rem',
          fontWeight: 800,
          marginBottom: '0.75rem',
        }}
      >
        {yr} · {semInfo.label} ({semInfo.rangeLabel})
      </div>
      <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', fontWeight: 900, color: '#0F2044' }}>
        {pageTitle} — لا توجد بيانات مسجلة لهذا الفصل بعد
      </h3>
      <p style={{ margin: '0 auto 1.25rem', fontSize: '0.88rem', color: '#475569', maxWidth: '580px', lineHeight: 1.7 }}>
        {description ||
          `تم فصل بيانات ${semInfo.label} بالكامل عن بيانات الفصل الدراسي الأول. تبقى المعلومات الأساسية للمدرسة والأقسام وكادر المعلمين جاهزة دون أي خلط أو تداخل، ويمكنك البدء بإضافة سجلات جديدة لهذا الفصل مباشرة.`}
      </p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        {onAction && actionLabel && (
          <button
            type="button"
            onClick={onAction}
            style={{
              background: 'linear-gradient(135deg, #0F2044 0%, #0284C7 100%)',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '10px',
              padding: '0.65rem 1.35rem',
              fontSize: '0.85rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {actionLabel}
          </button>
        )}
        {onSwitchToS1 && (
          <button
            type="button"
            onClick={onSwitchToS1}
            style={{
              background: '#F1F5F9',
              color: '#0F2044',
              border: '1px solid #CBD5E1',
              borderRadius: '10px',
              padding: '0.65rem 1.25rem',
              fontSize: '0.85rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            ↩️ عرض بيانات الفصل الدراسي الأول (2026-2027)
          </button>
        )}
      </div>
    </div>
  );
}
