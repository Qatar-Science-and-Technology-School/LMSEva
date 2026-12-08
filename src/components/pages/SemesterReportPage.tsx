'use client';
import { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import * as XLSX from 'xlsx';
import { isSuperAdmin } from '@/lib/data';
import type { User } from '@/lib/data';
import {
  DEFAULT_SEMESTER_1_2026_2027_REPORT,
  loadSemesterReport,
  saveSemesterReport,
  sumMonthlyRow,
} from '@/lib/semesterReportData';
import type {
  SemesterReportData,
  MonthlyMetricRow,
  ReportWorkshopRow,
} from '@/lib/semesterReportData';
import { printSemesterReport } from '@/lib/semesterReportPrinter';

interface Props {
  currentUser: User;
  selectedYear?: string;
}

type SectionTab = 'all' | 'basic' | 'staff' | 'students_parents' | 'additional';

export default function SemesterReportPage({ currentUser }: Props) {
  const isAdmin = isSuperAdmin(currentUser);
  const [report, setReport] = useState<SemesterReportData>(DEFAULT_SEMESTER_1_2026_2027_REPORT);
  const [draft, setDraft] = useState<SemesterReportData>(DEFAULT_SEMESTER_1_2026_2027_REPORT);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<SectionTab>('all');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    loadSemesterReport()
      .then(data => {
        setReport(data);
        setDraft(structuredClone(data));
      })
      .finally(() => setLoading(false));
  }, []);

  const current = editMode ? draft : report;

  const stats = useMemo(() => {
    const selfDevHours = current.basicInfo.selfDevTopics.reduce((s, x) => s + (Number(x.hours) || 0), 0);
    const newTeacherHours = sumMonthlyRow(current.newTeachersDev.monthlyHours);
    const teacherHours = sumMonthlyRow(current.staffDev.teacherMonthlyHours);
    const adminHours = sumMonthlyRow(current.staffDev.adminMonthlyHours);
    const studentHours = sumMonthlyRow(current.studentsDev.monthlyHours);
    const parentHours = sumMonthlyRow(current.parentsDev.monthlyHours);
    const totalTrainingHours = newTeacherHours + teacherHours + adminHours + studentHours + parentHours;
    const totalWorkshops =
      current.staffDev.teacherWorkshops.length +
      current.staffDev.adminWorkshops.length +
      current.studentsDev.workshops.length +
      current.parentsDev.workshops.length;
    const totalLabLessons = sumMonthlyRow(current.staffDev.labTabletLessonsCount);
    const totalInitiatives =
      current.staffDev.teacherInitiatives.length + current.studentsDev.initiatives.length;
    const resolvedChallenges = current.additionalInfo.challenges.filter(c => c.implemented).length;

    return {
      selfDevHours,
      newTeacherHours,
      teacherHours,
      adminHours,
      studentHours,
      parentHours,
      totalTrainingHours,
      totalWorkshops,
      totalLabLessons,
      totalInitiatives,
      resolvedChallenges,
    };
  }, [current]);

  const monthlyChartData = useMemo(() => {
    return [
      {
        month: 'سبتمبر',
        'المعلمون المستجدون': current.newTeachersDev.monthlyHours.september,
        'المعلمون': current.staffDev.teacherMonthlyHours.september,
        'الإداريون': current.staffDev.adminMonthlyHours.september,
        'الطلبة': current.studentsDev.monthlyHours.september,
        'أولياء الأمور': current.parentsDev.monthlyHours.september,
      },
      {
        month: 'أكتوبر',
        'المعلمون المستجدون': current.newTeachersDev.monthlyHours.october,
        'المعلمون': current.staffDev.teacherMonthlyHours.october,
        'الإداريون': current.staffDev.adminMonthlyHours.october,
        'الطلبة': current.studentsDev.monthlyHours.october,
        'أولياء الأمور': current.parentsDev.monthlyHours.october,
      },
      {
        month: 'نوفمبر',
        'المعلمون المستجدون': current.newTeachersDev.monthlyHours.november,
        'المعلمون': current.staffDev.teacherMonthlyHours.november,
        'الإداريون': current.staffDev.adminMonthlyHours.november,
        'الطلبة': current.studentsDev.monthlyHours.november,
        'أولياء الأمور': current.parentsDev.monthlyHours.november,
      },
      {
        month: 'ديسمبر',
        'المعلمون المستجدون': current.newTeachersDev.monthlyHours.december,
        'المعلمون': current.staffDev.teacherMonthlyHours.december,
        'الإداريون': current.staffDev.adminMonthlyHours.december,
        'الطلبة': current.studentsDev.monthlyHours.december,
        'أولياء الأمور': current.parentsDev.monthlyHours.december,
      },
    ];
  }, [current]);

  async function handleSave() {
    if (!isAdmin) return;
    setSaving(true);
    try {
      const ok = await saveSemesterReport(draft);
      setReport(structuredClone(draft));
      setEditMode(false);
      showToast(ok ? '✅ تم حفظ تحديثات التقرير الفصلي بنجاح ومزامنتها سحابياً' : '⚠️ تم الحفظ محلياً فقط');
    } catch {
      showToast('حدث خطأ أثناء حفظ البيانات');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetDefault() {
    if (!isAdmin) return;
    if (!confirm('هل تريد استعادة بيانات التقرير الفصلي الرسمية المعتمدة من الملف المرفق؟')) return;
    const fresh = structuredClone(DEFAULT_SEMESTER_1_2026_2027_REPORT);
    setDraft(fresh);
    setReport(fresh);
    setEditMode(false);
    await saveSemesterReport(fresh);
    showToast('✅ تمت استعادة البيانات الرسمية للتقرير الفصلي ٢٠٢٦-٢٠٢٧');
  }

  function exportToExcel() {
    const wb = XLSX.utils.book_new();

    const basicRows = [
      { البند: 'اسم المدرسة (Q1)', القيمة: current.basicInfo.schoolName },
      { البند: 'اسم منسق المشاريع الإلكترونية (Q2)', القيمة: current.basicInfo.coordinatorName },
      { البند: 'اسم أخصائي التعليم الإلكتروني (Q3)', القيمة: current.basicInfo.specialistName },
      { البند: 'المرحلة الدراسية (Q4)', القيمة: current.basicInfo.educationStage },
      { البند: 'نوع الطلبة (Q5)', القيمة: current.basicInfo.studentGender },
      { البند: 'نمط المدرسة (Q6)', القيمة: current.basicInfo.schoolType },
      { البند: 'عدد الطلبة الكلي (Q9)', القيمة: current.basicInfo.totalStudents },
      { البند: 'عدد منسقي المشاريع الإلكترونية (Q10)', القيمة: current.basicInfo.coordinatorsCount },
      { البند: 'هل يوجد معلمون مستجدون؟ (Q13)', القيمة: current.basicInfo.hasNewTeachers ? 'نعم' : 'لا' },
      { البند: 'عدد المعلمين المستجدين (Q14)', القيمة: current.newTeachersDev.newTeachersCount },
      { البند: 'العدد الكلي للمعلمين (Q16)', القيمة: current.staffDev.totalTeachers },
      { البند: 'نسبة مقدمي حصص التعليم الإلكتروني الكلية (Q23)', القيمة: current.staffDev.eLearningLessonTeachersPercent.total },
      { البند: 'إجمالي حصص تفعيل الأجهزة والمعامل (Q24)', القيمة: stats.totalLabLessons },
      { البند: 'ممارسة تعليمية رقمية رائدة (Q33)', القيمة: current.parentsDev.hasLeadingPractice ? 'نعم' : 'لا' },
      { البند: 'إصدار تقرير نهاية الفصل لنظام قطر للتعليم (Q40)', القيمة: current.additionalInfo.qesEndOfSemesterReportIssued ? 'نعم' : 'لا' },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(basicRows), 'المعلومات الأساسية');

    const selfDevRows = current.basicInfo.selfDevTopics.map((t, i) => ({
      '#': i + 1,
      'موضوع التطوير الذاتي': t.topic,
      'عدد الساعات': t.hours,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(selfDevRows), 'التطوير الذاتي Q12');

    const mapWorkshops = (list: ReportWorkshopRow[]) =>
      list.map((w, i) => ({
        '#': i + 1,
        'اسم الورشة': w.name,
        'تاريخ التقديم': w.date,
        'فئة الورشة': w.category,
        'عدد الساعات': w.hours,
        'عدد الحضور': w.attendees,
      }));

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapWorkshops(current.staffDev.teacherWorkshops)), 'ورش المعلمين Q21');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapWorkshops(current.staffDev.adminWorkshops)), 'ورش الإداريين Q22');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        ...mapWorkshops(current.studentsDev.workshops).map(r => ({ الفئة_المستهدفة: 'الطلبة', ...r })),
        ...mapWorkshops(current.parentsDev.workshops).map(r => ({ الفئة_المستهدفة: 'أولياء الأمور', ...r })),
      ]),
      'الطلبة وأولياء الأمور'
    );

    const challengesRows = current.additionalInfo.challenges.map((c, i) => ({
      '#': i + 1,
      'التحدي': c.challenge,
      'الحلول والمقترحات': c.solution,
      'هل تم التنفيذ؟': c.implemented ? 'نعم' : 'لا',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(challengesRows), 'التحديات Q37');

    const initiativesRows = [
      ...current.staffDev.teacherInitiatives.map((txt, i) => ({ الفئة: 'مبادرات المعلمين (Q25)', '#': i + 1, المبادرة: txt })),
      ...current.studentsDev.initiatives.map((txt, i) => ({ الفئة: 'مبادرات الطلبة (Q29)', '#': i + 1, المبادرة: txt })),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(initiativesRows), 'المبادرات Q25-Q29');

    XLSX.writeFile(wb, 'التقرير_الفصلي_للتعليم_الالكتروني_الفصل_الاول_2026-2027.xlsx');
    showToast('📥 تم تصدير ملف Excel بنجاح');
  }

  // Helper to update a MonthlyMetricRow field inside draft
  const renderMonthlyCells = (
    row: MonthlyMetricRow,
    onChange?: (next: MonthlyMetricRow) => void,
    customTotal?: number | string
  ) => {
    const keys: (keyof MonthlyMetricRow)[] = ['september', 'october', 'november', 'december'];
    return (
      <>
        {keys.map(k => (
          <td key={k} style={{ padding: '0.55rem 0.65rem', textAlign: 'center', fontWeight: 700, color: '#0F2044' }}>
            {editMode && onChange ? (
              <input
                type="number"
                min={0}
                value={row[k]}
                onChange={e => onChange({ ...row, [k]: Number(e.target.value) || 0 })}
                style={{
                  width: '64px',
                  padding: '0.25rem 0.4rem',
                  borderRadius: '6px',
                  border: '1px solid #93C5FD',
                  textAlign: 'center',
                  fontWeight: 800,
                }}
              />
            ) : (
              <span
                style={{
                  display: 'inline-block',
                  minWidth: '32px',
                  padding: '0.15rem 0.5rem',
                  borderRadius: '8px',
                  background: row[k] > 0 ? '#EFF6FF' : '#F1F5F9',
                  color: row[k] > 0 ? '#1D4ED8' : '#94A3B8',
                  fontWeight: 800,
                }}
              >
                {row[k]}
              </span>
            )}
          </td>
        ))}
        <td style={{ padding: '0.55rem 0.65rem', textAlign: 'center', fontWeight: 900, color: '#065F46', background: '#ECFDF5' }}>
          {customTotal !== undefined ? customTotal : sumMonthlyRow(row)}
        </td>
      </>
    );
  };

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', direction: 'rtl', color: '#64748B', fontWeight: 700 }}>
        ⏳ جاري تحميل بيانات التقرير الفصلي للتعليم الإلكتروني ٢٠٢٦-٢٠٢٧...
      </div>
    );
  }

  const cardStyle: React.CSSProperties = {
    background: '#ffffff',
    borderRadius: '14px',
    padding: '1.25rem',
    border: '1px solid #E2E8F0',
    boxShadow: '0 2px 10px rgba(15, 32, 68, 0.05)',
    marginBottom: '1.25rem',
  };

  const sectionHeaderStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.75rem',
    background: 'linear-gradient(135deg, #0F2044 0%, #1a3a6b 100%)',
    color: '#ffffff',
    padding: '0.75rem 1.1rem',
    borderRadius: '10px',
    marginBottom: '1rem',
    flexWrap: 'wrap',
  };

  const qTagStyle: React.CSSProperties = {
    display: 'inline-block',
    background: '#DBEAFE',
    color: '#1E40AF',
    fontWeight: 900,
    fontSize: '0.7rem',
    padding: '0.12rem 0.5rem',
    borderRadius: '6px',
    marginLeft: '0.45rem',
    direction: 'ltr',
  };

  const thStyle: React.CSSProperties = {
    padding: '0.65rem 0.7rem',
    background: '#0F2044',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: '0.78rem',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  };

  const showBasic = activeTab === 'all' || activeTab === 'basic';
  const showStaff = activeTab === 'all' || activeTab === 'staff';
  const showStudentsParents = activeTab === 'all' || activeTab === 'students_parents';
  const showAdditional = activeTab === 'all' || activeTab === 'additional';

  return (
    <div style={{ padding: '1.35rem', direction: 'rtl', maxWidth: '1440px', margin: '0 auto' }}>
      {/* ─── TOP HERO BANNER ─────────────────────────────────────────────── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0F2044 0%, #1a3a6b 55%, #0284C7 100%)',
          borderRadius: '16px',
          padding: '1.4rem 1.6rem',
          color: '#ffffff',
          marginBottom: '1.25rem',
          boxShadow: '0 10px 28px rgba(15, 32, 68, 0.22)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
            <span
              style={{
                background: 'rgba(56, 189, 248, 0.22)',
                border: '1px solid rgba(125, 211, 252, 0.45)',
                color: '#E0F2FE',
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 800,
              }}
            >
              🏛️ وزارة التربية والتعليم والتعليم العالي — قطر
            </span>
            <span
              style={{
                background: 'rgba(16, 185, 129, 0.25)',
                border: '1px solid rgba(110, 231, 183, 0.5)',
                color: '#D1FAE5',
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                fontSize: '0.72rem',
                fontWeight: 800,
              }}
            >
              ✓ تقرير فصلي معتمد ومكتمل (Q1 – Q40)
            </span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900, lineHeight: 1.35 }}>
            📑 التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — الفصل الدراسي الأول ٢٠٢٦-٢٠٢٧
          </h1>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.82rem', color: '#BAE6FD', fontWeight: 600 }}>
            مدرسة {current.basicInfo.schoolName} · منسق المشاريع: أ. {current.basicInfo.coordinatorName} · أخصائي التعليم الإلكتروني: أ. {current.basicInfo.specialistName}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => printSemesterReport(current)}
            style={{
              background: '#ffffff',
              color: '#0F2044',
              border: 'none',
              borderRadius: '10px',
              padding: '0.6rem 1rem',
              fontWeight: 800,
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            }}
          >
            🖨️ طباعة التقرير الرسمي (PDF)
          </button>

          <button
            type="button"
            onClick={exportToExcel}
            style={{
              background: 'rgba(16, 185, 129, 0.22)',
              color: '#ECFDF5',
              border: '1px solid rgba(110, 231, 183, 0.5)',
              borderRadius: '10px',
              padding: '0.6rem 1rem',
              fontWeight: 800,
              fontSize: '0.8rem',
              cursor: 'pointer',
            }}
          >
            📥 تصدير Excel
          </button>

          {isAdmin && !editMode && (
            <button
              type="button"
              onClick={() => {
                setDraft(structuredClone(report));
                setEditMode(true);
              }}
              style={{
                background: 'rgba(250, 204, 21, 0.22)',
                color: '#FEF9C3',
                border: '1px solid rgba(253, 224, 71, 0.5)',
                borderRadius: '10px',
                padding: '0.6rem 1rem',
                fontWeight: 800,
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              ✏️ تعديل البيانات
            </button>
          )}

          {isAdmin && editMode && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                style={{
                  background: '#10B981',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '0.6rem 1rem',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                }}
              >
                {saving ? '⏳ جاري الحفظ...' : '💾 حفظ التعديلات'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(structuredClone(report));
                  setEditMode(false);
                }}
                style={{
                  background: 'rgba(255,255,255,0.15)',
                  color: '#ffffff',
                  border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: '10px',
                  padding: '0.6rem 0.9rem',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                }}
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleResetDefault}
                style={{
                  background: 'rgba(239, 68, 68, 0.25)',
                  color: '#FEE2E2',
                  border: '1px solid rgba(252, 165, 165, 0.45)',
                  borderRadius: '10px',
                  padding: '0.6rem 0.9rem',
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                }}
              >
                ↺ استعادة الأصل
              </button>
            </>
          )}
        </div>
      </div>

      {/* ─── EXECUTIVE KPI CARDS ─────────────────────────────────────────── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: '0.85rem',
          marginBottom: '1.25rem',
        }}
      >
        {[
          { icon: '🎓', label: 'العدد الكلي للطلبة', value: `${current.basicInfo.totalStudents}`, sub: 'مرحلة ثانوي — بنين (تخصصية)', color: '#0F2044', bg: '#F8FAFC' },
          { icon: '👨‍🏫', label: 'العدد الكلي للمعلمين', value: `${current.staffDev.totalTeachers}`, sub: `منهم ${current.newTeachersDev.newTeachersCount} معلمين مستجدين`, color: '#0369A1', bg: '#F0F9FF' },
          { icon: '📚', label: 'ساعات التطوير الذاتي', value: `${stats.selfDevHours} ساعة`, sub: `${current.basicInfo.selfDevTopics.length} برامج وشهادات دولية`, color: '#7C3AED', bg: '#F5F3FF' },
          { icon: '🏫', label: 'ساعات التدريب المقدمة', value: `${stats.totalTrainingHours} ساعة`, sub: `معلمون ${stats.teacherHours} · مستجدون ${stats.newTeacherHours} · إداريون ${stats.adminHours}`, color: '#059669', bg: '#ECFDF5' },
          { icon: '🗓️', label: 'إجمالي الورش المنفذة', value: `${stats.totalWorkshops} ورشة`, sub: `${current.staffDev.teacherWorkshops.length} معلمين · ${current.staffDev.adminWorkshops.length} إداريين · ${current.studentsDev.workshops.length} طلبة · ${current.parentsDev.workshops.length} أولياء أمور`, color: '#0284C7', bg: '#EFF6FF' },
          { icon: '💻', label: 'تفعيل الأجهزة والمعامل', value: `${stats.totalLabLessons} حصة`, sub: '100 حصة شهرياً (سبتمبر – ديسمبر)', color: '#D97706', bg: '#FFFBEB' },
          { icon: '📊', label: 'حصص التعليم الإلكتروني', value: current.staffDev.eLearningLessonTeachersPercent.total, sub: `سبتمبر ${current.staffDev.eLearningLessonTeachersPercent.september} · أكتوبر ${current.staffDev.eLearningLessonTeachersPercent.october} · نوفمبر ${current.staffDev.eLearningLessonTeachersPercent.november}`, color: '#BE185D', bg: '#FDF2F8' },
          { icon: '🚀', label: 'المبادرات والحلول المنفذة', value: `${stats.totalInitiatives} مبادرة`, sub: `حل ${stats.resolvedChallenges} من ${current.additionalInfo.challenges.length} تحديات`, color: '#047857', bg: '#ECFDF5' },
        ].map(k => (
          <div
            key={k.label}
            style={{
              background: '#ffffff',
              borderRadius: '13px',
              padding: '0.95rem 1rem',
              border: '1px solid #E2E8F0',
              borderTop: `4px solid ${k.color}`,
              boxShadow: '0 2px 8px rgba(15,32,68,0.04)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#475569' }}>{k.label}</span>
              <span style={{ fontSize: '1.1rem', background: k.bg, width: '28px', height: '28px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                {k.icon}
              </span>
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 900, color: k.color, lineHeight: 1.2 }}>{k.value}</div>
            <div style={{ fontSize: '0.67rem', color: '#64748B', marginTop: '0.25rem', fontWeight: 600 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* ─── SECTION FILTER TABS ─────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          gap: '0.5rem',
          flexWrap: 'wrap',
          marginBottom: '1.25rem',
          background: '#ffffff',
          padding: '0.55rem',
          borderRadius: '12px',
          border: '1px solid #E2E8F0',
        }}
      >
        {(
          [
            ['all', '📋 عرض التقرير كاملاً'],
            ['basic', '🏛️ المعلومات الأساسية والتطوير الذاتي (Q1–Q13)'],
            ['staff', '👨‍🏫 المستجدون والمعلمون والإداريون (Q14–Q25)'],
            ['students_parents', '🎓 الطلبة وأولياء الأمور (Q26–Q33)'],
            ['additional', '⚡ التحديات والمهام والتحفيز (Q37–Q40)'],
          ] as [SectionTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            style={{
              padding: '0.55rem 0.95rem',
              borderRadius: '9px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.79rem',
              fontWeight: 800,
              background: activeTab === id ? 'linear-gradient(135deg, #0F2044 0%, #0284C7 100%)' : '#F1F5F9',
              color: activeTab === id ? '#ffffff' : '#334155',
              transition: 'all 0.15s',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ─── SECTION 1: BASIC INFO & SELF-DEVELOPMENT (Q1-Q13) ──────────── */}
      {showBasic && (
        <div style={cardStyle}>
          <div style={sectionHeaderStyle}>
            <div style={{ fontWeight: 900, fontSize: '1rem' }}>🏛️ أولاً: المعلومات الأساسية والتطوير الذاتي للمنسق</div>
            <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>الأسئلة Q1 – Q13</span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '0.75rem',
              marginBottom: '1.25rem',
            }}
          >
            {[
              { q: 'Q1', label: 'اسم المدرسة', value: current.basicInfo.schoolName, field: 'schoolName' as const, type: 'text' },
              { q: 'Q2', label: 'اسم منسق المشاريع الإلكترونية', value: current.basicInfo.coordinatorName, field: 'coordinatorName' as const, type: 'text' },
              { q: 'Q3', label: 'اسم أخصائي التعليم الإلكتروني للمدرسة', value: current.basicInfo.specialistName, field: 'specialistName' as const, type: 'text' },
              { q: 'Q4', label: 'المرحلة الدراسية', value: current.basicInfo.educationStage, field: 'educationStage' as const, type: 'text' },
              { q: 'Q5', label: 'نوع الطلبة', value: current.basicInfo.studentGender, field: 'studentGender' as const, type: 'text' },
              { q: 'Q6', label: 'نمط المدرسة', value: current.basicInfo.schoolType, field: 'schoolType' as const, type: 'text' },
              { q: 'Q9', label: 'عدد الطلبة الكلي', value: current.basicInfo.totalStudents, field: 'totalStudents' as const, type: 'number' },
              { q: 'Q10', label: 'عدد منسقي المشاريع الإلكترونية', value: current.basicInfo.coordinatorsCount, field: 'coordinatorsCount' as const, type: 'number' },
            ].map(item => (
              <div
                key={item.q}
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '10px',
                  padding: '0.75rem 0.9rem',
                }}
              >
                <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 700, marginBottom: '0.3rem' }}>
                  <span style={qTagStyle}>{item.q}</span>
                  {item.label}
                </div>
                {editMode ? (
                  <input
                    type={item.type}
                    className="form-input"
                    value={item.value}
                    onChange={e =>
                      setDraft(prev => ({
                        ...prev,
                        basicInfo: {
                          ...prev.basicInfo,
                          [item.field]: item.type === 'number' ? Number(e.target.value) || 0 : e.target.value,
                        },
                      }))
                    }
                    style={{ fontSize: '0.84rem', fontWeight: 800, padding: '0.4rem 0.6rem' }}
                  />
                ) : (
                  <div style={{ fontSize: '0.92rem', fontWeight: 900, color: '#0F2044' }}>{item.value}</div>
                )}
              </div>
            ))}

            <div
              style={{
                background: '#F0FDF4',
                border: '1px solid #BBF7D0',
                borderRadius: '10px',
                padding: '0.75rem 0.9rem',
              }}
            >
              <div style={{ fontSize: '0.72rem', color: '#166534', fontWeight: 700, marginBottom: '0.3rem' }}>
                <span style={qTagStyle}>Q13</span>
                هل يوجد معلمون مستجدون؟
              </div>
              {editMode ? (
                <select
                  className="form-input"
                  value={draft.basicInfo.hasNewTeachers ? 'yes' : 'no'}
                  onChange={e =>
                    setDraft(prev => ({
                      ...prev,
                      basicInfo: { ...prev.basicInfo, hasNewTeachers: e.target.value === 'yes' },
                    }))
                  }
                >
                  <option value="yes">نعم</option>
                  <option value="no">لا</option>
                </select>
              ) : (
                <span
                  style={{
                    display: 'inline-block',
                    background: current.basicInfo.hasNewTeachers ? '#DCFCE7' : '#FEE2E2',
                    color: current.basicInfo.hasNewTeachers ? '#166534' : '#991B1B',
                    padding: '0.2rem 0.75rem',
                    borderRadius: '999px',
                    fontWeight: 900,
                    fontSize: '0.82rem',
                  }}
                >
                  {current.basicInfo.hasNewTeachers ? '✓ نعم (8 معلمين مستجدين)' : 'لا'}
                </span>
              )}
            </div>
          </div>

          {/* Q12: Self-development hours */}
          <div style={{ marginTop: '0.5rem' }}>
            <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.65rem' }}>
              <span style={qTagStyle}>Q12</span>
              عدد ساعات التطوير الذاتي والمواضيع التي تم التطوير بها — الإجمالي:{' '}
              <span style={{ color: '#0284C7' }}>{stats.selfDevHours} ساعة تدريبية</span>
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, width: '50px' }}>#</th>
                    <th style={{ ...thStyle, width: '120px' }}>عدد الساعات</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>موضوع التطوير الذاتي</th>
                  </tr>
                </thead>
                <tbody>
                  {current.basicInfo.selfDevTopics.map((item, idx) => (
                    <tr key={item.id} style={{ background: idx % 2 === 0 ? '#fff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '0.6rem', textAlign: 'center', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'center' }}>
                        {editMode ? (
                          <input
                            type="number"
                            min={0}
                            value={item.hours}
                            onChange={e =>
                              setDraft(prev => ({
                                ...prev,
                                basicInfo: {
                                  ...prev.basicInfo,
                                  selfDevTopics: prev.basicInfo.selfDevTopics.map(x =>
                                    x.id === item.id ? { ...x, hours: Number(e.target.value) || 0 } : x
                                  ),
                                },
                              }))
                            }
                            style={{ width: '70px', textAlign: 'center', padding: '0.25rem', borderRadius: '6px', border: '1px solid #93C5FD', fontWeight: 800 }}
                          />
                        ) : (
                          <span style={{ background: '#EDE9FE', color: '#5B21B6', padding: '0.2rem 0.65rem', borderRadius: '999px', fontWeight: 900 }}>
                            {item.hours} ساعات
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.6rem 0.85rem', fontWeight: 800, color: '#0F2044', direction: 'ltr', textAlign: 'left' }}>
                        {editMode ? (
                          <input
                            type="text"
                            className="form-input"
                            value={item.topic}
                            onChange={e =>
                              setDraft(prev => ({
                                ...prev,
                                basicInfo: {
                                  ...prev.basicInfo,
                                  selfDevTopics: prev.basicInfo.selfDevTopics.map(x =>
                                    x.id === item.id ? { ...x, topic: e.target.value } : x
                                  ),
                                },
                              }))
                            }
                          />
                        ) : (
                          item.topic
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ─── SECTION 2 & 3: NEW TEACHERS, TEACHERS & ADMIN STAFF (Q14-Q25) ── */}
      {showStaff && (
        <>
          {/* Monthly Training Chart */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 900, color: '#0F2044' }}>
                  📊 التوزيع الشهري لساعات التطوير المهني والتمكين الرقمي (سبتمبر – ديسمبر 2026)
                </h3>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.75rem', color: '#64748B' }}>
                  مقارنة الساعات التدريبية المقدمة لجميع الفئات المستهدفة خلال الفصل الدراسي الأول
                </p>
              </div>
              <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 800 }}>
                إجمالي ساعات الفصل: {stats.totalTrainingHours} ساعة
              </span>
            </div>
            <div style={{ width: '100%', height: '270px', direction: 'ltr' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyChartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fontWeight: 700, fill: '#334155' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px', fontWeight: 700 }} />
                  <Bar dataKey="المعلمون المستجدون" fill="#0F2044" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="المعلمون" fill="#0284C7" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="الإداريون" fill="#7C3AED" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="الطلبة" fill="#10B981" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="أولياء الأمور" fill="#F59E0B" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Section 2: New Teachers */}
          <div style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <div style={{ fontWeight: 900, fontSize: '1rem' }}>🌟 ثانياً: تطوير المهارات الرقمية للمعلمين المستجدين</div>
              <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>الأسئلة Q14 – Q15</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.9rem', flexWrap: 'wrap' }}>
              <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '10px', padding: '0.6rem 1rem', fontWeight: 800, color: '#0369A1', fontSize: '0.86rem' }}>
                <span style={qTagStyle}>Q14</span>
                عدد المعلمين المستجدين:{' '}
                {editMode ? (
                  <input
                    type="number"
                    min={0}
                    value={draft.newTeachersDev.newTeachersCount}
                    onChange={e =>
                      setDraft(prev => ({
                        ...prev,
                        newTeachersDev: { ...prev.newTeachersDev, newTeachersCount: Number(e.target.value) || 0 },
                      }))
                    }
                    style={{ width: '65px', textAlign: 'center', padding: '0.2rem', borderRadius: '6px', border: '1px solid #38BDF8', fontWeight: 900 }}
                  />
                ) : (
                  <strong style={{ fontSize: '1.05rem', color: '#0F2044' }}>{current.newTeachersDev.newTeachersCount} معلمين</strong>
                )}
              </div>
              <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '10px', padding: '0.6rem 1rem', fontWeight: 800, color: '#065F46', fontSize: '0.84rem' }}>
                إجمالي ساعات الجلسات للمستجدين: <strong>{stats.newTeacherHours} ساعة</strong>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'right' }}>
                      <span style={{ ...qTagStyle, background: 'rgba(255,255,255,0.18)', color: '#fff' }}>Q15</span>
                      التطوير المهني للمعلمين المستجدين
                    </th>
                    <th style={thStyle}>سبتمبر</th>
                    <th style={thStyle}>أكتوبر</th>
                    <th style={thStyle}>نوفمبر</th>
                    <th style={thStyle}>ديسمبر</th>
                    <th style={{ ...thStyle, background: '#065F46' }}>المجموع</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد ساعات الجلسات المقدمة للمعلمين المستجدين
                    </td>
                    {renderMonthlyCells(current.newTeachersDev.monthlyHours, next =>
                      setDraft(prev => ({ ...prev, newTeachersDev: { ...prev.newTeachersDev, monthlyHours: next } }))
                    )}
                  </tr>
                  <tr style={{ background: '#F8FAFC' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد المعلمين المستجدين المستفيدين من التدريب
                    </td>
                    {renderMonthlyCells(
                      current.newTeachersDev.monthlyBeneficiaries,
                      next =>
                        setDraft(prev => ({
                          ...prev,
                          newTeachersDev: { ...prev.newTeachersDev, monthlyBeneficiaries: next },
                        })),
                      `${current.newTeachersDev.newTeachersCount} (تغطية 100%)`
                    )}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Teachers & Admins */}
          <div style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <div style={{ fontWeight: 900, fontSize: '1rem' }}>👨‍🏫 ثالثاً: تطوير المهارات الرقمية للمعلمين والإداريين</div>
              <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>الأسئلة Q16 – Q25</span>
            </div>

            {/* Q16 & Q17 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '1rem', marginBottom: '1.15rem' }}>
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '0.9rem' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.5rem' }}>
                  <span style={qTagStyle}>Q16</span>
                  العدد الكلي للمعلمين بالمدرسة
                </div>
                {editMode ? (
                  <input
                    type="number"
                    className="form-input"
                    value={draft.staffDev.totalTeachers}
                    onChange={e =>
                      setDraft(prev => ({
                        ...prev,
                        staffDev: { ...prev.staffDev, totalTeachers: Number(e.target.value) || 0 },
                      }))
                    }
                  />
                ) : (
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0284C7' }}>{current.staffDev.totalTeachers} معلماً</div>
                )}
              </div>

              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '0.9rem' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.5rem' }}>
                  <span style={qTagStyle}>Q17</span>
                  تنفيذ برامج التطوير المهني وفقاً للخطة المعتمدة
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.45rem' }}>
                  {(
                    [
                      ['september', 'سبتمبر'],
                      ['october', 'أكتوبر'],
                      ['november', 'نوفمبر'],
                      ['december', 'ديسمبر'],
                    ] as const
                  ).map(([k, lbl]) => {
                    const yes = current.staffDev.planExecution[k];
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={!editMode}
                        onClick={() =>
                          editMode &&
                          setDraft(prev => ({
                            ...prev,
                            staffDev: {
                              ...prev.staffDev,
                              planExecution: { ...prev.staffDev.planExecution, [k]: !yes },
                            },
                          }))
                        }
                        style={{
                          padding: '0.45rem 0.35rem',
                          borderRadius: '8px',
                          border: `1px solid ${yes ? '#86EFAC' : '#FECACA'}`,
                          background: yes ? '#DCFCE7' : '#FEE2E2',
                          color: yes ? '#166534' : '#991B1B',
                          fontWeight: 800,
                          fontSize: '0.75rem',
                          cursor: editMode ? 'pointer' : 'default',
                          textAlign: 'center',
                        }}
                      >
                        <div>{lbl}</div>
                        <div style={{ fontSize: '0.72rem', marginTop: '2px' }}>{yes ? '✓ نعم' : '✗ لا'}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Q18 Domains */}
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '11px', padding: '0.95rem', marginBottom: '1.15rem' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.6rem' }}>
                <span style={qTagStyle}>Q18</span>
                مجالات الورش التي تم تقديمها للمعلمين
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.65rem' }}>
                {current.staffDev.teacherWorkshopDomains.map((d, i) => (
                  <span
                    key={i}
                    style={{
                      background: '#DCFCE7',
                      color: '#166534',
                      border: '1px solid #86EFAC',
                      padding: '0.3rem 0.75rem',
                      borderRadius: '999px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                    }}
                  >
                    ✓ {d}
                  </span>
                ))}
              </div>
              <div style={{ fontSize: '0.73rem', color: '#64748B', fontWeight: 700, marginBottom: '0.4rem' }}>
                موضوعات ومسارات تخصصية إضافية (Other):
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', direction: 'ltr', justifyContent: 'flex-end' }}>
                {current.staffDev.teacherWorkshopOtherDomains.map((d, i) => (
                  <span
                    key={i}
                    style={{
                      background: '#EFF6FF',
                      color: '#1E3A8A',
                      border: '1px solid #BFDBFE',
                      padding: '0.24rem 0.65rem',
                      borderRadius: '8px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                    }}
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>

            {/* Q19 & Q20 Monthly Tables */}
            <div style={{ overflowX: 'auto', marginBottom: '1.25rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'right' }}>
                      <span style={{ ...qTagStyle, background: 'rgba(255,255,255,0.18)', color: '#fff' }}>Q19–Q20</span>
                      التطوير المهني الشهري للمعلمين والإداريين
                    </th>
                    <th style={thStyle}>سبتمبر</th>
                    <th style={thStyle}>أكتوبر</th>
                    <th style={thStyle}>نوفمبر</th>
                    <th style={thStyle}>ديسمبر</th>
                    <th style={{ ...thStyle, background: '#065F46' }}>الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد الساعات التدريبية المقدمة للمعلمين وفقاً للخطة (Q19)
                    </td>
                    {renderMonthlyCells(current.staffDev.teacherMonthlyHours, next =>
                      setDraft(prev => ({ ...prev, staffDev: { ...prev.staffDev, teacherMonthlyHours: next } }))
                    )}
                  </tr>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد المعلمين المستفيدين من ورش التطوير المهني (Q19)
                    </td>
                    {renderMonthlyCells(
                      current.staffDev.teacherMonthlyBeneficiaries,
                      next =>
                        setDraft(prev => ({ ...prev, staffDev: { ...prev.staffDev, teacherMonthlyBeneficiaries: next } })),
                      `${current.staffDev.totalTeachers} معلماً`
                    )}
                  </tr>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد الساعات التدريبية المقدمة للإداريين وفقاً للخطة (Q20)
                    </td>
                    {renderMonthlyCells(current.staffDev.adminMonthlyHours, next =>
                      setDraft(prev => ({ ...prev, staffDev: { ...prev.staffDev, adminMonthlyHours: next } }))
                    )}
                  </tr>
                  <tr style={{ background: '#F8FAFC' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد الإداريين المستفيدين من ورش التطوير المهني (Q20)
                    </td>
                    {renderMonthlyCells(
                      current.staffDev.adminMonthlyBeneficiaries,
                      next =>
                        setDraft(prev => ({ ...prev, staffDev: { ...prev.staffDev, adminMonthlyBeneficiaries: next } })),
                      '20 إدارياً'
                    )}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Q21 Teacher Workshops */}
            <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.6rem' }}>
              <span style={qTagStyle}>Q21</span>
              بيانات ورش التطوير المهني للمعلمين ({current.staffDev.teacherWorkshops.length} ورش — {stats.teacherHours} ساعة تدريبية)
            </h3>
            <div style={{ overflowX: 'auto', marginBottom: '1.25rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, width: '45px' }}>#</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>اسم الورشة</th>
                    <th style={thStyle}>تاريخ التقديم</th>
                    <th style={thStyle}>فئة الورشة</th>
                    <th style={thStyle}>عدد الساعات</th>
                    <th style={thStyle}>عدد الحضور</th>
                  </tr>
                </thead>
                <tbody>
                  {current.staffDev.teacherWorkshops.map((w, idx) => (
                    <tr key={w.id} style={{ background: idx % 2 === 0 ? '#fff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>{w.name}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', color: '#475569', direction: 'ltr' }}>{w.date}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center' }}>
                        <span
                          style={{
                            background: w.category === 'تخصصية' ? '#DBEAFE' : '#FEF3C7',
                            color: w.category === 'تخصصية' ? '#1E40AF' : '#92400E',
                            padding: '0.18rem 0.6rem',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                          }}
                        >
                          {w.category}
                        </span>
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#0284C7' }}>{w.hours}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#065F46' }}>{w.attendees}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Q22 Admin Workshops */}
            <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.6rem' }}>
              <span style={qTagStyle}>Q22</span>
              بيانات ورش التطوير المهني للإداريين ({current.staffDev.adminWorkshops.length} ورش — {stats.adminHours} ساعات تدريبية)
            </h3>
            <div style={{ overflowX: 'auto', marginBottom: '1.25rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, width: '45px' }}>#</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>اسم الورشة</th>
                    <th style={thStyle}>تاريخ التقديم</th>
                    <th style={thStyle}>فئة الورشة</th>
                    <th style={thStyle}>عدد الساعات</th>
                    <th style={thStyle}>عدد الحضور</th>
                  </tr>
                </thead>
                <tbody>
                  {current.staffDev.adminWorkshops.map((w, idx) => (
                    <tr key={w.id} style={{ background: idx % 2 === 0 ? '#fff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>{w.name}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', color: '#475569', direction: 'ltr' }}>{w.date}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center' }}>
                        <span style={{ background: '#EDE9FE', color: '#5B21B6', padding: '0.18rem 0.6rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                          {w.category}
                        </span>
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#0284C7' }}>{w.hours}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#065F46' }}>{w.attendees}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Q23 & Q24 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
              <div style={{ background: '#FDF2F8', border: '1px solid #FBCFE8', borderRadius: '12px', padding: '1rem' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#831843', marginBottom: '0.65rem' }}>
                  <span style={qTagStyle}>Q23</span>
                  نسبة المعلمين الذين قدموا حصص التعليم الإلكتروني
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.4rem', textAlign: 'center' }}>
                  {[
                    ['سبتمبر', current.staffDev.eLearningLessonTeachersPercent.september],
                    ['أكتوبر', current.staffDev.eLearningLessonTeachersPercent.october],
                    ['نوفمبر', current.staffDev.eLearningLessonTeachersPercent.november],
                    ['ديسمبر', current.staffDev.eLearningLessonTeachersPercent.december],
                    ['الكلية', current.staffDev.eLearningLessonTeachersPercent.total],
                  ].map(([m, val], i) => (
                    <div
                      key={m}
                      style={{
                        background: i === 4 ? '#BE185D' : '#ffffff',
                        color: i === 4 ? '#ffffff' : '#0F2044',
                        borderRadius: '8px',
                        padding: '0.45rem 0.25rem',
                        border: i === 4 ? 'none' : '1px solid #F9A8D4',
                      }}
                    >
                      <div style={{ fontSize: '0.68rem', opacity: i === 4 ? 0.9 : 0.7, fontWeight: 700 }}>{m}</div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 900 }}>{val}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '1rem' }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#92400E', marginBottom: '0.65rem' }}>
                  <span style={qTagStyle}>Q24</span>
                  عدد الحصص التي تم فيها تفعيل الأجهزة اللوحية أو معامل الحاسب الآلي
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.4rem', textAlign: 'center' }}>
                  {[
                    ['سبتمبر', current.staffDev.labTabletLessonsCount.september],
                    ['أكتوبر', current.staffDev.labTabletLessonsCount.october],
                    ['نوفمبر', current.staffDev.labTabletLessonsCount.november],
                    ['ديسمبر', current.staffDev.labTabletLessonsCount.december],
                    ['الإجمالي', stats.totalLabLessons],
                  ].map(([m, val], i) => (
                    <div
                      key={String(m)}
                      style={{
                        background: i === 4 ? '#D97706' : '#ffffff',
                        color: i === 4 ? '#ffffff' : '#0F2044',
                        borderRadius: '8px',
                        padding: '0.45rem 0.25rem',
                        border: i === 4 ? 'none' : '1px solid #FCD34D',
                      }}
                    >
                      <div style={{ fontSize: '0.68rem', opacity: i === 4 ? 0.9 : 0.7, fontWeight: 700 }}>{m}</div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 900 }}>{val}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Q25 Teacher Initiatives */}
            <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '12px', padding: '1rem 1.15rem' }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#0F2044', marginBottom: '0.65rem' }}>
                <span style={qTagStyle}>Q25</span>
                مبادرات وأنشطة منسق المشاريع الإلكترونية لتعزيز المهارات الرقمية للمعلمين ({current.staffDev.teacherInitiatives.length} مبادرات)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', direction: 'ltr', textAlign: 'left' }}>
                {current.staffDev.teacherInitiatives.map((init, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #E0F2FE',
                      borderLeft: '4px solid #0284C7',
                      borderRadius: '9px',
                      padding: '0.6rem 0.85rem',
                      fontSize: '0.82rem',
                      color: '#1E293B',
                      fontWeight: 600,
                      display: 'flex',
                      gap: '0.6rem',
                      alignItems: 'flex-start',
                    }}
                  >
                    <span style={{ background: '#0284C7', color: '#fff', borderRadius: '999px', minWidth: '22px', height: '22px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 800 }}>
                      {idx + 1}
                    </span>
                    <span>{init}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ─── SECTION 4 & 5: STUDENTS & PARENTS (Q26-Q33) ─────────────────── */}
      {showStudentsParents && (
        <>
          {/* Section 4: Students */}
          <div style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <div style={{ fontWeight: 900, fontSize: '1rem' }}>🎓 رابعاً: تطوير المهارات الرقمية للطلبة</div>
              <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>الأسئلة Q26 – Q29</span>
            </div>

            {/* Q26 */}
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.5rem' }}>
                <span style={qTagStyle}>Q26</span>
                مجالات الورش المقدمة للطلبة
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {current.studentsDev.domains.map((d, i) => (
                  <span
                    key={i}
                    style={{
                      background: '#ECFDF5',
                      color: '#065F46',
                      border: '1px solid #A7F3D0',
                      padding: '0.32rem 0.8rem',
                      borderRadius: '999px',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                    }}
                  >
                    🎯 {d}
                  </span>
                ))}
              </div>
            </div>

            {/* Q27 */}
            <div style={{ overflowX: 'auto', marginBottom: '1.15rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'right' }}>
                      <span style={{ ...qTagStyle, background: 'rgba(255,255,255,0.18)', color: '#fff' }}>Q27</span>
                      التطوير المهني والتمكين الرقمي للطلبة
                    </th>
                    <th style={thStyle}>سبتمبر</th>
                    <th style={thStyle}>أكتوبر</th>
                    <th style={thStyle}>نوفمبر</th>
                    <th style={thStyle}>ديسمبر</th>
                    <th style={{ ...thStyle, background: '#065F46' }}>الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد الساعات التدريبية لتمكين المهارات الرقمية للطلبة
                    </td>
                    {renderMonthlyCells(current.studentsDev.monthlyHours, next =>
                      setDraft(prev => ({ ...prev, studentsDev: { ...prev.studentsDev, monthlyHours: next } }))
                    )}
                  </tr>
                  <tr style={{ background: '#F8FAFC' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد الطلبة المستفيدين من الورش المقدمة
                    </td>
                    {renderMonthlyCells(current.studentsDev.monthlyBeneficiaries, next =>
                      setDraft(prev => ({ ...prev, studentsDev: { ...prev.studentsDev, monthlyBeneficiaries: next } }))
                    )}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Q28 Student Workshops */}
            <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.6rem' }}>
              <span style={qTagStyle}>Q28</span>
              بيانات ورش التطوير المهني للطلبة ({current.studentsDev.workshops.length} ورش)
            </h3>
            <div style={{ overflowX: 'auto', marginBottom: '1.2rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, width: '45px' }}>#</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>اسم الورشة</th>
                    <th style={thStyle}>تاريخ التقديم</th>
                    <th style={thStyle}>فئة الورشة</th>
                    <th style={thStyle}>عدد الساعات</th>
                    <th style={thStyle}>عدد الحضور</th>
                  </tr>
                </thead>
                <tbody>
                  {current.studentsDev.workshops.map((w, idx) => (
                    <tr key={w.id} style={{ background: idx % 2 === 0 ? '#fff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>{w.name}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', color: '#475569', direction: 'ltr' }}>{w.date}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center' }}>
                        <span style={{ background: '#DCFCE7', color: '#166534', padding: '0.18rem 0.6rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                          {w.category}
                        </span>
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#0284C7' }}>{w.hours}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#065F46' }}>{w.attendees}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Q29 Student Initiatives */}
            <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
              <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#065F46', marginBottom: '0.65rem' }}>
                <span style={qTagStyle}>Q29</span>
                مبادرات وأنشطة منسق المشاريع الإلكترونية لتعزيز المهارات الرقمية للطلبة ({current.studentsDev.initiatives.length} مبادرات)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', direction: 'ltr', textAlign: 'left' }}>
                {current.studentsDev.initiatives.map((init, idx) => (
                  <div
                    key={idx}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #DCFCE7',
                      borderLeft: '4px solid #10B981',
                      borderRadius: '9px',
                      padding: '0.6rem 0.85rem',
                      fontSize: '0.82rem',
                      color: '#1E293B',
                      fontWeight: 600,
                      display: 'flex',
                      gap: '0.6rem',
                      alignItems: 'flex-start',
                    }}
                  >
                    <span style={{ background: '#10B981', color: '#fff', borderRadius: '999px', minWidth: '22px', height: '22px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 800 }}>
                      {idx + 1}
                    </span>
                    <span>{init}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Section 5: Parents */}
          <div style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <div style={{ fontWeight: 900, fontSize: '1rem' }}>👨‍👩‍👦 خامساً: تطوير المهارات الرقمية لأولياء الأمور</div>
              <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>الأسئلة Q30 – Q33</span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', marginBottom: '1rem' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0F2044' }}>
                <span style={qTagStyle}>Q30</span>
                مجالات الورش:
              </span>
              {[...current.parentsDev.domains, ...current.parentsDev.otherDomains].map((d, i) => (
                <span
                  key={i}
                  style={{
                    background: '#FEF3C7',
                    color: '#92400E',
                    border: '1px solid #FDE68A',
                    padding: '0.28rem 0.75rem',
                    borderRadius: '999px',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                  }}
                >
                  🛡️ {d}
                </span>
              ))}
            </div>

            {/* Q31 */}
            <div style={{ overflowX: 'auto', marginBottom: '1.1rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'right' }}>
                      <span style={{ ...qTagStyle, background: 'rgba(255,255,255,0.18)', color: '#fff' }}>Q31</span>
                      التطوير المهني لأولياء الأمور
                    </th>
                    <th style={thStyle}>سبتمبر</th>
                    <th style={thStyle}>أكتوبر</th>
                    <th style={thStyle}>نوفمبر</th>
                    <th style={thStyle}>ديسمبر</th>
                    <th style={{ ...thStyle, background: '#065F46' }}>العدد الكلي</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد الساعات التدريبية لتمكين المهارات الرقمية لأولياء الأمور
                    </td>
                    {renderMonthlyCells(current.parentsDev.monthlyHours, next =>
                      setDraft(prev => ({
                        ...prev,
                        parentsDev: { ...prev.parentsDev, monthlyHours: next, totalHours: sumMonthlyRow(next) },
                      }))
                    )}
                  </tr>
                  <tr style={{ background: '#F8FAFC' }}>
                    <td style={{ padding: '0.6rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>
                      عدد أولياء الأمور المستفيدين من الورش المقدمة
                    </td>
                    {renderMonthlyCells(current.parentsDev.monthlyBeneficiaries, next =>
                      setDraft(prev => ({
                        ...prev,
                        parentsDev: { ...prev.parentsDev, monthlyBeneficiaries: next, totalBeneficiaries: sumMonthlyRow(next) },
                      }))
                    )}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Q32 */}
            <h3 style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.55rem' }}>
              <span style={qTagStyle}>Q32</span>
              بيانات ورش التطوير المهني لأولياء الأمور
            </h3>
            <div style={{ overflowX: 'auto', marginBottom: '1rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, width: '45px' }}>#</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>اسم الورشة</th>
                    <th style={thStyle}>تاريخ التقديم</th>
                    <th style={thStyle}>فئة الورشة</th>
                    <th style={thStyle}>عدد الساعات</th>
                    <th style={thStyle}>عدد الحضور</th>
                  </tr>
                </thead>
                <tbody>
                  {current.parentsDev.workshops.map((w, idx) => (
                    <tr key={w.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                      <td style={{ padding: '0.55rem 0.75rem', fontWeight: 800, color: '#0F2044' }}>{w.name}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', color: '#475569', direction: 'ltr' }}>{w.date}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center' }}>
                        <span style={{ background: '#FEF3C7', color: '#92400E', padding: '0.18rem 0.6rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800 }}>
                          {w.category}
                        </span>
                      </td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#0284C7' }}>{w.hours}</td>
                      <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#065F46' }}>{w.attendees}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Q33 */}
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.83rem', fontWeight: 800, color: '#334155' }}>
                <span style={qTagStyle}>Q33</span>
                هل لديك ممارسة تعليمية رقمية رائدة في المدارس في مجال التعليم الإلكتروني؟
              </span>
              <span
                style={{
                  background: current.parentsDev.hasLeadingPractice ? '#DCFCE7' : '#F1F5F9',
                  color: current.parentsDev.hasLeadingPractice ? '#166534' : '#475569',
                  padding: '0.22rem 0.85rem',
                  borderRadius: '999px',
                  fontWeight: 900,
                  fontSize: '0.8rem',
                }}
              >
                {current.parentsDev.hasLeadingPractice ? 'نعم' : 'لا'}
              </span>
            </div>
          </div>
        </>
      )}

      {/* ─── SECTION 6: CHALLENGES, EXTRA TASKS & MOTIVATION (Q37-Q40) ───── */}
      {showAdditional && (
        <div style={cardStyle}>
          <div style={sectionHeaderStyle}>
            <div style={{ fontWeight: 900, fontSize: '1rem' }}>⚡ سادساً: معلومات إضافية — التحديات والمهام والتحفيز</div>
            <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>الأسئلة Q37 – Q40</span>
          </div>

          {/* Q37 Challenges Table */}
          <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F2044', marginBottom: '0.6rem' }}>
            <span style={qTagStyle}>Q37</span>
            التحديات التي تواجه تنفيذ مشاريع التعليم الإلكتروني بالمدرسة وحلولها
          </h3>
          <div style={{ overflowX: 'auto', marginBottom: '1.25rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, width: '45px' }}>#</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>التحديات التي تواجه تنفيذ مشاريع التعليم الإلكتروني بالمدرسة</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>حلول ومقترحات لحل التحديات</th>
                  <th style={{ ...thStyle, width: '130px' }}>هل تم تنفيذ الحل؟</th>
                </tr>
              </thead>
              <tbody>
                {current.additionalInfo.challenges.map((c, idx) => (
                  <tr key={c.id} style={{ background: idx % 2 === 0 ? '#fff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                    <td style={{ padding: '0.65rem', textAlign: 'center', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                    <td style={{ padding: '0.65rem 0.8rem', fontWeight: 800, color: '#0F2044' }}>{c.challenge}</td>
                    <td style={{ padding: '0.65rem 0.8rem', color: '#334155', fontWeight: 600 }}>{c.solution}</td>
                    <td style={{ padding: '0.65rem', textAlign: 'center' }}>
                      {editMode ? (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft(prev => ({
                              ...prev,
                              additionalInfo: {
                                ...prev.additionalInfo,
                                challenges: prev.additionalInfo.challenges.map(x =>
                                  x.id === c.id ? { ...x, implemented: !x.implemented } : x
                                ),
                              },
                            }))
                          }
                          style={{
                            background: c.implemented ? '#DCFCE7' : '#FEE2E2',
                            color: c.implemented ? '#166534' : '#991B1B',
                            border: 'none',
                            borderRadius: '999px',
                            padding: '0.25rem 0.8rem',
                            fontWeight: 900,
                            cursor: 'pointer',
                          }}
                        >
                          {c.implemented ? '✓ نعم' : '✗ لا'}
                        </button>
                      ) : (
                        <span
                          style={{
                            background: c.implemented ? '#DCFCE7' : '#FEE2E2',
                            color: c.implemented ? '#166534' : '#991B1B',
                            border: `1px solid ${c.implemented ? '#86EFAC' : '#FECACA'}`,
                            padding: '0.22rem 0.8rem',
                            borderRadius: '999px',
                            fontWeight: 900,
                            fontSize: '0.76rem',
                          }}
                        >
                          {c.implemented ? '✓ نعم (تم التنفيذ)' : '✗ لا (قيد المتابعة)'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Q38, Q39, Q40 Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
            {/* Q38 */}
            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#0F2044', marginBottom: '0.6rem' }}>
                <span style={qTagStyle}>Q38</span>
                المهام الإضافية الموكلة لمنسق المشاريع
              </div>
              <ul style={{ margin: 0, padding: '0 1.15rem 0 0', color: '#334155', fontSize: '0.82rem', lineHeight: 1.8, fontWeight: 600 }}>
                {current.additionalInfo.extraTasks.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>

            {/* Q39 */}
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '1rem' }}>
              <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#92400E', marginBottom: '0.6rem' }}>
                <span style={qTagStyle}>Q39</span>
                تحفيز أطراف العملية التعليمية
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {current.additionalInfo.motivations.map((m, i) => (
                  <div
                    key={i}
                    style={{
                      background: '#ffffff',
                      border: '1px solid #FCD34D',
                      borderRadius: '9px',
                      padding: '0.55rem 0.8rem',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      color: '#78350F',
                    }}
                  >
                    🏆 {m}
                  </div>
                ))}
              </div>
            </div>

            {/* Q40 */}
            <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#065F46', marginBottom: '0.6rem' }}>
                  <span style={qTagStyle}>Q40</span>
                  تقرير نهاية الفصل الدراسي الأول لنظام قطر للتعليم
                </div>
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#047857', lineHeight: 1.6 }}>
                  هل تم إصدار تقرير نهاية الفصل الدراسي الأول لنظام قطر للتعليم؟
                </p>
              </div>
              <div style={{ marginTop: '0.85rem' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    background: current.additionalInfo.qesEndOfSemesterReportIssued ? '#059669' : '#DC2626',
                    color: '#ffffff',
                    padding: '0.4rem 1rem',
                    borderRadius: '999px',
                    fontWeight: 900,
                    fontSize: '0.85rem',
                  }}
                >
                  {current.additionalInfo.qesEndOfSemesterReportIssued ? '✅ نعم — تم الإصدار والاعتماد' : '❌ لم يصدر بعد'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '1.5rem',
            left: '1.5rem',
            background: '#0F2044',
            color: '#ffffff',
            padding: '0.75rem 1.25rem',
            borderRadius: '12px',
            fontWeight: 800,
            fontSize: '0.84rem',
            boxShadow: '0 10px 25px rgba(0,0,0,0.25)',
            zIndex: 9999,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
