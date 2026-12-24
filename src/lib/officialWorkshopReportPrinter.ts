// =============================================================================
// Official Approved Group Workshop Report Printer & Training Impact Excel Engine
// مدرسة قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين - أم السنيم
//
// Matches the 3 official approved templates strictly inside the QSTSS Portrait
// A4 letterhead (all top & bottom Ministry/School/Partner logos on every page):
//   1. تقرير حول التطوير المهني / Reporting PD Sessions
//   2. كشف توقيع حضور الورش / PD Sessions Attendance
//   3. استمارة قياس أثر التدريب للعام الدراسي {year} (attached at the end pages)
//      + matching 2-sheet .xlsx export (قياس أثر التدريب + hidden مسودة sheet)
//
// Privacy & Integrity Rules:
//   - NEVER exposes teacher employeeId (QID) or email in print or Excel exports.
//   - NEVER fabricates fake attendees or fake pre/post evaluation scores.
// =============================================================================

import * as XLSX from 'xlsx';
import type {
  Workshop,
  PDAttendee,
  TrainingNeedClassification,
  WorkshopImpactRecord,
} from './pdData';
import { enrichWorkshop } from './pdEventsEnrichment';
import { openLetterheadPrintWindow } from './letterhead';

export const SCHOOL_OFFICIAL_NAME_AR =
  'مدرسة قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين';
export const AVP_OFFICIAL_NAME_AR = 'د. راني محمد التوم';
export const AVP_OFFICIAL_NAME_EN = 'Dr. Rani Altoum';
export const PRINCIPAL_OFFICIAL_NAME_AR = 'أ. محمد علي مندني العمادي';

export interface RubricLevel {
  score: number;
  pct: number; // 0, 25, 50, 75, 100
  labelAr: string;
}

// Exact rubric text from official Excel sheet "مسودة"
export const TRAINING_RUBRIC_LEVELS: RubricLevel[] = [
  { score: 0, pct: 0, labelAr: 'لم يحقق الموظف الأداء والقدرات المطلوبة' },
  { score: 1, pct: 25, labelAr: 'حقق الموظف بعض القدرات المطلوبة' },
  { score: 2, pct: 50, labelAr: 'حقق الموظف معظم القدرات المطلوبة' },
  { score: 3, pct: 75, labelAr: 'حقق الموظف جميع القدرات المطلوبة' },
  { score: 4, pct: 100, labelAr: 'حقق الموظف تميزا في القدرات المطلوبة' },
];

export const NEED_CLASSIFICATIONS: TrainingNeedClassification[] = [
  'ضروري',
  'أساسي',
  'ثانوي',
  'إثرائي',
];

export const IMPACT_PROGRAM_CATEGORIES: string[] = [
  'خطة تفعيل التعليم الإلكتروني والحلول الرقمية',
  'الخطة العامة للمدرسة',
  'خطة تطوير الأقسام الدراسية',
  'خطة تطوير الكادر الإداري',
];

export const IMPACT_MEASUREMENT_TOOLS: string[] = [
  'تحليل الوثائق والمستندات',
  'اختبارات قبلية وبعدية',
  'المقابلات',
];

export const IMPACT_TRAINING_TYPES: string[] = [
  'ورشة تدريبية',
  'حصة نموذجية',
  'مجتمع تعلم مهني',
  'حلقة نقاشية',
  'زيارة تبادلية',
  'جلسة فردية',
  'مشروع تطويري',
  'التدريب التطبيقي المباشر',
  'التدريب المصغر',
  'البحث الإجرائي',
  'المسابقات المهنية',
];

export interface FollowUpCheckboxItem {
  key: string;
  labelEn: string;
  labelAr: string;
  keywords: string[];
}

// Exact 8 checkboxes from official "Reporting PD Sessions" template
export const FOLLOW_UP_CHECKBOXES: FollowUpCheckboxItem[] = [
  {
    key: 'lesson_planning',
    labelEn: 'Lesson/unit planning',
    labelAr: 'تخطيط الدروس والوحدات',
    keywords: ['تخطيط', 'تحضير', 'دروس', 'وحدات', 'lesson plan', 'unit'],
  },
  {
    key: 'lesson_observation',
    labelEn: 'Lesson observation',
    labelAr: 'المشاهدات الصفية',
    keywords: ['مشاهدة', 'مشاهدات', 'زيارة', 'زيارات', 'صفي', 'ميداني', 'observation'],
  },
  {
    key: 'student_assessment',
    labelEn: "Students' assessment data",
    labelAr: 'تحليل نتائج الطلبة',
    keywords: ['نتائج', 'درجات', 'طلبة', 'طلاب', 'assessment', 'data'],
  },
  {
    key: 'surveys_exams',
    labelEn: 'Surveys/exams',
    labelAr: 'الاستبيانات/الاختبارات',
    keywords: ['استبانة', 'استبيان', 'استطلاعات', 'اختبار', 'اختبارات', 'رضا', 'survey', 'exam'],
  },
  {
    key: 'documents_analysis',
    labelEn: 'Documents analysis/Artifacts',
    labelAr: 'تحليل الوثائق',
    keywords: ['وثائق', 'مستندات', 'ملف', 'تقرير', 'تقارير', 'منصة', 'قطر للتعليم', 'أدلة', 'شواهد', 'artifacts', 'document'],
  },
  {
    key: 'certification',
    labelEn: 'Certification',
    labelAr: 'الحصول على الشهادات',
    keywords: ['شهادة', 'شهادات', 'اعتماد', 'certif'],
  },
  {
    key: 'anecdotal_records',
    labelEn: 'Anecdotal records',
    labelAr: 'وثائق الملاحظة',
    keywords: ['ملاحظة', 'ملاحظات', 'سجل', 'متابعة', 'كوتشينغ', 'دعم فردي', 'anecdotal'],
  },
  {
    key: 'others',
    labelEn: 'Others',
    labelAr: 'أخرى',
    keywords: [],
  },
];

export type WorkshopPrintMode = 'full' | 'report_only' | 'attendance_only' | 'impact_only';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function splitBullets(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•✓✔🔹⭐📌▪▸\-*·]+/, '').trim())
    .filter(Boolean);
}

function renderBulletsHtml(raw?: string | null, fallback = '—'): string {
  const lines = splitBullets(raw);
  if (lines.length === 0) return `<div class="muted-empty">${escapeHtml(fallback)}</div>`;
  if (lines.length === 1) return `<div class="cell-para">${escapeHtml(lines[0])}</div>`;
  return `<ul class="official-list">${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`;
}

export function getDeptNameSafe(departmentId: string | undefined, departments: any[] = []): string {
  if (!departmentId) return 'الهيئة التدريسية';
  const found = departments.find(
    (d) => d.id === departmentId || d.nameAr === departmentId || d.name === departmentId
  );
  return found ? found.nameAr || found.name || departmentId : departmentId;
}

/**
 * Resolves ONLY real attendees recorded on a workshop.
 * NEVER fabricates random teachers when a workshop has no attendees recorded.
 */
export function resolveWorkshopAttendees(
  workshop: Workshop,
  teachers: any[] = [],
  departments: any[] = []
): PDAttendee[] {
  if (Array.isArray(workshop.attendees)) {
    return workshop.attendees.map((a, idx) => {
      const matchTeacher =
        teachers.find((t) => (a.teacherId && t.id === a.teacherId) || t.nameAr === a.name) || null;
      return {
        ...a,
        id: a.id || `att-${idx + 1}`,
        teacherId: a.teacherId || matchTeacher?.id,
        department:
          a.department ||
          (matchTeacher ? getDeptNameSafe(matchTeacher.departmentId, departments) : 'الهيئة التدريسية'),
        jobTitle: a.jobTitle || matchTeacher?.jobTitle || 'معلم',
      };
    });
  }
  if (workshop.notes && workshop.notes.includes('Attendance:')) {
    const namesPart = workshop.notes.replace('Attendance:', '').trim();
    const names = namesPart
      .split(/[،,]/)
      .map((n) => n.trim())
      .filter(Boolean);
    return names.map((name, idx) => {
      const found = teachers.find((t) => t.nameAr === name);
      return {
        id: `att-${idx + 1}`,
        teacherId: found?.id,
        name,
        department: found ? getDeptNameSafe(found.departmentId, departments) : 'الهيئة التدريسية',
        jobTitle: found?.jobTitle || 'معلم',
        signatureStatus: 'حاضر' as const,
        signatureDate: workshop.date || '',
      };
    });
  }
  return [];
}

/**
 * Smartly determines which of the 8 official follow-up checkboxes should be checked.
 * Uses user-saved `workshop.followUpChecks` first if present.
 */
export function resolveFollowUpChecks(workshop: Workshop): string[] {
  if (Array.isArray(workshop.followUpChecks) && workshop.followUpChecks.length > 0) {
    return workshop.followUpChecks;
  }
  const haystack = [
    workshop.followUpMethods || '',
    workshop.impact || '',
    workshop.recommendations || '',
    workshop.procedure || '',
  ]
    .join(' ')
    .toLowerCase();

  const matched = FOLLOW_UP_CHECKBOXES.filter(
    (item) => item.keywords.length > 0 && item.keywords.some((kw) => haystack.includes(kw.toLowerCase()))
  ).map((item) => item.key);

  if (matched.length === 0) {
    return ['documents_analysis', 'anecdotal_records'];
  }
  return matched;
}

export function resolveImpactTool(workshop: Workshop): string {
  if (workshop.impactTool && workshop.impactTool.trim()) return workshop.impactTool.trim();
  const checks = resolveFollowUpChecks(workshop);
  if (checks.includes('surveys_exams')) return 'اختبارات قبلية وبعدية';
  if (checks.includes('documents_analysis')) return 'تحليل الوثائق والمستندات';
  return 'تحليل الوثائق والمستندات';
}

export function resolveImpactCategory(workshop: Workshop): string {
  if (workshop.impactProgramCategory && workshop.impactProgramCategory.trim()) {
    return workshop.impactProgramCategory.trim();
  }
  return 'خطة تفعيل التعليم الإلكتروني والحلول الرقمية';
}

export function resolveTrainingType(workshop: Workshop): string {
  const mode = (workshop.trainingMode || '').trim();
  if (mode && IMPACT_TRAINING_TYPES.includes(mode)) return mode;
  if (mode.includes('مجتمع')) return 'مجتمع تعلم مهني';
  if (mode.includes('نموذجية')) return 'حصة نموذجية';
  if (mode.includes('نقاش')) return 'حلقة نقاشية';
  if (mode.includes('فرد')) return 'جلسة فردية';
  if (mode.includes('زيارة')) return 'زيارة تبادلية';
  return 'ورشة تدريبية';
}

export function getRubricByScore(score?: number | null): RubricLevel | null {
  if (score === null || score === undefined || Number.isNaN(Number(score))) return null;
  const n = Number(score);
  return TRAINING_RUBRIC_LEVELS.find((l) => l.score === n) || null;
}

export function getWeekdayLabel(dateStr?: string): string {
  if (!dateStr || !dateStr.trim()) return '';
  const m = dateStr.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return '';
  const arDays = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const enDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `${arDays[d.getDay()]} / ${enDays[d.getDay()]}`;
}

export function isAhmadFacilitator(name?: string): boolean {
  if (!name) return false;
  return /أحمد|احمد|طبيشات|ahmad|tubaishat/i.test(name);
}

export interface ResolvedImpactRow {
  index: number;
  teacherId?: string;
  name: string;
  jobTitleDisplay: string;
  department: string;
  needClassification: TrainingNeedClassification;
  preLevel: number | null;
  postLevel: number | null;
  preLabel: string;
  postLabel: string;
  prePct: number | null;
  postPct: number | null;
  roiPct: number | null;
}

/**
 * Merges real workshop attendees with any saved `workshop.impactRecords`.
 * - New teachers (`teacher.isNewTeacher === true`) default to `ضروري`; others default to `أساسي`.
 * - Pre/Post levels stay strictly `null` (blank printable cells) unless really recorded.
 */
export function resolveWorkshopImpactRows(
  workshop: Workshop,
  teachers: any[] = [],
  departments: any[] = []
): ResolvedImpactRow[] {
  const attendees = resolveWorkshopAttendees(workshop, teachers, departments);
  const saved = Array.isArray(workshop.impactRecords) ? workshop.impactRecords : [];

  return attendees.map((att, idx) => {
    const teacher =
      teachers.find((t) => (att.teacherId && t.id === att.teacherId) || t.nameAr === att.name) || null;
    const savedRec: WorkshopImpactRecord | undefined = saved.find(
      (r) => (att.teacherId && r.teacherId && r.teacherId === att.teacherId) || r.name === att.name
    );

    const dept =
      savedRec?.department ||
      att.department ||
      (teacher ? getDeptNameSafe(teacher.departmentId, departments) : 'الهيئة التدريسية');
    const baseRole = savedRec?.jobTitle || att.jobTitle || teacher?.jobTitle || 'معلم';
    const jobTitleDisplay =
      dept && !baseRole.includes(dept) && dept !== 'الهيئة التدريسية'
        ? `${baseRole} — ${dept}`
        : baseRole;

    const defaultNeed: TrainingNeedClassification = teacher?.isNewTeacher ? 'ضروري' : 'أساسي';
    const needClassification: TrainingNeedClassification = savedRec?.needClassification || defaultNeed;

    const preLevel =
      savedRec?.preLevel === 0 || (typeof savedRec?.preLevel === 'number' && !Number.isNaN(savedRec.preLevel))
        ? savedRec.preLevel
        : null;
    const postLevel =
      savedRec?.postLevel === 0 || (typeof savedRec?.postLevel === 'number' && !Number.isNaN(savedRec.postLevel))
        ? savedRec.postLevel
        : null;

    const preRubric = getRubricByScore(preLevel);
    const postRubric = getRubricByScore(postLevel);
    const prePct = preRubric ? preRubric.pct : null;
    const postPct = postRubric ? postRubric.pct : null;
    const roiPct = prePct !== null && postPct !== null ? postPct - prePct : null;

    return {
      index: idx + 1,
      teacherId: att.teacherId || teacher?.id,
      name: att.name,
      jobTitleDisplay,
      department: dept,
      needClassification,
      preLevel: preRubric ? preRubric.score : null,
      postLevel: postRubric ? postRubric.score : null,
      preLabel: preRubric ? preRubric.labelAr : '',
      postLabel: postRubric ? postRubric.labelAr : '',
      prePct,
      postPct,
      roiPct,
    };
  });
}

function getSharedOfficialCss(): string {
  return `
    @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap');
    body {
      font-family: 'IBM Plex Sans Arabic', 'Tajawal', 'Segoe UI', Arial, sans-serif;
      color: #0F172A;
      direction: rtl;
      margin: 0;
      padding: 0;
      background: #fff;
      font-size: 11px;
      line-height: 1.4;
    }
    .owp-section {
      width: 100%;
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    .owp-page-break {
      page-break-before: always;
      break-before: page;
    }
    .owp-navy-banner {
      background: #1E2E5C;
      color: #FFFFFF;
      text-align: center;
      padding: 9px 12px;
      border: 1.5px solid #0F2044;
      margin-bottom: 8px;
      border-radius: 3px;
    }
    .owp-navy-banner .ar {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0;
      margin-bottom: 2px;
    }
    .owp-navy-banner .en {
      font-size: 12px;
      font-weight: 700;
      direction: ltr;
      opacity: 0.96;
    }
    .owp-maroon-banner {
      background: #8A1538;
      color: #FFFFFF;
      text-align: center;
      padding: 10px 12px;
      border: 1.5px solid #6D102C;
      margin-bottom: 8px;
      border-radius: 3px;
      font-size: 16px;
      font-weight: 800;
    }
    .owp-tbl {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-bottom: 8px;
    }
    .owp-tbl th,
    .owp-tbl td {
      border: 1px solid #1E293B;
      padding: 5px 7px;
      vertical-align: middle;
      word-wrap: break-word;
      overflow-wrap: anywhere;
    }
    .owp-lbl {
      background: #F1F5F9;
      color: #0F2044;
      font-weight: 800;
      font-size: 10.5px;
      text-align: right;
    }
    .owp-lbl .en-sub {
      display: block;
      font-size: 9px;
      font-weight: 700;
      color: #334155;
      direction: ltr;
      text-align: right;
      margin-top: 1px;
    }
    .owp-val {
      background: #FFFFFF;
      color: #0F172A;
      font-weight: 600;
      font-size: 10.5px;
    }
    .owp-content-head {
      background: #E2E8F0;
      color: #0F2044;
      font-weight: 800;
      text-align: center;
      font-size: 11px;
      padding: 6px !important;
    }
    .owp-content-head .en-sub {
      display: block;
      font-size: 9.5px;
      font-weight: 700;
      direction: ltr;
      color: #1E293B;
    }
    .owp-content-body {
      vertical-align: top !important;
      padding: 7px 9px !important;
      min-height: 75px;
      font-size: 10px;
      line-height: 1.5;
    }
    .official-list {
      margin: 0;
      padding: 0 16px 0 0;
    }
    .official-list li {
      margin-bottom: 3px;
    }
    .cell-para {
      font-size: 10px;
      line-height: 1.5;
    }
    .muted-empty {
      color: #94A3B8;
      font-size: 10px;
    }
    .owp-red-lbl {
      background: #FEF2F2;
      color: #8A1538;
      font-weight: 800;
      font-size: 10px;
      text-align: center;
      vertical-align: middle !important;
      line-height: 1.45;
    }
    .owp-red-lbl .en-sub {
      display: block;
      direction: ltr;
      font-size: 8.8px;
      color: #9F1239;
      margin-top: 3px;
    }
    .owp-checks-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px 10px;
      padding: 2px 0;
    }
    .owp-check-item {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 9.8px;
      font-weight: 600;
      color: #0F172A;
    }
    .owp-check-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 13px;
      height: 13px;
      min-width: 13px;
      border: 1.3px solid #1E293B;
      border-radius: 2px;
      font-size: 10px;
      font-weight: 900;
      color: #8A1538;
      background: #FFFFFF;
      line-height: 1;
    }
    .owp-check-box.checked {
      background: #FEF2F2;
      border-color: #8A1538;
    }
    .owp-sig-tbl {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .owp-sig-tbl td {
      border: 1.2px solid #1E293B;
      padding: 7px 10px;
      font-size: 10.5px;
      vertical-align: middle;
    }
    .owp-sig-role {
      background: #F1F5F9;
      font-weight: 800;
      color: #0F2044;
      direction: ltr;
      text-align: center;
      width: 24%;
    }
    .owp-sig-name {
      font-weight: 800;
      color: #0F172A;
      text-align: center;
      width: 30%;
    }
    .owp-sig-lbl {
      background: #F8FAFC;
      font-weight: 800;
      color: #334155;
      direction: ltr;
      text-align: center;
      width: 16%;
    }
    .owp-sig-box {
      text-align: center;
      height: 46px;
      width: 30%;
    }
    .owp-sig-img {
      max-height: 40px;
      max-width: 140px;
      object-fit: contain;
      display: block;
      margin: 0 auto;
    }
    /* Attendance sheet specific */
    .owp-att-head th {
      background: #1E2E5C;
      color: #FFFFFF;
      font-size: 10px;
      font-weight: 800;
      text-align: center;
      padding: 5px 4px;
    }
    .owp-att-meta th {
      background: #E2E8F0;
      color: #0F2044;
      font-size: 9.8px;
      font-weight: 800;
      text-align: center;
      padding: 4px;
    }
    .owp-att-meta td {
      text-align: center;
      font-size: 9.8px;
      font-weight: 700;
      padding: 5px 4px;
    }
    .owp-att-row td {
      height: 25px;
      padding: 3px 6px !important;
      font-size: 9.8px;
    }
    .owp-att-idx {
      text-align: center;
      font-weight: 800;
      background: #F8FAFC;
      color: #0F2044;
    }
    /* Impact form specific (exact Qatar Excel palette) */
    .imp-lbl {
      background: #ECEAE3;
      color: #1E293B;
      font-weight: 800;
      font-size: 9.8px;
      text-align: right;
      padding: 5px 6px !important;
    }
    .imp-val {
      background: #FFFFFF;
      color: #0F172A;
      font-weight: 600;
      font-size: 9.6px;
      padding: 5px 6px !important;
    }
    .imp-rubric {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 4px;
      margin: 5px 0 7px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .imp-rubric-card {
      border: 1px solid #CBD5E1;
      border-top: 3px solid #8A1538;
      border-radius: 3px;
      padding: 3px 4px;
      background: #FAF9F6;
      text-align: center;
      font-size: 8px;
      line-height: 1.3;
    }
    .imp-rubric-card strong {
      display: block;
      color: #8A1538;
      font-size: 8.8px;
      margin-bottom: 1px;
    }
    .imp-tbl th {
      color: #FFFFFF;
      font-weight: 800;
      font-size: 9.2px;
      text-align: center;
      padding: 6px 4px !important;
      border: 1px solid #1E293B;
    }
    .imp-hdr-maroon { background: #8A1538 !important; }
    .imp-hdr-teal { background: #0D4261 !important; }
    .imp-hdr-emerald { background: #129B82 !important; }
    .imp-tbl td {
      border: 1px solid #475569;
      padding: 4px 5px !important;
      font-size: 8.9px;
      min-height: 22px;
      height: 22px;
      vertical-align: middle;
    }
    .imp-idx {
      background: #ECEAE3;
      text-align: center;
      font-weight: 800;
      color: #0F172A;
    }
    .imp-roi-pos {
      color: #047857;
      font-weight: 800;
      background: #ECFDF5;
      text-align: center;
    }
    .imp-roi-neg {
      color: #B91C1C;
      font-weight: 800;
      background: #FEF2F2;
      text-align: center;
    }
    .imp-roi-zero {
      color: #334155;
      font-weight: 700;
      background: #F8FAFC;
      text-align: center;
    }
    .imp-summary-bar {
      background: #FAF9F6;
      border: 1px solid #8A1538;
      border-radius: 3px;
      padding: 5px 10px;
      margin: 4px 0 8px;
      display: flex;
      justify-content: space-around;
      font-size: 9.5px;
      font-weight: 800;
      color: #0F2044;
      page-break-inside: avoid;
    }
    .imp-rec-head {
      background: #8A1538;
      color: #FFFFFF;
      font-weight: 800;
      text-align: center;
      font-size: 10.5px;
      padding: 5px !important;
    }
    .imp-approval-tbl {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .imp-approval-tbl td {
      border: 1px solid #1E293B;
      padding: 6px 8px;
      font-size: 9.8px;
      vertical-align: middle;
    }
    .imp-app-teal {
      background: #0D4261;
      color: #FFFFFF;
      font-weight: 800;
      text-align: center;
    }
    .imp-app-emerald {
      background: #129B82;
      color: #FFFFFF;
      font-weight: 800;
      text-align: center;
    }
    .imp-app-val {
      background: #FFFFFF;
      color: #0F172A;
      font-weight: 800;
      text-align: center;
    }
    @media print {
      .owp-page-break {
        page-break-before: always !important;
        break-before: page !important;
      }
      .owp-tbl tr, .owp-sig-tbl, .imp-approval-tbl, .imp-rubric {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      .owp-tbl thead {
        display: table-header-group !important;
      }
    }
  `;
}

/**
 * Part 1: تقرير حول التطوير المهني / Reporting PD Sessions
 */
function buildReportingPdSectionHtml(workshop: Workshop): string {
  const w = enrichWorkshop(workshop as any);
  const titleAr = w.titleAr || w.nameAr || 'ورشة تدريبية';
  const titleEn = w.titleEn || w.nameEn || '';
  const facilitator = w.facilitatorName || w.trainer || w.trainerName || 'أحمد طبيشات';
  const facilitatorPos =
    w.facilitatorPosition ||
    w.trainerPosition ||
    (isAhmadFacilitator(facilitator) ? 'منسق المشاريع الإلكترونية' : 'مدرب / ميسر ورشة');
  const pdCategory = w.category
    ? `${w.category} — Technology PD Plan`
    : 'خطة التعليم الإلكتروني والحلول الرقمية — Technology PD Plan';
  const organizers = w.organizerName || w.organizedBy || w.entity || 'قسم التعليم الإلكتروني والحلول الرقمية';
  const trainingMode = w.trainingMode || 'ورشة عمل تدريبية / Workshop';
  const targetAudience =
    (w.targetAudience || w.targetGroup || 'المعلمون') +
    (w.targetAudience === 'الطلاب' && w.targetClasses ? ` (${w.targetClasses})` : '');
  const dateText = w.date || '____ / ____ / ______';
  const deliveryMethod = w.deliveryMethod || 'حضوري / In-person';
  const hoursText = w.hours ? `${w.hours} ساعة` : '—';
  const venue = w.venue || w.location || SCHOOL_OFFICIAL_NAME_AR;
  const followUpTimeline = w.followUpTimeline || 'خلال أسبوعين من تاريخ التنفيذ وطوال الفصل الدراسي';

  const checkedKeys = resolveFollowUpChecks(w);
  const checkboxesHtml = FOLLOW_UP_CHECKBOXES.map((item) => {
    const isChecked = checkedKeys.includes(item.key);
    const extra =
      item.key === 'others' && w.followUpOthersText
        ? ` (${escapeHtml(w.followUpOthersText)})`
        : item.key === 'others'
        ? ' ………………'
        : '';
    return `<div class="owp-check-item">
      <span class="owp-check-box ${isChecked ? 'checked' : ''}">${isChecked ? '✓' : ''}</span>
      <span>${escapeHtml(item.labelAr)} <bdi dir="ltr" style="font-size:8.6px;color:#475569;">${escapeHtml(item.labelEn)}</bdi>${extra}</span>
    </div>`;
  }).join('');

  const recParts: string[] = [];
  if (w.recommendations && w.recommendations.trim()) {
    recParts.push(
      `<div style="font-weight:800;color:#0F2044;margin-bottom:2px;font-size:9.8px;">التوصيات (Recommendations):</div>${renderBulletsHtml(w.recommendations)}`
    );
  }
  if (w.impact && w.impact.trim()) {
    recParts.push(
      `<div style="font-weight:800;color:#8A1538;margin:6px 0 2px;font-size:9.8px;">الأثر المتوقع / مؤشرات التحقق (Impact):</div><div class="cell-para">${escapeHtml(w.impact)}</div>`
    );
  }
  const recsAndImpactHtml =
    recParts.length > 0 ? recParts.join('') : '<div class="muted-empty">—</div>';

  const facilitatorSigHtml = isAhmadFacilitator(facilitator)
    ? `<img class="owp-sig-img" src="/signature-ahmad.png" alt="توقيع المدرب" />`
    : `<div style="height:34px;"></div>`;

  return `
  <section class="owp-section">
    <div class="owp-navy-banner">
      <div class="ar">تقرير حول التطوير المهني</div>
      <div class="en">Reporting PD Sessions</div>
    </div>

    <table class="owp-tbl">
      <colgroup>
        <col style="width:20%;" />
        <col style="width:30%;" />
        <col style="width:20%;" />
        <col style="width:30%;" />
      </colgroup>
      <tbody>
        <tr>
          <td class="owp-lbl">اسم المدرب<span class="en-sub">Workshop Facilitator</span></td>
          <td class="owp-val">${escapeHtml(facilitator)}</td>
          <td class="owp-lbl">وظيفة المدرب<span class="en-sub">Job Title / Position</span></td>
          <td class="owp-val">${escapeHtml(facilitatorPos)}</td>
        </tr>
        <tr>
          <td class="owp-lbl">تصنيف البرنامج<span class="en-sub">PD Category</span></td>
          <td class="owp-val" colspan="3">${escapeHtml(pdCategory)}</td>
        </tr>
        <tr>
          <td class="owp-lbl">الجهة المنفذة<span class="en-sub">Organizers</span></td>
          <td class="owp-val" colspan="3">${escapeHtml(organizers)}</td>
        </tr>
        <tr>
          <td class="owp-lbl">آلية التدريب<span class="en-sub">Mode of Training</span></td>
          <td class="owp-val" colspan="3">${escapeHtml(trainingMode)}</td>
        </tr>
        <tr>
          <td class="owp-lbl">الموضوع<span class="en-sub">Subject</span></td>
          <td class="owp-val" colspan="3" style="font-weight:800;color:#0F2044;">
            <div>${escapeHtml(titleAr)}</div>
            ${titleEn ? `<div style="direction:ltr;text-align:right;font-size:9.5px;color:#334155;margin-top:2px;">${escapeHtml(titleEn)}</div>` : ''}
          </td>
        </tr>
        <tr>
          <td class="owp-lbl">الفئة المستهدفة<span class="en-sub">Target Audience</span></td>
          <td class="owp-val">${escapeHtml(targetAudience)}</td>
          <td class="owp-lbl">التاريخ<span class="en-sub">Date</span></td>
          <td class="owp-val" style="text-align:center;font-weight:800;">${escapeHtml(dateText)}</td>
        </tr>
        <tr>
          <td class="owp-lbl">طريقة تقديم التدريب<span class="en-sub">Delivery Method</span></td>
          <td class="owp-val" colspan="3">${escapeHtml(deliveryMethod)}</td>
        </tr>
        <tr>
          <td class="owp-lbl">عدد الساعات<span class="en-sub"># Of Hours</span></td>
          <td class="owp-val" style="text-align:center;font-weight:800;">${escapeHtml(hoursText)}</td>
          <td class="owp-lbl">مكان التدريب<span class="en-sub">Venue</span></td>
          <td class="owp-val">${escapeHtml(venue)}</td>
        </tr>
      </tbody>
    </table>

    <table class="owp-tbl">
      <colgroup>
        <col style="width:50%;" />
        <col style="width:50%;" />
      </colgroup>
      <tbody>
        <tr>
          <td class="owp-content-head">أهداف الورشة<span class="en-sub">Objectives of the Workshop</span></td>
          <td class="owp-content-head">أهم ما تم مناقشته<span class="en-sub">Key points discussed</span></td>
        </tr>
        <tr>
          <td class="owp-content-body" style="min-height:92px;">${renderBulletsHtml(w.objectives)}</td>
          <td class="owp-content-body" style="min-height:92px;">${renderBulletsHtml(w.keyPoints)}</td>
        </tr>
        <tr>
          <td class="owp-content-head" colspan="2">التوصيات والأثر على الممارسات العملية<span class="en-sub">Recommendations &amp; Implications for Practices</span></td>
        </tr>
        <tr>
          <td class="owp-content-body" colspan="2" style="min-height:80px;">${recsAndImpactHtml}</td>
        </tr>
      </tbody>
    </table>

    <table class="owp-tbl">
      <colgroup>
        <col style="width:32%;" />
        <col style="width:68%;" />
      </colgroup>
      <tbody>
        <tr>
          <td class="owp-red-lbl">
            طريقة المتابعة / قياس الأثر<br/>
            <span style="font-size:8.6px;font-weight:700;">(يمكن اختيار أكثر من طريقة)</span>
            <span class="en-sub">Method of Follow-up / Measuring Impact<br/>(More than one can be selected)</span>
          </td>
          <td style="padding:6px 8px;">
            <div class="owp-checks-grid">${checkboxesHtml}</div>
          </td>
        </tr>
        <tr>
          <td class="owp-lbl" style="text-align:center;">فترة المتابعة<span class="en-sub" style="text-align:center;">Follow up timeline</span></td>
          <td class="owp-val" style="font-weight:700;">${escapeHtml(followUpTimeline)}</td>
        </tr>
      </tbody>
    </table>

    <table class="owp-sig-tbl">
      <tbody>
        <tr>
          <td class="owp-sig-role">PD Leader / Facilitator</td>
          <td class="owp-sig-name">${escapeHtml(facilitator)}</td>
          <td class="owp-sig-lbl">Signature</td>
          <td class="owp-sig-box">${facilitatorSigHtml}</td>
        </tr>
        <tr>
          <td class="owp-sig-role">AVP</td>
          <td class="owp-sig-name">${escapeHtml(AVP_OFFICIAL_NAME_EN)}</td>
          <td class="owp-sig-lbl">Signature</td>
          <td class="owp-sig-box"><img class="owp-sig-img" src="/signature-rani.png" alt="توقيع النائب الأكاديمي" /></td>
        </tr>
      </tbody>
    </table>
  </section>`;
}

/**
 * Part 2: كشف توقيع حضور الورش / PD Sessions Attendance
 */
function buildAttendanceSheetSectionHtml(
  workshop: Workshop,
  teachers: any[] = [],
  departments: any[] = [],
  forcePageBreak = true
): string {
  const w = enrichWorkshop(workshop as any);
  const attendees = resolveWorkshopAttendees(w, teachers, departments);
  const titleAr = w.titleAr || w.nameAr || 'ورشة تدريبية';
  const titleEn = w.titleEn || w.nameEn || '';
  const dateText = w.date || '';
  const dayText = getWeekdayLabel(w.date);
  const timeText = w.timeRange || '';
  const venue = w.venue || w.location || SCHOOL_OFFICIAL_NAME_AR;
  const trainer = w.facilitatorName || w.trainer || w.trainerName || 'أحمد طبيشات';

  // Keep clean printable blank rows when no attendees are recorded yet (minimum 20 rows)
  const totalRows = Math.max(attendees.length, 20);
  const rowsHtml: string[] = [];
  for (let i = 0; i < totalRows; i++) {
    const att = attendees[i];
    if (att) {
      const deptAndJob = [att.jobTitle || 'معلم', att.department]
        .filter((x, pos, arr) => x && arr.indexOf(x) === pos)
        .join(' — ');
      const sigCell = att.signatureImage
        ? `<img src="${att.signatureImage}" alt="توقيع" style="max-height:24px;max-width:110px;object-fit:contain;display:block;margin:0 auto;" />`
        : att.signatureStatus === 'تم التوقيع'
        ? `<span style="color:#047857;font-size:8.6px;font-weight:800;">✓ تم التوقيع</span>`
        : '';
      rowsHtml.push(`<tr class="owp-att-row">
        <td class="owp-att-idx">${i + 1}</td>
        <td style="font-weight:700;color:#0F172A;">${escapeHtml(att.name)}</td>
        <td style="color:#334155;font-size:9px;">${escapeHtml(deptAndJob)}</td>
        <td style="text-align:center;">${sigCell}</td>
      </tr>`);
    } else {
      rowsHtml.push(`<tr class="owp-att-row">
        <td class="owp-att-idx">${i + 1}</td>
        <td></td>
        <td></td>
        <td></td>
      </tr>`);
    }
  }

  return `
  <section class="owp-section ${forcePageBreak ? 'owp-page-break' : ''}">
    <div class="owp-navy-banner">
      <div class="ar">كشف توقيع حضور الورش</div>
      <div class="en">PD Sessions Attendance</div>
    </div>

    <table class="owp-tbl owp-att-meta" style="margin-bottom:6px;">
      <colgroup>
        <col style="width:17%;" />
        <col style="width:17%;" />
        <col style="width:15%;" />
        <col style="width:23%;" />
        <col style="width:28%;" />
      </colgroup>
      <tbody>
        <tr>
          <th style="background:#1E2E5C;color:#FFFFFF;">الموضوع <bdi dir="ltr">Topic</bdi></th>
          <td colspan="4" style="text-align:right;padding:6px 8px;font-weight:800;color:#0F2044;font-size:10.5px;">
            ${escapeHtml(titleAr)}${titleEn ? ` <span style="direction:ltr;color:#475569;font-size:9px;font-weight:600;">(${escapeHtml(titleEn)})</span>` : ''}
          </td>
        </tr>
        <tr>
          <th>اليوم <bdi dir="ltr">Day</bdi></th>
          <th>التاريخ <bdi dir="ltr">Date</bdi></th>
          <th>الوقت <bdi dir="ltr">Time</bdi></th>
          <th>المكان <bdi dir="ltr">Venue</bdi></th>
          <th>اسم المدرب <bdi dir="ltr">Trainer</bdi></th>
        </tr>
        <tr>
          <td>${escapeHtml(dayText)}</td>
          <td>${escapeHtml(dateText)}</td>
          <td style="direction:ltr;">${escapeHtml(timeText)}</td>
          <td>${escapeHtml(venue)}</td>
          <td>${escapeHtml(trainer)}</td>
        </tr>
      </tbody>
    </table>

    <table class="owp-tbl">
      <colgroup>
        <col style="width:7%;" />
        <col style="width:36%;" />
        <col style="width:31%;" />
        <col style="width:26%;" />
      </colgroup>
      <thead class="owp-att-head">
        <tr>
          <th>م</th>
          <th>الاسم <bdi dir="ltr">Name</bdi></th>
          <th>القسم / الوظيفة <bdi dir="ltr">Dpt. / Job</bdi></th>
          <th>التوقيع <bdi dir="ltr">Signature</bdi></th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml.join('')}
      </tbody>
    </table>

    <table class="owp-sig-tbl" style="margin-top:8px;">
      <tbody>
        <tr>
          <td class="owp-lbl" style="width:35%;text-align:center;">إجمالي الحضور المسجل / Total Attendees</td>
          <td class="owp-val" style="width:15%;text-align:center;font-weight:900;color:#0F2044;">${attendees.length > 0 ? attendees.length : '______'}</td>
          <td class="owp-lbl" style="width:24%;text-align:center;">توقيع النائب الأكاديمي (AVP)</td>
          <td class="owp-sig-box" style="width:26%;">
            <img class="owp-sig-img" src="/signature-rani.png" alt="توقيع النائب الأكاديمي" />
            <div style="font-size:8.4px;font-weight:800;color:#0F2044;margin-top:2px;">${escapeHtml(AVP_OFFICIAL_NAME_EN)}</div>
          </td>
        </tr>
      </tbody>
    </table>
  </section>`;
}

/**
 * Part 3: استمارة قياس أثر التدريب للعام الدراسي {year} (Official Approved Excel Template)
 */
function buildImpactFormSectionHtml(
  workshop: Workshop,
  teachers: any[] = [],
  departments: any[] = [],
  forcePageBreak = true
): string {
  const w = enrichWorkshop(workshop as any);
  const impactRows = resolveWorkshopImpactRows(w, teachers, departments);
  const yearDisplay = (w.academicYear || '2026-2027').replace('-', ' - ');
  const titleAr = w.titleAr || w.nameAr || 'ورشة تدريبية';
  const trainingType = resolveTrainingType(w);
  const goalSummary =
    splitBullets(w.objectives).slice(0, 2).join(' • ') || w.summaryAr || '—';
  const dateText = w.date || '____ / ____ / ______';
  const programCategory = resolveImpactCategory(w);
  const targetAudience = w.targetAudience || w.targetGroup || 'المعلمون';
  const tool = resolveImpactTool(w);

  // Compute averages ONLY across rows with real recorded pre & post scores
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

  const rubricHtml = TRAINING_RUBRIC_LEVELS.map(
    (lvl) => `<div class="imp-rubric-card">
      <strong>${lvl.score} (${lvl.pct}%)</strong>
      <span>${escapeHtml(lvl.labelAr)}</span>
    </div>`
  ).join('');

  // Render ALL attendees; if zero attendees recorded yet, show 15 clean blank printable rows
  const totalDisplayRows = impactRows.length > 0 ? impactRows.length : 15;
  const tableRowsHtml: string[] = [];
  for (let i = 0; i < totalDisplayRows; i++) {
    const r = impactRows[i];
    if (r) {
      const preText = r.preLabel ? `${escapeHtml(r.preLabel)} <strong style="color:#0D4261;">(${r.prePct}%)</strong>` : '';
      const postText = r.postLabel ? `${escapeHtml(r.postLabel)} <strong style="color:#129B82;">(${r.postPct}%)</strong>` : '';
      let roiCell = '<td></td>';
      if (r.roiPct !== null) {
        const cls = r.roiPct > 0 ? 'imp-roi-pos' : r.roiPct < 0 ? 'imp-roi-neg' : 'imp-roi-zero';
        const sign = r.roiPct > 0 ? '+' : '';
        roiCell = `<td class="${cls}">${sign}${r.roiPct}%</td>`;
      }
      tableRowsHtml.push(`<tr>
        <td class="imp-idx">${r.index}</td>
        <td style="font-weight:700;color:#0F172A;">${escapeHtml(r.name)}</td>
        <td style="color:#334155;font-size:8.3px;">${escapeHtml(r.jobTitleDisplay)}</td>
        <td style="text-align:center;font-weight:800;color:${r.needClassification === 'ضروري' ? '#8A1538' : '#0D4261'};">${escapeHtml(r.needClassification)}</td>
        <td style="font-size:8px;line-height:1.25;">${preText}</td>
        <td style="font-size:8px;line-height:1.25;">${postText}</td>
        ${roiCell}
      </tr>`);
    } else {
      tableRowsHtml.push(`<tr>
        <td class="imp-idx">${i + 1}</td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
        <td></td>
      </tr>`);
    }
  }

  const summaryBarHtml =
    scoredRows.length > 0
      ? `<div class="imp-summary-bar">
          <span>المتدربون المُقيَّمون: ${scoredRows.length} من ${impactRows.length}</span>
          <span style="color:#0D4261;">متوسط الأداء القبلي: ${avgPre}%</span>
          <span style="color:#129B82;">متوسط الأداء البعدي: ${avgPost}%</span>
          <span style="color:#8A1538;">متوسط العائد التدريبي: ${(avgRoi ?? 0) >= 0 ? '+' : ''}${avgRoi}%</span>
        </div>`
      : '';

  const recLines = splitBullets(w.recommendations).slice(0, 4);
  const recRowsHtml = [0, 1, 2, 3]
    .map(
      (idx) => `<tr>
        <td class="imp-idx" style="width:7%;">${idx + 1}</td>
        <td style="font-size:9.3px;padding:4px 7px !important;height:21px;">${escapeHtml(recLines[idx] || '')}</td>
      </tr>`
    )
    .join('');

  return `
  <section class="owp-section ${forcePageBreak ? 'owp-page-break' : ''}">
    <div class="owp-maroon-banner">
      استمارة قياس أثر التدريب للعام الدراسي ${escapeHtml(yearDisplay)}
    </div>

    <table class="owp-tbl" style="margin-bottom:5px;">
      <colgroup>
        <col style="width:15%;" />
        <col style="width:21%;" />
        <col style="width:16%;" />
        <col style="width:20%;" />
        <col style="width:13%;" />
        <col style="width:15%;" />
      </colgroup>
      <tbody>
        <tr>
          <td class="imp-lbl">المدرسة</td>
          <td class="imp-val" style="font-weight:700;">${escapeHtml(SCHOOL_OFFICIAL_NAME_AR)}</td>
          <td class="imp-lbl">موضوع البرنامج التدريبي</td>
          <td class="imp-val" style="font-weight:800;color:#8A1538;">${escapeHtml(titleAr)}</td>
          <td class="imp-lbl">نوع التدريب</td>
          <td class="imp-val">${escapeHtml(trainingType)}</td>
        </tr>
        <tr>
          <td class="imp-lbl">الهدف من التدريب</td>
          <td class="imp-val" colspan="3" style="font-size:8.9px;line-height:1.35;">${escapeHtml(goalSummary)}</td>
          <td class="imp-lbl">تاريخ التنفيذ</td>
          <td class="imp-val" style="text-align:center;font-weight:800;">${escapeHtml(dateText)}</td>
        </tr>
        <tr>
          <td class="imp-lbl">تصنيف البرنامج</td>
          <td class="imp-val">${escapeHtml(programCategory)}</td>
          <td class="imp-lbl">الفئة المستهدفة</td>
          <td class="imp-val">${escapeHtml(targetAudience)}</td>
          <td class="imp-lbl">أداة القياس المستخدمة</td>
          <td class="imp-val">${escapeHtml(tool)}</td>
        </tr>
      </tbody>
    </table>

    <div class="imp-rubric">${rubricHtml}</div>

    ${summaryBarHtml}

    <table class="owp-tbl imp-tbl">
      <colgroup>
        <col style="width:5%;" />
        <col style="width:22%;" />
        <col style="width:18%;" />
        <col style="width:10%;" />
        <col style="width:17.5%;" />
        <col style="width:17.5%;" />
        <col style="width:10%;" />
      </colgroup>
      <thead>
        <tr>
          <th class="imp-hdr-maroon">م</th>
          <th class="imp-hdr-maroon">اسم المتدرب</th>
          <th class="imp-hdr-maroon">المسمى الوظيفي</th>
          <th class="imp-hdr-maroon">تصنيف الاحتياج</th>
          <th class="imp-hdr-teal">مستوى الأداء القبلي</th>
          <th class="imp-hdr-emerald">مستوى الأداء البعدي</th>
          <th class="imp-hdr-maroon">قياس العائد التدريبي</th>
        </tr>
      </thead>
      <tbody>
        ${tableRowsHtml.join('')}
      </tbody>
    </table>

    <table class="owp-tbl" style="margin-top:6px;page-break-inside:avoid;">
      <tbody>
        <tr>
          <td class="imp-rec-head" colspan="2">التوصيات العامة</td>
        </tr>
        ${recRowsHtml}
      </tbody>
    </table>

    <table class="imp-approval-tbl">
      <colgroup>
        <col style="width:27%;" />
        <col style="width:26%;" />
        <col style="width:27%;" />
        <col style="width:20%;" />
      </colgroup>
      <tbody>
        <tr>
          <td class="imp-app-teal">اعتماد النائب الأكاديمي/النائب الإداري</td>
          <td class="imp-app-val">
            <div>${escapeHtml(AVP_OFFICIAL_NAME_AR)}</div>
            <img class="owp-sig-img" style="max-height:30px;margin-top:2px;" src="/signature-rani.png" alt="توقيع النائب الأكاديمي" />
          </td>
          <td class="imp-app-teal">تاريخ اعتماد النائب الأكاديمي/النائب الإداري</td>
          <td class="imp-app-val">${escapeHtml(dateText)}</td>
        </tr>
        <tr>
          <td class="imp-app-emerald">اعتماد مدير المدرسة</td>
          <td class="imp-app-val">
            <div>${escapeHtml(PRINCIPAL_OFFICIAL_NAME_AR)}</div>
            <img class="owp-sig-img" style="max-height:30px;margin-top:2px;" src="/principal-signature.png" alt="توقيع مدير المدرسة" />
          </td>
          <td class="imp-app-emerald">تاريخ اعتماد مدير المدرسة</td>
          <td class="imp-app-val">${escapeHtml(dateText)}</td>
        </tr>
      </tbody>
    </table>
  </section>`;
}

export function buildWorkshopPackageInnerHtml(
  workshop: Workshop,
  teachers: any[] = [],
  departments: any[] = [],
  mode: WorkshopPrintMode = 'full',
  forceStartPageBreak = false
): string {
  const parts: string[] = [];
  if (mode === 'full') {
    parts.push(
      forceStartPageBreak
        ? `<div class="owp-page-break">${buildReportingPdSectionHtml(workshop)}</div>`
        : buildReportingPdSectionHtml(workshop)
    );
    parts.push(buildAttendanceSheetSectionHtml(workshop, teachers, departments, true));
    parts.push(buildImpactFormSectionHtml(workshop, teachers, departments, true));
  } else if (mode === 'report_only') {
    parts.push(
      forceStartPageBreak
        ? `<div class="owp-page-break">${buildReportingPdSectionHtml(workshop)}</div>`
        : buildReportingPdSectionHtml(workshop)
    );
  } else if (mode === 'attendance_only') {
    parts.push(buildAttendanceSheetSectionHtml(workshop, teachers, departments, forceStartPageBreak));
  } else if (mode === 'impact_only') {
    parts.push(buildImpactFormSectionHtml(workshop, teachers, departments, forceStartPageBreak));
  }
  return parts.join('\n');
}

export function printOfficialWorkshopFullPackage(
  workshop: Workshop,
  teachers: any[] = [],
  departments: any[] = [],
  mode: WorkshopPrintMode = 'full'
): Window | null {
  const titleAr = workshop.titleAr || workshop.nameAr || 'ورشة تدريبية';
  const modeLabel =
    mode === 'report_only'
      ? 'تقرير التطوير المهني'
      : mode === 'attendance_only'
      ? 'كشف الحضور الرسمي'
      : mode === 'impact_only'
      ? 'استمارة قياس أثر التدريب'
      : 'حزمة تقرير الورشة الكاملة (التقرير + كشف الحضور + قياس الأثر)';

  const rawHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(modeLabel)} — ${escapeHtml(titleAr)}</title>
  <style>${getSharedOfficialCss()}</style>
</head>
<body>
  ${buildWorkshopPackageInnerHtml(workshop, teachers, departments, mode, false)}
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;

  return openLetterheadPrintWindow(rawHtml, {
    orientation: 'portrait',
    paperSize: 'A4',
    hideInlineLogos: true,
    sideMm: 8,
  });
}

/**
 * Prints every workshop in a month/selection strictly in the approved 3-part
 * official template format inside the QSTSS Portrait A4 letterhead.
 */
export function printOfficialMonthlyWorkshopsPackage(
  workshops: Workshop[],
  teachers: any[] = [],
  departments: any[] = [],
  monthLabel: string,
  academicYear: string,
  mode: WorkshopPrintMode = 'full'
): Window | null {
  if (!workshops || workshops.length === 0) {
    alert('لا توجد ورش تدريبية مطابقة للطباعة.');
    return null;
  }

  const coverHtml = `
  <section class="owp-section">
    <div class="owp-navy-banner" style="padding:14px;">
      <div class="ar" style="font-size:19px;">ملف تقارير الورش التدريبية الجماعية المعتمد</div>
      <div class="en" style="font-size:13px;">Official Group PD Workshops Package — ${escapeHtml(monthLabel)} — ${escapeHtml(academicYear)}</div>
    </div>
    <table class="owp-tbl" style="margin-top:10px;">
      <thead>
        <tr style="background:#1E2E5C;color:#FFFFFF;">
          <th style="width:6%;background:#1E2E5C;color:#fff;">م</th>
          <th style="width:36%;background:#1E2E5C;color:#fff;">موضوع الورشة</th>
          <th style="width:16%;background:#1E2E5C;color:#fff;">التاريخ</th>
          <th style="width:18%;background:#1E2E5C;color:#fff;">المدرب</th>
          <th style="width:12%;background:#1E2E5C;color:#fff;">الساعات</th>
          <th style="width:12%;background:#1E2E5C;color:#fff;">الحضور</th>
        </tr>
      </thead>
      <tbody>
        ${workshops
          .map((rawW, idx) => {
            const w = enrichWorkshop(rawW as any);
            const attCount = resolveWorkshopAttendees(w, teachers, departments).length;
            return `<tr>
              <td class="owp-att-idx">${idx + 1}</td>
              <td style="font-weight:700;">${escapeHtml(w.titleAr || w.nameAr)}</td>
              <td style="text-align:center;">${escapeHtml(w.date || w.month || '—')}</td>
              <td style="text-align:center;">${escapeHtml(w.facilitatorName || w.trainer || '—')}</td>
              <td style="text-align:center;font-weight:700;">${escapeHtml(w.hours || '—')}</td>
              <td style="text-align:center;font-weight:800;color:#8A1538;">${attCount > 0 ? attCount : '—'}</td>
            </tr>`;
          })
          .join('')}
      </tbody>
    </table>
    <p style="font-size:10px;color:#475569;margin-top:10px;font-weight:700;">
      يتضمن هذا الملف لكل ورشة تدريبية النماذج الرسمية المعتمدة الثلاثة بالترتيب: (1) تقرير حول التطوير المهني — Reporting PD Sessions، (2) كشف توقيع حضور الورش — PD Sessions Attendance، (3) استمارة قياس أثر التدريب للعام الدراسي ${escapeHtml(academicYear)}.
    </p>
  </section>`;

  const sections = workshops
    .map((w) => buildWorkshopPackageInnerHtml(w, teachers, departments, mode, true))
    .join('\n');

  const rawHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>ملف تقارير الورش المعتمدة — ${escapeHtml(monthLabel)} (${escapeHtml(academicYear)})</title>
  <style>${getSharedOfficialCss()}</style>
</head>
<body>
  ${coverHtml}
  ${sections}
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;

  return openLetterheadPrintWindow(rawHtml, {
    orientation: 'portrait',
    paperSize: 'A4',
    hideInlineLogos: true,
    sideMm: 8,
  });
}

/**
 * Exports a 2-sheet Excel workbook strictly matching the official attached template:
 *   - Sheet 1 (visible, RTL): "قياس أثر التدريب" — pre-populated with all real attendees,
 *     live formulas referencing the hidden lookup sheet "مسودة", and clean fillable cells
 *     whenever pre/post evaluations have not been entered yet.
 *   - Sheet 2 (hidden): "مسودة" — exact lookup tables (training types, categories, tools,
 *     5-level rubric text/scores/percentages, need classifications).
 */
export function exportWorkshopImpactExcel(
  workshop: Workshop,
  teachers: any[] = [],
  departments: any[] = []
): void {
  const w = enrichWorkshop(workshop as any);
  const rows = resolveWorkshopImpactRows(w, teachers, departments);
  const yearDisplay = (w.academicYear || '2026-2027').replace('-', ' - ');
  const titleAr = w.titleAr || w.nameAr || 'ورشة تدريبية';
  const trainingType = resolveTrainingType(w);
  const programCategory = resolveImpactCategory(w);
  const targetAudience = w.targetAudience || w.targetGroup || 'المعلمون';
  const tool = resolveImpactTool(w);
  const goalSummary =
    splitBullets(w.objectives).slice(0, 2).join(' • ') || w.summaryAr || '';
  const recLines = splitBullets(w.recommendations).slice(0, 4);

  // Sheet 2: مسودة (hidden lookup sheet matching official template verbatim)
  const draftRows: (string | number | { f: string } | null)[][] = [
    [
      'نوع التدريب',
      'تصنيف البرنامج',
      'أداة القياس المستهدفة',
      'مستوى الأداء القبلي والبعدي',
      'مؤشر مستوى الأداء',
      'النسبة المئوية',
      'تصنيف الاحتياج',
    ],
  ];
  const maxLookup = Math.max(
    IMPACT_TRAINING_TYPES.length,
    IMPACT_PROGRAM_CATEGORIES.length,
    IMPACT_MEASUREMENT_TOOLS.length,
    TRAINING_RUBRIC_LEVELS.length,
    NEED_CLASSIFICATIONS.length
  );
  for (let i = 0; i < maxLookup; i++) {
    const rIdx = i + 2; // Excel row number (1-indexed)
    const rubric = TRAINING_RUBRIC_LEVELS[i];
    draftRows.push([
      IMPACT_TRAINING_TYPES[i] ?? null,
      IMPACT_PROGRAM_CATEGORIES[i] ?? null,
      IMPACT_MEASUREMENT_TOOLS[i] ?? null,
      rubric ? rubric.labelAr : null,
      rubric ? rubric.score : null,
      rubric ? { f: `E${rIdx}/4` } : null,
      NEED_CLASSIFICATIONS[i] ?? null,
    ]);
  }

  const wsDraft = XLSX.utils.aoa_to_sheet(draftRows);
  wsDraft['!cols'] = [
    { wch: 24 },
    { wch: 42 },
    { wch: 26 },
    { wch: 40 },
    { wch: 16 },
    { wch: 14 },
    { wch: 16 },
  ];

  // Sheet 1: قياس أثر التدريب (clean RTL layout with live lookup formulas)
  // Columns A..K:
  // A: م | B: اسم المتدرب | C: المسمى الوظيفي | D: تصنيف الاحتياج
  // E: مستوى الأداء القبلي | F: مستوى الأداء البعدي | G: قياس العائد التدريبي
  // H: مؤشر القبلي | I: نسبة القبلي | J: مؤشر البعدي | K: نسبة البعدي
  const aoa: any[][] = [
    [`استمارة قياس أثر التدريب للعام الدراسي ${yearDisplay}`],
    [],
    ['المدرسة', SCHOOL_OFFICIAL_NAME_AR, 'موضوع البرنامج التدريبي', titleAr, 'نوع التدريب', trainingType],
    ['الهدف من التدريب', goalSummary, '', '', 'تاريخ التنفيذ', w.date || ''],
    ['تصنيف البرنامج', programCategory, 'الفئة المستهدفة', targetAudience, 'أداة القياس المستخدمة', tool],
    [],
    [
      'م',
      'اسم المتدرب',
      'المسمى الوظيفي',
      'تصنيف الاحتياج',
      'مستوى الأداء القبلي',
      'مستوى الأداء البعدي',
      'قياس العائد التدريبي',
      'مؤشر القبلي (0-4)',
      'نسبة القبلي %',
      'مؤشر البعدي (0-4)',
      'نسبة البعدي %',
    ],
  ];

  const totalRows = Math.max(rows.length, 20);
  const dataStartRow = 8; // 1-indexed Excel row number
  for (let i = 0; i < totalRows; i++) {
    const excelRow = dataStartRow + i;
    const rec = rows[i];
    const preFormula = `IF(E${excelRow}=مسودة!$D$2,مسودة!$E$2,IF(E${excelRow}=مسودة!$D$3,مسودة!$E$3,IF(E${excelRow}=مسودة!$D$4,مسودة!$E$4,IF(E${excelRow}=مسودة!$D$5,مسودة!$E$5,IF(E${excelRow}=مسودة!$D$6,مسودة!$E$6,"")))))`;
    const prePctFormula = `IF(H${excelRow}="","",H${excelRow}/4)`;
    const postFormula = `IF(F${excelRow}=مسودة!$D$2,مسودة!$E$2,IF(F${excelRow}=مسودة!$D$3,مسودة!$E$3,IF(F${excelRow}=مسودة!$D$4,مسودة!$E$4,IF(F${excelRow}=مسودة!$D$5,مسودة!$E$5,IF(F${excelRow}=مسودة!$D$6,مسودة!$E$6,"")))))`;
    const postPctFormula = `IF(J${excelRow}="","",J${excelRow}/4)`;
    const roiFormula = `IF(OR(I${excelRow}="",K${excelRow}=""),"",K${excelRow}-I${excelRow})`;

    aoa.push([
      i + 1,
      rec ? rec.name : '',
      rec ? rec.jobTitleDisplay : '',
      rec ? rec.needClassification : '',
      rec && rec.preLabel ? rec.preLabel : '',
      rec && rec.postLabel ? rec.postLabel : '',
      { f: roiFormula },
      { f: preFormula },
      { f: prePctFormula },
      { f: postFormula },
      { f: postPctFormula },
    ]);
  }

  aoa.push([]);
  aoa.push(['التوصيات العامة']);
  for (let idx = 0; idx < 4; idx++) {
    aoa.push([idx + 1, recLines[idx] || '']);
  }
  aoa.push([]);
  aoa.push([
    'اعتماد النائب الأكاديمي/النائب الإداري',
    AVP_OFFICIAL_NAME_AR,
    '',
    'تاريخ اعتماد النائب الأكاديمي/النائب الإداري',
    w.date || '',
  ]);
  aoa.push([
    'اعتماد مدير المدرسة',
    PRINCIPAL_OFFICIAL_NAME_AR,
    '',
    'تاريخ اعتماد مدير المدرسة',
    w.date || '',
  ]);

  const wsMain = XLSX.utils.aoa_to_sheet(aoa);

  // Format percentage columns cleanly
  for (let i = 0; i < totalRows; i++) {
    const r = dataStartRow + i;
    for (const col of ['G', 'I', 'K']) {
      const addr = `${col}${r}`;
      if (wsMain[addr]) {
        wsMain[addr].z = '0%';
      }
    }
  }
  for (let i = 0; i < TRAINING_RUBRIC_LEVELS.length; i++) {
    const addr = `F${i + 2}`;
    if (wsDraft[addr]) wsDraft[addr].z = '0%';
  }

  const lastDataRow = dataStartRow + totalRows - 1;
  const recHeaderRow = lastDataRow + 2;
  const avpRow = recHeaderRow + 6;
  const principalRow = avpRow + 1;

  wsMain['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 3, c: 1 }, e: { r: 3, c: 3 } },
    { s: { r: recHeaderRow - 1, c: 0 }, e: { r: recHeaderRow - 1, c: 6 } },
    { s: { r: recHeaderRow, c: 1 }, e: { r: recHeaderRow, c: 6 } },
    { s: { r: recHeaderRow + 1, c: 1 }, e: { r: recHeaderRow + 1, c: 6 } },
    { s: { r: recHeaderRow + 2, c: 1 }, e: { r: recHeaderRow + 2, c: 6 } },
    { s: { r: recHeaderRow + 3, c: 1 }, e: { r: recHeaderRow + 3, c: 6 } },
    { s: { r: avpRow - 1, c: 1 }, e: { r: avpRow - 1, c: 2 } },
    { s: { r: avpRow - 1, c: 4 }, e: { r: avpRow - 1, c: 6 } },
    { s: { r: principalRow - 1, c: 1 }, e: { r: principalRow - 1, c: 2 } },
    { s: { r: principalRow - 1, c: 4 }, e: { r: principalRow - 1, c: 6 } },
  ];

  wsMain['!cols'] = [
    { wch: 6 },  // م
    { wch: 30 }, // اسم المتدرب
    { wch: 28 }, // المسمى الوظيفي
    { wch: 15 }, // تصنيف الاحتياج
    { wch: 36 }, // مستوى الأداء القبلي
    { wch: 36 }, // مستوى الأداء البعدي
    { wch: 18 }, // قياس العائد التدريبي
    { wch: 14 }, // مؤشر القبلي
    { wch: 14 }, // نسبة القبلي %
    { wch: 14 }, // مؤشر البعدي
    { wch: 14 }, // نسبة البعدي %
  ];
  wsMain['!views'] = [{ RTL: true }];
  wsDraft['!views'] = [{ RTL: true }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsMain, 'قياس أثر التدريب');
  XLSX.utils.book_append_sheet(wb, wsDraft, 'مسودة');
  wb.Workbook = {
    Views: [{ RTL: true }],
    Sheets: [
      { name: 'قياس أثر التدريب', Hidden: 0 },
      { name: 'مسودة', Hidden: 1 },
    ],
  };

  const safeTitle = titleAr.replace(/[/\\?%*:|"<>]/g, '-').slice(0, 60).trim();
  XLSX.writeFile(wb, `أداة_قياس_الأثر_التدريبي_${safeTitle}_${w.academicYear || '2026-2027'}.xlsx`);
}
