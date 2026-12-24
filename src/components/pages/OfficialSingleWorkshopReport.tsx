'use client';

import React, { useMemo, useState, useEffect } from 'react';
import {
  Printer,
  Download,
  FileSpreadsheet,
  Users,
  X,
  FileText,
  Award,
  Sparkles,
  Check,
  PenTool,
  ClipboardCheck,
} from 'lucide-react';
import type { Workshop, PDAttendee } from '@/lib/pdData';
import { enrichWorkshop } from '@/lib/pdEventsEnrichment';
import { RichBulletTextarea } from '@/components/RichBulletTextarea';
import { ClockTimePicker } from '@/components/ClockTimePicker';
import { AiSmartFillBar } from '@/components/AiSmartFillBar';
import { generateWorkshopAiFields } from '@/lib/aiSmartFill';
import {
  SCHOOL_OFFICIAL_NAME_AR,
  AVP_OFFICIAL_NAME_AR,
  AVP_OFFICIAL_NAME_EN,
  PRINCIPAL_OFFICIAL_NAME_AR,
  TRAINING_RUBRIC_LEVELS,
  FOLLOW_UP_CHECKBOXES,
  resolveWorkshopAttendees,
  resolveFollowUpChecks,
  resolveImpactTool,
  resolveImpactCategory,
  resolveTrainingType,
  resolveWorkshopImpactRows,
  getWeekdayLabel,
  isAhmadFacilitator,
  printOfficialWorkshopFullPackage,
  exportWorkshopImpactExcel,
  type WorkshopPrintMode,
} from '@/lib/officialWorkshopReportPrinter';
import { WorkshopImpactEditorModal } from './WorkshopImpactEditorModal';

interface OfficialSingleWorkshopReportProps {
  workshop: Workshop;
  teachers?: any[];
  departments?: any[];
  onClose?: () => void;
  onUpdateWorkshop?: (updated: Workshop) => void;
  canEdit?: boolean;
  ManageAttendeesModalComponent: React.ComponentType<{
    currentAttendees: PDAttendee[];
    teachers: any[];
    departments: any[];
    onSave: (attendees: PDAttendee[]) => void;
    onClose: () => void;
  }>;
  SignaturePadModalComponent: React.ComponentType<{
    isOpen: boolean;
    attendeeName: string;
    workshopTitle: string;
    onSave: (dataUrl: string) => void;
    onClose: () => void;
  }>;
}

function splitBullets(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•✓✔🔹⭐📌▪▸\-*·]+/, '').trim())
    .filter(Boolean);
}

export function OfficialSingleWorkshopReport({
  workshop: rawWorkshop,
  teachers = [],
  departments = [],
  onClose,
  onUpdateWorkshop,
  canEdit,
  ManageAttendeesModalComponent,
  SignaturePadModalComponent,
}: OfficialSingleWorkshopReportProps) {
  const workshop = useMemo(() => enrichWorkshop(rawWorkshop as any), [rawWorkshop]);
  const [isManageAttendeesOpen, setIsManageAttendeesOpen] = useState(false);
  const [isImpactEditorOpen, setIsImpactEditorOpen] = useState(false);
  const [isEditingContent, setIsEditingContent] = useState(false);
  const [signingAttendee, setSigningAttendee] = useState<PDAttendee | null>(null);

  const [currentAttendees, setCurrentAttendees] = useState<PDAttendee[]>(() =>
    resolveWorkshopAttendees(workshop, teachers, departments)
  );

  const [contentForm, setContentForm] = useState({
    objectives: workshop.objectives || workshop.goal || workshop.description || '',
    keyPoints: workshop.keyPoints || '',
    recommendations: workshop.recommendations || '',
    venue: workshop.venue || workshop.location || SCHOOL_OFFICIAL_NAME_AR,
    timeRange: workshop.timeRange || '',
    followUpTimeline:
      workshop.followUpTimeline || 'خلال أسبوعين من تاريخ التنفيذ وطوال الفصل الدراسي',
    followUpChecks: resolveFollowUpChecks(workshop),
    followUpOthersText: workshop.followUpOthersText || '',
  });

  useEffect(() => {
    setCurrentAttendees(resolveWorkshopAttendees(workshop, teachers, departments));
    setContentForm({
      objectives: workshop.objectives || workshop.goal || workshop.description || '',
      keyPoints: workshop.keyPoints || '',
      recommendations: workshop.recommendations || '',
      venue: workshop.venue || workshop.location || SCHOOL_OFFICIAL_NAME_AR,
      timeRange: workshop.timeRange || '',
      followUpTimeline:
        workshop.followUpTimeline || 'خلال أسبوعين من تاريخ التنفيذ وطوال الفصل الدراسي',
      followUpChecks: resolveFollowUpChecks(workshop),
      followUpOthersText: workshop.followUpOthersText || '',
    });
  }, [workshop.id, workshop.updatedAt, teachers.length]);

  const effectiveWorkshop: Workshop = useMemo(
    () => ({
      ...workshop,
      attendees: currentAttendees,
      attendanceCount: currentAttendees.length,
    }),
    [workshop, currentAttendees]
  );

  const impactRows = useMemo(
    () => resolveWorkshopImpactRows(effectiveWorkshop, teachers, departments),
    [effectiveWorkshop, teachers, departments]
  );

  const scoredRows = impactRows.filter((r) => r.prePct !== null && r.postPct !== null);
  const avgPre =
    scoredRows.length > 0
      ? Math.round(scoredRows.reduce((s, r) => s + (r.prePct ?? 0), 0) / scoredRows.length)
      : null;
  const avgPost =
    scoredRows.length > 0
      ? Math.round(scoredRows.reduce((s, r) => s + (r.postPct ?? 0), 0) / scoredRows.length)
      : null;
  const avgRoi = avgPre !== null && avgPost !== null ? avgPost - avgPre : null;

  const handleSaveAttendees = (newAttendees: PDAttendee[]) => {
    setCurrentAttendees(newAttendees);
    if (onUpdateWorkshop) {
      onUpdateWorkshop({
        ...workshop,
        attendees: newAttendees,
        attendanceCount: newAttendees.length,
        updatedAt: new Date().toISOString(),
      });
    }
    setIsManageAttendeesOpen(false);
  };

  const handleSaveDrawnSignature = (signatureDataUrl: string) => {
    if (!signingAttendee) return;
    const updated = currentAttendees.map((a) => {
      if (a.id === signingAttendee.id || (a.name === signingAttendee.name && !a.id)) {
        return {
          ...a,
          signatureStatus: 'تم التوقيع' as const,
          signatureImage: signatureDataUrl,
          signatureDate: new Date().toLocaleDateString('ar-QA'),
        };
      }
      return a;
    });
    handleSaveAttendees(updated);
    setSigningAttendee(null);
  };

  const handleSaveContent = () => {
    if (onUpdateWorkshop) {
      onUpdateWorkshop({
        ...effectiveWorkshop,
        objectives: contentForm.objectives,
        keyPoints: contentForm.keyPoints,
        recommendations: contentForm.recommendations,
        venue: contentForm.venue,
        location: contentForm.venue,
        timeRange: contentForm.timeRange,
        followUpTimeline: contentForm.followUpTimeline,
        followUpChecks: contentForm.followUpChecks,
        followUpOthersText: contentForm.followUpOthersText,
        updatedAt: new Date().toISOString(),
      });
    }
    setIsEditingContent(false);
  };

  const handleSaveImpact = (patch: Partial<Workshop>) => {
    if (onUpdateWorkshop) {
      onUpdateWorkshop({
        ...effectiveWorkshop,
        ...patch,
        updatedAt: new Date().toISOString(),
      });
    }
    setIsImpactEditorOpen(false);
  };

  const toggleFollowUpKey = (key: string) => {
    setContentForm((prev) => ({
      ...prev,
      followUpChecks: prev.followUpChecks.includes(key)
        ? prev.followUpChecks.filter((k) => k !== key)
        : [...prev.followUpChecks, key],
    }));
  };

  const handlePrint = (mode: WorkshopPrintMode) => {
    printOfficialWorkshopFullPackage(effectiveWorkshop, teachers, departments, mode);
  };

  const titleAr = effectiveWorkshop.titleAr || effectiveWorkshop.nameAr || 'ورشة تدريبية';
  const titleEn = effectiveWorkshop.titleEn || effectiveWorkshop.nameEn || '';
  const facilitator =
    effectiveWorkshop.facilitatorName ||
    effectiveWorkshop.trainer ||
    effectiveWorkshop.trainerName ||
    'أحمد طبيشات';
  const facilitatorPos =
    effectiveWorkshop.facilitatorPosition ||
    effectiveWorkshop.trainerPosition ||
    (isAhmadFacilitator(facilitator) ? 'منسق المشاريع الإلكترونية' : 'مدرب / ميسر ورشة');
  const pdCategory = effectiveWorkshop.category
    ? `${effectiveWorkshop.category} — Technology PD Plan`
    : 'خطة التعليم الإلكتروني والحلول الرقمية — Technology PD Plan';
  const organizers =
    effectiveWorkshop.organizerName ||
    effectiveWorkshop.organizedBy ||
    effectiveWorkshop.entity ||
    'قسم التعليم الإلكتروني والحلول الرقمية';
  const trainingMode = effectiveWorkshop.trainingMode || 'ورشة عمل تدريبية / Workshop';
  const targetAudience =
    (effectiveWorkshop.targetAudience || effectiveWorkshop.targetGroup || 'المعلمون') +
    (effectiveWorkshop.targetAudience === 'الطلاب' && effectiveWorkshop.targetClasses
      ? ` (${effectiveWorkshop.targetClasses})`
      : '');
  const dateText = effectiveWorkshop.date || '____ / ____ / ______';
  const deliveryMethod = effectiveWorkshop.deliveryMethod || 'حضوري / In-person';
  const hoursText = effectiveWorkshop.hours ? `${effectiveWorkshop.hours} ساعة` : '—';
  const venue = effectiveWorkshop.venue || effectiveWorkshop.location || SCHOOL_OFFICIAL_NAME_AR;
  const followUpTimeline =
    effectiveWorkshop.followUpTimeline || 'خلال أسبوعين من تاريخ التنفيذ وطوال الفصل الدراسي';
  const checkedKeys = resolveFollowUpChecks(effectiveWorkshop);
  const yearDisplay = (effectiveWorkshop.academicYear || '2026-2027').replace('-', ' - ');
  const recLines = splitBullets(effectiveWorkshop.recommendations).slice(0, 4);
  const attendanceTotalRows = Math.max(currentAttendees.length, 20);
  const impactTotalRows = impactRows.length > 0 ? impactRows.length : 15;

  const sheetBaseStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '820px',
    background: '#FFFFFF',
    border: '1.5px solid #CBD5E1',
    borderRadius: '10px',
    boxShadow: '0 8px 28px rgba(15, 32, 68, 0.08)',
    overflow: 'hidden',
    marginBottom: '2rem',
  };

  const thLbl: React.CSSProperties = {
    background: '#F1F5F9',
    color: '#0F2044',
    fontWeight: 800,
    fontSize: '0.78rem',
    border: '1px solid #1E293B',
    padding: '0.45rem 0.6rem',
    textAlign: 'right',
  };

  const tdVal: React.CSSProperties = {
    background: '#FFFFFF',
    color: '#0F172A',
    fontWeight: 600,
    fontSize: '0.8rem',
    border: '1px solid #1E293B',
    padding: '0.45rem 0.6rem',
  };

  return (
    <div
      data-report-orientation="portrait"
      data-report-paper="A4"
      style={{
        direction: 'rtl',
        background: '#F1F5F9',
        minHeight: '100vh',
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        fontFamily: "'IBM Plex Sans Arabic', 'Segoe UI', Arial, sans-serif",
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: `@page { size: A4 portrait; margin: 0 !important; } @media print { .owp-preview-sheet { max-width: 100% !important; border: none !important; box-shadow: none !important; margin: 0 !important; page-break-after: always !important; } .owp-preview-sheet:last-of-type { page-break-after: auto !important; } }` }} />
      {/* Action Toolbar */}
      <div
        className="no-print"
        style={{
          width: '100%',
          maxWidth: '1060px',
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '16px',
          padding: '1rem 1.25rem',
          marginBottom: '1.25rem',
          boxShadow: '0 4px 16px rgba(15,32,68,0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ background: '#1E2E5C', color: '#fff', padding: '0.6rem', borderRadius: '12px' }}>
              <FileText size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, color: '#0F2044', fontSize: '1.05rem', fontWeight: 900 }}>
                حزمة التقرير الرسمي المعتمدة لورشة العمل (A4 عمودي بالترويسة الكاملة)
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#64748B' }}>
                (1) تقرير حول التطوير المهني • (2) كشف توقيع الحضور • (3) استمارة قياس أثر التدريب
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                background: '#F8FAFC',
                color: '#475569',
                border: '1px solid #CBD5E1',
                padding: '0.5rem 0.9rem',
                borderRadius: '10px',
                fontWeight: 800,
                cursor: 'pointer',
                fontSize: '0.82rem',
              }}
            >
              <X size={15} /> إغلاق
            </button>
          )}
        </div>

        {/* Buttons Row */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => handlePrint('full')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: '#8A1538',
              color: '#FFFFFF',
              border: 'none',
              padding: '0.6rem 1.1rem',
              borderRadius: '10px',
              fontWeight: 900,
              cursor: 'pointer',
              fontSize: '0.84rem',
              boxShadow: '0 3px 10px rgba(138,21,56,0.25)',
            }}
          >
            <Printer size={16} /> طباعة / PDF الحزمة الكاملة (3 نماذج)
          </button>

          <button
            type="button"
            onClick={() => handlePrint('report_only')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: '#1E2E5C',
              color: '#FFFFFF',
              border: 'none',
              padding: '0.58rem 0.9rem',
              borderRadius: '10px',
              fontWeight: 800,
              cursor: 'pointer',
              fontSize: '0.8rem',
            }}
          >
            <FileText size={15} /> التقرير فقط
          </button>

          <button
            type="button"
            onClick={() => handlePrint('attendance_only')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: '#0D4261',
              color: '#FFFFFF',
              border: 'none',
              padding: '0.58rem 0.9rem',
              borderRadius: '10px',
              fontWeight: 800,
              cursor: 'pointer',
              fontSize: '0.8rem',
            }}
          >
            <ClipboardCheck size={15} /> كشف الحضور الرسمي
          </button>

          <button
            type="button"
            onClick={() => handlePrint('impact_only')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: '#129B82',
              color: '#FFFFFF',
              border: 'none',
              padding: '0.58rem 0.9rem',
              borderRadius: '10px',
              fontWeight: 800,
              cursor: 'pointer',
              fontSize: '0.8rem',
            }}
          >
            <Download size={15} /> قياس الأثر (PDF)
          </button>

          <button
            type="button"
            onClick={() => exportWorkshopImpactExcel(effectiveWorkshop, teachers, departments)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: '#ECFDF5',
              color: '#047857',
              border: '1.5px solid #10B981',
              padding: '0.56rem 0.95rem',
              borderRadius: '10px',
              fontWeight: 900,
              cursor: 'pointer',
              fontSize: '0.8rem',
            }}
          >
            <FileSpreadsheet size={15} /> قياس الأثر (Excel بالمعادلات)
          </button>

          <div style={{ flex: 1 }} />

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setIsManageAttendeesOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: '#F0F9FF',
                  color: '#0369A1',
                  border: '1px solid #BAE6FD',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '10px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                }}
              >
                <Users size={15} /> إدارة الحضور ({currentAttendees.length})
              </button>

              <button
                type="button"
                onClick={() => setIsImpactEditorOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: '#FDF2F8',
                  color: '#8A1538',
                  border: '1px solid #FBCFE8',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '10px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                }}
              >
                <Award size={15} /> تعبئة قياس الأثر ({scoredRows.length}/{impactRows.length})
              </button>

              <button
                type="button"
                onClick={() => setIsEditingContent(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  background: '#F8FAFC',
                  color: '#0F2044',
                  border: '1px solid #CBD5E1',
                  padding: '0.55rem 0.85rem',
                  borderRadius: '10px',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                }}
              >
                <Sparkles size={15} /> تحرير التقرير والمتابعة
              </button>
            </>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          PREVIEW 1: تقرير حول التطوير المهني / Reporting PD Sessions
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="owp-preview-sheet" style={sheetBaseStyle}>
        <img
          className="no-print"
          src="/lh-portrait-top.png"
          alt="ترويسة الوزارة والمدرسة"
          style={{ width: '100%', display: 'block', borderBottom: '1px solid #E2E8F0' }}
        />
        <div style={{ padding: '1rem 1.25rem' }}>
          <div
            style={{
              background: '#1E2E5C',
              color: '#FFFFFF',
              textAlign: 'center',
              padding: '0.65rem 1rem',
              borderRadius: '4px',
              marginBottom: '0.75rem',
            }}
          >
            <div style={{ fontSize: '1.1rem', fontWeight: 900 }}>تقرير حول التطوير المهني</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, direction: 'ltr' }}>
              Reporting PD Sessions
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '0.65rem' }}>
            <tbody>
              <tr>
                <td style={{ ...thLbl, width: '20%' }}>
                  اسم المدرب
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    Workshop Facilitator
                  </div>
                </td>
                <td style={{ ...tdVal, width: '30%' }}>{facilitator}</td>
                <td style={{ ...thLbl, width: '20%' }}>
                  وظيفة المدرب
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    Job Title / Position
                  </div>
                </td>
                <td style={{ ...tdVal, width: '30%' }}>{facilitatorPos}</td>
              </tr>
              <tr>
                <td style={thLbl}>
                  تصنيف البرنامج
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    PD Category
                  </div>
                </td>
                <td style={tdVal} colSpan={3}>
                  {pdCategory}
                </td>
              </tr>
              <tr>
                <td style={thLbl}>
                  الجهة المنفذة
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    Organizers
                  </div>
                </td>
                <td style={tdVal} colSpan={3}>
                  {organizers}
                </td>
              </tr>
              <tr>
                <td style={thLbl}>
                  آلية التدريب
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    Mode of Training
                  </div>
                </td>
                <td style={tdVal} colSpan={3}>
                  {trainingMode}
                </td>
              </tr>
              <tr>
                <td style={thLbl}>
                  الموضوع
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    Subject
                  </div>
                </td>
                <td style={{ ...tdVal, fontWeight: 900, color: '#0F2044' }} colSpan={3}>
                  <div>{titleAr}</div>
                  {titleEn && (
                    <div style={{ direction: 'ltr', textAlign: 'right', fontSize: '0.74rem', color: '#475569' }}>
                      {titleEn}
                    </div>
                  )}
                </td>
              </tr>
              <tr>
                <td style={thLbl}>
                  الفئة المستهدفة
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    Target Audience
                  </div>
                </td>
                <td style={tdVal}>{targetAudience}</td>
                <td style={thLbl}>
                  التاريخ
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>Date</div>
                </td>
                <td style={{ ...tdVal, textAlign: 'center', fontWeight: 800 }}>{dateText}</td>
              </tr>
              <tr>
                <td style={thLbl}>
                  طريقة تقديم التدريب
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    Delivery Method
                  </div>
                </td>
                <td style={tdVal} colSpan={3}>
                  {deliveryMethod}
                </td>
              </tr>
              <tr>
                <td style={thLbl}>
                  عدد الساعات
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    # Of Hours
                  </div>
                </td>
                <td style={{ ...tdVal, textAlign: 'center', fontWeight: 800 }}>{hoursText}</td>
                <td style={thLbl}>
                  مكان التدريب
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>Venue</div>
                </td>
                <td style={tdVal}>{venue}</td>
              </tr>
            </tbody>
          </table>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '0.65rem' }}>
            <tbody>
              <tr>
                <td style={{ ...thLbl, width: '50%', textAlign: 'center', background: '#E2E8F0' }}>
                  أهداف الورشة
                  <div style={{ fontSize: '0.68rem', direction: 'ltr', color: '#1E293B' }}>
                    Objectives of the Workshop
                  </div>
                </td>
                <td style={{ ...thLbl, width: '50%', textAlign: 'center', background: '#E2E8F0' }}>
                  أهم ما تم مناقشته
                  <div style={{ fontSize: '0.68rem', direction: 'ltr', color: '#1E293B' }}>
                    Key points discussed
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ ...tdVal, verticalAlign: 'top', fontSize: '0.76rem', lineHeight: 1.55 }}>
                  <ul style={{ margin: 0, paddingRight: '1.1rem' }}>
                    {splitBullets(effectiveWorkshop.objectives).map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                </td>
                <td style={{ ...tdVal, verticalAlign: 'top', fontSize: '0.76rem', lineHeight: 1.55 }}>
                  <ul style={{ margin: 0, paddingRight: '1.1rem' }}>
                    {splitBullets(effectiveWorkshop.keyPoints).map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                </td>
              </tr>
              <tr>
                <td
                  colSpan={2}
                  style={{ ...thLbl, textAlign: 'center', background: '#E2E8F0' }}
                >
                  التوصيات والأثر على الممارسات العملية
                  <div style={{ fontSize: '0.68rem', direction: 'ltr', color: '#1E293B' }}>
                    Recommendations &amp; Implications for Practices
                  </div>
                </td>
              </tr>
              <tr>
                <td colSpan={2} style={{ ...tdVal, fontSize: '0.76rem', lineHeight: 1.55 }}>
                  {splitBullets(effectiveWorkshop.recommendations).length > 0 && (
                    <div style={{ marginBottom: '0.4rem' }}>
                      <strong style={{ color: '#0F2044' }}>التوصيات:</strong>
                      <ul style={{ margin: '0.2rem 0 0', paddingRight: '1.1rem' }}>
                        {splitBullets(effectiveWorkshop.recommendations).map((l, i) => (
                          <li key={i}>{l}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {effectiveWorkshop.impact && (
                    <div>
                      <strong style={{ color: '#8A1538' }}>الأثر ومؤشرات التحقق: </strong>
                      <span>{effectiveWorkshop.impact}</span>
                    </div>
                  )}
                </td>
              </tr>
            </tbody>
          </table>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '0.65rem' }}>
            <tbody>
              <tr>
                <td
                  style={{
                    ...tdVal,
                    width: '32%',
                    background: '#FEF2F2',
                    color: '#8A1538',
                    fontWeight: 900,
                    textAlign: 'center',
                    fontSize: '0.74rem',
                  }}
                >
                  طريقة المتابعة / قياس الأثر
                  <div style={{ fontSize: '0.68rem' }}>(يمكن اختيار أكثر من طريقة)</div>
                  <div style={{ fontSize: '0.64rem', direction: 'ltr', marginTop: '3px' }}>
                    Method of Follow-up / Measuring Impact
                  </div>
                </td>
                <td style={{ ...tdVal, width: '68%' }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '0.35rem 0.75rem',
                    }}
                  >
                    {FOLLOW_UP_CHECKBOXES.map((item) => {
                      const isChecked = checkedKeys.includes(item.key);
                      return (
                        <div
                          key={item.key}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontSize: '0.73rem',
                            fontWeight: 600,
                          }}
                        >
                          <span
                            style={{
                              width: '15px',
                              height: '15px',
                              minWidth: '15px',
                              border: `1.5px solid ${isChecked ? '#8A1538' : '#334155'}`,
                              background: isChecked ? '#FEF2F2' : '#FFFFFF',
                              color: '#8A1538',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.75rem',
                              fontWeight: 900,
                              borderRadius: '2px',
                            }}
                          >
                            {isChecked ? <Check size={11} strokeWidth={3} /> : null}
                          </span>
                          <span>
                            {item.labelAr}{' '}
                            <bdi dir="ltr" style={{ fontSize: '0.66rem', color: '#475569' }}>
                              {item.labelEn}
                            </bdi>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </td>
              </tr>
              <tr>
                <td style={{ ...thLbl, textAlign: 'center' }}>
                  فترة المتابعة
                  <div style={{ fontSize: '0.65rem', direction: 'ltr', color: '#475569' }}>
                    Follow up timeline
                  </div>
                </td>
                <td style={{ ...tdVal, fontWeight: 700 }}>{followUpTimeline}</td>
              </tr>
            </tbody>
          </table>

          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              <tr>
                <td style={{ ...thLbl, width: '24%', textAlign: 'center', direction: 'ltr' }}>
                  PD Leader / Facilitator
                </td>
                <td style={{ ...tdVal, width: '30%', textAlign: 'center', fontWeight: 800 }}>
                  {facilitator}
                </td>
                <td style={{ ...thLbl, width: '16%', textAlign: 'center', direction: 'ltr' }}>
                  Signature
                </td>
                <td style={{ ...tdVal, width: '30%', textAlign: 'center', height: '48px' }}>
                  {isAhmadFacilitator(facilitator) && (
                    <img
                      src="/signature-ahmad.png"
                      alt="توقيع المدرب"
                      style={{ maxHeight: '38px', maxWidth: '130px', objectFit: 'contain' }}
                    />
                  )}
                </td>
              </tr>
              <tr>
                <td style={{ ...thLbl, textAlign: 'center', direction: 'ltr' }}>AVP</td>
                <td style={{ ...tdVal, textAlign: 'center', fontWeight: 800 }}>
                  {AVP_OFFICIAL_NAME_EN}
                </td>
                <td style={{ ...thLbl, textAlign: 'center', direction: 'ltr' }}>Signature</td>
                <td style={{ ...tdVal, textAlign: 'center', height: '48px' }}>
                  <img
                    src="/signature-rani.png"
                    alt="توقيع النائب الأكاديمي"
                    style={{ maxHeight: '38px', maxWidth: '130px', objectFit: 'contain' }}
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <img
          className="no-print"
          src="/lh-portrait-bottom.png"
          alt="شعارات الاعتماد والشركاء"
          style={{ width: '100%', display: 'block', borderTop: '1px solid #E2E8F0' }}
        />
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          PREVIEW 2: كشف توقيع حضور الورش / PD Sessions Attendance
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="owp-preview-sheet" style={sheetBaseStyle}>
        <img
          className="no-print"
          src="/lh-portrait-top.png"
          alt="ترويسة الوزارة والمدرسة"
          style={{ width: '100%', display: 'block', borderBottom: '1px solid #E2E8F0' }}
        />
        <div style={{ padding: '1rem 1.25rem' }}>
          <div
            style={{
              background: '#1E2E5C',
              color: '#FFFFFF',
              textAlign: 'center',
              padding: '0.65rem 1rem',
              borderRadius: '4px',
              marginBottom: '0.65rem',
            }}
          >
            <div style={{ fontSize: '1.1rem', fontWeight: 900 }}>كشف توقيع حضور الورش</div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, direction: 'ltr' }}>
              PD Sessions Attendance
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '0.5rem' }}>
            <tbody>
              <tr>
                <th style={{ ...thLbl, width: '16%', background: '#1E2E5C', color: '#FFFFFF', textAlign: 'center' }}>
                  الموضوع Topic
                </th>
                <td colSpan={4} style={{ ...tdVal, fontWeight: 900, color: '#0F2044' }}>
                  {titleAr}
                  {titleEn && (
                    <span style={{ direction: 'ltr', color: '#475569', fontSize: '0.72rem', marginRight: '0.4rem' }}>
                      ({titleEn})
                    </span>
                  )}
                </td>
              </tr>
              <tr>
                <th style={{ ...thLbl, textAlign: 'center', background: '#E2E8F0' }}>اليوم Day</th>
                <th style={{ ...thLbl, textAlign: 'center', background: '#E2E8F0' }}>التاريخ Date</th>
                <th style={{ ...thLbl, textAlign: 'center', background: '#E2E8F0' }}>الوقت Time</th>
                <th style={{ ...thLbl, textAlign: 'center', background: '#E2E8F0' }}>المكان Venue</th>
                <th style={{ ...thLbl, textAlign: 'center', background: '#E2E8F0' }}>اسم المدرب Trainer</th>
              </tr>
              <tr>
                <td style={{ ...tdVal, textAlign: 'center' }}>{getWeekdayLabel(effectiveWorkshop.date)}</td>
                <td style={{ ...tdVal, textAlign: 'center' }}>{effectiveWorkshop.date || ''}</td>
                <td style={{ ...tdVal, textAlign: 'center', direction: 'ltr' }}>
                  {effectiveWorkshop.timeRange || ''}
                </td>
                <td style={{ ...tdVal, textAlign: 'center' }}>{venue}</td>
                <td style={{ ...tdVal, textAlign: 'center' }}>{facilitator}</td>
              </tr>
            </tbody>
          </table>

          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#1E2E5C', color: '#FFFFFF' }}>
                <th style={{ border: '1px solid #1E293B', padding: '0.45rem', width: '7%' }}>م</th>
                <th style={{ border: '1px solid #1E293B', padding: '0.45rem', width: '36%' }}>
                  الاسم <bdi dir="ltr">Name</bdi>
                </th>
                <th style={{ border: '1px solid #1E293B', padding: '0.45rem', width: '31%' }}>
                  القسم / الوظيفة <bdi dir="ltr">Dpt. / Job</bdi>
                </th>
                <th style={{ border: '1px solid #1E293B', padding: '0.45rem', width: '26%' }}>
                  التوقيع <bdi dir="ltr">Signature</bdi>
                </th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: attendanceTotalRows }).map((_, i) => {
                const att = currentAttendees[i];
                const deptAndJob = att
                  ? [att.jobTitle || 'معلم', att.department]
                      .filter((x, pos, arr) => x && arr.indexOf(x) === pos)
                      .join(' — ')
                  : '';
                return (
                  <tr key={i}>
                    <td style={{ ...tdVal, textAlign: 'center', background: '#F8FAFC', fontWeight: 800 }}>
                      {i + 1}
                    </td>
                    <td style={{ ...tdVal, fontWeight: 700 }}>{att?.name || ''}</td>
                    <td style={{ ...tdVal, color: '#334155', fontSize: '0.73rem' }}>{deptAndJob}</td>
                    <td style={{ ...tdVal, textAlign: 'center', height: '30px' }}>
                      {att ? (
                        att.signatureImage ? (
                          <img
                            src={att.signatureImage}
                            alt="توقيع"
                            style={{ maxHeight: '26px', maxWidth: '110px', objectFit: 'contain' }}
                          />
                        ) : canEdit ? (
                          <button
                            type="button"
                            onClick={() => setSigningAttendee(att)}
                            style={{
                              background: '#F0F9FF',
                              border: '1px dashed #0284C7',
                              borderRadius: '6px',
                              padding: '2px 8px',
                              color: '#0369A1',
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <PenTool size={11} /> {att.signatureStatus === 'تم التوقيع' ? 'تم (تحديث)' : 'توقيع رقمي'}
                          </button>
                        ) : att.signatureStatus === 'تم التوقيع' ? (
                          <span style={{ color: '#047857', fontWeight: 800, fontSize: '0.74rem' }}>
                            ✓ تم التوقيع
                          </span>
                        ) : null
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '0.65rem' }}>
            <tbody>
              <tr>
                <td style={{ ...thLbl, width: '35%', textAlign: 'center' }}>
                  إجمالي الحضور المسجل / Total Attendees
                </td>
                <td style={{ ...tdVal, width: '15%', textAlign: 'center', fontWeight: 900, fontSize: '0.95rem' }}>
                  {currentAttendees.length > 0 ? currentAttendees.length : '______'}
                </td>
                <td style={{ ...thLbl, width: '24%', textAlign: 'center' }}>
                  توقيع النائب الأكاديمي (AVP)
                </td>
                <td style={{ ...tdVal, width: '26%', textAlign: 'center' }}>
                  <img
                    src="/signature-rani.png"
                    alt="توقيع النائب الأكاديمي"
                    style={{ maxHeight: '36px', maxWidth: '120px', objectFit: 'contain' }}
                  />
                  <div style={{ fontSize: '0.68rem', fontWeight: 800 }}>{AVP_OFFICIAL_NAME_EN}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <img
          className="no-print"
          src="/lh-portrait-bottom.png"
          alt="شعارات الاعتماد والشركاء"
          style={{ width: '100%', display: 'block', borderTop: '1px solid #E2E8F0' }}
        />
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          PREVIEW 3: استمارة قياس أثر التدريب (Official Qatar Excel Template)
          ═══════════════════════════════════════════════════════════════════════ */}
      <div className="owp-preview-sheet" style={sheetBaseStyle}>
        <img
          className="no-print"
          src="/lh-portrait-top.png"
          alt="ترويسة الوزارة والمدرسة"
          style={{ width: '100%', display: 'block', borderBottom: '1px solid #E2E8F0' }}
        />
        <div style={{ padding: '1rem 1.25rem' }}>
          <div
            style={{
              background: '#8A1538',
              color: '#FFFFFF',
              textAlign: 'center',
              padding: '0.7rem 1rem',
              borderRadius: '4px',
              marginBottom: '0.65rem',
              fontSize: '1.08rem',
              fontWeight: 900,
            }}
          >
            استمارة قياس أثر التدريب للعام الدراسي {yearDisplay}
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '0.5rem' }}>
            <tbody>
              <tr>
                <td style={{ ...thLbl, background: '#ECEAE3', width: '14%', fontSize: '0.72rem' }}>المدرسة</td>
                <td style={{ ...tdVal, width: '22%', fontSize: '0.72rem', fontWeight: 700 }}>{SCHOOL_OFFICIAL_NAME_AR}</td>
                <td style={{ ...thLbl, background: '#ECEAE3', width: '16%', fontSize: '0.72rem' }}>موضوع البرنامج التدريبي</td>
                <td style={{ ...tdVal, width: '21%', fontSize: '0.72rem', fontWeight: 800, color: '#8A1538' }}>{titleAr}</td>
                <td style={{ ...thLbl, background: '#ECEAE3', width: '12%', fontSize: '0.72rem' }}>نوع التدريب</td>
                <td style={{ ...tdVal, width: '15%', fontSize: '0.72rem' }}>{resolveTrainingType(effectiveWorkshop)}</td>
              </tr>
              <tr>
                <td style={{ ...thLbl, background: '#ECEAE3', fontSize: '0.72rem' }}>الهدف من التدريب</td>
                <td colSpan={3} style={{ ...tdVal, fontSize: '0.71rem' }}>
                  {splitBullets(effectiveWorkshop.objectives).slice(0, 2).join(' • ') || effectiveWorkshop.summaryAr || '—'}
                </td>
                <td style={{ ...thLbl, background: '#ECEAE3', fontSize: '0.72rem' }}>تاريخ التنفيذ</td>
                <td style={{ ...tdVal, textAlign: 'center', fontWeight: 800, fontSize: '0.74rem' }}>{dateText}</td>
              </tr>
              <tr>
                <td style={{ ...thLbl, background: '#ECEAE3', fontSize: '0.72rem' }}>تصنيف البرنامج</td>
                <td style={{ ...tdVal, fontSize: '0.72rem' }}>{resolveImpactCategory(effectiveWorkshop)}</td>
                <td style={{ ...thLbl, background: '#ECEAE3', fontSize: '0.72rem' }}>الفئة المستهدفة</td>
                <td style={{ ...tdVal, fontSize: '0.72rem' }}>{targetAudience}</td>
                <td style={{ ...thLbl, background: '#ECEAE3', fontSize: '0.72rem' }}>أداة القياس المستخدمة</td>
                <td style={{ ...tdVal, fontSize: '0.72rem' }}>{resolveImpactTool(effectiveWorkshop)}</td>
              </tr>
            </tbody>
          </table>

          {/* Rubric Scale */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: '0.3rem',
              marginBottom: '0.55rem',
            }}
          >
            {TRAINING_RUBRIC_LEVELS.map((lvl) => (
              <div
                key={lvl.score}
                style={{
                  border: '1px solid #CBD5E1',
                  borderTop: '3px solid #8A1538',
                  borderRadius: '4px',
                  padding: '0.25rem 0.3rem',
                  background: '#FAF9F6',
                  textAlign: 'center',
                  fontSize: '0.62rem',
                  lineHeight: 1.3,
                }}
              >
                <div style={{ color: '#8A1538', fontWeight: 900, fontSize: '0.7rem' }}>
                  {lvl.score} ({lvl.pct}%)
                </div>
                <div>{lvl.labelAr}</div>
              </div>
            ))}
          </div>

          {scoredRows.length > 0 && (
            <div
              style={{
                background: '#FAF9F6',
                border: '1px solid #8A1538',
                borderRadius: '6px',
                padding: '0.4rem 0.75rem',
                marginBottom: '0.5rem',
                display: 'flex',
                justifyContent: 'space-around',
                fontSize: '0.76rem',
                fontWeight: 800,
              }}
            >
              <span>المُقيَّمون: {scoredRows.length} من {impactRows.length}</span>
              <span style={{ color: '#0D4261' }}>متوسط القبلي: {avgPre}%</span>
              <span style={{ color: '#129B82' }}>متوسط البعدي: {avgPost}%</span>
              <span style={{ color: '#8A1538' }}>
                متوسط العائد: {(avgRoi ?? 0) >= 0 ? '+' : ''}
                {avgRoi}%
              </span>
            </div>
          )}

          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ color: '#FFFFFF', fontSize: '0.72rem' }}>
                <th style={{ background: '#8A1538', border: '1px solid #1E293B', padding: '0.4rem 0.25rem', width: '5%' }}>م</th>
                <th style={{ background: '#8A1538', border: '1px solid #1E293B', padding: '0.4rem', width: '22%' }}>اسم المتدرب</th>
                <th style={{ background: '#8A1538', border: '1px solid #1E293B', padding: '0.4rem', width: '18%' }}>المسمى الوظيفي</th>
                <th style={{ background: '#8A1538', border: '1px solid #1E293B', padding: '0.4rem', width: '10%' }}>تصنيف الاحتياج</th>
                <th style={{ background: '#0D4261', border: '1px solid #1E293B', padding: '0.4rem', width: '17.5%' }}>مستوى الأداء القبلي</th>
                <th style={{ background: '#129B82', border: '1px solid #1E293B', padding: '0.4rem', width: '17.5%' }}>مستوى الأداء البعدي</th>
                <th style={{ background: '#8A1538', border: '1px solid #1E293B', padding: '0.4rem', width: '10%' }}>قياس العائد التدريبي</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: impactTotalRows }).map((_, i) => {
                const r = impactRows[i];
                return (
                  <tr key={i}>
                    <td style={{ ...tdVal, background: '#ECEAE3', textAlign: 'center', fontWeight: 800, fontSize: '0.7rem' }}>
                      {i + 1}
                    </td>
                    <td style={{ ...tdVal, fontWeight: 700, fontSize: '0.72rem' }}>{r?.name || ''}</td>
                    <td style={{ ...tdVal, color: '#475569', fontSize: '0.67rem' }}>{r?.jobTitleDisplay || ''}</td>
                    <td
                      style={{
                        ...tdVal,
                        textAlign: 'center',
                        fontWeight: 800,
                        fontSize: '0.7rem',
                        color: r?.needClassification === 'ضروري' ? '#8A1538' : '#0D4261',
                      }}
                    >
                      {r?.needClassification || ''}
                    </td>
                    <td style={{ ...tdVal, fontSize: '0.66rem' }}>
                      {r?.preLabel ? (
                        <>
                          {r.preLabel} <strong style={{ color: '#0D4261' }}>({r.prePct}%)</strong>
                        </>
                      ) : null}
                    </td>
                    <td style={{ ...tdVal, fontSize: '0.66rem' }}>
                      {r?.postLabel ? (
                        <>
                          {r.postLabel} <strong style={{ color: '#129B82' }}>({r.postPct}%)</strong>
                        </>
                      ) : null}
                    </td>
                    <td
                      style={{
                        ...tdVal,
                        textAlign: 'center',
                        fontWeight: 900,
                        fontSize: '0.72rem',
                        color:
                          r?.roiPct === null || r?.roiPct === undefined
                            ? '#94A3B8'
                            : r.roiPct > 0
                            ? '#047857'
                            : r.roiPct < 0
                            ? '#B91C1C'
                            : '#334155',
                        background:
                          r?.roiPct === null || r?.roiPct === undefined
                            ? '#FFFFFF'
                            : r.roiPct > 0
                            ? '#ECFDF5'
                            : r.roiPct < 0
                            ? '#FEF2F2'
                            : '#F8FAFC',
                      }}
                    >
                      {r?.roiPct !== null && r?.roiPct !== undefined
                        ? `${r.roiPct > 0 ? '+' : ''}${r.roiPct}%`
                        : ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '0.65rem' }}>
            <tbody>
              <tr>
                <td
                  colSpan={2}
                  style={{
                    background: '#8A1538',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    textAlign: 'center',
                    padding: '0.4rem',
                    border: '1px solid #1E293B',
                    fontSize: '0.82rem',
                  }}
                >
                  التوصيات العامة
                </td>
              </tr>
              {[0, 1, 2, 3].map((idx) => (
                <tr key={idx}>
                  <td style={{ ...tdVal, background: '#ECEAE3', width: '7%', textAlign: 'center', fontWeight: 800 }}>
                    {idx + 1}
                  </td>
                  <td style={{ ...tdVal, fontSize: '0.74rem' }}>{recLines[idx] || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '0.65rem' }}>
            <tbody>
              <tr>
                <td style={{ background: '#0D4261', color: '#FFFFFF', border: '1px solid #1E293B', padding: '0.45rem', textAlign: 'center', fontWeight: 800, width: '27%', fontSize: '0.76rem' }}>
                  اعتماد النائب الأكاديمي/النائب الإداري
                </td>
                <td style={{ ...tdVal, textAlign: 'center', width: '26%', fontWeight: 800, fontSize: '0.76rem' }}>
                  <div>{AVP_OFFICIAL_NAME_AR}</div>
                  <img
                    src="/signature-rani.png"
                    alt="توقيع النائب الأكاديمي"
                    style={{ maxHeight: '30px', objectFit: 'contain', marginTop: '2px' }}
                  />
                </td>
                <td style={{ background: '#0D4261', color: '#FFFFFF', border: '1px solid #1E293B', padding: '0.45rem', textAlign: 'center', fontWeight: 800, width: '27%', fontSize: '0.76rem' }}>
                  تاريخ اعتماد النائب الأكاديمي/النائب الإداري
                </td>
                <td style={{ ...tdVal, textAlign: 'center', width: '20%', fontWeight: 800, fontSize: '0.76rem' }}>
                  {dateText}
                </td>
              </tr>
              <tr>
                <td style={{ background: '#129B82', color: '#FFFFFF', border: '1px solid #1E293B', padding: '0.45rem', textAlign: 'center', fontWeight: 800, fontSize: '0.76rem' }}>
                  اعتماد مدير المدرسة
                </td>
                <td style={{ ...tdVal, textAlign: 'center', fontWeight: 800, fontSize: '0.76rem' }}>
                  <div>{PRINCIPAL_OFFICIAL_NAME_AR}</div>
                  <img
                    src="/principal-signature.png"
                    alt="توقيع مدير المدرسة"
                    style={{ maxHeight: '30px', objectFit: 'contain', marginTop: '2px' }}
                  />
                </td>
                <td style={{ background: '#129B82', color: '#FFFFFF', border: '1px solid #1E293B', padding: '0.45rem', textAlign: 'center', fontWeight: 800, fontSize: '0.76rem' }}>
                  تاريخ اعتماد مدير المدرسة
                </td>
                <td style={{ ...tdVal, textAlign: 'center', fontWeight: 800, fontSize: '0.76rem' }}>
                  {dateText}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <img
          className="no-print"
          src="/lh-portrait-bottom.png"
          alt="شعارات الاعتماد والشركاء"
          style={{ width: '100%', display: 'block', borderTop: '1px solid #E2E8F0' }}
        />
      </div>

      {/* Modals */}
      {isManageAttendeesOpen && (
        <ManageAttendeesModalComponent
          currentAttendees={currentAttendees}
          teachers={teachers}
          departments={departments}
          onSave={handleSaveAttendees}
          onClose={() => setIsManageAttendeesOpen(false)}
        />
      )}

      {signingAttendee && (
        <SignaturePadModalComponent
          isOpen={!!signingAttendee}
          attendeeName={signingAttendee.name}
          workshopTitle={titleAr}
          onSave={handleSaveDrawnSignature}
          onClose={() => setSigningAttendee(null)}
        />
      )}

      {isImpactEditorOpen && (
        <WorkshopImpactEditorModal
          workshop={effectiveWorkshop}
          teachers={teachers}
          departments={departments}
          onSave={handleSaveImpact}
          onClose={() => setIsImpactEditorOpen(false)}
        />
      )}

      {isEditingContent && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15,32,68,0.65)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backdropFilter: 'blur(6px)',
            padding: '1rem',
          }}
          onClick={() => setIsEditingContent(false)}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '22px',
              width: '100%',
              maxWidth: '780px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '1.5rem 1.75rem',
              direction: 'rtl',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid #E2E8F0',
                paddingBottom: '0.75rem',
                marginBottom: '1rem',
              }}
            >
              <h3 style={{ margin: 0, fontWeight: 900, color: '#0F2044', fontSize: '1.1rem' }}>
                تحرير بيانات التقرير الرسمي وآليات المتابعة
              </h3>
              <button
                type="button"
                onClick={() => setIsEditingContent(false)}
                style={{ background: '#FEE2E2', border: 'none', borderRadius: '8px', padding: '0.35rem', color: '#EF4444', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', marginBottom: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                  مكان التدريب (Venue)
                </label>
                <input
                  value={contentForm.venue}
                  onChange={(e) => setContentForm((f) => ({ ...f, venue: e.target.value }))}
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                  الوقت في كشف الحضور (اختيار من الساعة)
                </label>
                <ClockTimePicker
                  value={contentForm.timeRange}
                  onChange={(val) => setContentForm((f) => ({ ...f, timeRange: val }))}
                  mode="range"
                  placeholder="اضغط لاختيار وقت البدء والانتهاء"
                />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <AiSmartFillBar
                hint="توليد أو تحديث الأهداف والمحاور والتوصيات وفترة المتابعة تلقائياً"
                onGenerate={async (overwrite) => {
                  const res = await generateWorkshopAiFields({
                    titleAr,
                    titleEn,
                    category: effectiveWorkshop.category,
                    targetAudience,
                    hours: effectiveWorkshop.hours,
                    venue: contentForm.venue,
                    deliveryMethod: effectiveWorkshop.deliveryMethod,
                  });
                  let filledCount = 0;
                  setContentForm((prev) => {
                    const pick = (cur: string, gen: string) => {
                      if (overwrite || !cur.trim()) {
                        if (gen && gen.trim() && gen.trim() !== cur.trim()) filledCount++;
                        return gen || cur;
                      }
                      return cur;
                    };
                    return {
                      ...prev,
                      objectives: pick(prev.objectives, res.data.objectives),
                      keyPoints: pick(prev.keyPoints, res.data.keyPoints),
                      recommendations: pick(prev.recommendations, res.data.recommendations),
                      followUpTimeline: pick(prev.followUpTimeline, res.data.followUpTimeline),
                    };
                  });
                  return { filledCount, source: res.source };
                }}
              />
              <RichBulletTextarea
                label="أهداف الورشة / Objectives of the Workshop"
                value={contentForm.objectives}
                onChange={(val) => setContentForm((f) => ({ ...f, objectives: val }))}
                colorTheme="teal"
                rows={4}
              />
              <RichBulletTextarea
                label="أهم ما تم مناقشته / Key points discussed"
                value={contentForm.keyPoints}
                onChange={(val) => setContentForm((f) => ({ ...f, keyPoints: val }))}
                colorTheme="emerald"
                rows={4}
              />
              <RichBulletTextarea
                label="التوصيات والأثر على الممارسات العملية (تظهر أيضاً في التوصيات العامة بقياس الأثر)"
                value={contentForm.recommendations}
                onChange={(val) => setContentForm((f) => ({ ...f, recommendations: val }))}
                colorTheme="amber"
                rows={4}
              />

              <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', padding: '0.85rem' }}>
                <div style={{ fontWeight: 900, color: '#8A1538', fontSize: '0.82rem', marginBottom: '0.5rem' }}>
                  طريقة المتابعة / قياس الأثر (يمكن اختيار أكثر من طريقة)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                  {FOLLOW_UP_CHECKBOXES.map((item) => (
                    <label
                      key={item.key}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      <input
                        type="checkbox"
                        checked={contentForm.followUpChecks.includes(item.key)}
                        onChange={() => toggleFollowUpKey(item.key)}
                      />
                      <span>
                        {item.labelAr} ({item.labelEn})
                      </span>
                    </label>
                  ))}
                </div>
                {contentForm.followUpChecks.includes('others') && (
                  <input
                    value={contentForm.followUpOthersText}
                    onChange={(e) => setContentForm((f) => ({ ...f, followUpOthersText: e.target.value }))}
                    placeholder="اذكر الطريقة الأخرى..."
                    style={{ width: '100%', marginTop: '0.5rem', padding: '0.45rem 0.7rem', borderRadius: '8px', border: '1px solid #FCA5A5', fontSize: '0.8rem' }}
                  />
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.25rem' }}>
                  فترة المتابعة (Follow up timeline)
                </label>
                <input
                  value={contentForm.followUpTimeline}
                  onChange={(e) => setContentForm((f) => ({ ...f, followUpTimeline: e.target.value }))}
                  style={{ width: '100%', padding: '0.55rem 0.75rem', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.85rem' }}
                />
              </div>
            </div>

            <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setIsEditingContent(false)}
                style={{ padding: '0.65rem 1.5rem', borderRadius: '10px', border: '1px solid #CBD5E1', background: '#fff', fontWeight: 800, cursor: 'pointer' }}
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveContent}
                style={{ padding: '0.65rem 2rem', borderRadius: '10px', border: 'none', background: '#0F2044', color: '#fff', fontWeight: 900, cursor: 'pointer' }}
              >
                حفظ وتحديث التقرير
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
