'use client';

import React, { useMemo, useState } from 'react';
import { X, Save, Award, Calculator } from 'lucide-react';
import type {
  Workshop,
  TrainingNeedClassification,
  WorkshopImpactRecord,
} from '@/lib/pdData';
import {
  TRAINING_RUBRIC_LEVELS,
  NEED_CLASSIFICATIONS,
  IMPACT_PROGRAM_CATEGORIES,
  IMPACT_MEASUREMENT_TOOLS,
  resolveWorkshopImpactRows,
  resolveImpactCategory,
  resolveImpactTool,
} from '@/lib/officialWorkshopReportPrinter';

interface WorkshopImpactEditorModalProps {
  workshop: Workshop;
  teachers: any[];
  departments: any[];
  onSave: (patch: Partial<Workshop>) => void;
  onClose: () => void;
}

export function WorkshopImpactEditorModal({
  workshop,
  teachers,
  departments,
  onSave,
  onClose,
}: WorkshopImpactEditorModalProps) {
  const initialRows = useMemo(
    () => resolveWorkshopImpactRows(workshop, teachers, departments),
    [workshop, teachers, departments]
  );

  const [programCategory, setProgramCategory] = useState<string>(() =>
    resolveImpactCategory(workshop)
  );
  const [impactTool, setImpactTool] = useState<string>(() => resolveImpactTool(workshop));
  const [records, setRecords] = useState<WorkshopImpactRecord[]>(() =>
    initialRows.map((r) => ({
      teacherId: r.teacherId,
      name: r.name,
      jobTitle: r.jobTitleDisplay,
      department: r.department,
      needClassification: r.needClassification,
      preLevel: r.preLevel,
      postLevel: r.postLevel,
    }))
  );

  const updateRow = (idx: number, patch: Partial<WorkshopImpactRecord>) => {
    setRecords((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const applyBulkNeed = (val: TrainingNeedClassification) => {
    setRecords((prev) => prev.map((row) => ({ ...row, needClassification: val })));
  };

  const scored = records.filter(
    (r) =>
      r.preLevel !== null &&
      r.preLevel !== undefined &&
      r.postLevel !== null &&
      r.postLevel !== undefined
  );
  const avgPre =
    scored.length > 0
      ? Math.round(scored.reduce((s, r) => s + (r.preLevel ?? 0) * 25, 0) / scored.length)
      : null;
  const avgPost =
    scored.length > 0
      ? Math.round(scored.reduce((s, r) => s + (r.postLevel ?? 0) * 25, 0) / scored.length)
      : null;
  const avgRoi = avgPre !== null && avgPost !== null ? avgPost - avgPre : null;

  const handleSave = () => {
    onSave({
      impactRecords: records,
      impactProgramCategory: programCategory,
      impactTool,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      className="no-print"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 32, 68, 0.65)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backdropFilter: 'blur(6px)',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '20px',
          width: '100%',
          maxWidth: '1080px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.3)',
          direction: 'rtl',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            background: '#8A1538',
            color: '#FFFFFF',
            padding: '1rem 1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Award size={22} />
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900 }}>
                تسجيل بيانات أداة قياس الأثر التدريبي ({workshop.titleAr || workshop.nameAr})
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.78rem', opacity: 0.9 }}>
                أدخل التقييمات الفعلية فقط (القبلي والبعدي 0–4) — تبقى الخانات غير المُقيَّمة فارغة عند الطباعة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.18)',
              border: 'none',
              borderRadius: '8px',
              padding: '0.4rem',
              color: '#FFFFFF',
              cursor: 'pointer',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Metadata & Live Summary */}
        <div
          style={{
            padding: '1rem 1.5rem',
            background: '#FAF9F6',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '1rem',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', flex: 1 }}>
            <div style={{ minWidth: '240px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                تصنيف البرنامج
              </label>
              <select
                value={programCategory}
                onChange={(e) => setProgramCategory(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
              >
                {IMPACT_PROGRAM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ minWidth: '210px' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                أداة القياس المستخدمة
              </label>
              <select
                value={impactTool}
                onChange={(e) => setImpactTool(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
              >
                {IMPACT_MEASUREMENT_TOOLS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {scored.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                background: '#FFFFFF',
                border: '1px solid #8A1538',
                borderRadius: '10px',
                padding: '0.45rem 0.9rem',
                fontSize: '0.8rem',
                fontWeight: 800,
              }}
            >
              <Calculator size={16} color="#8A1538" />
              <span>مُقيَّم: {scored.length}/{records.length}</span>
              <span style={{ color: '#0D4261' }}>قبلي: {avgPre}%</span>
              <span style={{ color: '#129B82' }}>بعدي: {avgPost}%</span>
              <span style={{ color: '#8A1538' }}>
                العائد: {(avgRoi ?? 0) >= 0 ? '+' : ''}
                {avgRoi}%
              </span>
            </div>
          )}
        </div>

        {/* Table Body */}
        <div style={{ padding: '1rem 1.5rem', overflowY: 'auto', flex: 1 }}>
          {records.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '3rem 1rem',
                background: '#F8FAFC',
                borderRadius: '14px',
                border: '1px dashed #CBD5E1',
                color: '#475569',
                fontWeight: 700,
              }}
            >
              لا يوجد حضور مسجل لهذه الورشة حالياً. قم أولاً بإضافة الموظفين من زر «إدارة كشف الحضور»،
              وستظهر أسماؤهم هنا تلقائياً لتقييم قياس الأثر.
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#475569' }}>
                  تعيين تصنيف الاحتياج للجميع:
                </span>
                {NEED_CLASSIFICATIONS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => applyBulkNeed(n)}
                    style={{
                      background: '#F1F5F9',
                      border: '1px solid #CBD5E1',
                      borderRadius: '6px',
                      padding: '0.25rem 0.65rem',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      color: '#0F2044',
                      cursor: 'pointer',
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>

              <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid #CBD5E1' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                  <thead>
                    <tr style={{ color: '#FFFFFF' }}>
                      <th style={{ background: '#8A1538', padding: '0.6rem 0.4rem', width: '44px' }}>م</th>
                      <th style={{ background: '#8A1538', padding: '0.6rem 0.6rem', textAlign: 'right' }}>اسم المتدرب</th>
                      <th style={{ background: '#8A1538', padding: '0.6rem 0.6rem', textAlign: 'right' }}>المسمى الوظيفي</th>
                      <th style={{ background: '#8A1538', padding: '0.6rem 0.5rem', width: '110px' }}>تصنيف الاحتياج</th>
                      <th style={{ background: '#0D4261', padding: '0.6rem 0.5rem', width: '215px' }}>مستوى الأداء القبلي</th>
                      <th style={{ background: '#129B82', padding: '0.6rem 0.5rem', width: '215px' }}>مستوى الأداء البعدي</th>
                      <th style={{ background: '#8A1538', padding: '0.6rem 0.4rem', width: '92px' }}>العائد %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((row, idx) => {
                      const hasBoth =
                        row.preLevel !== null &&
                        row.preLevel !== undefined &&
                        row.postLevel !== null &&
                        row.postLevel !== undefined;
                      const roi = hasBoth ? ((row.postLevel ?? 0) - (row.preLevel ?? 0)) * 25 : null;
                      return (
                        <tr key={`${row.teacherId || row.name}-${idx}`} style={{ borderBottom: '1px solid #E2E8F0' }}>
                          <td style={{ textAlign: 'center', fontWeight: 800, background: '#ECEAE3' }}>{idx + 1}</td>
                          <td style={{ padding: '0.45rem 0.6rem', fontWeight: 800, color: '#0F172A' }}>{row.name}</td>
                          <td style={{ padding: '0.45rem 0.6rem', color: '#475569', fontSize: '0.76rem' }}>{row.jobTitle}</td>
                          <td style={{ padding: '0.35rem 0.4rem' }}>
                            <select
                              value={row.needClassification || 'أساسي'}
                              onChange={(e) =>
                                updateRow(idx, {
                                  needClassification: e.target.value as TrainingNeedClassification,
                                })
                              }
                              style={{
                                width: '100%',
                                padding: '0.3rem 0.4rem',
                                borderRadius: '6px',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                              }}
                            >
                              {NEED_CLASSIFICATIONS.map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td style={{ padding: '0.35rem 0.4rem' }}>
                            <select
                              value={row.preLevel === null || row.preLevel === undefined ? '' : String(row.preLevel)}
                              onChange={(e) =>
                                updateRow(idx, {
                                  preLevel: e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                              style={{
                                width: '100%',
                                padding: '0.3rem 0.4rem',
                                borderRadius: '6px',
                                border: '1px solid #93C5FD',
                                fontSize: '0.74rem',
                              }}
                            >
                              <option value="">— غير مُقيَّم بعد —</option>
                              {TRAINING_RUBRIC_LEVELS.map((l) => (
                                <option key={l.score} value={String(l.score)}>
                                  {l.score} ({l.pct}%) — {l.labelAr}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td style={{ padding: '0.35rem 0.4rem' }}>
                            <select
                              value={row.postLevel === null || row.postLevel === undefined ? '' : String(row.postLevel)}
                              onChange={(e) =>
                                updateRow(idx, {
                                  postLevel: e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                              style={{
                                width: '100%',
                                padding: '0.3rem 0.4rem',
                                borderRadius: '6px',
                                border: '1px solid #6EE7B7',
                                fontSize: '0.74rem',
                              }}
                            >
                              <option value="">— غير مُقيَّم بعد —</option>
                              {TRAINING_RUBRIC_LEVELS.map((l) => (
                                <option key={l.score} value={String(l.score)}>
                                  {l.score} ({l.pct}%) — {l.labelAr}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td
                            style={{
                              textAlign: 'center',
                              fontWeight: 900,
                              color: roi === null ? '#94A3B8' : roi > 0 ? '#047857' : roi < 0 ? '#B91C1C' : '#334155',
                              background: roi === null ? 'transparent' : roi > 0 ? '#ECFDF5' : roi < 0 ? '#FEF2F2' : '#F8FAFC',
                            }}
                          >
                            {roi === null ? '—' : `${roi > 0 ? '+' : ''}${roi}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '0.9rem 1.5rem',
            background: '#F8FAFC',
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '0.65rem 1.5rem',
              borderRadius: '10px',
              border: '1px solid #CBD5E1',
              background: '#FFFFFF',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleSave}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.65rem 2rem',
              borderRadius: '10px',
              border: 'none',
              background: '#8A1538',
              color: '#FFFFFF',
              fontWeight: 900,
              cursor: 'pointer',
            }}
          >
            <Save size={16} /> حفظ بيانات قياس الأثر
          </button>
        </div>
      </div>
    </div>
  );
}
