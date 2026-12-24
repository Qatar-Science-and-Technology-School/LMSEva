'use client';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
import { ACADEMIC_YEARS, isSuperAdmin } from '@/lib/data';
import type { User } from '@/lib/data';
import { COLLECTIONS } from '@/lib/firestoreDb';
import { getActiveSemester } from '@/lib/semesterContext';
import {
  SEMESTER_CONFIG,
  createDefaultSemesterReport,
  loadSemesterReport,
  saveSemesterReport,
  sumMonthlyRow,
} from '@/lib/semesterReportData';
import type {
  SemesterKey,
  SemesterReportData,
  MonthlyMetricRow,
  ReportWorkshopRow,
  SemesterSyncSourceCounts,
} from '@/lib/semesterReportData';
import { syncSemesterReportWithSystem } from '@/lib/semesterReportSync';
import { printSemesterReport } from '@/lib/semesterReportPrinter';

interface Props {
  currentUser: User;
  selectedYear?: string;
}

type SectionTab = 'all' | 'basic' | 'staff' | 'students_parents' | 'additional';

export default function SemesterReportPage({ currentUser, selectedYear: propYear }: Props) {
  const isAdmin = isSuperAdmin(currentUser);

  const availableYears = useMemo(() => {
    const set = new Set<string>([...ACADEMIC_YEARS, '2026-2027', '2027-2028']);
    return Array.from(set).sort().reverse();
  }, []);

  const [reportYear, setReportYear] = useState<string>(
    propYear && propYear !== 'all' ? propYear : '2026-2027'
  );
  const [semesterKey, setSemesterKey] = useState<SemesterKey>(() => getActiveSemester());

  const [report, setReport] = useState<SemesterReportData>(() =>
    createDefaultSemesterReport(propYear && propYear !== 'all' ? propYear : '2026-2027', getActiveSemester())
  );
  const [draft, setDraft] = useState<SemesterReportData>(() =>
    createDefaultSemesterReport(propYear && propYear !== 'all' ? propYear : '2026-2027', getActiveSemester())
  );
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncCounts, setSyncCounts] = useState<SemesterSyncSourceCounts | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<SectionTab>('all');
  const [toast, setToast] = useState<string | null>(null);

  const editModeRef = useRef(editMode);
  useEffect(() => {
    editModeRef.current = editMode;
  }, [editMode]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Sync if global topbar academic year changes
  useEffect(() => {
    if (propYear && propYear !== 'all' && propYear !== reportYear) {
      setReportYear(propYear);
    }
  }, [propYear]);

  // Execute live sync with all LMS system modules
  const runLiveSync = useCallback(
    async (
      yearToSync: string,
      semToSync: SemesterKey,
      opts?: { showFeedback?: boolean; baseOverride?: SemesterReportData; includeHistoricalS1Seeds?: boolean }
    ) => {
      setSyncing(true);
      try {
        const base = opts?.baseOverride || (await loadSemesterReport(yearToSync, semToSync));
        const res = await syncSemesterReportWithSystem(base, yearToSync, semToSync, {
          includeHistoricalS1Seeds: opts?.includeHistoricalS1Seeds,
        });
        setReport(res.report);
        if (!editModeRef.current) {
          setDraft(structuredClone(res.report));
        }
        setSyncCounts(res.sourceCounts);
        setLastSyncedAt(res.report.syncMeta?.lastSyncedAt || new Date().toISOString());

        if (isAdmin && res.hasChanges) {
          await saveSemesterReport(res.report);
        }

        if (opts?.showFeedback) {
          const msg =
            res.addedCount > 0 || res.updatedCount > 0
              ? `✅ تمت المزامنة المباشرة: إضافة (${res.addedCount}) وتحديث (${res.updatedCount}) بنداً من النظام`
              : `✅ كافة بيانات ${SEMESTER_CONFIG[semToSync].label} (${yearToSync}) متزامنة ومحدثة بالكامل`;
          showToast(msg);
        }
      } catch (err) {
        console.warn('Semester report live sync error:', err);
        if (opts?.showFeedback) {
          showToast('⚠️ تعذّر إكمال المزامنة التلقائية، تم عرض آخر نسخة محفوظة');
        }
      } finally {
        setSyncing(false);
      }
    },
    [isAdmin]
  );

  // Load report & immediately run live sync whenever (reportYear, semesterKey) changes
  useEffect(() => {
    let active = true;
    setLoading(true);
    setEditMode(false);
    loadSemesterReport(reportYear, semesterKey)
      .then(async data => {
        if (!active) return;
        setReport(data);
        setDraft(structuredClone(data));
        if (data.syncMeta?.sourceCounts) {
          setSyncCounts(data.syncMeta.sourceCounts);
          setLastSyncedAt(data.syncMeta.lastSyncedAt || null);
        }
        const res = await syncSemesterReportWithSystem(data, reportYear, semesterKey);
        if (!active) return;
        setReport(res.report);
        setDraft(structuredClone(res.report));
        setSyncCounts(res.sourceCounts);
        setLastSyncedAt(res.report.syncMeta?.lastSyncedAt || new Date().toISOString());
        if (isAdmin && res.hasChanges) {
          saveSemesterReport(res.report).catch(() => {});
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reportYear, semesterKey, isAdmin]);

  // Continuous real-time listener: re-sync whenever ANY system module updates data
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const triggerDebouncedSync = (evt?: Event) => {
      // Ignore events from semester_reports itself to avoid loops
      const customEvt = evt as CustomEvent<{ collection?: string }> | undefined;
      if (customEvt?.detail?.collection === COLLECTIONS.semesterReports) return;
      // Pause live overwrite while admin is actively editing inline
      if (editModeRef.current) return;

      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        runLiveSync(reportYear, semesterKey, { showFeedback: false });
      }, 600);
    };

    window.addEventListener('qstss_data_updated', triggerDebouncedSync);
    window.addEventListener('qstss_self_development_updated', triggerDebouncedSync);
    window.addEventListener('qstss_events_meetings_updated', triggerDebouncedSync);
    window.addEventListener('qstss_distance_learning_updated', triggerDebouncedSync);
    window.addEventListener('qstss_pd_plan_updated', triggerDebouncedSync);
    window.addEventListener('qstss_operational_plan_updated', triggerDebouncedSync);
    window.addEventListener('storage', triggerDebouncedSync);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener('qstss_data_updated', triggerDebouncedSync);
      window.removeEventListener('qstss_self_development_updated', triggerDebouncedSync);
      window.removeEventListener('qstss_events_meetings_updated', triggerDebouncedSync);
      window.removeEventListener('qstss_distance_learning_updated', triggerDebouncedSync);
      window.removeEventListener('qstss_pd_plan_updated', triggerDebouncedSync);
      window.removeEventListener('qstss_operational_plan_updated', triggerDebouncedSync);
      window.removeEventListener('storage', triggerDebouncedSync);
    };
  }, [reportYear, semesterKey, runLiveSync]);

  const current = editMode ? draft : report;
  const semCfg = SEMESTER_CONFIG[semesterKey];
  const months = semCfg.months;

  const stats = useMemo(() => {
    const selfDevHours = current.basicInfo.selfDevTopics.reduce((s, x) => s + (Number(x.hours) || 0), 0);
    const newTeacherHours = sumMonthlyRow(current.newTeachersDev.monthlyHours, semesterKey);
    const teacherHours = sumMonthlyRow(current.staffDev.teacherMonthlyHours, semesterKey);
    const adminHours = sumMonthlyRow(current.staffDev.adminMonthlyHours, semesterKey);
    const studentHours = sumMonthlyRow(current.studentsDev.monthlyHours, semesterKey);
    const parentHours = sumMonthlyRow(current.parentsDev.monthlyHours, semesterKey);
    const totalTrainingHours = newTeacherHours + teacherHours + adminHours + studentHours + parentHours;
    const totalWorkshops =
      current.staffDev.teacherWorkshops.length +
      current.staffDev.adminWorkshops.length +
      current.studentsDev.workshops.length +
      current.parentsDev.workshops.length;
    const totalLabLessons = sumMonthlyRow(current.staffDev.labTabletLessonsCount, semesterKey);
    const totalInitiatives =
      current.staffDev.teacherInitiatives.length + current.studentsDev.initiatives.length;
    const resolvedChallenges = current.additionalInfo.challenges.filter(c => c.implemented).length;
    const maxAdminBeneficiaries = Math.max(
      0,
      ...months.map(m => Number(current.staffDev.adminMonthlyBeneficiaries?.[m.key]) || 0)
    );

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
      maxAdminBeneficiaries,
    };
  }, [current, semesterKey, months]);

  const monthlyChartData = useMemo(() => {
    return months.map(m => ({
      month: m.label,
      'المعلمون المستجدون': Number(current.newTeachersDev.monthlyHours?.[m.key]) || 0,
      'المعلمون': Number(current.staffDev.teacherMonthlyHours?.[m.key]) || 0,
      'الإداريون': Number(current.staffDev.adminMonthlyHours?.[m.key]) || 0,
      'الطلبة': Number(current.studentsDev.monthlyHours?.[m.key]) || 0,
      'أولياء الأمور': Number(current.parentsDev.monthlyHours?.[m.key]) || 0,
    }));
  }, [current, months]);

  async function handleSave() {
    if (!isAdmin) return;
    setSaving(true);
    try {
      const normalizedDraft: SemesterReportData = {
        ...draft,
        academicYear: reportYear,
        semesterKey,
        semester: semCfg.label,
        title: `التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — ${semCfg.label} ${reportYear}`,
      };
      const ok = await saveSemesterReport(normalizedDraft);
      setReport(structuredClone(normalizedDraft));
      setDraft(structuredClone(normalizedDraft));
      setEditMode(false);
      showToast(
        ok
          ? `✅ تم حفظ تقرير ${semCfg.label} (${reportYear}) ومزامنته سحابياً بنجاح`
          : '⚠️ تم الحفظ محلياً فقط'
      );
    } catch {
      showToast('حدث خطأ أثناء حفظ البيانات');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetDefault() {
    if (!isAdmin) return;
    if (!confirm(`هل تريد استعادة البيانات الافتراضية لتقرير ${semCfg.label} للعام الدراسي ${reportYear}؟`)) return;
    const fresh = createDefaultSemesterReport(reportYear, semesterKey);
    setDraft(fresh);
    setReport(fresh);
    setEditMode(false);
    await saveSemesterReport(fresh);
    showToast(`✅ تمت استعادة البيانات الافتراضية لـ ${semCfg.label} (${reportYear})`);
  }

  function exportToExcel() {
    const wb = XLSX.utils.book_new();

    const basicRows = [
      { البند: 'السنة الدراسية', القيمة: reportYear },
      { البند: 'الفصل الدراسي', القيمة: `${semCfg.label} (${semCfg.periodLabel})` },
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
      { البند: 'نسبة مقدمي حصص التعليم الإلكتروني الكلية (Q23)', القيمة: current.staffDev.eLearningLessonTeachersPercent?.total || '0%' },
      { البند: 'إجمالي حصص تفعيل الأجهزة والمعامل (Q24)', القيمة: stats.totalLabLessons },
      { البند: 'ممارسة تعليمية رقمية رائدة (Q33)', القيمة: current.parentsDev.hasLeadingPractice ? 'نعم' : 'لا' },
      { البند: `إصدار تقرير نهاية ${semCfg.label} لنظام قطر للتعليم (Q40)`, القيمة: current.additionalInfo.qesEndOfSemesterReportIssued ? 'نعم' : 'لا' },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(basicRows), 'المعلومات الأساسية');

    const monthlySummaryRows = [
      { المؤشر: 'ساعات تدريب المعلمين المستجدين (Q15)', ...Object.fromEntries(months.map(m => [m.label, current.newTeachersDev.monthlyHours?.[m.key] || 0])), الإجمالي: stats.newTeacherHours },
      { المؤشر: 'المستفيدون من المعلمين المستجدين (Q15)', ...Object.fromEntries(months.map(m => [m.label, current.newTeachersDev.monthlyBeneficiaries?.[m.key] || 0])), الإجمالي: current.newTeachersDev.newTeachersCount },
      { المؤشر: 'ساعات تدريب المعلمين (Q19)', ...Object.fromEntries(months.map(m => [m.label, current.staffDev.teacherMonthlyHours?.[m.key] || 0])), الإجمالي: stats.teacherHours },
      { المؤشر: 'المعلمون المستفيدون (Q19)', ...Object.fromEntries(months.map(m => [m.label, current.staffDev.teacherMonthlyBeneficiaries?.[m.key] || 0])), الإجمالي: current.staffDev.totalTeachers },
      { المؤشر: 'ساعات تدريب الإداريين (Q20)', ...Object.fromEntries(months.map(m => [m.label, current.staffDev.adminMonthlyHours?.[m.key] || 0])), الإجمالي: stats.adminHours },
      { المؤشر: 'الإداريون المستفيدون (Q20)', ...Object.fromEntries(months.map(m => [m.label, current.staffDev.adminMonthlyBeneficiaries?.[m.key] || 0])), الإجمالي: stats.maxAdminBeneficiaries },
      { المؤشر: 'حصص تفعيل الأجهزة والمعامل (Q24)', ...Object.fromEntries(months.map(m => [m.label, current.staffDev.labTabletLessonsCount?.[m.key] || 0])), الإجمالي: stats.totalLabLessons },
      { المؤشر: 'ساعات تدريب الطلبة (Q27)', ...Object.fromEntries(months.map(m => [m.label, current.studentsDev.monthlyHours?.[m.key] || 0])), الإجمالي: stats.studentHours },
      { المؤشر: 'الطلبة المستفيدون (Q27)', ...Object.fromEntries(months.map(m => [m.label, current.studentsDev.monthlyBeneficiaries?.[m.key] || 0])), الإجمالي: sumMonthlyRow(current.studentsDev.monthlyBeneficiaries, semesterKey) },
      { المؤشر: 'ساعات تدريب أولياء الأمور (Q31)', ...Object.fromEntries(months.map(m => [m.label, current.parentsDev.monthlyHours?.[m.key] || 0])), الإجمالي: stats.parentHours },
      { المؤشر: 'أولياء الأمور المستفيدون (Q31)', ...Object.fromEntries(months.map(m => [m.label, current.parentsDev.monthlyBeneficiaries?.[m.key] || 0])), الإجمالي: sumMonthlyRow(current.parentsDev.monthlyBeneficiaries, semesterKey) },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(monthlySummaryRows), 'الإحصائيات الشهرية');

    const selfDevRows = current.basicInfo.selfDevTopics.map((t, i) => ({
      '#': i + 1,
      'موضوع التطوير الذاتي': t.topic,
      'عدد الساعات': t.hours,
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(selfDevRows.length ? selfDevRows : [{ '#': '-', 'موضوع التطوير الذاتي': 'لا توجد بيانات', 'عدد الساعات': 0 }]), 'التطوير الذاتي Q12');

    const mapWorkshops = (list: ReportWorkshopRow[]) =>
      list.length
        ? list.map((w, i) => ({
            '#': i + 1,
            'اسم الورشة': w.name,
            'تاريخ التقديم': w.date,
            'فئة الورشة': w.category,
            'عدد الساعات': w.hours,
            'عدد الحضور': w.attendees,
          }))
        : [{ '#': '-', 'اسم الورشة': 'لا توجد ورش مسجلة', 'تاريخ التقديم': '-', 'فئة الورشة': '-', 'عدد الساعات': 0, 'عدد الحضور': 0 }];

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapWorkshops(current.staffDev.teacherWorkshops)), 'ورش المعلمين Q21');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(mapWorkshops(current.staffDev.adminWorkshops)), 'ورش الإداريين Q22');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([
        ...current.studentsDev.workshops.map((w, i) => ({ الفئة: 'الطلبة', '#': i + 1, 'اسم الورشة': w.name, 'التاريخ': w.date, 'الفئة_التدريبية': w.category, 'الساعات': w.hours, 'الحضور': w.attendees })),
        ...current.parentsDev.workshops.map((w, i) => ({ الفئة: 'أولياء الأمور', '#': i + 1, 'اسم الورشة': w.name, 'التاريخ': w.date, 'الفئة_التدريبية': w.category, 'الساعات': w.hours, 'الحضور': w.attendees })),
      ]),
      'الطلبة وأولياء الأمور'
    );

    const challengesRows = current.additionalInfo.challenges.map((c, i) => ({
      '#': i + 1,
      'التحدي': c.challenge,
      'الحلول والمقترحات': c.solution,
      'هل تم التنفيذ؟': c.implemented ? 'نعم' : 'لا',
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(challengesRows.length ? challengesRows : [{ '#': '-', 'التحدي': 'لا توجد تحديات مسجلة', 'الحلول والمقترحات': '-', 'هل تم التنفيذ؟': '-' }]), 'التحديات Q37');

    const initiativesRows = [
      ...current.staffDev.teacherInitiatives.map((txt, i) => ({ الفئة: 'مبادرات المعلمين (Q25)', '#': i + 1, المبادرة: txt })),
      ...current.studentsDev.initiatives.map((txt, i) => ({ الفئة: 'مبادرات الطلبة (Q29)', '#': i + 1, المبادرة: txt })),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(initiativesRows.length ? initiativesRows : [{ الفئة: '-', '#': '-', المبادرة: 'لا توجد مبادرات مسجلة' }]), 'المبادرات Q25-Q29');

    const semSlug = semesterKey === 's1' ? 'الفصل_الاول' : 'الفصل_الثاني';
    XLSX.writeFile(wb, `التقرير_الفصلي_للتعليم_الالكتروني_${semSlug}_${reportYear}.xlsx`);
    showToast(`📥 تم تصدير ملف Excel لتقرير ${semCfg.label} (${reportYear}) بنجاح`);
  }

  // Helper to render monthly metric cells dynamically based on active semester months
  const renderMonthlyCells = (
    row: MonthlyMetricRow,
    onChange?: (next: MonthlyMetricRow) => void,
    customTotal?: number | string
  ) => {
    return (
      <>
        {months.map(m => {
          const val = Number(row?.[m.key]) || 0;
          return (
            <td key={m.key} style={{ padding: '0.55rem 0.5rem', textAlign: 'center', fontWeight: 700, color: '#0F2044' }}>
              {editMode && onChange ? (
                <input
                  type="number"
                  min={0}
                  value={val}
                  onChange={e => onChange({ ...row, [m.key]: Number(e.target.value) || 0 })}
                  style={{
                    width: '60px',
                    padding: '0.25rem 0.35rem',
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
                    minWidth: '30px',
                    padding: '0.15rem 0.45rem',
                    borderRadius: '8px',
                    background: val > 0 ? '#EFF6FF' : '#F1F5F9',
                    color: val > 0 ? '#1D4ED8' : '#94A3B8',
                    fontWeight: 800,
                  }}
                >
                  {val}
                </span>
              )}
            </td>
          );
        })}
        <td style={{ padding: '0.55rem 0.65rem', textAlign: 'center', fontWeight: 900, color: '#065F46', background: '#ECFDF5' }}>
          {customTotal !== undefined ? customTotal : sumMonthlyRow(row, semesterKey)}
        </td>
      </>
    );
  };

  // Reusable editable workshop table renderer
  const renderWorkshopsSection = (
    qCode: string,
    title: string,
    list: ReportWorkshopRow[],
    defaultCategory: string,
    badgeColors: { bg: string; color: string },
    onUpdateList: (next: ReportWorkshopRow[]) => void
  ) => (
    <div style={{ marginBottom: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F2044', margin: 0 }}>
          <span style={qTagStyle}>{qCode}</span>
          {title} ({list.length} ورش)
        </h3>
        {editMode && (
          <button
            type="button"
            onClick={() =>
              onUpdateList([
                ...list,
                {
                  id: `${qCode.toLowerCase()}-${Date.now()}`,
                  order: list.length + 1,
                  name: '',
                  date: '',
                  category: defaultCategory,
                  hours: 2,
                  attendees: 0,
                },
              ])
            }
            style={{
              background: '#0284C7',
              color: '#fff',
              border: 'none',
              borderRadius: '8px',
              padding: '0.35rem 0.75rem',
              fontSize: '0.75rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            + إضافة ورشة
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <div
          style={{
            background: '#F8FAFC',
            border: '1px dashed #CBD5E1',
            borderRadius: '10px',
            padding: '1rem',
            textAlign: 'center',
            color: '#64748B',
            fontSize: '0.8rem',
            fontWeight: 600,
          }}
        >
          لا توجد ورش مسجلة لـ {semCfg.label} ({reportYear}) بعد.
          {isAdmin && !editMode && ' انقر على «✏️ تعديل البيانات» في الأعلى لإضافة الورش.'}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th style={{ ...thStyle, width: '42px' }}>#</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>اسم الورشة</th>
                <th style={thStyle}>تاريخ التقديم</th>
                <th style={thStyle}>فئة الورشة</th>
                <th style={thStyle}>عدد الساعات</th>
                <th style={thStyle}>عدد الحضور</th>
                {editMode && <th style={{ ...thStyle, width: '60px' }}>حذف</th>}
              </tr>
            </thead>
            <tbody>
              {list.map((w, idx) => (
                <tr key={w.id} style={{ background: idx % 2 === 0 ? '#fff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                  <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                  <td style={{ padding: '0.5rem 0.7rem', fontWeight: 800, color: '#0F2044' }}>
                    {editMode ? (
                      <input
                        className="form-input"
                        value={w.name}
                        placeholder="اسم الورشة..."
                        onChange={e => onUpdateList(list.map(x => (x.id === w.id ? { ...x, name: e.target.value } : x)))}
                        style={{ padding: '0.3rem 0.5rem', fontSize: '0.78rem' }}
                      />
                    ) : (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span>{w.name}</span>
                        {w.isAutoSynced && (
                          <span
                            title="تمت مزامنة هذه الورشة تلقائياً من صفحة التطوير المهني"
                            style={{
                              background: '#ECFDF5',
                              color: '#047857',
                              border: '1px solid #A7F3D0',
                              padding: '0.06rem 0.42rem',
                              borderRadius: '999px',
                              fontSize: '0.64rem',
                              fontWeight: 800,
                            }}
                          >
                            🔄 متزامن
                          </span>
                        )}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '0.5rem', textAlign: 'center', color: '#475569', direction: 'ltr' }}>
                    {editMode ? (
                      <input
                        className="form-input"
                        value={w.date}
                        placeholder="DD/MM/YYYY"
                        onChange={e => onUpdateList(list.map(x => (x.id === w.id ? { ...x, date: e.target.value } : x)))}
                        style={{ width: '105px', padding: '0.3rem 0.45rem', fontSize: '0.76rem', textAlign: 'center' }}
                      />
                    ) : (
                      w.date
                    )}
                  </td>
                  <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                    {editMode ? (
                      <select
                        className="form-input"
                        value={w.category}
                        onChange={e => onUpdateList(list.map(x => (x.id === w.id ? { ...x, category: e.target.value } : x)))}
                        style={{ padding: '0.28rem 0.45rem', fontSize: '0.76rem' }}
                      >
                        <option value="عامة">عامة</option>
                        <option value="تخصصية">تخصصية</option>
                        <option value="تنشيطية">تنشيطية</option>
                        <option value="إثرائية">إثرائية</option>
                      </select>
                    ) : (
                      <span
                        style={{
                          background: w.category === 'تخصصية' ? '#DBEAFE' : badgeColors.bg,
                          color: w.category === 'تخصصية' ? '#1E40AF' : badgeColors.color,
                          padding: '0.18rem 0.6rem',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                        }}
                      >
                        {w.category}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: 800, color: '#0284C7' }}>
                    {editMode ? (
                      <input
                        type="number"
                        min={0}
                        value={w.hours}
                        onChange={e => onUpdateList(list.map(x => (x.id === w.id ? { ...x, hours: Number(e.target.value) || 0 } : x)))}
                        style={{ width: '58px', padding: '0.25rem', borderRadius: '6px', border: '1px solid #93C5FD', textAlign: 'center', fontWeight: 800 }}
                      />
                    ) : (
                      w.hours
                    )}
                  </td>
                  <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: 800, color: '#065F46' }}>
                    {editMode ? (
                      <input
                        type="number"
                        min={0}
                        value={w.attendees}
                        onChange={e => onUpdateList(list.map(x => (x.id === w.id ? { ...x, attendees: Number(e.target.value) || 0 } : x)))}
                        style={{ width: '65px', padding: '0.25rem', borderRadius: '6px', border: '1px solid #93C5FD', textAlign: 'center', fontWeight: 800 }}
                      />
                    ) : (
                      w.attendees
                    )}
                  </td>
                  {editMode && (
                    <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (w.sourceKey) {
                            setDraft(prev => ({
                              ...prev,
                              excludedSourceKeys: Array.from(new Set([...(prev.excludedSourceKeys || []), w.sourceKey!])),
                            }));
                          }
                          onUpdateList(list.filter(x => x.id !== w.id));
                        }}
                        style={{ background: '#FEE2E2', color: '#991B1B', border: 'none', borderRadius: '6px', padding: '0.25rem 0.5rem', fontWeight: 800, cursor: 'pointer', fontSize: '0.72rem' }}
                      >
                        حذف
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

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
    padding: '0.65rem 0.65rem',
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
          marginBottom: '1rem',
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
              📅 السنة الدراسية: {reportYear} · {semCfg.label} ({semCfg.periodLabel})
            </span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.32rem', fontWeight: 900, lineHeight: 1.35 }}>
            📑 التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — {semCfg.label} {reportYear}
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
            🖨️ استخراج وطباعة تقرير {semCfg.shortLabel} (PDF)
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
              ✏️ تعبئة / تعديل التقرير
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
                ↺ استعادة الافتراضي
              </button>
            </>
          )}
        </div>
      </div>

      {/* ─── ACADEMIC YEAR & SEMESTER SELECTOR BAR ───────────────────────── */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          padding: '1rem 1.2rem',
          border: '1px solid #CBD5E1',
          boxShadow: '0 3px 12px rgba(15, 32, 68, 0.06)',
          marginBottom: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        {/* Academic Year Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap' }}>
          <label
            style={{
              fontSize: '0.84rem',
              fontWeight: 900,
              color: '#0F2044',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <span>📅</span>
            <span>السنة الدراسية:</span>
          </label>
          <select
            value={reportYear}
            onChange={e => setReportYear(e.target.value)}
            style={{
              padding: '0.5rem 0.9rem',
              borderRadius: '10px',
              border: '2px solid #0284C7',
              background: '#F0F9FF',
              color: '#0F2044',
              fontWeight: 900,
              fontSize: '0.88rem',
              cursor: 'pointer',
              direction: 'ltr',
            }}
          >
            {availableYears.map(y => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {/* Semester Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 900, color: '#0F2044' }}>🗓️ الفصل الدراسي:</span>
          {(['s1', 's2'] as SemesterKey[]).map(key => {
            const cfg = SEMESTER_CONFIG[key];
            const active = semesterKey === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSemesterKey(key)}
                style={{
                  padding: '0.55rem 1.05rem',
                  borderRadius: '11px',
                  border: active ? '2px solid #0284C7' : '1.5px solid #CBD5E1',
                  background: active
                    ? 'linear-gradient(135deg, #0F2044 0%, #0284C7 100%)'
                    : '#F8FAFC',
                  color: active ? '#ffffff' : '#334155',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.55rem',
                  transition: 'all 0.15s',
                  boxShadow: active ? '0 4px 12px rgba(2,132,199,0.25)' : 'none',
                }}
              >
                <span style={{ fontWeight: 900, fontSize: '0.84rem' }}>{cfg.label}</span>
                <span
                  style={{
                    background: active ? 'rgba(255,255,255,0.2)' : '#E2E8F0',
                    color: active ? '#E0F2FE' : '#475569',
                    padding: '0.12rem 0.55rem',
                    borderRadius: '999px',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                  }}
                >
                  {cfg.periodLabel} ({cfg.months.length} شهور)
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── LIVE SYSTEM SYNCHRONIZATION STATUS BAR ──────────────────────── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #ECFDF5 0%, #F0F9FF 100%)',
          borderRadius: '14px',
          padding: '0.85rem 1.15rem',
          border: '1px solid #A7F3D0',
          marginBottom: '1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.65rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                background: '#059669',
                color: '#ffffff',
                padding: '0.22rem 0.7rem',
                borderRadius: '999px',
                fontSize: '0.73rem',
                fontWeight: 900,
              }}
            >
              <span>{syncing ? '⏳' : '🟢'}</span>
              <span>{syncing ? 'جاري المزامنة المباشرة مع النظام...' : 'المزامنة التلقائية الدائمة مفعّلة'}</span>
            </span>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#065F46' }}>
              كافة المدخلات خلال <strong>{semCfg.label} ({semCfg.periodLabel})</strong> ترتبط وتُحدَّث تلقائياً في التقرير الفصلي
            </span>
            {lastSyncedAt && (
              <span style={{ fontSize: '0.7rem', color: '#475569', fontWeight: 700 }}>
                · آخر تحديث:{' '}
                {new Date(lastSyncedAt).toLocaleTimeString('ar-QA', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={syncing || editMode}
            onClick={() => runLiveSync(reportYear, semesterKey, { showFeedback: true })}
            style={{
              background: syncing ? '#94A3B8' : '#0F2044',
              color: '#ffffff',
              border: 'none',
              borderRadius: '9px',
              padding: '0.42rem 0.9rem',
              fontSize: '0.76rem',
              fontWeight: 800,
              cursor: syncing || editMode ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              opacity: editMode ? 0.55 : 1,
            }}
            title={editMode ? 'احفظ التعديلات اليدوية أولاً لتشغيل المزامنة' : 'مزامنة كافة صفحات النظام الآن'}
          >
            <span>🔄</span>
            <span>{syncing ? 'جاري المزامنة...' : 'مزامنة الآن'}</span>
          </button>
        </div>

        {syncCounts && (
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {[
              { icon: '🏫', label: 'الورش التدريبية', count: syncCounts.workshopsTotal },
              { icon: '👤', label: 'التدريب الفردي', count: syncCounts.individualPdRecords },
              { icon: '📚', label: 'التطوير الذاتي', count: syncCounts.selfDevRecords },
              { icon: '💻', label: 'حصص التعليم الإلكتروني', count: syncCounts.modelLessons },
              { icon: '📝', label: 'تقييمات QES', count: syncCounts.lmsEvaluations },
              { icon: '🏅', label: 'شهادات MEEE', count: syncCounts.meeeCertified },
              { icon: '🌟', label: 'الإنجازات', count: syncCounts.achievements },
              { icon: '📅', label: 'الفعاليات والاجتماعات', count: syncCounts.eventsMeetings },
              { icon: '🌐', label: 'التعلم عن بعد', count: syncCounts.distanceLearning },
              { icon: '📱', label: 'رسائل SMS', count: syncCounts.smsCampaigns },
            ].map(src => (
              <span
                key={src.label}
                style={{
                  background: src.count > 0 ? '#ffffff' : 'rgba(255,255,255,0.55)',
                  border: `1px solid ${src.count > 0 ? '#BAE6FD' : '#E2E8F0'}`,
                  color: src.count > 0 ? '#0F2044' : '#64748B',
                  padding: '0.18rem 0.58rem',
                  borderRadius: '8px',
                  fontSize: '0.71rem',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <span>{src.icon}</span>
                <span>{src.label}:</span>
                <strong style={{ color: src.count > 0 ? '#0284C7' : '#94A3B8' }}>{src.count}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: '#64748B', fontWeight: 700 }}>
          ⏳ جاري تحميل بيانات تقرير {semCfg.label} ({reportYear})...
        </div>
      ) : (
        <>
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
              { icon: '🎓', label: 'العدد الكلي للطلبة', value: `${current.basicInfo.totalStudents}`, sub: `${current.basicInfo.educationStage} — ${current.basicInfo.studentGender} (${current.basicInfo.schoolType})`, color: '#0F2044', bg: '#F8FAFC' },
              { icon: '👨‍🏫', label: 'العدد الكلي للمعلمين', value: `${current.staffDev.totalTeachers}`, sub: `منهم ${current.newTeachersDev.newTeachersCount} معلمين مستجدين`, color: '#0369A1', bg: '#F0F9FF' },
              { icon: '📚', label: 'ساعات التطوير الذاتي', value: `${stats.selfDevHours} ساعة`, sub: `${current.basicInfo.selfDevTopics.length} برامج وشهادات`, color: '#7C3AED', bg: '#F5F3FF' },
              { icon: '🏫', label: 'ساعات التدريب المقدمة', value: `${stats.totalTrainingHours} ساعة`, sub: `معلمون ${stats.teacherHours} · مستجدون ${stats.newTeacherHours} · إداريون ${stats.adminHours}`, color: '#059669', bg: '#ECFDF5' },
              { icon: '🗓️', label: 'إجمالي الورش المنفذة', value: `${stats.totalWorkshops} ورشة`, sub: `${current.staffDev.teacherWorkshops.length} معلمين · ${current.staffDev.adminWorkshops.length} إداريين · ${current.studentsDev.workshops.length} طلبة · ${current.parentsDev.workshops.length} أولياء أمور`, color: '#0284C7', bg: '#EFF6FF' },
              { icon: '💻', label: 'تفعيل الأجهزة والمعامل', value: `${stats.totalLabLessons} حصة`, sub: `خلال فترة (${semCfg.periodLabel})`, color: '#D97706', bg: '#FFFBEB' },
              { icon: '📊', label: 'حصص التعليم الإلكتروني', value: current.staffDev.eLearningLessonTeachersPercent?.total || '0%', sub: `النسبة الكلية لـ ${semCfg.shortLabel}`, color: '#BE185D', bg: '#FDF2F8' },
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

          {/* ─── EXECUTIVE SUMMARY (SECTION 00) ──────────────────────────────── */}
          {current.executiveSummary && (
            <div style={{ ...cardStyle, borderRight: '5px solid #7A1E3A', background: 'linear-gradient(135deg, #FFFFFF 0%, #FAF5F6 100%)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
                <span style={{ background: '#7A1E3A', color: '#fff', fontWeight: 900, fontSize: '0.9rem', padding: '0.2rem 0.65rem', borderRadius: '8px' }}>00</span>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, color: '#7A1E3A' }}>الملخص التنفيذي</h2>
                  <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748B', fontWeight: 700 }}>{current.executiveSummary.subtitle}</p>
                </div>
              </div>
              <p style={{ margin: '0 0 0.9rem', fontSize: '0.84rem', color: '#1E293B', lineHeight: 1.8, fontWeight: 600, background: '#fff', padding: '0.75rem 1rem', borderRadius: '10px', borderRight: '3px solid #C59B27', border: '1px solid #EED6DD' }}>
                {current.executiveSummary.overviewParagraph}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '0.6rem', marginBottom: '0.8rem' }}>
                {[
                  { v: `${stats.selfDevHours}`, l: 'ساعة تطوير ذاتي للمنسق', s: `${current.basicInfo.selfDevTopics.length} برامج وشهادات دولية` },
                  { v: `${current.executiveSummary.classPointCertifiedCount}`, l: 'معلماً حاصلاً على شهادة', s: 'ClassPoint Certified Educator' },
                  { v: `${current.executiveSummary.meeeCertifiedCount}`, l: 'معلماً حاصلاً على شهادة', s: 'Microsoft Educator Expert' },
                  { v: `${sumMonthlyRow(current.studentsDev.monthlyBeneficiaries, semesterKey)}`, l: 'حضوراً طلابياً في الورش', s: `${current.studentsDev.workshops.length} ورش إثرائية` },
                  { v: `${sumMonthlyRow(current.parentsDev.monthlyBeneficiaries, semesterKey)}`, l: 'ولي أمر مستفيد', s: `${current.parentsDev.workshops.length} ورشة توعوية` },
                  { v: `${current.staffDev.teacherWorkshops.reduce((s, w) => s + (Number(w.attendees) || 0), 0)}`, l: 'حضوراً للمعلمين', s: `${current.staffDev.teacherWorkshops.length} ورش × ${current.staffDev.totalTeachers} معلماً` },
                ].map(item => (
                  <div key={item.l + item.s} style={{ background: '#F9F2F4', border: '1px solid #EED6DD', borderRadius: '10px', padding: '0.65rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#7A1E3A', lineHeight: 1.1 }}>{item.v}</div>
                    <div style={{ fontSize: '0.73rem', fontWeight: 800, color: '#0F2044', marginTop: '0.15rem' }}>{item.l}</div>
                    <div style={{ fontSize: '0.66rem', color: '#64748B', fontWeight: 600 }}>{item.s}</div>
                  </div>
                ))}
              </div>
              {current.executiveSummary.highlights?.length > 0 && (
                <div style={{ background: '#FDF9EE', border: '1px solid #EFE2BD', borderRadius: '10px', padding: '0.75rem 1rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#7A1E3A', marginBottom: '0.4rem' }}>★ أبرز الإنجازات</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.35rem 1rem' }}>
                    {current.executiveSummary.highlights.map((h, i) => (
                      <div key={i} style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1E293B', display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
                        <span style={{ color: '#C59B27', fontWeight: 900 }}>★</span>
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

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
                <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>
                  {semCfg.label} ({semCfg.periodLabel}) · {reportYear}
                </span>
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
                      {current.basicInfo.hasNewTeachers ? `✓ نعم (${current.newTeachersDev.newTeachersCount} معلمين مستجدين)` : 'لا'}
                    </span>
                  )}
                </div>
              </div>

              {/* Q12: Self-development hours */}
              <div style={{ marginTop: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F2044', margin: 0 }}>
                    <span style={qTagStyle}>Q12</span>
                    عدد ساعات التطوير الذاتي والمواضيع التي تم التطوير بها — الإجمالي:{' '}
                    <span style={{ color: '#0284C7' }}>{stats.selfDevHours} ساعة تدريبية</span>
                  </h3>
                  {editMode && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft(prev => ({
                          ...prev,
                          basicInfo: {
                            ...prev.basicInfo,
                            selfDevTopics: [
                              ...prev.basicInfo.selfDevTopics,
                              { id: `sd-${Date.now()}`, order: prev.basicInfo.selfDevTopics.length + 1, hours: 2, topic: '' },
                            ],
                          },
                        }))
                      }
                      style={{ background: '#0284C7', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.35rem 0.75rem', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
                    >
                      + إضافة موضوع تطوير ذاتي
                    </button>
                  )}
                </div>

                {current.basicInfo.selfDevTopics.length === 0 ? (
                  <div style={{ background: '#F8FAFC', border: '1px dashed #CBD5E1', borderRadius: '10px', padding: '1rem', textAlign: 'center', color: '#64748B', fontSize: '0.8rem' }}>
                    لم يتم تسجيل ساعات تطوير ذاتي لـ {semCfg.label} ({reportYear}) بعد.
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                      <thead>
                        <tr>
                          <th style={{ ...thStyle, width: '50px' }}>#</th>
                          <th style={{ ...thStyle, width: '120px' }}>عدد الساعات</th>
                          <th style={{ ...thStyle, textAlign: 'right' }}>موضوع التطوير الذاتي</th>
                          {editMode && <th style={{ ...thStyle, width: '60px' }}>حذف</th>}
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
                                  placeholder="موضوع أو شهادة التطوير الذاتي..."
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
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                  <span>{item.topic}</span>
                                  {item.isAutoSynced && (
                                    <span
                                      title="تمت مزامنة هذا البرنامج تلقائياً من صفحة التطوير الذاتي"
                                      style={{
                                        background: '#ECFDF5',
                                        color: '#047857',
                                        border: '1px solid #A7F3D0',
                                        padding: '0.06rem 0.42rem',
                                        borderRadius: '999px',
                                        fontSize: '0.64rem',
                                        fontWeight: 800,
                                        direction: 'rtl',
                                      }}
                                    >
                                      🔄 متزامن
                                    </span>
                                  )}
                                </span>
                              )}
                            </td>
                            {editMode && (
                              <td style={{ padding: '0.6rem', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft(prev => ({
                                      ...prev,
                                      excludedSourceKeys: item.sourceKey
                                        ? Array.from(new Set([...(prev.excludedSourceKeys || []), item.sourceKey]))
                                        : prev.excludedSourceKeys,
                                      basicInfo: {
                                        ...prev.basicInfo,
                                        selfDevTopics: prev.basicInfo.selfDevTopics.filter(x => x.id !== item.id),
                                      },
                                    }))
                                  }
                                  style={{ background: '#FEE2E2', color: '#991B1B', border: 'none', borderRadius: '6px', padding: '0.25rem 0.5rem', fontWeight: 800, cursor: 'pointer', fontSize: '0.72rem' }}
                                >
                                  حذف
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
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
                      📊 التوزيع الشهري لساعات التطوير المهني والتمكين الرقمي ({semCfg.periodLabel} — {reportYear})
                    </h3>
                    <p style={{ margin: '0.15rem 0 0', fontSize: '0.75rem', color: '#64748B' }}>
                      مقارنة الساعات التدريبية المقدمة لجميع الفئات المستهدفة خلال {semCfg.label}
                    </p>
                  </div>
                  <span style={{ background: '#EFF6FF', color: '#1D4ED8', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 800 }}>
                    إجمالي ساعات {semCfg.shortLabel}: {stats.totalTrainingHours} ساعة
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
                  <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>Q14 – Q15 ({semCfg.periodLabel})</span>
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
                        {months.map(m => (
                          <th key={m.key} style={thStyle}>{m.label}</th>
                        ))}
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
                          `${current.newTeachersDev.newTeachersCount} معلم`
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
                  <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>Q16 – Q25 ({semCfg.periodLabel})</span>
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
                      تنفيذ برامج التطوير المهني وفقاً للخطة المعتمدة ({semCfg.periodLabel})
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${months.length}, 1fr)`, gap: '0.4rem' }}>
                      {months.map(m => {
                        const yes = Boolean(current.staffDev.planExecution?.[m.key]);
                        return (
                          <button
                            key={m.key}
                            type="button"
                            disabled={!editMode}
                            onClick={() =>
                              editMode &&
                              setDraft(prev => ({
                                ...prev,
                                staffDev: {
                                  ...prev.staffDev,
                                  planExecution: { ...prev.staffDev.planExecution, [m.key]: !yes },
                                },
                              }))
                            }
                            style={{
                              padding: '0.45rem 0.3rem',
                              borderRadius: '8px',
                              border: `1px solid ${yes ? '#86EFAC' : '#FECACA'}`,
                              background: yes ? '#DCFCE7' : '#FEE2E2',
                              color: yes ? '#166534' : '#991B1B',
                              fontWeight: 800,
                              fontSize: '0.73rem',
                              cursor: editMode ? 'pointer' : 'default',
                              textAlign: 'center',
                            }}
                          >
                            <div>{m.label}</div>
                            <div style={{ fontSize: '0.7rem', marginTop: '2px' }}>{yes ? '✓ نعم' : '✗ لا'}</div>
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
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: current.staffDev.teacherWorkshopOtherDomains.length ? '0.65rem' : 0 }}>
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
                  {current.staffDev.teacherWorkshopOtherDomains.length > 0 && (
                    <>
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
                    </>
                  )}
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
                        {months.map(m => (
                          <th key={m.key} style={thStyle}>{m.label}</th>
                        ))}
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
                          `${stats.maxAdminBeneficiaries} إدارياً`
                        )}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Q21 Teacher Workshops */}
                {renderWorkshopsSection(
                  'Q21',
                  `بيانات ورش التطوير المهني للمعلمين — ${stats.teacherHours} ساعة تدريبية`,
                  current.staffDev.teacherWorkshops,
                  'عامة',
                  { bg: '#FEF3C7', color: '#92400E' },
                  next => setDraft(prev => ({ ...prev, staffDev: { ...prev.staffDev, teacherWorkshops: next } }))
                )}

                {/* Q22 Admin Workshops */}
                {renderWorkshopsSection(
                  'Q22',
                  `بيانات ورش التطوير المهني للإداريين — ${stats.adminHours} ساعات تدريبية`,
                  current.staffDev.adminWorkshops,
                  'تخصصية',
                  { bg: '#EDE9FE', color: '#5B21B6' },
                  next => setDraft(prev => ({ ...prev, staffDev: { ...prev.staffDev, adminWorkshops: next } }))
                )}

                {/* Q23 & Q24 */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                  <div style={{ background: '#FDF2F8', border: '1px solid #FBCFE8', borderRadius: '12px', padding: '1rem' }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#831843', marginBottom: '0.65rem' }}>
                      <span style={qTagStyle}>Q23</span>
                      نسبة المعلمين الذين قدموا حصص التعليم الإلكتروني
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${months.length + 1}, minmax(54px, 1fr))`, gap: '0.4rem', textAlign: 'center', overflowX: 'auto' }}>
                      {months.map(m => (
                        <div key={m.key} style={{ background: '#ffffff', color: '#0F2044', borderRadius: '8px', padding: '0.45rem 0.25rem', border: '1px solid #F9A8D4' }}>
                          <div style={{ fontSize: '0.66rem', opacity: 0.75, fontWeight: 700 }}>{m.label}</div>
                          {editMode ? (
                            <input
                              value={draft.staffDev.eLearningLessonTeachersPercent?.[m.key] || ''}
                              onChange={e =>
                                setDraft(prev => ({
                                  ...prev,
                                  staffDev: {
                                    ...prev.staffDev,
                                    eLearningLessonTeachersPercent: {
                                      ...prev.staffDev.eLearningLessonTeachersPercent,
                                      [m.key]: e.target.value,
                                    },
                                  },
                                }))
                              }
                              style={{ width: '48px', textAlign: 'center', fontWeight: 900, fontSize: '0.8rem', border: '1px solid #F472B6', borderRadius: '5px', marginTop: '2px' }}
                            />
                          ) : (
                            <div style={{ fontSize: '0.92rem', fontWeight: 900 }}>{current.staffDev.eLearningLessonTeachersPercent?.[m.key] || '0%'}</div>
                          )}
                        </div>
                      ))}
                      <div style={{ background: '#BE185D', color: '#ffffff', borderRadius: '8px', padding: '0.45rem 0.25rem' }}>
                        <div style={{ fontSize: '0.66rem', opacity: 0.9, fontWeight: 700 }}>الكلية</div>
                        {editMode ? (
                          <input
                            value={draft.staffDev.eLearningLessonTeachersPercent?.total || ''}
                            onChange={e =>
                              setDraft(prev => ({
                                ...prev,
                                staffDev: {
                                  ...prev.staffDev,
                                  eLearningLessonTeachersPercent: {
                                    ...prev.staffDev.eLearningLessonTeachersPercent,
                                    total: e.target.value,
                                  },
                                },
                              }))
                            }
                            style={{ width: '50px', textAlign: 'center', fontWeight: 900, fontSize: '0.8rem', border: 'none', borderRadius: '5px', marginTop: '2px', color: '#0F2044' }}
                          />
                        ) : (
                          <div style={{ fontSize: '0.92rem', fontWeight: 900 }}>{current.staffDev.eLearningLessonTeachersPercent?.total || '0%'}</div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '1rem' }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#92400E', marginBottom: '0.65rem' }}>
                      <span style={qTagStyle}>Q24</span>
                      عدد الحصص التي تم فيها تفعيل الأجهزة اللوحية أو معامل الحاسب
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${months.length + 1}, minmax(54px, 1fr))`, gap: '0.4rem', textAlign: 'center', overflowX: 'auto' }}>
                      {months.map(m => (
                        <div key={m.key} style={{ background: '#ffffff', color: '#0F2044', borderRadius: '8px', padding: '0.45rem 0.25rem', border: '1px solid #FCD34D' }}>
                          <div style={{ fontSize: '0.66rem', opacity: 0.75, fontWeight: 700 }}>{m.label}</div>
                          {editMode ? (
                            <input
                              type="number"
                              min={0}
                              value={Number(draft.staffDev.labTabletLessonsCount?.[m.key]) || 0}
                              onChange={e =>
                                setDraft(prev => ({
                                  ...prev,
                                  staffDev: {
                                    ...prev.staffDev,
                                    labTabletLessonsCount: {
                                      ...prev.staffDev.labTabletLessonsCount,
                                      [m.key]: Number(e.target.value) || 0,
                                    },
                                  },
                                }))
                              }
                              style={{ width: '48px', textAlign: 'center', fontWeight: 900, fontSize: '0.8rem', border: '1px solid #F59E0B', borderRadius: '5px', marginTop: '2px' }}
                            />
                          ) : (
                            <div style={{ fontSize: '0.92rem', fontWeight: 900 }}>{Number(current.staffDev.labTabletLessonsCount?.[m.key]) || 0}</div>
                          )}
                        </div>
                      ))}
                      <div style={{ background: '#D97706', color: '#ffffff', borderRadius: '8px', padding: '0.45rem 0.25rem' }}>
                        <div style={{ fontSize: '0.66rem', opacity: 0.9, fontWeight: 700 }}>الإجمالي</div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 900 }}>{stats.totalLabLessons}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Q25 Teacher Initiatives */}
                <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '12px', padding: '1rem 1.15rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#0F2044' }}>
                      <span style={qTagStyle}>Q25</span>
                      مبادرات وأنشطة منسق المشاريع الإلكترونية لتعزيز المهارات الرقمية للمعلمين ({current.staffDev.teacherInitiatives.length})
                    </div>
                    {editMode && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft(prev => ({
                            ...prev,
                            staffDev: { ...prev.staffDev, teacherInitiatives: [...prev.staffDev.teacherInitiatives, ''] },
                          }))
                        }
                        style={{ background: '#0284C7', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.32rem 0.7rem', fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer' }}
                      >
                        + إضافة مبادرة
                      </button>
                    )}
                  </div>

                  {current.staffDev.teacherInitiatives.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#64748B', fontSize: '0.8rem', padding: '0.5rem' }}>
                      لا توجد مبادرات مسجلة لهذا الفصل بعد.
                    </div>
                  ) : (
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
                            alignItems: 'center',
                          }}
                        >
                          <span style={{ background: '#0284C7', color: '#fff', borderRadius: '999px', minWidth: '22px', height: '22px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 800 }}>
                            {idx + 1}
                          </span>
                          {editMode ? (
                            <>
                              <input
                                className="form-input"
                                value={init}
                                onChange={e =>
                                  setDraft(prev => ({
                                    ...prev,
                                    staffDev: {
                                      ...prev.staffDev,
                                      teacherInitiatives: prev.staffDev.teacherInitiatives.map((x, i) => (i === idx ? e.target.value : x)),
                                    },
                                  }))
                                }
                                style={{ flex: 1, fontSize: '0.8rem' }}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft(prev => {
                                    const matchingKeys = Object.entries(prev.syncedTextRefs || {})
                                      .filter(([, ref]) => ref.bucket === 'teacherInitiatives' && ref.text === init)
                                      .map(([k]) => k);
                                    return {
                                      ...prev,
                                      excludedSourceKeys: matchingKeys.length
                                        ? Array.from(new Set([...(prev.excludedSourceKeys || []), ...matchingKeys]))
                                        : prev.excludedSourceKeys,
                                      staffDev: {
                                        ...prev.staffDev,
                                        teacherInitiatives: prev.staffDev.teacherInitiatives.filter((_, i) => i !== idx),
                                      },
                                    };
                                  })
                                }
                                style={{ background: '#FEE2E2', color: '#991B1B', border: 'none', borderRadius: '6px', padding: '0.25rem 0.5rem', fontWeight: 800, cursor: 'pointer', fontSize: '0.72rem' }}
                              >
                                حذف
                              </button>
                            </>
                          ) : (
                            <span>{init}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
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
                  <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>Q26 – Q29 ({semCfg.periodLabel})</span>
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
                        {months.map(m => (
                          <th key={m.key} style={thStyle}>{m.label}</th>
                        ))}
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
                {renderWorkshopsSection(
                  'Q28',
                  'بيانات ورش التطوير المهني للطلبة',
                  current.studentsDev.workshops,
                  'إثرائية',
                  { bg: '#DCFCE7', color: '#166534' },
                  next => setDraft(prev => ({ ...prev, studentsDev: { ...prev.studentsDev, workshops: next } }))
                )}

                {/* Q29 Student Initiatives */}
                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '12px', padding: '1rem 1.15rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ fontSize: '0.86rem', fontWeight: 900, color: '#065F46' }}>
                      <span style={qTagStyle}>Q29</span>
                      مبادرات وأنشطة منسق المشاريع الإلكترونية لتعزيز المهارات الرقمية للطلبة ({current.studentsDev.initiatives.length})
                    </div>
                    {editMode && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft(prev => ({
                            ...prev,
                            studentsDev: { ...prev.studentsDev, initiatives: [...prev.studentsDev.initiatives, ''] },
                          }))
                        }
                        style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.32rem 0.7rem', fontSize: '0.74rem', fontWeight: 800, cursor: 'pointer' }}
                      >
                        + إضافة مبادرة للطلبة
                      </button>
                    )}
                  </div>

                  {current.studentsDev.initiatives.length === 0 ? (
                    <div style={{ textAlign: 'center', color: '#64748B', fontSize: '0.8rem', padding: '0.5rem' }}>
                      لا توجد مبادرات مسجلة للطلبة في هذا الفصل بعد.
                    </div>
                  ) : (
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
                            alignItems: 'center',
                          }}
                        >
                          <span style={{ background: '#10B981', color: '#fff', borderRadius: '999px', minWidth: '22px', height: '22px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 800 }}>
                            {idx + 1}
                          </span>
                          {editMode ? (
                            <>
                              <input
                                className="form-input"
                                value={init}
                                onChange={e =>
                                  setDraft(prev => ({
                                    ...prev,
                                    studentsDev: {
                                      ...prev.studentsDev,
                                      initiatives: prev.studentsDev.initiatives.map((x, i) => (i === idx ? e.target.value : x)),
                                    },
                                  }))
                                }
                                style={{ flex: 1, fontSize: '0.8rem' }}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft(prev => {
                                    const matchingKeys = Object.entries(prev.syncedTextRefs || {})
                                      .filter(([, ref]) => ref.bucket === 'studentInitiatives' && ref.text === init)
                                      .map(([k]) => k);
                                    return {
                                      ...prev,
                                      excludedSourceKeys: matchingKeys.length
                                        ? Array.from(new Set([...(prev.excludedSourceKeys || []), ...matchingKeys]))
                                        : prev.excludedSourceKeys,
                                      studentsDev: {
                                        ...prev.studentsDev,
                                        initiatives: prev.studentsDev.initiatives.filter((_, i) => i !== idx),
                                      },
                                    };
                                  })
                                }
                                style={{ background: '#FEE2E2', color: '#991B1B', border: 'none', borderRadius: '6px', padding: '0.25rem 0.5rem', fontWeight: 800, cursor: 'pointer', fontSize: '0.72rem' }}
                              >
                                حذف
                              </button>
                            </>
                          ) : (
                            <span>{init}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Section 5: Parents */}
              <div style={cardStyle}>
                <div style={sectionHeaderStyle}>
                  <div style={{ fontWeight: 900, fontSize: '1rem' }}>👨‍👩‍👦 خامساً: تطوير المهارات الرقمية لأولياء الأمور</div>
                  <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>Q30 – Q33 ({semCfg.periodLabel})</span>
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
                        {months.map(m => (
                          <th key={m.key} style={thStyle}>{m.label}</th>
                        ))}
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
                            parentsDev: { ...prev.parentsDev, monthlyHours: next, totalHours: sumMonthlyRow(next, semesterKey) },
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
                            parentsDev: { ...prev.parentsDev, monthlyBeneficiaries: next, totalBeneficiaries: sumMonthlyRow(next, semesterKey) },
                          }))
                        )}
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Q32 */}
                {renderWorkshopsSection(
                  'Q32',
                  'بيانات ورش التطوير المهني لأولياء الأمور',
                  current.parentsDev.workshops,
                  'إثرائية',
                  { bg: '#FEF3C7', color: '#92400E' },
                  next => setDraft(prev => ({ ...prev, parentsDev: { ...prev.parentsDev, workshops: next } }))
                )}

                {/* Q33 */}
                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.83rem', fontWeight: 800, color: '#334155' }}>
                    <span style={qTagStyle}>Q33</span>
                    هل لديك ممارسة تعليمية رقمية رائدة في المدارس في مجال التعليم الإلكتروني؟
                  </span>
                  {editMode ? (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft(prev => ({
                          ...prev,
                          parentsDev: { ...prev.parentsDev, hasLeadingPractice: !prev.parentsDev.hasLeadingPractice },
                        }))
                      }
                      style={{
                        background: draft.parentsDev.hasLeadingPractice ? '#DCFCE7' : '#F1F5F9',
                        color: draft.parentsDev.hasLeadingPractice ? '#166534' : '#475569',
                        border: '1px solid #CBD5E1',
                        padding: '0.25rem 0.9rem',
                        borderRadius: '999px',
                        fontWeight: 900,
                        cursor: 'pointer',
                      }}
                    >
                      {draft.parentsDev.hasLeadingPractice ? '✓ نعم' : 'لا'}
                    </button>
                  ) : (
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
                  )}
                </div>
              </div>
            </>
          )}

          {/* ─── SECTION 6: CHALLENGES, EXTRA TASKS & MOTIVATION (Q37-Q40) ───── */}
          {showAdditional && (
            <div style={cardStyle}>
              <div style={sectionHeaderStyle}>
                <div style={{ fontWeight: 900, fontSize: '1rem' }}>⚡ سادساً: معلومات إضافية — التحديات والمهام والتحفيز</div>
                <span style={{ fontSize: '0.74rem', color: '#BAE6FD', fontWeight: 700 }}>Q37 – Q40 ({semCfg.label})</span>
              </div>

              {/* Q37 Challenges Table */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0F2044', margin: 0 }}>
                  <span style={qTagStyle}>Q37</span>
                  التحديات التي تواجه تنفيذ مشاريع التعليم الإلكتروني بالمدرسة وحلولها
                </h3>
                {editMode && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft(prev => ({
                        ...prev,
                        additionalInfo: {
                          ...prev.additionalInfo,
                          challenges: [
                            ...prev.additionalInfo.challenges,
                            {
                              id: `ch-${Date.now()}`,
                              order: prev.additionalInfo.challenges.length + 1,
                              challenge: '',
                              solution: '',
                              implemented: false,
                            },
                          ],
                        },
                      }))
                    }
                    style={{ background: '#0284C7', color: '#fff', border: 'none', borderRadius: '8px', padding: '0.35rem 0.75rem', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}
                  >
                    + إضافة تحدٍ وحل
                  </button>
                )}
              </div>

              {current.additionalInfo.challenges.length === 0 ? (
                <div style={{ background: '#F8FAFC', border: '1px dashed #CBD5E1', borderRadius: '10px', padding: '1rem', textAlign: 'center', color: '#64748B', fontSize: '0.8rem', marginBottom: '1.25rem' }}>
                  لم يتم تسجيل تحديات لهذا الفصل الدراسي بعد.
                </div>
              ) : (
                <div style={{ overflowX: 'auto', marginBottom: '1.25rem' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th style={{ ...thStyle, width: '45px' }}>#</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>التحديات التي تواجه تنفيذ مشاريع التعليم الإلكتروني بالمدرسة</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>حلول ومقترحات لحل التحديات</th>
                        <th style={{ ...thStyle, width: '130px' }}>هل تم تنفيذ الحل؟</th>
                        {editMode && <th style={{ ...thStyle, width: '60px' }}>حذف</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {current.additionalInfo.challenges.map((c, idx) => (
                        <tr key={c.id} style={{ background: idx % 2 === 0 ? '#fff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                          <td style={{ padding: '0.65rem', textAlign: 'center', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                          <td style={{ padding: '0.65rem 0.8rem', fontWeight: 800, color: '#0F2044' }}>
                            {editMode ? (
                              <input
                                className="form-input"
                                value={c.challenge}
                                placeholder="وصف التحدي..."
                                onChange={e =>
                                  setDraft(prev => ({
                                    ...prev,
                                    additionalInfo: {
                                      ...prev.additionalInfo,
                                      challenges: prev.additionalInfo.challenges.map(x =>
                                        x.id === c.id ? { ...x, challenge: e.target.value } : x
                                      ),
                                    },
                                  }))
                                }
                              />
                            ) : (
                              c.challenge
                            )}
                          </td>
                          <td style={{ padding: '0.65rem 0.8rem', color: '#334155', fontWeight: 600 }}>
                            {editMode ? (
                              <input
                                className="form-input"
                                value={c.solution}
                                placeholder="الحل المقترح..."
                                onChange={e =>
                                  setDraft(prev => ({
                                    ...prev,
                                    additionalInfo: {
                                      ...prev.additionalInfo,
                                      challenges: prev.additionalInfo.challenges.map(x =>
                                        x.id === c.id ? { ...x, solution: e.target.value } : x
                                      ),
                                    },
                                  }))
                                }
                              />
                            ) : (
                              c.solution
                            )}
                          </td>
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
                          {editMode && (
                            <td style={{ padding: '0.65rem', textAlign: 'center' }}>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft(prev => ({
                                    ...prev,
                                    additionalInfo: {
                                      ...prev.additionalInfo,
                                      challenges: prev.additionalInfo.challenges.filter(x => x.id !== c.id),
                                    },
                                  }))
                                }
                                style={{ background: '#FEE2E2', color: '#991B1B', border: 'none', borderRadius: '6px', padding: '0.25rem 0.5rem', fontWeight: 800, cursor: 'pointer', fontSize: '0.72rem' }}
                              >
                                حذف
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Q38, Q39, Q40 Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                {/* Q38 */}
                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#0F2044' }}>
                      <span style={qTagStyle}>Q38</span>
                      المهام الإضافية الموكلة لمنسق المشاريع
                    </div>
                    {editMode && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft(prev => ({
                            ...prev,
                            additionalInfo: { ...prev.additionalInfo, extraTasks: [...prev.additionalInfo.extraTasks, ''] },
                          }))
                        }
                        style={{ background: '#0284C7', color: '#fff', border: 'none', borderRadius: '6px', padding: '0.2rem 0.55rem', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer' }}
                      >
                        + مهمة
                      </button>
                    )}
                  </div>
                  {current.additionalInfo.extraTasks.length === 0 ? (
                    <div style={{ color: '#64748B', fontSize: '0.78rem' }}>لا توجد مهام إضافية مسجلة.</div>
                  ) : editMode ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      {draft.additionalInfo.extraTasks.map((t, i) => (
                        <div key={i} style={{ display: 'flex', gap: '0.35rem' }}>
                          <input
                            className="form-input"
                            value={t}
                            onChange={e =>
                              setDraft(prev => ({
                                ...prev,
                                additionalInfo: {
                                  ...prev.additionalInfo,
                                  extraTasks: prev.additionalInfo.extraTasks.map((x, idx) => (idx === i ? e.target.value : x)),
                                },
                              }))
                            }
                            style={{ flex: 1, fontSize: '0.78rem' }}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraft(prev => {
                                const matchingKeys = Object.entries(prev.syncedTextRefs || {})
                                  .filter(([, ref]) => ref.bucket === 'extraTasks' && ref.text === t)
                                  .map(([k]) => k);
                                return {
                                  ...prev,
                                  excludedSourceKeys: matchingKeys.length
                                    ? Array.from(new Set([...(prev.excludedSourceKeys || []), ...matchingKeys]))
                                    : prev.excludedSourceKeys,
                                  additionalInfo: {
                                    ...prev.additionalInfo,
                                    extraTasks: prev.additionalInfo.extraTasks.filter((_, idx) => idx !== i),
                                  },
                                };
                              })
                            }
                            style={{ background: '#FEE2E2', color: '#991B1B', border: 'none', borderRadius: '6px', padding: '0.2rem 0.45rem', fontWeight: 800, cursor: 'pointer', fontSize: '0.7rem' }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ul style={{ margin: 0, padding: '0 1.15rem 0 0', color: '#334155', fontSize: '0.82rem', lineHeight: 1.8, fontWeight: 600 }}>
                      {current.additionalInfo.extraTasks.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  )}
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
                      تقرير نهاية {semCfg.label} لنظام قطر للتعليم
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#047857', lineHeight: 1.6 }}>
                      هل تم إصدار تقرير نهاية {semCfg.label} لنظام قطر للتعليم ({reportYear})؟
                    </p>
                  </div>
                  <div style={{ marginTop: '0.85rem' }}>
                    {editMode ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft(prev => ({
                            ...prev,
                            additionalInfo: {
                              ...prev.additionalInfo,
                              qesEndOfSemesterReportIssued: !prev.additionalInfo.qesEndOfSemesterReportIssued,
                            },
                          }))
                        }
                        style={{
                          background: draft.additionalInfo.qesEndOfSemesterReportIssued ? '#059669' : '#DC2626',
                          color: '#ffffff',
                          border: 'none',
                          padding: '0.45rem 1rem',
                          borderRadius: '999px',
                          fontWeight: 900,
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                        }}
                      >
                        {draft.additionalInfo.qesEndOfSemesterReportIssued ? '✅ نعم — تم الإصدار والاعتماد' : '❌ لم يصدر بعد (انقر للتبديل)'}
                      </button>
                    ) : (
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
                        {current.additionalInfo.qesEndOfSemesterReportIssued ? '✅ نعم — تم الإصدار والاعتماد' : '⏳ لم يصدر بعد'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* QES Comprehensive Semester Metrics */}
              {current.qesSemesterMetrics && (
                <div style={{ marginTop: '1rem', background: '#FAF5F6', border: '1px solid #EED6DD', borderRadius: '12px', padding: '0.9rem' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#7A1E3A', marginBottom: '0.55rem' }}>
                    📊 مؤشرات التقرير الشامل الفصلي لنظام قطر للتعليم
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.55rem' }}>
                    {[
                      { l: 'المواد المفعّلة', v: current.qesSemesterMetrics.activeSubjectsAndTeachers, c: '#0F2044' },
                      { l: 'التقييمات المسندة', v: current.qesSemesterMetrics.assignedAssessments, c: '#7A1E3A' },
                      { l: 'التسليمات', v: current.qesSemesterMetrics.submissions, c: '#0284C7' },
                      { l: 'نسبة الحل', v: current.qesSemesterMetrics.completionRate, c: '#0369A1' },
                      { l: 'نسبة التصحيح', v: current.qesSemesterMetrics.gradingRate, c: '#059669' },
                      { l: 'مشاركة لوحة الصدارة', v: current.qesSemesterMetrics.leaderboardParticipation, c: '#B45309' },
                    ].map(m => (
                      <div key={m.l} style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '9px', padding: '0.6rem', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.7rem', color: '#64748B', fontWeight: 700 }}>{m.l}</div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 900, color: m.c, marginTop: '0.2rem' }}>{m.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recognition Details */}
              {current.narratives?.recognitionDetails?.length ? (
                <div style={{ marginTop: '0.9rem', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '10px', padding: '0.8rem 1rem' }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 900, color: '#92400E', marginBottom: '0.35rem' }}>🏅 تفاصيل وشواهد التحفيز والتكريم</div>
                  <ul style={{ margin: 0, padding: '0 1.2rem 0 0', fontSize: '0.8rem', color: '#78350F', lineHeight: 1.75, fontWeight: 600 }}>
                    {current.narratives.recognitionDetails.map((d, i) => <li key={i}>{d}</li>)}
                  </ul>
                </div>
              ) : null}
            </div>
          )}

          {/* ─── IMPACT MEASUREMENT, 14 MODEL LESSONS & CLASSDOJO ──────────── */}
          {(current.impactMeasurement || current.modelLessonsByMonth?.length || current.classDojoStats) && (
            <div style={cardStyle}>
              <div style={{ ...sectionHeaderStyle, background: 'linear-gradient(135deg, #7A1E3A 0%, #9E2A4D 100%)' }}>
                <div style={{ fontWeight: 900, fontSize: '1rem' }}>📈 مؤشرات قياس الأثر، الحصص النموذجية، و ClassDojo</div>
                <span style={{ fontSize: '0.74rem', color: '#FDE68A', fontWeight: 700 }}>شواهد موثقة لـ {semCfg.label}</span>
              </div>

              {current.impactMeasurement && (
                <div style={{ background: '#FAF7F8', border: '1px solid #EED6DD', borderRadius: '11px', padding: '0.9rem 1rem', marginBottom: '0.9rem' }}>
                  <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#7A1E3A', marginBottom: '0.2rem' }}>{current.impactMeasurement.title}</div>
                  <div style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 600, marginBottom: '0.7rem' }}>{current.impactMeasurement.subtitle}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {current.impactMeasurement.rows.map(row => (
                      <div key={row.id} style={{ display: 'grid', gridTemplateColumns: '155px 1fr 1fr 68px', gap: '0.6rem', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0F2044' }}>{row.groupLabel}</span>
                        <div style={{ background: '#E2E8F0', borderRadius: '6px', height: '20px', position: 'relative', overflow: 'hidden' }}>
                          <div style={{ background: '#94A3B8', width: `${Math.min(100, row.prePercent)}%`, height: '100%' }} />
                          <span style={{ position: 'absolute', right: '6px', top: 0, lineHeight: '20px', fontSize: '0.7rem', fontWeight: 900, color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.4)' }}>قبل: {row.prePercent.toFixed(1)}%</span>
                        </div>
                        <div style={{ background: '#E2E8F0', borderRadius: '6px', height: '20px', position: 'relative', overflow: 'hidden' }}>
                          <div style={{ background: '#1F6E8C', width: `${Math.min(100, row.postPercent)}%`, height: '100%' }} />
                          <span style={{ position: 'absolute', right: '6px', top: 0, lineHeight: '20px', fontSize: '0.7rem', fontWeight: 900, color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.4)' }}>بعد: {row.postPercent.toFixed(1)}%</span>
                        </div>
                        <span style={{ fontSize: '0.82rem', fontWeight: 900, color: '#059669', textAlign: 'center', direction: 'ltr' }}>+{row.deltaPoints.toFixed(1)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {current.modelLessonsByMonth?.length ? (
                <div style={{ marginBottom: '0.9rem' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 900, color: '#0F2044', marginBottom: '0.45rem' }}>
                    💻 الحصص النموذجية للتعليم الإلكتروني ({current.modelLessonsByMonth.reduce((s, r) => s + r.count, 0)} حصة موثّقة)
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                      <thead>
                        <tr>
                          <th style={{ ...thStyle, width: '90px', background: '#7A1E3A' }}>الشهر</th>
                          <th style={{ ...thStyle, width: '90px', background: '#7A1E3A' }}>عدد الحصص</th>
                          <th style={{ ...thStyle, background: '#7A1E3A' }}>المعلمون المنفذون</th>
                        </tr>
                      </thead>
                      <tbody>
                        {current.modelLessonsByMonth.map(r => (
                          <tr key={r.month} style={{ borderBottom: '1px solid #E2E8F0' }}>
                            <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 800, color: '#7A1E3A' }}>{r.month}</td>
                            <td style={{ padding: '0.55rem', textAlign: 'center', fontWeight: 900 }}>{r.count}</td>
                            <td style={{ padding: '0.55rem 0.8rem', direction: 'ltr', textAlign: 'left', fontWeight: 700, color: '#0F2044' }}>{r.teachers}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {current.classDojoStats && (
                <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '11px', padding: '0.85rem 1rem' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 900, color: '#0369A1', marginBottom: '0.5rem' }}>
                    🌟 مؤشرات ClassDojo حتى {current.classDojoStats.asOfDate} ({current.classDojoStats.sectionsLabel})
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.55rem', marginBottom: '0.5rem' }}>
                    <div style={{ background: '#fff', borderRadius: '8px', padding: '0.55rem', textAlign: 'center', border: '1px solid #BAE6FD' }}>
                      <div style={{ fontSize: '0.69rem', color: '#64748B', fontWeight: 700 }}>الطلبة المتابَعون</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0F2044' }}>{current.classDojoStats.trackedStudents} طالباً</div>
                    </div>
                    <div style={{ background: '#fff', borderRadius: '8px', padding: '0.55rem', textAlign: 'center', border: '1px solid #A7F3D0' }}>
                      <div style={{ fontSize: '0.69rem', color: '#64748B', fontWeight: 700 }}>النقاط الإيجابية</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#059669' }}>{current.classDojoStats.positivePoints.toLocaleString('en-US')}</div>
                    </div>
                    <div style={{ background: '#fff', borderRadius: '8px', padding: '0.55rem', textAlign: 'center', border: '1px solid #FDE68A' }}>
                      <div style={{ fontSize: '0.69rem', color: '#64748B', fontWeight: 700 }}>نقاط تحتاج تحسيناً</div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#B45309' }}>{current.classDojoStats.needsWorkPoints.toLocaleString('en-US')}</div>
                    </div>
                    <div style={{ background: '#fff', borderRadius: '8px', padding: '0.55rem', textAlign: 'center', border: '1px solid #EED6DD' }}>
                      <div style={{ fontSize: '0.69rem', color: '#64748B', fontWeight: 700 }}>نسبة السلوك الإيجابي</div>
                      <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#7A1E3A' }}>{current.classDojoStats.positiveRate}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#334155', fontWeight: 600 }}>
                    <strong style={{ color: '#0369A1' }}>المهارات المرصودة:</strong> {current.classDojoStats.observedSkills}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─── SECTION 07: RECOMMENDATIONS & NEXT SEMESTER PLAN ────────────── */}
          {current.recommendations?.length ? (
            <div style={{ ...cardStyle, borderRight: '5px solid #C59B27' }}>
              <div style={{ ...sectionHeaderStyle, background: 'linear-gradient(135deg, #0F2044 0%, #7A1E3A 100%)' }}>
                <div style={{ fontWeight: 900, fontSize: '1rem' }}>🎯 سابعاً (07): التوصيات وخطة الفصل القادم</div>
                <span style={{ fontSize: '0.74rem', color: '#FDE68A', fontWeight: 700 }}>أولويات مقترحة بناءً على نتائج {semCfg.label}</span>
              </div>
              <ol style={{ margin: 0, padding: '0 1.4rem 0 0', fontSize: '0.84rem', color: '#0F2044', fontWeight: 700, lineHeight: 2 }}>
                {current.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ol>
            </div>
          ) : null}
        </>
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
