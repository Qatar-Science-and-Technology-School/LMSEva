'use client';

import React, { useState, useMemo } from 'react';
import {
  SCHOOL_NAME,
  ACADEMIC_YEARS,
  SECTIONS_LMS_STATS,
  SUBJECTS_LMS_STATS,
  GRADE_LEVEL_LMS_STATS,
  SEPTEMBER_2026_LMS_METRICS,
  OCTOBER_SECTIONS_LMS_STATS,
  OCTOBER_SUBJECTS_LMS_STATS,
  OCTOBER_GRADE_LEVEL_LMS_STATS,
  OCTOBER_2026_LMS_METRICS,
  LMS_MONTHLY_OVERVIEW_COMPARISON,
  LMS_SECTIONS_MONTHLY_COMPARISON,
  LMS_GRADES_MONTHLY_COMPARISON,
  LMS_SUBJECTS_MONTHLY_COMPARISON,
  LMS_TAKREEM_MONTHLY_EVOLUTION,
  getRealCurrentMonthName,
  getRealCurrentMonthYearString,
  getPreviousMonthName,
  isMonthCertified,
  getDynamicAvailableMonths,
  resolveMonthlyDataset,
  SEMESTER1_2026_TOP_15_BACKLOG,
  SEMESTER1_2026_LOW_SOLVE_37,
  SEMESTER1_2026_OUTCOMES_LINKING,
  SEMESTER1_2026_ALL_137_RECORDS,
} from '@/lib/data';
import type { User } from '@/lib/data';
import {
  printClassSubjectMonthlyReport,
  printSectionsReport,
  printSubjectsReport,
  printGradesReport,
  printMatrixReport,
  printActionPlanReport,
} from '@/lib/classSubjectReportPrinter';
import { printSemester1QesComprehensiveReport } from '@/lib/qesSemester1ReportPrinter';
import * as XLSX from 'xlsx';
import {
  Download,
  Printer,
  FileSpreadsheet,
  FileText,
  Search,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  BarChart3,
  Layers,
  Award,
  ArrowUpDown,
  X,
  BookOpen,
  GraduationCap,
  ShieldCheck,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from 'recharts';

interface Props {
  currentUser: User;
  selectedYear?: string;
  onNavigate?: (page: any) => void;
}

export default function ClassSubjectAnalysisPage({ currentUser, selectedYear: propYear, onNavigate }: Props) {
  const currentYear = propYear || ACADEMIC_YEARS[ACADEMIC_YEARS.length - 1];

  // Academic Year & Month Selectors (Dynamic based on real current date)
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>(propYear || '2026-2027');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getRealCurrentMonthYearString());

  // Dynamic available months list based on real current date
  const AVAILABLE_MONTHS = useMemo(() => getDynamicAvailableMonths(), []);

  // Dynamically resolve datasets based on selected month
  const currentMonthData = useMemo(() => resolveMonthlyDataset(selectedMonth), [selectedMonth]);
  const isOct = currentMonthData.isOctober;
  const isS1 = currentMonthData.isSemester1;
  const activeMetrics = currentMonthData.metrics;
  const activeSections = currentMonthData.sections;
  const activeSubjects = currentMonthData.subjects;
  const activeGrades = currentMonthData.grades;
  const prevMonthName = getPreviousMonthName(selectedMonth) || 'سبتمبر';

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'report' | 'comparison' | 'sections' | 'subjects' | 'grades' | 'matrix' | 'action_plan'>('report');

  // Filters for monthly comparison table
  const [compGradeFilter, setCompGradeFilter] = useState<string>('all');
  const [compSearch, setCompSearch] = useState<string>('');

  // Filters for sections table
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedEvalClass, setSelectedEvalClass] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<'rank' | 'solveRate' | 'gradingRate' | 'submissions' | 'lessonVisiblePercent'>('rank');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Subject search
  const [subjectSearch, setSubjectSearch] = useState<string>('');

  // Comprehensive Monthly Report Modal
  const [showReportModal, setShowReportModal] = useState<boolean>(false);

  // Distinct Grades list
  const gradesList = useMemo(() => {
    const set = new Set(activeSections.map(s => s.grade));
    return Array.from(set);
  }, [activeSections]);

  // Filtered & Sorted Sections
  const filteredSections = useMemo(() => {
    return activeSections.filter(s => {
      if (selectedGrade !== 'all' && s.grade !== selectedGrade) return false;
      if (selectedEvalClass !== 'all' && s.evalClass !== selectedEvalClass) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          s.section.toLowerCase().includes(q) ||
          s.grade.toLowerCase().includes(q) ||
          s.weakestEvalSubject.toLowerCase().includes(q) ||
          s.evalClass.toLowerCase().includes(q)
        );
      }
      return true;
    }).sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [activeSections, selectedGrade, selectedEvalClass, searchQuery, sortField, sortAsc]);

  // Top 5 and Bottom 5 Sections
  const top5Sections = useMemo(() => {
    return [...activeSections].sort((a, b) => b.solveRate - a.solveRate).slice(0, 5);
  }, [activeSections]);

  const bottom5Sections = useMemo(() => {
    return [...activeSections].sort((a, b) => a.solveRate - b.solveRate).slice(0, 5);
  }, [activeSections]);

  // Filtered Subjects
  const filteredSubjects = useMemo(() => {
    return activeSubjects.filter(sub => {
      if (!subjectSearch.trim()) return true;
      return sub.name.toLowerCase().includes(subjectSearch.toLowerCase().trim());
    });
  }, [activeSubjects, subjectSearch]);

  // Chart data for Grades comparison
  const gradeComparisonChartData = useMemo(() => {
    return activeGrades.map(g => ({
      grade: g.grade,
      solveRate: g.solveRate,
      gradingRate: g.gradingRate,
      visibilityRate: g.lessonVisibilityRate,
      submissions: g.submissions,
      lessons: g.totalLessons,
    }));
  }, [activeGrades]);

  // Excel Export Handler
  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Sections
    const sectionsRows = activeSections.map(s => ({
      'الترتيب العام': s.rank,
      'الشعبة': s.section,
      'الصف': s.grade,
      'عدد الطلاب': s.studentsCount,
      'مواد التقييمات': s.evalSubjectsCount,
      'عدد التقييمات': s.evalCount,
      'متوسط التقييمات للشعبة': s.evalAvg,
      'التسليمات المسجلة': s.submissions,
      'نسبة الحل (%)': s.solveRate,
      'نسبة التصحيح (%)': s.gradingRate,
      'تسليمات معلقة لم تصحح': s.ungraded,
      'المادة الأضعف في التقييمات': s.weakestEvalSubject,
      'تصنيف التقييمات': s.evalClass,
      'مواد الدروس': s.lessonSubjectsCount,
      'إجمالي الدروس': s.lessonTotal,
      'الدروس الظاهرة للطلبة': s.lessonVisible,
      'الدروس الخفية': s.lessonHidden,
      'نسبة ظهور الدروس (%)': s.lessonVisiblePercent,
      'تصنيف الدروس': s.lessonClass,
    }));
    const wsSections = XLSX.utils.json_to_sheet(sectionsRows);
    XLSX.utils.book_append_sheet(wb, wsSections, `تحليل الشعب (${activeSections.length})`);

    // Sheet 2: Subjects
    const subjectsRows = activeSubjects.map(sub => ({
      'المادة الدراسية': sub.name,
      'عدد المعلمين': sub.teachersCount,
      'سجلات التقييم': sub.evalRecords,
      'عدد التقييمات': sub.evalsCount,
      'معدل التقييمات للشعبة': sub.evalPerSec,
      'إجمالي التسليمات': sub.submissions,
      'نسبة الحل (%)': sub.solveRate,
      'نسبة التصحيح (%)': sub.gradingRate,
      'تسليمات معلقة': sub.ungraded,
      'سجلات الدروس': sub.lessonRecords,
      'إجمالي الدروس': sub.lessonTotal,
      'الدروس الظاهرة': sub.lessonVisible,
      'الدروس الخفية': sub.lessonHidden,
      'نسبة ظهور الدروس (%)': sub.lessonVisibilityRate,
    }));
    const wsSubjects = XLSX.utils.json_to_sheet(subjectsRows);
    XLSX.utils.book_append_sheet(wb, wsSubjects, `تحليل المواد (${activeSubjects.length})`);

    // Sheet 3: Grades
    const gradesRows = activeGrades.map(g => ({
      'الصف الدراسي': g.grade,
      'عدد الشعب': g.sectionsCount,
      'سجلات التقييم': g.evalRecords,
      'معلمو التقييم': g.evalTeachers,
      'عدد التقييمات': g.evalsCount,
      'التسليمات': g.submissions,
      'نسبة الحل (%)': g.solveRate,
      'نسبة التصحيح (%)': g.gradingRate,
      'التسليمات المعلقة': g.ungraded,
      'إجمالي الدروس': g.totalLessons,
      'الدروس الظاهرة': g.visibleLessons,
      'الدروس الخفية': g.hiddenLessons,
      'نسبة ظهور الدروس (%)': g.lessonVisibilityRate,
    }));
    const wsGrades = XLSX.utils.json_to_sheet(gradesRows);
    XLSX.utils.book_append_sheet(wb, wsGrades, `مقارنة الصفوف (${activeGrades.length})`);

    // Sheet 4: Summary
    const summaryRows = [
      { 'المؤشر': 'إجمالي الشعب الدراسية', 'القيمة': activeMetrics.totalSections },
      { 'المؤشر': 'إجمالي المواد الدراسية', 'القيمة': activeMetrics.totalSubjects },
      { 'المؤشر': 'إجمالي تسليمات التقييمات', 'القيمة': activeMetrics.totalSubmissions },
      { 'المؤشر': 'التسليمات المصححة', 'القيمة': activeMetrics.gradedSubmissions },
      { 'المؤشر': 'نسبة إنجاز التصحيح العامة (%)', 'القيمة': activeMetrics.gradingRate },
      { 'المؤشر': 'التسليمات المعلقة (قيد الانتظار)', 'القيمة': activeMetrics.pendingSubmissions },
      { 'المؤشر': 'نسبة حل التقييمات المرجحة (%)', 'القيمة': activeMetrics.weightedSolveRate },
      { 'المؤشر': 'إجمالي الدروس على المنصة', 'القيمة': activeMetrics.totalLessons },
      { 'المؤشر': 'الدروس الظاهرة للطلبة', 'القيمة': activeMetrics.lessonsVisible },
      { 'المؤشر': 'نسبة ظهور الدروس (%)', 'القيمة': activeMetrics.lessonsVisiblePercent },
      { 'المؤشر': 'تاريخ التقرير', 'القيمة': activeMetrics.reportDate },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'الملخص التنفيذي');

    if (isS1) {
      const backlogRows = SEMESTER1_2026_TOP_15_BACKLOG.map((r, i) => ({
        '#': i + 1,
        'الشعبة': r.section,
        'المادة': r.subject,
        'المعلم': r.teacher,
        'الطلاب': r.students,
        'المسندة': r.assigned,
        'التسليمات': r.submissions,
        'المصححة': r.graded,
        'غير المصححة': r.ungraded,
        'نسبة الحل %': r.solveRate,
        'نسبة التصحيح %': r.gradingRate,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(backlogRows), 'متأخرات التصحيح (أعلى 15)');

      const lowRows = SEMESTER1_2026_LOW_SOLVE_37.map((r, i) => ({
        '#': i + 1,
        'الشعبة': r.section,
        'المادة': r.subject,
        'المعلم': r.teacher,
        'المسندة': r.assigned,
        'التسليمات': r.submissions,
        'نسبة الحل %': r.solveRate,
        'نسبة التصحيح %': r.gradingRate,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lowRows), 'الأدنى حلاً (37 مادة)');

      const all137Rows = SEMESTER1_2026_ALL_137_RECORDS.map((r, i) => ({
        '#': i + 1,
        'الشعبة': r.section,
        'الصف': `الصف ${r.section.split('/')[0]}`,
        'المادة': r.subject,
        'المعلم': r.teacher,
        'الطلاب': r.students,
        'المسندة': r.assigned,
        'غير المسندة': r.unassigned,
        'التسليمات': r.submissions,
        'المصححة': r.graded,
        'غير المصححة': r.ungraded,
        'نسبة الحل %': r.solveRate,
        'نسبة التصحيح %': r.gradingRate,
        'ربط النتاجات': r.linked,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(all137Rows), 'الملحق الكامل (137 مادة)');
    }

    XLSX.writeFile(wb, `تقرير_تحليل_الشعب_والمواد_نظام_قطر_للتعليم_${currentYear}.xlsx`);
  };

  const handleExportComparisonExcel = () => {
    const summaryRows = [
      { 'المؤشر المقارن': 'إجمالي الدروس (تراكمي سبتمبر)', 'القيمة': LMS_MONTHLY_OVERVIEW_COMPARISON.september.totalLessons },
      { 'المؤشر المقارن': 'إجمالي الدروس (تراكمي أكتوبر)', 'القيمة': LMS_MONTHLY_OVERVIEW_COMPARISON.octoberCumulative.totalLessons },
      { 'المؤشر المقارن': 'صافي الدروس المضافة في أكتوبر (أكتوبر - سبتمبر)', 'القيمة': `+${LMS_MONTHLY_OVERVIEW_COMPARISON.octoberNet.netTotalLessons}` },
      { 'المؤشر المقارن': 'نسبة نمو رفع الدروس في أكتوبر (%)', 'القيمة': `+${LMS_MONTHLY_OVERVIEW_COMPARISON.octoberNet.netTotalLessonsGrowthPercent}%` },
      { 'المؤشر المقارن': 'الدروس الظاهرة الجديدة في أكتوبر', 'القيمة': `+${LMS_MONTHLY_OVERVIEW_COMPARISON.octoberNet.netVisibleLessons}` },
      { 'المؤشر المقارن': 'نسبة تصحيح المعلمين سبتمبر (%)', 'القيمة': `${LMS_MONTHLY_OVERVIEW_COMPARISON.september.gradingRate}%` },
      { 'المؤشر المقارن': 'نسبة تصحيح المعلمين أكتوبر (%)', 'القيمة': `${LMS_MONTHLY_OVERVIEW_COMPARISON.octoberCumulative.gradingRate}%` },
      { 'المؤشر المقارن': 'فارق نسبة التصحيح (تحسن)', 'القيمة': `+${LMS_MONTHLY_OVERVIEW_COMPARISON.octoberNet.gradingRateChange}%` },
      { 'المؤشر المقارن': 'التسليمات المعلقة المنجزة (انخفاض المعلق)', 'القيمة': `${LMS_MONTHLY_OVERVIEW_COMPARISON.octoberNet.pendingChange} تسليماً` },
      { 'المؤشر المقارن': 'التقييمات المنشأة الجديدة في أكتوبر', 'القيمة': `+${LMS_MONTHLY_OVERVIEW_COMPARISON.octoberNet.netAssessmentsCreated}` },
    ];

    const sectionRows = LMS_SECTIONS_MONTHLY_COMPARISON.map((s, idx) => ({
      'الترتيب': idx + 1,
      'الشعبة': s.section,
      'الصف': s.grade,
      'عدد الطلاب': s.studentsCount,
      'دروس سبتمبر': s.sepTotalLessons,
      'دروس أكتوبر التراكمية': s.octTotalLessons,
      'صافي الدروس المضافة بأكتوبر (أكتوبر - سبتمبر)': s.netLessonsAdded,
      'دروس ظاهرة جديدة بأكتوبر': s.netVisibleAdded,
      'نسبة حل سبتمبر (%)': `${s.sepSolveRate}%`,
      'نسبة حل أكتوبر (%)': `${s.octSolveRate}%`,
      'فارق نسبة الحل (%)': `${s.solveRateDelta > 0 ? '+' : ''}${s.solveRateDelta}%`,
      'نسبة تصحيح سبتمبر (%)': `${s.sepGradingRate}%`,
      'نسبة تصحيح أكتوبر (%)': `${s.octGradingRate}%`,
      'فارق نسبة التصحيح (%)': `${s.gradingRateDelta > 0 ? '+' : ''}${s.gradingRateDelta}%`,
      'تسليمات أكتوبر': s.octSubmissions,
      'تقييم الأداء والنمو': s.performanceSummary,
    }));

    const gradeRows = LMS_GRADES_MONTHLY_COMPARISON.map((g) => ({
      'المرحلة الدراسية': g.grade,
      'شعب سبتمبر': g.sectionsCountSep,
      'شعب أكتوبر': g.sectionsCountOct,
      'دروس سبتمبر': g.sepTotalLessons,
      'دروس أكتوبر': g.octTotalLessons,
      'صافي الدروس المضافة بأكتوبر': g.netLessonsAdded,
      'نسبة حل سبتمبر (%)': `${g.sepSolveRate}%`,
      'نسبة حل أكتوبر (%)': `${g.octSolveRate}%`,
      'فارق الحل (%)': `${g.solveRateDelta > 0 ? '+' : ''}${g.solveRateDelta}%`,
    }));

    const wb = XLSX.utils.book_new();
    const wsSum = XLSX.utils.json_to_sheet(summaryRows);
    const wsSec = XLSX.utils.json_to_sheet(sectionRows);
    const wsGrd = XLSX.utils.json_to_sheet(gradeRows);
    XLSX.utils.book_append_sheet(wb, wsSum, 'صافي نمو أكتوبر والمؤشرات');
    XLSX.utils.book_append_sheet(wb, wsSec, 'مقارنة الشعب الدراسية');
    XLSX.utils.book_append_sheet(wb, wsGrd, 'مقارنة المراحل الدراسية');
    XLSX.writeFile(wb, `مقارنة_الأشهر_وصافي_إنجاز_أكتوبر_2026.xlsx`);
  };

  // Helper for Sorting
  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false); // default descending on click
    }
  };

  // Helper for color coding percentage
  const getRateColor = (rate: number) => {
    if (rate >= 80) return { bg: '#DCFCE7', text: '#166534', border: '#86EFAC' };
    if (rate >= 65) return { bg: '#EFF6FF', text: '#1E40AF', border: '#93C5FD' };
    if (rate >= 50) return { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' };
    return { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' };
  };

  const getEvalClassBadge = (status: string) => {
    switch (status) {
      case 'متميزة':
        return { bg: '#DCFCE7', text: '#15803D', label: 'متميزة 🌟' };
      case 'جيدة':
        return { bg: '#EFF6FF', text: '#1D4ED8', label: 'جيدة 👍' };
      case 'مقبولة':
        return { bg: '#FEF3C7', text: '#B45309', label: 'مقبولة ⚠️' };
      case 'تحتاج تحسين':
      default:
        return { bg: '#FEE2E2', text: '#B91C1C', label: 'تحتاج تحسين 🚨' };
    }
  };

  // Official Report Content Renderer (Used in Tab and Modal)
  const renderOfficialReportContent = () => (
    <div style={{ direction: 'rtl', color: '#1E293B', fontFamily: 'inherit' }}>
      {/* Official Header (Centered & Organized) */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', borderBottom: '2.5px solid #0F2044', paddingBottom: '1.25rem', marginBottom: '1.25rem', gap: '0.65rem' }}>
        {/* Logos in Center */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2rem' }}>
          <img src="/ministry-logo.png" alt="وزارة التربية والتعليم والتعليم العالي" style={{ height: '62px', objectFit: 'contain' }} />
          <div style={{ width: '1px', height: '42px', background: '#CBD5E1' }} />
          <img src="/school-logo.png" alt="شعار مدرسة قطر للعلوم والتكنولوجيا" style={{ height: '62px', objectFit: 'contain' }} />
        </div>
        {/* Title & Details in Center */}
        <div>
          <p style={{ fontSize: '0.82rem', color: '#64748B', fontWeight: 800, margin: '0 0 0.15rem' }}>
            دولة قطر — وزارة التربية والتعليم والتعليم العالي
          </p>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 900, color: '#0F2044', margin: 0 }}>
            مدرسة قطر للعلوم والتكنولوجيا الثانوية للبنين
          </h2>
          <p style={{ fontSize: '0.88rem', color: '#0096C7', fontWeight: 800, margin: '0.2rem 0' }}>
            قسم التعليم الإلكتروني والحلول الرقمية
          </p>
          <div style={{ display: 'inline-block', background: '#F1F5F9', border: '1.5px solid #CBD5E1', padding: '0.25rem 1.25rem', borderRadius: '999px', marginTop: '0.35rem' }}>
            <span style={{ fontSize: '0.85rem', color: '#0F2044', fontWeight: 900 }}>
              التقرير الشهري الشامل لتحليل الشعب والمواد الدراسية — نظام قطر للتعليم ({selectedMonth})
            </span>
          </div>
        </div>
      </div>

      {/* Official Metadata Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.5rem 1rem', fontSize: '0.78rem', marginBottom: '1.25rem', color: '#475569', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>الفترة: <strong style={{ color: '#0F2044' }}>{isS1 ? 'الفصل الدراسي الأول (23 أغسطس – 19 ديسمبر 2026)' : `شهر ${selectedMonth}`}</strong></div>
        <div>العام الأكاديمي: <strong style={{ color: '#0F2044' }}>{selectedAcademicYear}</strong></div>
        <div>تاريخ الاعتماد: <strong style={{ color: '#0F2044' }}>{currentMonthData.reportDate}</strong></div>
        <div>كود التقرير: <strong style={{ color: '#0F2044' }}>{isS1 ? 'QES-S1-2026-2027' : `QES-SEC-SUB-${selectedAcademicYear}`}</strong></div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem', textAlign: 'center' }}>
        <div style={{ background: '#fff', padding: '0.65rem', borderRadius: '8px', border: '1.5px solid #0F2044' }}>
          <div style={{ color: '#64748B', fontSize: '0.72rem', fontWeight: 700 }}>إجمالي الشعب</div>
          <strong style={{ fontSize: '1.15rem', color: '#0F2044', display: 'block' }}>{activeMetrics.totalSections} شعبة</strong>
          <span style={{ fontSize: '0.65rem', color: '#94A3B8' }}>صفوف (7، 9، 10، 11، 12)</span>
        </div>
        <div style={{ background: '#fff', padding: '0.65rem', borderRadius: '8px', border: '1.5px solid #0284C7' }}>
          <div style={{ color: '#64748B', fontSize: '0.72rem', fontWeight: 700 }}>{isS1 ? 'المواد النشطة' : 'المواد المرصودة'}</div>
          <strong style={{ fontSize: '1.15rem', color: '#0284C7', display: 'block' }}>{activeMetrics.totalSubjects} مادة</strong>
          <span style={{ fontSize: '0.65rem', color: '#94A3B8' }}>{isS1 ? '17 مقرراً · 35 معلماً' : 'تخصصية ومختبرات'}</span>
        </div>
        <div style={{ background: '#fff', padding: '0.65rem', borderRadius: '8px', border: '1.5px solid #10B981' }}>
          <div style={{ color: '#64748B', fontSize: '0.72rem', fontWeight: 700 }}>التسليمات المحلولة</div>
          <strong style={{ fontSize: '1.15rem', color: '#10B981', display: 'block' }}>{activeMetrics.totalSubmissions.toLocaleString('en-US')}</strong>
          <span style={{ fontSize: '0.65rem', color: '#94A3B8' }}>تسليم طلابي</span>
        </div>
        <div style={{ background: '#fff', padding: '0.65rem', borderRadius: '8px', border: '1.5px solid #0D9488' }}>
          <div style={{ color: '#64748B', fontSize: '0.72rem', fontWeight: 700 }}>نسبة حل التقييمات</div>
          <strong style={{ fontSize: '1.15rem', color: '#0D9488', display: 'block' }}>{activeMetrics.weightedSolveRate}%</strong>
          <span style={{ fontSize: '0.65rem', color: '#94A3B8' }}>النسبة المرجحة</span>
        </div>
        <div style={{ background: '#fff', padding: '0.65rem', borderRadius: '8px', border: '1.5px solid #7C3AED' }}>
          <div style={{ color: '#64748B', fontSize: '0.72rem', fontWeight: 700 }}>إنجاز التصحيح</div>
          <strong style={{ fontSize: '1.15rem', color: '#7C3AED', display: 'block' }}>{activeMetrics.gradingRate}%</strong>
          <span style={{ fontSize: '0.65rem', color: '#94A3B8' }}>{activeMetrics.gradedSubmissions.toLocaleString('en-US')} مصححاً</span>
        </div>
        <div style={{ background: '#fff', padding: '0.65rem', borderRadius: '8px', border: '1.5px solid #D97706' }}>
          <div style={{ color: '#64748B', fontSize: '0.72rem', fontWeight: 700 }}>{isS1 ? 'التقييمات المسندة' : 'الدروس المفعلة'}</div>
          <strong style={{ fontSize: '1.15rem', color: '#D97706', display: 'block' }}>{activeMetrics.lessonsVisiblePercent}%</strong>
          <span style={{ fontSize: '0.65rem', color: '#94A3B8' }}>{activeMetrics.lessonsVisible.toLocaleString('en-US')} من {activeMetrics.totalLessons.toLocaleString('en-US')}</span>
        </div>
      </div>

      {/* 1. مؤشرات المراحل والصفوف الدراسية الخمسة */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h4 style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0F2044', margin: '0 0 0.6rem', borderRight: '4px solid #0096C7', paddingRight: '0.5rem' }}>
          أولاً: تحليل مؤشرات التفاعل حسب الصفوف والمراحل الدراسية:
        </h4>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'right' }}>
          <thead>
            <tr style={{ background: '#0F2044', color: '#fff' }}>
              <th style={{ padding: '0.5rem' }}>م</th>
              <th style={{ padding: '0.5rem' }}>الصف الدراسي</th>
              <th style={{ padding: '0.5rem', textAlign: 'center' }}>الشعب</th>
              <th style={{ padding: '0.5rem', textAlign: 'center' }}>التسليمات</th>
              <th style={{ padding: '0.5rem', textAlign: 'center' }}>نسبة الحل</th>
              <th style={{ padding: '0.5rem', textAlign: 'center' }}>نسبة التصحيح</th>
              <th style={{ padding: '0.5rem', textAlign: 'center' }}>تغطية التقييمات</th>
              <th style={{ padding: '0.5rem', textAlign: 'center' }}>تفعيل الدروس</th>
              <th style={{ padding: '0.5rem' }}>الحالة والملاحظات</th>
            </tr>
          </thead>
          <tbody>
            {activeGrades.map((g, idx) => (
              <tr key={idx} style={{ borderBottom: '1px solid #E2E8F0', background: idx % 2 === 0 ? '#fff' : '#F8FAFC' }}>
                <td style={{ padding: '0.45rem', fontWeight: 800 }}>{idx + 1}</td>
                <td style={{ padding: '0.45rem', fontWeight: 900, color: '#0F2044' }}>{g.grade}</td>
                <td style={{ padding: '0.45rem', textAlign: 'center' }}>{g.sectionsCount} شعب</td>
                <td style={{ padding: '0.45rem', textAlign: 'center', fontWeight: 800 }}>{g.submissions}</td>
                <td style={{ padding: '0.45rem', textAlign: 'center', fontWeight: 900, color: g.solveRate >= 70 ? '#16A34A' : g.solveRate >= 50 ? '#0284C7' : '#DC2626' }}>{g.solveRate}%</td>
                <td style={{ padding: '0.45rem', textAlign: 'center', fontWeight: 800 }}>{g.gradingRate}%</td>
                <td style={{ padding: '0.45rem', textAlign: 'center' }}>{g.evalRatio} ({g.evalPercent}%)</td>
                <td style={{ padding: '0.45rem', textAlign: 'center' }}>{g.lessonsRatio} ({g.lessonVisibilityRate}%)</td>
                <td style={{ padding: '0.45rem', fontSize: '0.72rem', color: g.grade.includes('الثاني عشر') ? '#DC2626' : '#475569', fontWeight: g.grade.includes('الثاني عشر') ? 700 : 400 }}>
                  {g.grade.includes('الثاني عشر') ? '⚠️ يتطلب تدخلاً ميدانياً عاجلاً لرفع تسليمات الطلاب' : 'مؤشرات مستقرة مع استمرار المتابعة الأسبوعية'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 2. ترتيب الشعب */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h4 style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0F2044', margin: '0 0 0.6rem', borderRight: '4px solid #10B981', paddingRight: '0.5rem' }}>
          ثانياً: ترتيب الشعب الدراسية الـ {activeSections.length} حسب نسبة حل التقييمات:
        </h4>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'right' }}>
            <thead>
              <tr style={{ background: '#0F2044', color: '#fff' }}>
                <th style={{ padding: '0.5rem', textAlign: 'center' }}>الترتيب</th>
                <th style={{ padding: '0.5rem' }}>الشعبة</th>
                <th style={{ padding: '0.5rem' }}>الصف</th>
                <th style={{ padding: '0.5rem', textAlign: 'center' }}>الطلاب</th>
                <th style={{ padding: '0.5rem', textAlign: 'center' }}>التسليمات</th>
                <th style={{ padding: '0.5rem', textAlign: 'center' }}>نسبة الحل</th>
                <th style={{ padding: '0.5rem', textAlign: 'center' }}>نسبة التصحيح</th>
                <th style={{ padding: '0.5rem', textAlign: 'center' }}>الدروس المرئية</th>
                <th style={{ padding: '0.5rem' }}>المادة الأضعف</th>
                <th style={{ padding: '0.5rem', textAlign: 'center' }}>التصنيف الأكاديمي</th>
              </tr>
            </thead>
            <tbody>
              {[...activeSections].sort((a, b) => a.rank - b.rank).map(s => (
                <tr key={s.section} style={{ borderBottom: '1px solid #E2E8F0', background: s.rank % 2 === 0 ? '#F8FAFC' : '#fff' }}>
                  <td style={{ padding: '0.45rem', textAlign: 'center', fontWeight: 800, color: s.rank <= 3 ? '#D97706' : '#64748B' }}>
                    {s.rank === 1 ? '🥇 1' : s.rank === 2 ? '🥈 2' : s.rank === 3 ? '🥉 3' : `#${s.rank}`}
                  </td>
                  <td style={{ padding: '0.45rem', fontWeight: 900, color: '#0F2044' }}>شعبة {s.section}</td>
                  <td style={{ padding: '0.45rem' }}>{s.grade}</td>
                  <td style={{ padding: '0.45rem', textAlign: 'center' }}>{s.studentsCount}</td>
                  <td style={{ padding: '0.45rem', textAlign: 'center', fontWeight: 800 }}>{s.submissions}</td>
                  <td style={{ padding: '0.45rem', textAlign: 'center', fontWeight: 900, color: s.solveRate >= 75 ? '#16A34A' : s.solveRate >= 60 ? '#0284C7' : '#DC2626' }}>{s.solveRate}%</td>
                  <td style={{ padding: '0.45rem', textAlign: 'center', fontWeight: 800 }}>{s.gradingRate}%</td>
                  <td style={{ padding: '0.45rem', textAlign: 'center' }}>{s.lessonVisiblePercent}%</td>
                  <td style={{ padding: '0.45rem', fontSize: '0.72rem', color: s.solveRate < 60 ? '#DC2626' : '#475569' }}>{s.weakestEvalSubject}</td>
                  <td style={{ padding: '0.45rem', textAlign: 'center' }}>
                    <span style={{
                      display: 'inline-block',
                      padding: '0.15rem 0.5rem',
                      borderRadius: '4px',
                      fontWeight: 800,
                      fontSize: '0.72rem',
                      background: s.solveRate >= 75 ? '#DCFCE7' : s.solveRate >= 60 ? '#E0F2FE' : '#FEE2E2',
                      color: s.solveRate >= 75 ? '#166534' : s.solveRate >= 60 ? '#0369A1' : '#991B1B',
                    }}>
                      {s.evalClass}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. المواد الدراسية */}
      <div style={{ marginBottom: '1.5rem' }}>
        <h4 style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0F2044', margin: '0 0 0.6rem', borderRight: '4px solid #0284C7', paddingRight: '0.5rem' }}>
          ثالثاً: تحليل مؤشرات المواد الدراسية الـ {activeSubjects.length}:
        </h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.65rem' }}>
          {activeSubjects.map((sub, idx) => (
            <div key={idx} style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.65rem 0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: '0.85rem', color: '#0F2044', display: 'block' }}>{sub.name}</strong>
                <span style={{ fontSize: '0.72rem', color: '#64748B' }}>{sub.submissions} تسليماً | تصحيح {sub.gradingRate}%</span>
              </div>
              <div style={{ textAlign: 'left' }}>
                <span style={{ fontSize: '0.95rem', fontWeight: 900, color: sub.solveRate >= 75 ? '#16A34A' : sub.solveRate >= 60 ? '#0284C7' : '#DC2626' }}>
                  {sub.solveRate}%
                </span>
                <div style={{ fontSize: '0.65rem', color: '#94A3B8' }}>نسبة الحل</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. خطة التدخل العاجل لشعب الصف الثاني عشر */}
      <div style={{ marginBottom: '1.75rem', background: '#FEF2F2', border: '1.5px solid #FECACA', borderRadius: '10px', padding: '1rem' }}>
        <h4 style={{ fontSize: '0.92rem', fontWeight: 900, color: '#991B1B', margin: '0 0 0.5rem' }}>
          🚨 رابعاً: خطة التدخل العاجل لشعب الصف الثاني عشر (الأولوية القصوى)
        </h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.78rem' }}>
          {activeSections.filter(s => s.grade.includes('الثاني عشر') || s.grade.includes('12')).map(s => (
            <div key={s.section} style={{ background: '#fff', padding: '0.5rem 0.75rem', borderRadius: '6px', border: '1px solid #FCA5A5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
              <div>
                <strong style={{ color: '#0F2044' }}>شعبة {s.section} ({s.grade})</strong>
                <span style={{ margin: '0 0.5rem', color: '#DC2626', fontWeight: 800 }}>الحل الحالي: {s.solveRate}%</span>
                <span style={{ color: '#64748B' }}>المادة الأضعف: {s.weakestEvalSubject}</span>
              </div>
              <span style={{ background: '#FEE2E2', color: '#991B1B', padding: '0.2rem 0.55rem', borderRadius: '4px', fontWeight: 800, fontSize: '0.72rem' }}>
                المستهدف: 85% فما فوق
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Signatures: STRICTLY Muhammad Ali Mandani Al-Emadi with signature UNDERNEATH */}
      {renderOfficialSignaturesBlock()}
    </div>
  );

  // Reusable Official Signatures Block (For tabs & reports)
  function renderOfficialSignaturesBlock() {
    return (
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2.5rem', paddingTop: '1.25rem', borderTop: '2px solid #0F2044', flexWrap: 'wrap', gap: '1rem' }}>
        {/* Ahmad */}
        <div style={{ textAlign: 'center', width: '220px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.75rem' }}>
          <p style={{ margin: '0 0 0.2rem', fontSize: '0.78rem', color: '#64748B', fontWeight: 700 }}>إعداد وتدقيق التقرير:</p>
          <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 900, color: '#0F2044' }}>م. أحمد عادل طبيشات</p>
          <p style={{ margin: '0.15rem 0 0.4rem', fontSize: '0.7rem', color: '#64748B' }}>منسق المشاريع والتعليم الإلكتروني</p>
          <div style={{ height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/signature-ahmad.png" alt="توقيع م. أحمد" style={{ height: '38px', objectFit: 'contain' }} />
          </div>
        </div>

        {/* Rani */}
        <div style={{ textAlign: 'center', width: '220px', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '0.75rem' }}>
          <p style={{ margin: '0 0 0.2rem', fontSize: '0.78rem', color: '#64748B', fontWeight: 700 }}>مراجعة واعتماد:</p>
          <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 900, color: '#0F2044' }}>د. راني التوم</p>
          <p style={{ margin: '0.15rem 0 0.4rem', fontSize: '0.7rem', color: '#64748B' }}>النائب الأكاديمي للمدرسة</p>
          <div style={{ height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/signature-rani.png" alt="توقيع د. راني" style={{ height: '38px', objectFit: 'contain' }} />
          </div>
        </div>

        {/* Principal: Mohammad Ali Mandani Al-Emadi */}
        <div style={{ textAlign: 'center', width: '220px', background: '#F8FAFC', border: '1.5px solid #0F2044', borderRadius: '10px', padding: '0.75rem' }}>
          <p style={{ margin: '0 0 0.2rem', fontSize: '0.78rem', color: '#64748B', fontWeight: 700 }}>يعتمد، مدير المدرسة:</p>
          <p style={{ margin: 0, fontSize: '0.92rem', fontWeight: 900, color: '#0F2044' }}>محمد علي مندني العمادي</p>
          <p style={{ margin: '0.15rem 0 0.4rem', fontSize: '0.7rem', color: '#64748B' }}>مدير مدرسة قطر للعلوم والتكنولوجيا</p>
          <div style={{ height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/principal-signature.png" alt="توقيع مدير المدرسة محمد علي مندني العمادي" style={{ height: '38px', objectFit: 'contain' }} />
          </div>
        </div>
      </div>
    );
  }

  // Reusable Tab Action Header
  function renderTabActionHeader({
    title,
    subtitle,
    onPrint,
    printLabel = 'طباعة التقرير الرسمي (A3 - 0 Margins)',
  }: {
    title: string;
    subtitle: string;
    onPrint: () => void;
    printLabel?: string;
  }) {
    return (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', marginBottom: '1.25rem', boxShadow: '0 2px 6px rgba(0,0,0,0.03)', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span style={{ fontSize: '1.4rem' }}>📑</span>
          <div>
            <strong style={{ fontSize: '1rem', color: '#0F2044', display: 'block' }}>{title}</strong>
            <span style={{ fontSize: '0.75rem', color: '#64748B' }}>{subtitle}</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
          <button
            onClick={handleExportExcel}
            style={{
              background: '#0284C7',
              color: '#fff',
              border: 'none',
              padding: '0.55rem 1rem',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
            }}
          >
            <Download size={14} />
            <span>تصدير Excel</span>
          </button>
          <button
            onClick={onPrint}
            style={{
              background: '#0F2044',
              color: '#fff',
              border: 'none',
              padding: '0.55rem 1.15rem',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              boxShadow: '0 4px 12px rgba(15,32,68,0.25)',
            }}
          >
            <Printer size={14} />
            <span>{printLabel}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '1.5rem', direction: 'rtl', minHeight: '100vh', background: '#F8FAFC' }}>
      
      {/* ── Interconnected Quick Navigation Hub ── */}
      {onNavigate && (
        <div
          className="no-print"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            overflowX: 'auto',
            padding: '0.65rem 0.85rem',
            background: '#FFFFFF',
            borderRadius: '12px',
            border: '1px solid #E2E8F0',
            marginBottom: '1rem',
            boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0F2044', display: 'flex', alignItems: 'center', gap: '0.35rem', marginLeft: '0.5rem' }}>
            <span>🔗</span>
            <span>التنقل السريع بين أقسام المنظومة:</span>
          </span>
          {[
            { id: 'dashboard', label: 'لوحة المؤشرات', icon: '📊' },
            { id: 'evaluation', label: 'تقييم نظام قطر للتعليم', icon: '📝' },
            { id: 'reports', label: 'مركز التقارير الرسمية', icon: '📋' },
            { id: 'model_lessons', label: 'حصص التعليم الإلكتروني', icon: '💻' },
            { id: 'takreem', label: 'تكريم المعلمين', icon: '🏆' },
            { id: 'operational_plan', label: 'الخطة الإجرائية', icon: '🎯' },
            { id: 'professional_development', label: 'التطوير المهني', icon: '🎓' },
            { id: 'distance_learning', label: 'التعلم عن بعد', icon: '🌐' },
            { id: 'elearning_sms', label: 'E-Learning SMS', icon: '📱' },
            { id: 'analytics', label: 'التحليلات المتقدمة', icon: '📈' },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid #E2E8F0',
                background: '#F8FAFC',
                fontSize: '0.75rem',
                fontWeight: 700,
                color: '#334155',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* ── 1. Top Header Banner ── */}
      <div
        className="no-print"
        style={{
          background: 'linear-gradient(135deg, #0F2044 0%, #1E3A8A 50%, #0284C7 100%)',
          borderRadius: '18px',
          padding: '1.75rem 2rem',
          color: '#fff',
          marginBottom: '1.5rem',
          boxShadow: '0 8px 24px rgba(15,32,68,0.22)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1.25rem',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'absolute', top: -30, left: -30, width: '180px', height: '180px', background: 'radial-gradient(circle, rgba(255,255,255,0.12) 0%, transparent 70%)', pointerEvents: 'none' }} />
        
        <div style={{ zIndex: 1, maxWidth: '750px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '1.8rem' }}>🏫</span>
            <h1 style={{ fontSize: '1.55rem', fontWeight: 900, margin: 0, color: '#fff', letterSpacing: '-0.3px' }}>
              تحليل الشعب والمواد
            </h1>
            <span
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                color: '#fff',
                fontSize: '0.75rem',
                fontWeight: 800,
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                border: '1px solid rgba(255, 255, 255, 0.35)',
              }}
            >
              نظام قطر للتعليم ({selectedMonth})
            </span>
          </div>
          <p style={{ margin: 0, color: '#BAE6FD', fontSize: '0.88rem', lineHeight: 1.5 }}>
            المرصد التشخيصي الأكاديمي الشامل لتحليل أداء {activeMetrics.totalSections} شعبة دراسية و {activeMetrics.totalSubjects} مادة عبر الصفوف (7، 9، 10، 11، 12) بمدرسة قطر للعلوم والتكنولوجيا.
          </p>

          {/* Academic Year and Month Selectors */}
          <div style={{ display: 'flex', gap: '0.65rem', marginTop: '0.85rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Year Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(15, 32, 68, 0.45)', padding: '0.25rem 0.65rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)' }}>
              <span style={{ fontSize: '0.75rem', color: '#BAE6FD', fontWeight: 800 }}>📅 العام الأكاديمي:</span>
              <select
                value={selectedAcademicYear}
                onChange={e => setSelectedAcademicYear(e.target.value)}
                style={{
                  background: '#0F2044',
                  color: '#fff',
                  border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: '6px',
                  padding: '0.2rem 0.5rem',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  outline: 'none',
                  cursor: 'pointer',
                  direction: 'ltr',
                }}
              >
                <option value="2026-2027">2026-2027</option>
                <option value="2025-2026">2025-2026</option>
              </select>
            </div>

            {/* Month Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(15, 32, 68, 0.45)', padding: '0.25rem 0.65rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)' }}>
              <span style={{ fontSize: '0.75rem', color: '#BAE6FD', fontWeight: 800 }}>🗓️ الشهر المرصود:</span>
              <select
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
                style={{
                  background: '#0F2044',
                  color: '#00B4D8',
                  border: '1px solid rgba(0,180,216,0.5)',
                  borderRadius: '6px',
                  padding: '0.2rem 0.6rem',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                {AVAILABLE_MONTHS.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <span
              style={{
                background: isMonthCertified(selectedMonth) ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.25)',
                color: isMonthCertified(selectedMonth) ? '#A7F3D0' : '#FDE68A',
                padding: '0.25rem 0.65rem',
                borderRadius: '6px',
                border: `1px solid ${isMonthCertified(selectedMonth) ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`,
                fontSize: '0.75rem',
                fontWeight: 800,
              }}
            >
              {isMonthCertified(selectedMonth)
                ? (selectedMonth.includes(getRealCurrentMonthName()) ? '✓ الشهر المعتمد النشط حالياً ومطابق للتقارير الرسمية' : '✓ البيانات معتمدة ومرفوعة ومطابقة للتقارير الرسمية')
                : '⏳ مجدول لاحقاً / بانتظار رفع تقارير هذا الشهر'}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', zIndex: 1 }}>
          <button
            onClick={() => {
              setActiveTab('report');
              setShowReportModal(true);
            }}
            style={{
              background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              color: '#fff',
              border: 'none',
              borderRadius: '10px',
              padding: '0.65rem 1.15rem',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              boxShadow: '0 4px 12px rgba(16,185,129,0.3)',
              transition: 'transform 0.15s',
            }}
          >
            <FileText size={16} />
            <span>استخراج التقرير الشهري الشامل</span>
          </button>

          <button
            onClick={handleExportExcel}
            style={{
              background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
              color: '#fff',
              border: 'none',
              borderRadius: '10px',
              padding: '0.65rem 1.15rem',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              boxShadow: '0 4px 12px rgba(2,132,199,0.3)',
            }}
          >
            <Download size={16} />
            <span>تصدير Excel متكامل</span>
          </button>

          <button
            onClick={printSemester1QesComprehensiveReport}
            style={{
              background: 'linear-gradient(135deg, #8A1538 0%, #5B0E24 100%)',
              color: '#fff',
              border: '1px solid rgba(255,215,0,0.45)',
              borderRadius: '10px',
              padding: '0.65rem 1.05rem',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              boxShadow: '0 4px 12px rgba(138,21,56,0.35)',
            }}
          >
            <Printer size={16} />
            <span>التقرير الفصلي الشامل (PDF)</span>
          </button>

          <button
            onClick={() => printClassSubjectMonthlyReport({ monthName: selectedMonth, academicYear: selectedAcademicYear })}
            style={{
              background: 'rgba(255,255,255,0.15)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.3)',
              borderRadius: '10px',
              padding: '0.65rem 0.95rem',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
            }}
          >
            <Printer size={16} />
            <span>طباعة التقرير الرسمي</span>
          </button>
        </div>
      </div>

      {/* Notice Banner for Future Months Only (Months that truly do not have data yet) */}
      {!isMonthCertified(selectedMonth) && (
        <div
          className="no-print"
          style={{
            background: '#FEF3C7',
            border: '2px solid #F59E0B',
            borderRadius: '14px',
            padding: '1.25rem 1.5rem',
            marginBottom: '1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            boxShadow: '0 4px 12px rgba(245,158,11,0.15)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '2rem' }}>⏳</span>
            <div>
              <h4 style={{ fontSize: '0.98rem', fontWeight: 900, color: '#92400E', margin: '0 0 0.25rem' }}>
                بيانات شهر {selectedMonth} للعام الأكاديمي {selectedAcademicYear} قيد الجدولة والاعتماد
              </h4>
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#B45309', lineHeight: 1.5 }}>
                سيتم استخراج تقارير نظام قطر للتعليم (QES) الرسمية لهذا الشهر فور انتهائه. يمكنك حالياً استعراض تحليلات أشهر سبتمبر وأكتوبر ونوفمبر والفصل الأول الشامل (19 ديسمبر 2026) المعتمدة.
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedMonth(getRealCurrentMonthYearString())}
            style={{
              background: '#0F2044',
              color: '#fff',
              border: 'none',
              padding: '0.55rem 1.15rem',
              borderRadius: '8px',
              fontWeight: 800,
              fontSize: '0.8rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            العودة لتحليلات {getRealCurrentMonthYearString()} (الشهر المعتمد)
          </button>
        </div>
      )}

      {/* ── 2. KPI Metric Summary Cards ── */}
      <div
        className="no-print"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        {[
          {
            title: 'إجمالي الشعب الدراسية',
            value: `${activeMetrics.totalSections} شعبة`,
            sub: '5 صفوف (7، 9، 10، 11، 12)',
            icon: '🏫',
            color: '#0F2044',
            bg: '#F1F5F9',
          },
          {
            title: 'إجمالي المواد المرصودة',
            value: `${activeMetrics.totalSubjects} مادة`,
            sub: 'تخصصية وأكاديمية ومختبرات',
            icon: '📚',
            color: '#0284C7',
            bg: '#E0F2FE',
          },
          {
            title: 'إجمالي التسليمات',
            value: activeMetrics.totalSubmissions.toLocaleString('ar-QA'),
            sub: `${activeMetrics.gradedSubmissions.toLocaleString('ar-QA')} مصححاً | ${activeMetrics.pendingSubmissions.toLocaleString('ar-QA')} معلقاً`,
            icon: '📥',
            color: '#10B981',
            bg: '#DCFCE7',
          },
          {
            title: 'نسبة حل التقييمات',
            value: `${activeMetrics.weightedSolveRate}%`,
            sub: 'النسبة المرجحة لمجموع الطلاب',
            icon: '🎯',
            color: '#0D9488',
            bg: '#CCFBF1',
          },
          {
            title: 'نسبة إنجاز التصحيح',
            value: `${activeMetrics.gradingRate}%`,
            sub: `${(activeMetrics as any).teachers100PercentGrading ?? 14} معلماً أتموا التصحيح 100%`,
            icon: '✍️',
            color: '#7C3AED',
            bg: '#EDE9FE',
          },
          {
            title: 'تفعيل ونشر الدروس',
            value: `${activeMetrics.lessonsVisiblePercent}%`,
            sub: `${activeMetrics.lessonsVisible.toLocaleString('ar-QA')} من أصل ${activeMetrics.totalLessons.toLocaleString('ar-QA')} درساً`,
            icon: '📖',
            color: '#D97706',
            bg: '#FEF3C7',
          },
        ].map((card, idx) => (
          <div
            key={idx}
            style={{
              background: '#fff',
              borderRadius: '14px',
              padding: '1.15rem 1.25rem',
              border: '1px solid #E2E8F0',
              boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748B', fontWeight: 800 }}>{card.title}</span>
              <span style={{ fontSize: '1.4rem', background: card.bg, padding: '4px 8px', borderRadius: '8px' }}>
                {card.icon}
              </span>
            </div>
            <div>
              <p style={{ fontSize: '1.45rem', fontWeight: 900, color: card.color, margin: 0 }}>{card.value}</p>
              <p style={{ fontSize: '0.68rem', color: '#94A3B8', margin: '0.3rem 0 0', fontWeight: 700 }}>{card.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Semester 1 Diagnostic Panels (Backlog Top 15, Outcomes Linking, Low Solve-Rate 37) ── */}
      {isS1 && (
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          <div style={{ background: '#FFF', borderRadius: '14px', border: '1px solid #FECACA', borderRight: '4px solid #DC2626', padding: '1rem' }}>
            <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.92rem', fontWeight: 900, color: '#991B1B' }}>
              🚨 أعلى 15 مادة في متأخرات التصحيح (1,084 تسليماً)
            </h4>
            <div style={{ overflowX: 'auto', maxHeight: '260px', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem' }}>
                <thead>
                  <tr style={{ background: '#991B1B', color: '#fff', position: 'sticky', top: 0 }}>
                    <th style={{ padding: '0.35rem', textAlign: 'right' }}>الشعبة</th>
                    <th style={{ padding: '0.35rem', textAlign: 'right' }}>المادة / المعلم</th>
                    <th style={{ padding: '0.35rem', textAlign: 'center' }}>غير مصحح</th>
                    <th style={{ padding: '0.35rem', textAlign: 'center' }}>التصحيح</th>
                  </tr>
                </thead>
                <tbody>
                  {SEMESTER1_2026_TOP_15_BACKLOG.map((r, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #FEE2E2' }}>
                      <td style={{ padding: '0.35rem', fontWeight: 800 }}>{r.section}</td>
                      <td style={{ padding: '0.35rem' }}><strong>{r.subject}</strong><div style={{ color: '#64748B', fontSize: '0.67rem' }}>{r.teacher}</div></td>
                      <td style={{ padding: '0.35rem', textAlign: 'center', fontWeight: 900, color: '#DC2626' }}>{r.ungraded}</td>
                      <td style={{ padding: '0.35rem', textAlign: 'center', fontWeight: 700 }}>{r.gradingRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ background: '#FFF', borderRadius: '14px', border: '1px solid #FDE68A', borderRight: '4px solid #D97706', padding: '1rem' }}>
            <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.92rem', fontWeight: 900, color: '#92400E' }}>
              ⚠️ المواد الأدنى حلاً دون 60% ({SEMESTER1_2026_LOW_SOLVE_37.length} مادة)
            </h4>
            <div style={{ overflowX: 'auto', maxHeight: '260px', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.72rem' }}>
                <thead>
                  <tr style={{ background: '#B45309', color: '#fff', position: 'sticky', top: 0 }}>
                    <th style={{ padding: '0.35rem', textAlign: 'right' }}>الشعبة</th>
                    <th style={{ padding: '0.35rem', textAlign: 'right' }}>المادة / المعلم</th>
                    <th style={{ padding: '0.35rem', textAlign: 'center' }}>الحل %</th>
                    <th style={{ padding: '0.35rem', textAlign: 'center' }}>التسليمات</th>
                  </tr>
                </thead>
                <tbody>
                  {SEMESTER1_2026_LOW_SOLVE_37.map((r, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #FEF3C7' }}>
                      <td style={{ padding: '0.35rem', fontWeight: 800 }}>{r.section}</td>
                      <td style={{ padding: '0.35rem' }}><strong>{r.subject}</strong><div style={{ color: '#64748B', fontSize: '0.67rem' }}>{r.teacher}</div></td>
                      <td style={{ padding: '0.35rem', textAlign: 'center', fontWeight: 900, color: '#B45309' }}>{r.solveRate}%</td>
                      <td style={{ padding: '0.35rem', textAlign: 'center' }}>{r.submissions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ background: '#FFF', borderRadius: '14px', border: '1px solid #BBF7D0', borderRight: '4px solid #16A34A', padding: '1rem' }}>
            <h4 style={{ margin: '0 0 0.5rem', fontSize: '0.92rem', fontWeight: 900, color: '#166534' }}>
              🔗 ربط التقييمات بنتاجات التعلم (الجدول 7 — 224 / 1,167 = 19.2%)
            </h4>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem', marginBottom: '0.65rem' }}>
              <thead>
                <tr style={{ background: '#166534', color: '#fff' }}>
                  <th style={{ padding: '0.4rem', textAlign: 'right' }}>المقرر</th>
                  <th style={{ padding: '0.4rem', textAlign: 'center' }}>مرتبط / منشأ</th>
                  <th style={{ padding: '0.4rem', textAlign: 'center' }}>النسبة</th>
                  <th style={{ padding: '0.4rem', textAlign: 'center' }}>مواد بها ربط</th>
                </tr>
              </thead>
              <tbody>
                {SEMESTER1_2026_OUTCOMES_LINKING.map((o, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #DCFCE7' }}>
                    <td style={{ padding: '0.4rem', fontWeight: 800 }}>{o.course}</td>
                    <td style={{ padding: '0.4rem', textAlign: 'center' }}>{o.linked} / {o.created}</td>
                    <td style={{ padding: '0.4rem', textAlign: 'center', fontWeight: 900, color: '#166534' }}>{o.percent}%</td>
                    <td style={{ padding: '0.4rem', textAlign: 'center' }}>{o.withAtLeastOne}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ margin: 0, fontSize: '0.72rem', color: '#475569', lineHeight: 1.5 }}>
              المقررات الخمسة عشر الأخرى لم تسجل ربطاً بنتاجات التعلم بعد، وتم إدراج خطة تعميم تجربة اللغة العربية في جدول الإجراءات للفصل الدراسي الثاني (الإجراء رقم 6).
            </p>
          </div>
        </div>
      )}

      {/* ── 3. Navigation Sub-Tabs ── */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          gap: '0.5rem',
          borderBottom: '2px solid #E2E8F0',
          marginBottom: '1.5rem',
          overflowX: 'auto',
          paddingBottom: '0.2rem',
        }}
      >
        {[
          { id: 'report', label: 'التقرير الشهري الشامل (الرسمي)', icon: '📑', badge: 'معتمد' },
          { id: 'comparison', label: `🔄 مقارنة الأشهر وصافي إنجاز ${selectedMonth.split(' ')[0]}`, icon: '📈', badge: `صافي ${selectedMonth.split(' ')[0]}` },
          { id: 'sections', label: `تحليل الشعب (${activeSections.length} شعبة)`, icon: '🏫', badge: `${activeSections.length}` },
          { id: 'subjects', label: `تحليل المواد الدراسية (${activeSubjects.length} مادة)`, icon: '📚', badge: `${activeSubjects.length}` },
          { id: 'grades', label: 'مقارنة الصفوف الدراسية', icon: '📊', badge: `${activeGrades.length} صفوف` },
          { id: 'matrix', label: 'مصفوفة الشعب والمواد (Heatmap)', icon: '🗺️', badge: 'جديد' },
          { id: 'action_plan', label: 'خطة التدخل لشعب الثاني عشر', icon: '🚨', badge: 'عاجل' },
        ].map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.75rem 1.25rem',
                border: 'none',
                background: isActive ? '#0F2044' : '#fff',
                color: isActive ? '#fff' : '#475569',
                fontWeight: isActive ? 800 : 600,
                fontSize: '0.85rem',
                borderRadius: '10px 10px 0 0',
                cursor: 'pointer',
                transition: 'all 0.15s',
                boxShadow: isActive ? '0 -2px 10px rgba(15,32,68,0.1)' : 'none',
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ fontSize: '1rem' }}>{tab.icon}</span>
              <span>{tab.label}</span>
              <span
                style={{
                  background: isActive ? '#00B4D8' : '#F1F5F9',
                  color: isActive ? '#fff' : '#64748B',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '0.15rem 0.45rem',
                  borderRadius: '999px',
                }}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── 4. Sub-Tab Content ── */}

      {/* ══════════════════════════════════════════════════════════════
          TAB 0: 📑 التقرير الشهري الشامل (الرسمي المعتمد)
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'report' && (
        <div style={{ marginBottom: '2rem' }}>
          {/* Top Actions Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid #E2E8F0', marginBottom: '1.25rem', boxShadow: '0 2px 6px rgba(0,0,0,0.03)', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.4rem' }}>📑</span>
              <div>
                <strong style={{ fontSize: '1rem', color: '#0F2044', display: 'block' }}>التقرير الشهري الشامل المعتمد لتحليل الشعب والمواد</strong>
                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>المستند الرسمي المعتمد من إدارة مدرسة قطر للعلوم والتكنولوجيا وقسم التعليم الإلكتروني</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button
                onClick={handleExportExcel}
                style={{
                  background: '#0284C7',
                  color: '#fff',
                  border: 'none',
                  padding: '0.55rem 1rem',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <Download size={14} />
                <span>تصدير Excel</span>
              </button>
              <button
                onClick={() => printClassSubjectMonthlyReport({ monthName: selectedMonth, academicYear: selectedAcademicYear })}
                style={{
                  background: '#0F2044',
                  color: '#fff',
                  border: 'none',
                  padding: '0.55rem 1.15rem',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  boxShadow: '0 4px 12px rgba(15,32,68,0.25)',
                }}
              >
                <Printer size={14} />
                <span>طباعة التقرير الشامل (A3 - 0 Margins)</span>
              </button>
            </div>
          </div>

          {/* Official Document Paper Container */}
          <div style={{ background: '#fff', borderRadius: '16px', border: '1.5px solid #CBD5E1', boxShadow: '0 10px 30px rgba(0,0,0,0.06)', padding: '2rem' }}>
            {renderOfficialReportContent()}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB: 🔄 مقارنة الأشهر وصافي إنجاز أكتوبر (الصافي = أكتوبر - سبتمبر)
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'comparison' && (() => {
        const net = LMS_MONTHLY_OVERVIEW_COMPARISON.octoberNet;
        const octCum = LMS_MONTHLY_OVERVIEW_COMPARISON.octoberCumulative;
        const sep = LMS_MONTHLY_OVERVIEW_COMPARISON.september;

        const filteredComparisonSections = LMS_SECTIONS_MONTHLY_COMPARISON.filter(s => {
          if (compGradeFilter !== 'all' && s.grade !== compGradeFilter) return false;
          if (compSearch.trim()) {
            const q = compSearch.toLowerCase().trim();
            return s.section.toLowerCase().includes(q) || s.grade.toLowerCase().includes(q) || s.performanceSummary.toLowerCase().includes(q);
          }
          return true;
        });

        return (
          <div style={{ marginBottom: '2.5rem' }}>
            {/* Header & Concept Explanation Banner */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0F2044 0%, #1E3A8A 100%)',
                color: '#fff',
                borderRadius: '16px',
                padding: '1.75rem',
                marginBottom: '1.5rem',
                boxShadow: '0 8px 24px rgba(15,32,68,0.18)',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', position: 'relative', zIndex: 1 }}>
                <div style={{ maxWidth: '850px' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(56, 189, 248, 0.2)', border: '1px solid rgba(56, 189, 248, 0.4)', color: '#38BDF8', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.6rem' }}>
                    <Sparkles size={14} />
                    <span>تحليل النمو الشهري واستخراج الصافي</span>
                  </div>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 900, margin: '0 0 0.5rem', color: '#fff' }}>
                    🔄 تحليل مقارنة الأشهر وصافي إنجاز ونمو {selectedMonth}
                  </h2>
                  <p style={{ margin: '0 0 0.85rem', fontSize: '0.86rem', color: '#BAE6FD', lineHeight: 1.6 }}>
                    معادلة التحليل المعتمدة: <strong>(التقرير التجميعي التراكمي لشهر {selectedMonth.split(' ')[0]} - تقرير شهر {prevMonthName} = صافي الإنجاز والنمو الفعلي لشهر {selectedMonth.split(' ')[0]})</strong>
                  </p>
                  <div style={{ background: 'rgba(255, 255, 255, 0.08)', borderRadius: '10px', padding: '0.75rem 1rem', border: '1px solid rgba(255, 255, 255, 0.15)', fontSize: '0.78rem', color: '#E2E8F0', lineHeight: 1.6 }}>
                    💡 <strong>توضيح تحليلي:</strong> نظراً لأن تقارير نظام قطر للتعليم (QES) تصدر بصيغة تجميعية تراكمية تراعي امتداد الفصل الدراسي، تم تصميم هذا التحليل لاحتساب الفارق الصافي الدقيق لكل مؤشر على حدة، بما يوضح القفزات الحقيقية للشعب والمواد الدراسية خلال شهر {selectedMonth.split(' ')[0]} بصورة مستقلة.
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <button
                    onClick={handleExportComparisonExcel}
                    style={{
                      background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                      color: '#fff',
                      border: 'none',
                      padding: '0.65rem 1.25rem',
                      borderRadius: '10px',
                      fontWeight: 800,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      boxShadow: '0 4px 12px rgba(16,185,129,0.3)',
                    }}
                  >
                    <Download size={16} />
                    <span>تصدير إكسيل المقارنة والصافي</span>
                  </button>
                  <button
                    onClick={() => printClassSubjectMonthlyReport({ monthName: 'أكتوبر 2026', academicYear: selectedAcademicYear })}
                    style={{
                      background: 'rgba(255, 255, 255, 0.15)',
                      color: '#fff',
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                      padding: '0.65rem 1.25rem',
                      borderRadius: '10px',
                      fontWeight: 800,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <Printer size={16} />
                    <span>طباعة التقرير الشهري</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 6 Key Net Growth KPI Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.9rem', marginBottom: '1.75rem' }}>
              <div style={{ background: '#fff', padding: '1.1rem', borderRadius: '12px', border: '1px solid #E2E8F0', borderTop: '4px solid #0284C7', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 800, display: 'block', marginBottom: '0.25rem' }}>صافي الدروس المرفوعة بأكتوبر</span>
                <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0284C7' }}>+{net.netTotalLessons.toLocaleString('ar-QA')}</div>
                <div style={{ fontSize: '0.68rem', color: '#0369A1', marginTop: '0.25rem', fontWeight: 700 }}>
                  من {sep.totalLessons.toLocaleString()} إلى {octCum.totalLessons.toLocaleString()} تراكمي (+{net.netTotalLessonsGrowthPercent}%)
                </div>
              </div>

              <div style={{ background: '#fff', padding: '1.1rem', borderRadius: '12px', border: '1px solid #E2E8F0', borderTop: '4px solid #10B981', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 800, display: 'block', marginBottom: '0.25rem' }}>الدروس الظاهرة الجديدة بأكتوبر</span>
                <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#059669' }}>+{net.netVisibleLessons.toLocaleString('ar-QA')}</div>
                <div style={{ fontSize: '0.68rem', color: '#047857', marginTop: '0.25rem', fontWeight: 700 }}>
                  من {sep.visibleLessons.toLocaleString()} إلى {octCum.visibleLessons.toLocaleString()} ظاهراً (+{net.netVisibleLessonsGrowthPercent}%)
                </div>
              </div>

              <div style={{ background: '#fff', padding: '1.1rem', borderRadius: '12px', border: '1px solid #E2E8F0', borderTop: '4px solid #8B5CF6', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 800, display: 'block', marginBottom: '0.25rem' }}>التقييمات المنشأة الجديدة</span>
                <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#7C3AED' }}>+{net.netAssessmentsCreated} تقييماً</div>
                <div style={{ fontSize: '0.68rem', color: '#6D28D9', marginTop: '0.25rem', fontWeight: 700 }}>
                  من {sep.assessmentsCreated} إلى {octCum.assessmentsCreated} تقييماً منشأ
                </div>
              </div>

              <div style={{ background: '#fff', padding: '1.1rem', borderRadius: '12px', border: '1px solid #E2E8F0', borderTop: '4px solid #059669', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 800, display: 'block', marginBottom: '0.25rem' }}>تحسن نسبة تصحيح المعلمين</span>
                <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#059669' }}>+{net.gradingRateChange}%</div>
                <div style={{ fontSize: '0.68rem', color: '#065F46', marginTop: '0.25rem', fontWeight: 700 }}>
                  ارتفعت من {sep.gradingRate}% إلى {octCum.gradingRate}% بأكتوبر
                </div>
              </div>

              <div style={{ background: '#fff', padding: '1.1rem', borderRadius: '12px', border: '1px solid #E2E8F0', borderTop: '4px solid #F59E0B', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 800, display: 'block', marginBottom: '0.25rem' }}>إنجاز التسليمات المعلقة</span>
                <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#D97706' }}>{net.pendingChange} معلقاً</div>
                <div style={{ fontSize: '0.68rem', color: '#B45309', marginTop: '0.25rem', fontWeight: 700 }}>
                  انخفضت من {sep.submissionsPending} إلى {octCum.submissionsPending} تسليماً معلقاً
                </div>
              </div>

              <div style={{ background: '#fff', padding: '1.1rem', borderRadius: '12px', border: '1px solid #E2E8F0', borderTop: '4px solid #EC4899', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 800, display: 'block', marginBottom: '0.25rem' }}>معلمون أنجزوا 100% تصحيح</span>
                <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#DB2777' }}>+{net.teachers100GradingChange} معلمين</div>
                <div style={{ fontSize: '0.68rem', color: '#BE185D', marginTop: '0.25rem', fontWeight: 700 }}>
                  ارتفع من {sep.teachers100Grading} إلى {octCum.teachers100Grading} معلماً أتموا التصحيح كاملاً
                </div>
              </div>
            </div>

            {/* Sections Detailed Month-over-Month Comparison Table */}
            <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.25rem', marginBottom: '1.75rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem' }}>
                <div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0F2044', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Layers size={18} color="#00B4D8" />
                    جدول مقارنة الشعب الدراسية: التراكمي vs الصافي لشهر أكتوبر (20 شعبة)
                  </h3>
                  <p style={{ margin: '0.2rem 0 0', fontSize: '0.74rem', color: '#64748B' }}>
                    يوضح الجدول الدروس المضافة فعلياً لكل شعبة خلال شهر أكتوبر وفوارق نسب الحل والتصحيح
                  </p>
                </div>

                {/* Filters */}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <select
                    value={compGradeFilter}
                    onChange={(e) => setCompGradeFilter(e.target.value)}
                    style={{
                      background: '#F8FAFC',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      padding: '0.4rem 0.65rem',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: '#0F2044',
                      outline: 'none',
                    }}
                  >
                    <option value="all">جميع الصفوف (9 - 12)</option>
                    <option value="الصف 9">الصف 9</option>
                    <option value="الصف 10">الصف 10</option>
                    <option value="الصف 11">الصف 11</option>
                    <option value="الصف 12">الصف 12</option>
                  </select>

                  <div style={{ position: 'relative' }}>
                    <Search size={14} style={{ position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                    <input
                      type="text"
                      placeholder="بحث عن شعبة..."
                      value={compSearch}
                      onChange={(e) => setCompSearch(e.target.value)}
                      style={{
                        padding: '0.4rem 1.8rem 0.4rem 0.6rem',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '0.75rem',
                        background: '#F8FAFC',
                        width: '140px',
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'right' }}>
                  <thead>
                    <tr style={{ background: '#0F2044', color: '#fff' }}>
                      <th style={{ padding: '0.65rem 0.6rem', borderRadius: '0 8px 0 0' }}>م</th>
                      <th style={{ padding: '0.65rem 0.6rem' }}>الشعبة</th>
                      <th style={{ padding: '0.65rem 0.6rem' }}>الصف</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>دروس سبتمبر</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>دروس أكتوبر (تراكمي)</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center', background: '#0284C7' }}>صافي دروس أكتوبر (أكتوبر - سبتمبر)</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>دروس ظاهرة جديدة</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>حل سبتمبر</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>حل أكتوبر</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>فارق الحل (Δ)</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>تصحيح سبتمبر</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>تصحيح أكتوبر</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>فارق التصحيح (Δ)</th>
                      <th style={{ padding: '0.65rem 0.6rem', textAlign: 'center', borderRadius: '8px 0 0 0' }}>تقييم الأداء والنمو</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredComparisonSections.map((s, idx) => (
                      <tr key={s.section} style={{ background: idx % 2 === 0 ? '#fff' : '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                        <td style={{ padding: '0.55rem 0.6rem', fontWeight: 800, color: '#64748B' }}>{idx + 1}</td>
                        <td style={{ padding: '0.55rem 0.6rem', fontWeight: 900, color: '#0F2044' }}>
                          شعبة {s.section}
                          {s.isNewSection && (
                            <span style={{ marginRight: '0.35rem', background: '#E0F2FE', color: '#0284C7', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 800 }}>
                              جديدة
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '0.55rem 0.6rem', color: '#475569' }}>{s.grade}</td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', color: '#64748B' }}>{s.sepTotalLessons || '—'}</td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 800, color: '#0F2044' }}>{s.octTotalLessons}</td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 900, color: '#0284C7', background: 'rgba(2,132,199,0.06)' }}>
                          +{s.netLessonsAdded}
                        </td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 800, color: '#059669' }}>
                          +{s.netVisibleAdded}
                        </td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', color: '#64748B' }}>{s.sepSolveRate ? `${s.sepSolveRate}%` : '—'}</td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 800, color: s.octSolveRate >= 75 ? '#059669' : '#0F2044' }}>
                          {s.octSolveRate}%
                        </td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 800, color: s.solveRateDelta > 0 ? '#059669' : s.solveRateDelta < 0 ? '#DC2626' : '#64748B' }}>
                          {s.isNewSection ? '—' : `${s.solveRateDelta > 0 ? '+' : ''}${s.solveRateDelta}%`}
                        </td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', color: '#64748B' }}>{s.sepGradingRate ? `${s.sepGradingRate}%` : '—'}</td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 800, color: s.octGradingRate >= 80 ? '#059669' : '#0F2044' }}>
                          {s.octGradingRate}%
                        </td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 800, color: s.gradingRateDelta > 0 ? '#059669' : s.gradingRateDelta < 0 ? '#DC2626' : '#64748B' }}>
                          {s.isNewSection ? '—' : `${s.gradingRateDelta > 0 ? '+' : ''}${s.gradingRateDelta}%`}
                        </td>
                        <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center' }}>
                          <span style={{ background: s.isNewSection ? '#E0F2FE' : s.netLessonsAdded >= 90 ? '#DCFCE7' : '#F1F5F9', color: s.isNewSection ? '#0284C7' : s.netLessonsAdded >= 90 ? '#065F46' : '#475569', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.68rem', fontWeight: 800 }}>
                            {s.performanceSummary}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Grade Levels Comparison Grid */}
            <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.25rem', marginBottom: '1.75rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0F2044', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <GraduationCap size={18} color="#8B5CF6" />
                مقارنة المراحل الدراسية: مؤشرات سبتمبر vs تراكمي أكتوبر وصافي الإضافة (الصفوف 9 - 12)
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                {LMS_GRADES_MONTHLY_COMPARISON.map((g) => (
                  <div key={g.grade} style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0F2044' }}>{g.grade}</span>
                      <span style={{ background: '#E0F2FE', color: '#0284C7', padding: '0.15rem 0.5rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 800 }}>
                        {g.sectionsCountOct} شعب دراسية
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.75rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.35rem', borderBottom: '1px solid #E2E8F0' }}>
                        <span style={{ color: '#64748B' }}>إجمالي الدروس (سبتمبر / أكتوبر):</span>
                        <span style={{ fontWeight: 800, color: '#0F2044' }}>{g.sepTotalLessons} / {g.octTotalLessons}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.35rem', borderBottom: '1px solid #E2E8F0' }}>
                        <span style={{ color: '#0284C7', fontWeight: 800 }}>صافي الدروس المضافة بأكتوبر:</span>
                        <span style={{ fontWeight: 900, color: '#0284C7' }}>+{g.netLessonsAdded} درساً</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.35rem', borderBottom: '1px solid #E2E8F0' }}>
                        <span style={{ color: '#64748B' }}>نسبة حل التقييمات:</span>
                        <span style={{ fontWeight: 800, color: '#10B981' }}>{g.octSolveRate}% ({g.solveRateDelta > 0 ? '+' : ''}{g.solveRateDelta}%)</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#64748B' }}>صافي التقييمات المضافة:</span>
                        <span style={{ fontWeight: 800, color: '#8B5CF6' }}>+{g.netEvalAdded} تقييماً</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Takreem Monthly Evolution Highlights */}
            <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0F2044', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Award size={18} color="#F59E0B" />
                تطور لوحة التكريم والتميز بين شهري سبتمبر وأكتوبر 2026
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
                {/* Consistent Champions */}
                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: '10px', padding: '1rem' }}>
                  <h4 style={{ fontSize: '0.88rem', fontWeight: 900, color: '#166534', margin: '0 0 0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span>⭐</span> فرسان حافظوا على صدارة التميز في كلا الشهرين
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.75rem' }}>
                    {LMS_TAKREEM_MONTHLY_EVOLUTION.consistentChampions.map((c, i) => (
                      <div key={i} style={{ padding: '0.4rem 0.6rem', background: '#fff', borderRadius: '6px', border: '1px solid #DCFCE7' }}>
                        <div style={{ fontWeight: 800, color: '#166534' }}>{c.teacherName} ({c.department})</div>
                        <div style={{ color: '#475569', fontSize: '0.7rem', marginTop: '0.15rem' }}>{c.status}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Rising Champions */}
                <div style={{ background: '#FEF3C7', border: '1px solid #FDE68A', borderRadius: '10px', padding: '1rem' }}>
                  <h4 style={{ fontSize: '0.88rem', fontWeight: 900, color: '#92400E', margin: '0 0 0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span>🚀</span> فرسان صاعدون للتكريم لشهر أكتوبر لأول مرة
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.75rem' }}>
                    {LMS_TAKREEM_MONTHLY_EVOLUTION.risingChampionsInOctober.map((c, i) => (
                      <div key={i} style={{ padding: '0.4rem 0.6rem', background: '#fff', borderRadius: '6px', border: '1px solid #FEF3C7' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 800, color: '#92400E' }}>{c.teacherName}</span>
                          <span style={{ background: '#FEF3C7', color: '#B45309', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 800 }}>
                            {c.score}
                          </span>
                        </div>
                        <div style={{ color: '#475569', fontSize: '0.7rem', marginTop: '0.15rem' }}>{c.department} — {c.rank}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ══════════════════════════════════════════════════════════════
          TAB 1: 🏫 تحليل الشعب الدراسية (19 شعبة)
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'sections' && (
        <div>
          {renderTabActionHeader({
            title: 'التقرير التحليلي الشامل لأداء الشعب الدراسية الـ 19',
            subtitle: 'متابعة نسب الحل والتصحيح ورصد ترتيب الشعب وتصنيفها على مستوى المدرسة',
            onPrint: () => printSectionsReport({ monthName: selectedMonth, academicYear: selectedAcademicYear }),
            printLabel: 'طباعة تقرير الشعب (A3 - 0 Margins)',
          })}

          {/* Top 5 & Bottom 5 Highlights */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
            
            {/* Top 5 Sections */}
            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #BBF7D0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 900, color: '#166534', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>🥇</span> أفضل 5 شعب أداءً في حل التقييمات
                </h3>
                <span style={{ background: '#DCFCE7', color: '#15803D', fontSize: '0.72rem', fontWeight: 800, padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
                  نسبة حل تفوق 80%
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {top5Sections.map((s, idx) => (
                  <div
                    key={s.section}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#F0FDF4',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid #DCFCE7',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '50%',
                          background: idx === 0 ? '#F59E0B' : idx === 1 ? '#94A3B8' : idx === 2 ? '#D97706' : '#10B981',
                          color: '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          fontSize: '0.75rem',
                        }}
                      >
                        {s.rank}
                      </span>
                      <div>
                        <div style={{ fontWeight: 900, color: '#0F2044', fontSize: '0.9rem' }}>
                          شعبة {s.section} <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 600 }}>({s.grade})</span>
                        </div>
                        <div style={{ fontSize: '0.68rem', color: '#166534', marginTop: '2px' }}>
                          {s.submissions} تسليماً | تصحيح {s.gradingRate}%
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#15803D' }}>{s.solveRate}%</span>
                      <div style={{ fontSize: '0.65rem', color: '#64748B' }}>نسبة الحل</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom 5 Sections (Needs Urgency) */}
            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #FECACA', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 900, color: '#991B1B', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>⚠️</span> الشعب الـ 5 الأقل إنجازاً (تتطلب تدخلاً عاجلاً)
                </h3>
                <span style={{ background: '#FEE2E2', color: '#991B1B', fontSize: '0.72rem', fontWeight: 800, padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
                  جميعها من الصف 12
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {bottom5Sections.map(s => (
                  <div
                    key={s.section}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#FEF2F2',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid #FEE2E2',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '50%',
                          background: '#EF4444',
                          color: '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          fontSize: '0.75rem',
                        }}
                      >
                        {s.rank}
                      </span>
                      <div>
                        <div style={{ fontWeight: 900, color: '#0F2044', fontSize: '0.9rem' }}>
                          شعبة {s.section} <span style={{ fontSize: '0.72rem', color: '#991B1B', fontWeight: 700 }}>({s.grade})</span>
                        </div>
                        <div style={{ fontSize: '0.68rem', color: '#7F1D1D', marginTop: '2px' }}>
                          {s.submissions} تسليماً فقط | الأضعف: {s.weakestEvalSubject}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#B91C1C' }}>{s.solveRate}%</span>
                      <div style={{ fontSize: '0.65rem', color: '#64748B' }}>نسبة الحل</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Interactive Table with Filters */}
          <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
            
            {/* Filter Bar */}
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.25rem', alignItems: 'center' }}>
              
              {/* Search */}
              <div style={{ position: 'relative', minWidth: '220px', flex: 1 }}>
                <Search size={16} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                <input
                  type="text"
                  placeholder="بحث بالشعبة أو المادة الأضعف..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem 2.2rem 0.55rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.82rem',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Grade Filter */}
              <select
                value={selectedGrade}
                onChange={e => setSelectedGrade(e.target.value)}
                style={{
                  padding: '0.55rem 1rem',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: '#0F2044',
                  background: '#fff',
                  cursor: 'pointer',
                  outline: 'none',
                }}
              >
                <option value="all">كل الصفوف الدراسية (5)</option>
                {gradesList.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>

              {/* Eval Class Filter */}
              <select
                value={selectedEvalClass}
                onChange={e => setSelectedEvalClass(e.target.value)}
                style={{
                  padding: '0.55rem 1rem',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: '#0F2044',
                  background: '#fff',
                  cursor: 'pointer',
                  outline: 'none',
                }}
              >
                <option value="all">كل تصنيفات التقييم</option>
                <option value="متميزة">متميزة (80% فما فوق)</option>
                <option value="جيدة">جيدة (70% - 79.9%)</option>
                <option value="مقبولة">مقبولة (50% - 69.9%)</option>
                <option value="تحتاج تحسين">تحتاج تحسين (أقل من 50%)</option>
              </select>

              {/* Reset */}
              {(selectedGrade !== 'all' || selectedEvalClass !== 'all' || searchQuery) && (
                <button
                  onClick={() => { setSelectedGrade('all'); setSelectedEvalClass('all'); setSearchQuery(''); }}
                  style={{
                    background: '#F1F5F9',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.55rem 0.85rem',
                    color: '#64748B',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  إلغاء الفلاتر
                </button>
              )}
            </div>

            {/* Table */}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'right' }}>
                <thead>
                  <tr style={{ background: '#0F2044', color: '#fff' }}>
                    <th onClick={() => toggleSort('rank')} style={{ padding: '0.75rem 0.6rem', textAlign: 'center', cursor: 'pointer' }}>
                      الترتيب <ArrowUpDown size={12} style={{ display: 'inline', marginRight: '3px' }} />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem' }}>الشعبة</th>
                    <th style={{ padding: '0.75rem 0.6rem' }}>الصف</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>الطلاب</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>التقييمات</th>
                    <th onClick={() => toggleSort('submissions')} style={{ padding: '0.75rem 0.6rem', textAlign: 'center', cursor: 'pointer' }}>
                      التسليمات <ArrowUpDown size={12} style={{ display: 'inline', marginRight: '3px' }} />
                    </th>
                    <th onClick={() => toggleSort('solveRate')} style={{ padding: '0.75rem 0.6rem', textAlign: 'center', cursor: 'pointer' }}>
                      نسبة الحل <ArrowUpDown size={12} style={{ display: 'inline', marginRight: '3px' }} />
                    </th>
                    <th onClick={() => toggleSort('gradingRate')} style={{ padding: '0.75rem 0.6rem', textAlign: 'center', cursor: 'pointer' }}>
                      نسبة التصحيح <ArrowUpDown size={12} style={{ display: 'inline', marginRight: '3px' }} />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>معلق</th>
                    <th style={{ padding: '0.75rem 0.6rem' }}>المادة الأضعف في التقييمات</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>الدروس الظاهرة</th>
                    <th onClick={() => toggleSort('lessonVisiblePercent')} style={{ padding: '0.75rem 0.6rem', textAlign: 'center', cursor: 'pointer' }}>
                      ظهور الدروس <ArrowUpDown size={12} style={{ display: 'inline', marginRight: '3px' }} />
                    </th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>التصنيف</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSections.map((s, idx) => {
                    const solveColor = getRateColor(s.solveRate);
                    const gradeColor = getRateColor(s.gradingRate);
                    const classBadge = getEvalClassBadge(s.evalClass);
                    const isEven = idx % 2 === 0;

                    return (
                      <tr
                        key={s.section}
                        style={{
                          borderBottom: '1px solid #E2E8F0',
                          background: isEven ? '#fff' : '#F8FAFC',
                          transition: 'background 0.15s',
                        }}
                      >
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center', fontWeight: 900 }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              width: '24px',
                              height: '24px',
                              borderRadius: '50%',
                              background: s.rank <= 3 ? '#FEF3C7' : '#F1F5F9',
                              color: s.rank <= 3 ? '#B45309' : '#475569',
                              fontWeight: 800,
                              fontSize: '0.75rem',
                            }}
                          >
                            {s.rank}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', fontWeight: 900, color: '#0F2044', fontSize: '0.9rem' }}>
                          شعبة {s.section}
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', color: '#64748B', fontWeight: 700 }}>
                          {s.grade}
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center', fontWeight: 700 }}>
                          {s.studentsCount}
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>
                          <span style={{ fontWeight: 800, color: '#0F2044' }}>{s.evalCount}</span>
                          <span style={{ fontSize: '0.68rem', color: '#94A3B8', marginRight: '4px' }}>({s.evalAvg}/مادة)</span>
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center', fontWeight: 800, color: '#0284C7' }}>
                          {s.submissions}
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>
                          <div style={{ display: 'inline-block', minWidth: '70px' }}>
                            <span
                              style={{
                                background: solveColor.bg,
                                color: solveColor.text,
                                border: `1px solid ${solveColor.border}`,
                                padding: '0.2rem 0.55rem',
                                borderRadius: '6px',
                                fontWeight: 900,
                                fontSize: '0.78rem',
                              }}
                            >
                              {s.solveRate}%
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>
                          <span
                            style={{
                              background: gradeColor.bg,
                              color: gradeColor.text,
                              border: `1px solid ${gradeColor.border}`,
                              padding: '0.2rem 0.55rem',
                              borderRadius: '6px',
                              fontWeight: 800,
                              fontSize: '0.78rem',
                            }}
                          >
                            {s.gradingRate}%
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center', color: s.ungraded > 0 ? '#DC2626' : '#16A34A', fontWeight: 800 }}>
                          {s.ungraded > 0 ? s.ungraded : '0 ✓'}
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', color: '#475569', fontSize: '0.75rem', fontWeight: 600 }}>
                          {s.weakestEvalSubject}
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center', fontWeight: 700 }}>
                          <span style={{ color: '#16A34A', fontWeight: 800 }}>{s.lessonVisible}</span>
                          <span style={{ color: '#94A3B8', fontSize: '0.7rem' }}> / {s.lessonTotal}</span>
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center', fontWeight: 800, color: '#334155' }}>
                          {s.lessonVisiblePercent}%
                        </td>
                        <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>
                          <span
                            style={{
                              background: classBadge.bg,
                              color: classBadge.text,
                              padding: '0.2rem 0.55rem',
                              borderRadius: '999px',
                              fontWeight: 800,
                              fontSize: '0.7rem',
                            }}
                          >
                            {classBadge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: '#64748B' }}>
              <span>إجمالي السجلات المعروضة: <strong>{filteredSections.length}</strong> من أصل {activeSections.length} شعبة</span>
              <span>المصدر: التقارير الرسمية لنظام قطر للتعليم ({isOct ? '23 أكتوبر 2026' : '27 سبتمبر 2026'})</span>
            </div>

          </div>

          {/* Official Signatures */}
          {renderOfficialSignaturesBlock()}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 2: 📚 تحليل المواد الدراسية
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'subjects' && (
        <div>
          {renderTabActionHeader({
            title: `التقرير التحليلي الشامل لأداء المواد الدراسية الـ ${activeSubjects.length}`,
            subtitle: 'متابعة نسب حل التقييمات، إنجاز المعلمين، وتفعيل الدروس عبر كافة التخصصات',
            onPrint: () => printSubjectsReport({ monthName: selectedMonth, academicYear: selectedAcademicYear }),
            printLabel: 'طباعة تقرير المواد (A3 - 0 Margins)',
          })}

          {/* Top Subjects vs Subjects Needing Attention */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
            
            {/* Top Subjects in Solving */}
            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #BBF7D0' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 900, color: '#166534', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>🌟</span> المواد ذات نسب الحل المرتفعة
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {activeSubjects.slice(0, 5).map(sub => (
                  <div key={sub.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.8rem', background: '#F0FDF4', borderRadius: '8px' }}>
                    <div>
                      <span style={{ fontWeight: 800, color: '#0F2044', fontSize: '0.85rem' }}>{sub.name}</span>
                      <div style={{ fontSize: '0.68rem', color: '#64748B' }}>{sub.submissions} تسليماً | {sub.teachersCount} معلم</div>
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ fontWeight: 900, color: '#166534', fontSize: '0.95rem' }}>{sub.solveRate}%</span>
                      <div style={{ fontSize: '0.65rem', color: '#15803D' }}>تصحيح: {sub.gradingRate}%</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Subjects Needing Follow-up */}
            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #FECACA' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 900, color: '#991B1B', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>⚠️</span> مواد تحتاج متابعة عاجلة في التصحيح والحل
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {[
                  { name: 'الفيزياء', issue: 'نسبة التصحيح 27.2% فقط (80 تسليماً معلقاً) ونسبة الحل 38.3%', solve: '38.3%', grade: '27.2%' },
                  { name: 'تكنولوجيا التصميم', issue: 'نسبة الحل 39.8%، 21 سجلاً تعليمياً بحاجة لتكثيف التفاعل', solve: '39.8%', grade: '100%' },
                  { name: 'التربية الإسلامية', issue: 'انخفاض حل شعب الثاني عشر (أقل من 20% ببعض الشعب)', solve: '75.8%', grade: '80.8%' },
                  { name: 'مختبرات تخصصية', issue: 'سجلات تخصصية لم تسجل تقييمات ببعض الشعب', solve: '57.4%', grade: '64.9%' },
                ].map(item => (
                  <div key={item.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.8rem', background: '#FEF2F2', borderRadius: '8px' }}>
                    <div>
                      <span style={{ fontWeight: 800, color: '#991B1B', fontSize: '0.85rem' }}>{item.name}</span>
                      <div style={{ fontSize: '0.68rem', color: '#7F1D1D' }}>{item.issue}</div>
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <span style={{ fontWeight: 900, color: '#DC2626', fontSize: '0.95rem' }}>حل: {item.solve}</span>
                      <div style={{ fontSize: '0.65rem', color: '#64748B' }}>تصحيح: {item.grade}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Subjects Table */}
          <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0F2044', margin: 0 }}>
                  جدول التحليل الشامل لكافة المواد الدراسية (18 مادة)
                </h3>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.75rem', color: '#64748B' }}>
                  مقارنة مؤشرات التقييمات والدروس وفق البيانات الرسمية
                </p>
              </div>

              <div style={{ position: 'relative', minWidth: '220px' }}>
                <Search size={15} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
                <input
                  type="text"
                  placeholder="بحث باسم المادة..."
                  value={subjectSearch}
                  onChange={e => setSubjectSearch(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.5rem 2.2rem 0.5rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.82rem',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'right' }}>
                <thead>
                  <tr style={{ background: '#0F2044', color: '#fff' }}>
                    <th style={{ padding: '0.75rem 0.6rem' }}>#</th>
                    <th style={{ padding: '0.75rem 0.6rem' }}>المادة الدراسية</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>المعلمون</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>سجلات التقييم</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>التقييمات</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>التسليمات</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>نسبة الحل</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>نسبة التصحيح</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>معلق</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>سجلات الدروس</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>الدروس الظاهرة</th>
                    <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center' }}>نسبة ظهور الدروس</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubjects.map((sub, idx) => {
                    const solveColor = getRateColor(sub.solveRate);
                    const gradeColor = getRateColor(sub.gradingRate);
                    const isEven = idx % 2 === 0;

                    return (
                      <tr key={sub.name} style={{ borderBottom: '1px solid #E2E8F0', background: isEven ? '#fff' : '#F8FAFC' }}>
                        <td style={{ padding: '0.7rem 0.6rem', color: '#64748B', fontWeight: 700 }}>{idx + 1}</td>
                        <td style={{ padding: '0.7rem 0.6rem', fontWeight: 900, color: '#0F2044' }}>{sub.name}</td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center', fontWeight: 700 }}>{sub.teachersCount}</td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center' }}>{sub.evalRecords}</td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center', fontWeight: 800 }}>{sub.evalsCount}</td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center', fontWeight: 800, color: '#0284C7' }}>{sub.submissions}</td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center' }}>
                          <span
                            style={{
                              background: solveColor.bg,
                              color: solveColor.text,
                              border: `1px solid ${solveColor.border}`,
                              padding: '0.2rem 0.5rem',
                              borderRadius: '6px',
                              fontWeight: 900,
                              fontSize: '0.75rem',
                            }}
                          >
                            {sub.solveRate}%
                          </span>
                        </td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center' }}>
                          <span
                            style={{
                              background: gradeColor.bg,
                              color: gradeColor.text,
                              border: `1px solid ${gradeColor.border}`,
                              padding: '0.2rem 0.5rem',
                              borderRadius: '6px',
                              fontWeight: 800,
                              fontSize: '0.75rem',
                            }}
                          >
                            {sub.gradingRate}%
                          </span>
                        </td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center', color: sub.ungraded > 0 ? '#DC2626' : '#16A34A', fontWeight: 800 }}>
                          {sub.ungraded > 0 ? sub.ungraded : '0 ✓'}
                        </td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center' }}>{sub.lessonRecords}</td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center', fontWeight: 700 }}>
                          <span style={{ color: '#16A34A', fontWeight: 800 }}>{sub.lessonVisible}</span>
                          <span style={{ color: '#94A3B8', fontSize: '0.7rem' }}> / {sub.lessonTotal}</span>
                        </td>
                        <td style={{ padding: '0.7rem 0.6rem', textAlign: 'center', fontWeight: 800 }}>
                          {sub.lessonVisibilityRate}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

          </div>

          {/* Official Signatures */}
          {renderOfficialSignaturesBlock()}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 3: 📊 مقارنة الصفوف الدراسية
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'grades' && (
        <div>
          {renderTabActionHeader({
            title: 'التقرير التحليلي المقارن للمراحل والصفوف الدراسية',
            subtitle: 'مقارنة معيارية شاملة لمؤشرات الصفوف (7، 9، 10، 11، 12)',
            onPrint: () => printGradesReport({ monthName: selectedMonth, academicYear: selectedAcademicYear }),
            printLabel: 'طباعة تقرير الصفوف (A3 - 0 Margins)',
          })}

          {/* Grade Comparison Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
            {activeGrades.map(g => {
              const isWarning = g.solveRate < 50;
              return (
                <div
                  key={g.grade}
                  style={{
                    background: '#fff',
                    borderRadius: '14px',
                    padding: '1.25rem',
                    border: isWarning ? '2px solid #EF4444' : '1px solid #E2E8F0',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {isWarning && (
                    <div style={{ position: 'absolute', top: '10px', left: '10px', background: '#FEE2E2', color: '#991B1B', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 900 }}>
                      🚨 جرس إنذار
                    </div>
                  )}

                  <h3 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#0F2044', margin: '0 0 0.5rem' }}>
                    {g.grade}
                  </h3>
                  <div style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '0.75rem', fontWeight: 700 }}>
                    {g.sectionsCount} شعب دراسية · {g.evalTeachers} معلمي تقييم
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', borderTop: '1px solid #F1F5F9', paddingTop: '0.75rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                      <span style={{ color: '#64748B' }}>التسليمات:</span>
                      <strong style={{ color: '#0284C7' }}>{g.submissions}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                      <span style={{ color: '#64748B' }}>نسبة الحل:</span>
                      <strong style={{ color: g.solveRate >= 70 ? '#16A34A' : '#DC2626' }}>{g.solveRate}%</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                      <span style={{ color: '#64748B' }}>نسبة التصحيح:</span>
                      <strong style={{ color: g.gradingRate >= 80 ? '#16A34A' : '#D97706' }}>{g.gradingRate}%</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                      <span style={{ color: '#64748B' }}>التسليمات المعلقة:</span>
                      <strong style={{ color: g.ungraded > 0 ? '#DC2626' : '#16A34A' }}>{g.ungraded}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                      <span style={{ color: '#64748B' }}>ظهور الدروس:</span>
                      <strong style={{ color: '#334155' }}>{g.visibleLessons} / {g.totalLessons} ({g.lessonVisibilityRate}%)</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recharts Comparison Graphs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))', gap: '1.25rem' }}>
            
            {/* Rates Comparison Bar Chart */}
            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 900, color: '#0F2044', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>📈</span> مقارنة نسب الحل والتصحيح بين الصفوف الدراسية
              </h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={gradeComparisonChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="grade" tick={{ fontSize: 11, fill: '#0F2044', fontWeight: 700 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748B' }} />
                  <Tooltip contentStyle={{ background: '#0F2044', color: '#fff', borderRadius: '8px', fontSize: '11px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar dataKey="solveRate" name="نسبة الحل (%)" fill="#0284C7" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="gradingRate" name="نسبة التصحيح (%)" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Submissions & Lessons Volume */}
            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 900, color: '#0F2044', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>📊</span> حجم التسليمات والدروس المرفوعة لكل صف
              </h3>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={gradeComparisonChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="grade" tick={{ fontSize: 11, fill: '#0F2044', fontWeight: 700 }} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} />
                  <Tooltip contentStyle={{ background: '#0F2044', color: '#fff', borderRadius: '8px', fontSize: '11px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar dataKey="submissions" name="إجمالي التسليمات" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="lessons" name="إجمالي الدروس" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

          </div>

          {/* Official Signatures */}
          {renderOfficialSignaturesBlock()}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 4: 🗺️ مصفوفة الشعب والمواد (Heatmap Matrix)
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'matrix' && (
        <div>
          {renderTabActionHeader({
            title: 'مصفوفة الرصد البصري والتقاطع الأكاديمي للشعب والمواد (Heatmap)',
            subtitle: 'الخريطة الحرارية المعتمدة لتشخيص مواطن القوة ونقاط الضعف التي تحتاج لتدخل سريع',
            onPrint: () => printMatrixReport({ monthName: selectedMonth, academicYear: selectedAcademicYear }),
            printLabel: 'طباعة مصفوفة الشعب والمواد (A3 - 0 Margins)',
          })}

          <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.25rem', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
          <div style={{ marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0F2044', margin: 0 }}>
              مصفوفة الرصد البصري لأداء الشعب الـ 19 والمادة الأضعف
            </h3>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#64748B' }}>
              خريطة حرارية لمتابعة مواطن القوة ونقاط الضعف التي تحتاج لتدخل سريع عبر الشعب
            </p>
          </div>

          {/* Matrix Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1rem' }}>
            {activeSections.map(s => {
              const solveColor = getRateColor(s.solveRate);
              const isGrade12 = s.grade === 'الصف 12' || s.grade.includes('12');

              return (
                <div
                  key={s.section}
                  style={{
                    background: isGrade12 ? '#FFF5F5' : '#F8FAFC',
                    border: isGrade12 ? '1.5px solid #FCA5A5' : '1px solid #E2E8F0',
                    borderRadius: '12px',
                    padding: '1rem',
                    position: 'relative',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ fontWeight: 900, fontSize: '1rem', color: '#0F2044' }}>
                      شعبة {s.section}
                    </span>
                    <span
                      style={{
                        background: solveColor.bg,
                        color: solveColor.text,
                        fontWeight: 900,
                        fontSize: '0.78rem',
                        padding: '0.15rem 0.5rem',
                        borderRadius: '6px',
                        border: `1px solid ${solveColor.border}`,
                      }}
                    >
                      {s.solveRate}%
                    </span>
                  </div>

                  <div style={{ fontSize: '0.72rem', color: '#64748B', marginBottom: '0.5rem' }}>
                    {s.grade} · {s.studentsCount} طلاب
                  </div>

                  {/* Weakest Subject Callout */}
                  <div
                    style={{
                      background: '#fff',
                      borderRadius: '8px',
                      padding: '0.5rem',
                      border: '1px solid #E2E8F0',
                      marginBottom: '0.5rem',
                    }}
                  >
                    <div style={{ fontSize: '0.65rem', color: '#94A3B8', fontWeight: 700 }}>المادة الأضعف حلًا:</div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#B91C1C', marginTop: '2px' }}>
                      {s.weakestEvalSubject}
                    </div>
                  </div>

                  {/* Mini stats */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#475569' }}>
                    <span>تسليمات: <strong>{s.submissions}</strong></span>
                    <span>تصحيح: <strong>{s.gradingRate}%</strong></span>
                    <span>معلق: <strong style={{ color: s.ungraded > 0 ? '#DC2626' : '#16A34A' }}>{s.ungraded}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Official Signatures */}
        {renderOfficialSignaturesBlock()}
      </div>
    )}

      {/* ══════════════════════════════════════════════════════════════
          TAB 5: 🚨 خطة التدخل والتحسين لشعب الثاني عشر
      ══════════════════════════════════════════════════════════════ */}
      {activeTab === 'action_plan' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {renderTabActionHeader({
            title: 'التقرير التنفيذي لخطة التدخل الميداني العاجل لطلبة الصف الثاني عشر',
            subtitle: 'خطة المعالجة الميدانية العاجلة لرفع تفاعل طلبة الثاني عشر وتصفير المعلقات وإلزام المعلمين',
            onPrint: () => printActionPlanReport({ monthName: selectedMonth, academicYear: selectedAcademicYear }),
            printLabel: 'طباعة تقرير خطة التدخل (A3 - 0 Margins)',
          })}

          {/* Diagnostic Alert Box */}
          <div
            style={{
              background: '#FFF5F5',
              border: '2px solid #EF4444',
              borderRadius: '14px',
              padding: '1.5rem',
              color: '#7F1D1D',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.75rem' }}>
              <span style={{ fontSize: '1.8rem' }}>🚨</span>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 900, margin: 0, color: '#991B1B' }}>
                تقرير تشخيصي عاجل: أزمة تفعيل نظام قطر للتعليم في الصف الثاني عشر
              </h3>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.6, color: '#991B1B' }}>
              تظهر تقارير 27 سبتمبر 2026 تدنياً حاداً ومقلقاً في مؤشرات الصف الثاني عشر بكافة شعبه الـ 5 (12/1، 12/2، 12/3، 12/4، 12/5)؛ حيث بلغت نسبة الحل العامة <strong>43.3% فقط</strong>، وبلغ إجمالي التسليمات 141 تسليماً فقط (مقارنة بـ 731 بالصف العاشر و 653 بالصف التاسع)، مع وجود 78 تسليماً معلقاً بنسبة إنجاز تصحيح 44.7%، واختفاء 293 درساً (63.6% من الدروس خفية).
            </p>
          </div>

          {/* Action Steps Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
            
            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '1.3rem' }}>1️⃣</span>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0F2044', margin: 0 }}>
                  التواصل المباشر مع أولياء الأمور والطلبة
                </h4>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                تفعيل خدمة الرسائل النصية القصيرة (SMS) عبر نظام E-Learning SMS وإرسال تنبيهات للطلبة المتأخرين في حل تقييمات مواد التربية الإسلامية واللغة الإنجليزية والفيزياء.
              </p>
            </div>

            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '1.3rem' }}>2️⃣</span>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0F2044', margin: 0 }}>
                  إلزام معلمي الصف 12 بتصفير المتأخرات
                </h4>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                متابعة المعلمين لتصحيح الـ 78 تسليماً المعلقة، وإظهار الدروس الخفية (293 درساً خفياً) لتكون متاحة للطلبة للاستذكار والاستعداد للاختبارات.
              </p>
            </div>

            <div style={{ background: '#fff', borderRadius: '14px', padding: '1.25rem', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '1.3rem' }}>3️⃣</span>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0F2044', margin: 0 }}>
                  جلسات إرشاد وتوجيه بالتعاون مع النائب الأكاديمي
                </h4>
              </div>
              <p style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                عقد لقاء توجيهي لشعب الثاني عشر في الطابور الصباحي وحصص الإرشاد الأكاديمي للتأكيد على احتساب تفعيل المنصة ضمن درجات التقييم المستمر.
              </p>
            </div>

          </div>

          {/* Target Comparison Table */}
          <div style={{ background: '#fff', borderRadius: '14px', border: '1px solid #E2E8F0', padding: '1.25rem' }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0F2044', margin: '0 0 1rem' }}>
              مقارنة الوضع الحالي والمستهدف لشعب الصف الثاني عشر لشهر أكتوبر 2026
            </h4>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', textAlign: 'right' }}>
                <thead>
                  <tr style={{ background: '#0F2044', color: '#fff' }}>
                    <th style={{ padding: '0.6rem' }}>الشعبة</th>
                    <th style={{ padding: '0.6rem', textAlign: 'center' }}>الوضع الحالي (سبتمبر)</th>
                    <th style={{ padding: '0.6rem', textAlign: 'center' }}>التسليمات الحالية</th>
                    <th style={{ padding: '0.6rem', textAlign: 'center' }}>المستهدف (أكتوبر)</th>
                    <th style={{ padding: '0.6rem', textAlign: 'center' }}>معدل التصحيح المطلوب</th>
                    <th style={{ padding: '0.6rem' }}>الإجراء الفوري</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSections.filter(s => s.grade === 'الصف 12' || s.grade.includes('12')).map(s => (
                    <tr key={s.section} style={{ borderBottom: '1px solid #E2E8F0' }}>
                      <td style={{ padding: '0.6rem', fontWeight: 900 }}>شعبة {s.section}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'center', color: '#DC2626', fontWeight: 800 }}>{s.solveRate}%</td>
                      <td style={{ padding: '0.6rem', textAlign: 'center' }}>{s.submissions}</td>
                      <td style={{ padding: '0.6rem', textAlign: 'center', color: '#16A34A', fontWeight: 900 }}>80% فما فوق</td>
                      <td style={{ padding: '0.6rem', textAlign: 'center', color: '#1E40AF', fontWeight: 800 }}>100% بدون معلقات</td>
                      <td style={{ padding: '0.6rem', fontSize: '0.75rem' }}>حصر أسماء المتغيبين عن الحل ومتابعة معلم {s.weakestEvalSubject}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Official Signatures */}
          {renderOfficialSignaturesBlock()}
        </div>
      )}

      {/* ── 5. Comprehensive Monthly Report Modal ── */}
      {showReportModal && (
        <div
          className="report-modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 32, 68, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '1000px',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
              overflow: 'hidden',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0F2044 0%, #1E3A8A 100%)',
                padding: '1.25rem 1.5rem',
                color: '#fff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span style={{ fontSize: '1.5rem' }}>📑</span>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 900, margin: 0, color: '#fff' }}>
                    التقرير الشهري الشامل لتحليل الشعب والمواد
                  </h3>
                  <p style={{ margin: 0, color: '#BAE6FD', fontSize: '0.75rem' }}>
                    تقرير رسمي معتمد - مدرسة قطر للعلوم والتكنولوجيا ({selectedMonth} {selectedAcademicYear})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowReportModal(false)}
                style={{
                  background: 'rgba(255,255,255,0.15)',
                  border: 'none',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body (Scrollable official report view) */}
            <div
              id="printable-monthly-report"
              style={{
                padding: '1.75rem',
                overflowY: 'auto',
                flex: 1,
                direction: 'rtl',
                background: '#fff',
              }}
            >
              {renderOfficialReportContent()}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                background: '#F8FAFC',
                padding: '1rem 1.5rem',
                borderTop: '1px solid #E2E8F0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                نظام متابعة وتقييم نظام قطر للتعليم والمنصات التعليمية الرقمية (QES)
              </span>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button
                  onClick={handleExportExcel}
                  style={{
                    background: '#0284C7',
                    color: '#fff',
                    border: 'none',
                    padding: '0.55rem 1rem',
                    borderRadius: '8px',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <Download size={14} />
                  <span>تصدير Excel</span>
                </button>
                <button
                  onClick={() => printClassSubjectMonthlyReport({ monthName: selectedMonth, academicYear: selectedAcademicYear })}
                  style={{
                    background: '#0F2044',
                    color: '#fff',
                    border: 'none',
                    padding: '0.55rem 1.15rem',
                    borderRadius: '8px',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    boxShadow: '0 4px 12px rgba(15,32,68,0.25)',
                  }}
                >
                  <Printer size={14} />
                  <span>طباعة التقرير الشامل (A3 - 0 Margins)</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
