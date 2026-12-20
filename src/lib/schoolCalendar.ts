// =============================================================================
// Official Qatar School Academic Calendar & Workday Validation Engine
// التقويم السنوي الرسمي للمدارس في دولة قطر (2026/2027 و 2027/2028)
// مدرسة قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين - أم السنيم
//
// قواعد الفصلين المعتمدة على مستوى النظام:
// - الفصل الدراسي الأول: 1 سبتمبر وحتى 18 ديسمبر
// - الفصل الدراسي الثاني: 1 يناير وحتى 27 يونيو
// - استثناء أيام الجمعة والسبت وكافة الإجازات الرسمية من جميع المدخلات
// =============================================================================

export type SemesterId = 's1' | 's2';

export const SEMESTER_META: Record<
  SemesterId,
  { id: SemesterId; label: string; shortLabel: string; rangeLabel: string; months: string[] }
> = {
  s1: {
    id: 's1',
    label: 'الفصل الدراسي الأول',
    shortLabel: 'الفصل الأول',
    rangeLabel: '1 سبتمبر – 18 ديسمبر',
    months: ['سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  },
  s2: {
    id: 's2',
    label: 'الفصل الدراسي الثاني',
    shortLabel: 'الفصل الثاني',
    rangeLabel: '1 يناير – 27 يونيو',
    months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو'],
  },
};

export type CalendarEventCategory = 'holiday' | 'term_boundary' | 'exam';

export interface SchoolCalendarEntry {
  id: string;
  academicYear: string;
  title: string;
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  category: CalendarEventCategory;
  blocksEntry: boolean; // true for official holidays/breaks
  notes?: string;
}

export const OFFICIAL_SCHOOL_CALENDARS: Record<string, SchoolCalendarEntry[]> = {
  '2026-2027': [
    // Term Boundaries & Key Dates
    { id: '2627-staff-start', academicYear: '2026-2027', title: 'بدء دوام الموظفين للعام الأكاديمي 2026/2027', start: '2026-08-23', end: '2026-08-23', category: 'term_boundary', blocksEntry: false },
    { id: '2627-re-exam', academicYear: '2026-2027', title: 'اختبارات الدور الثاني (1–12) نهاري وتعليم الكبار', start: '2026-08-23', end: '2026-08-27', category: 'exam', blocksEntry: false },
    { id: '2627-students-start', academicYear: '2026-2027', title: 'بدء دوام الطلبة للعام الأكاديمي 2026/2027', start: '2026-08-30', end: '2026-08-30', category: 'term_boundary', blocksEntry: false },
    { id: '2627-s1-system', academicYear: '2026-2027', title: 'نطاق الفصل الدراسي الأول في النظام (1 سبتمبر – 18 ديسمبر)', start: '2026-09-01', end: '2026-12-18', category: 'term_boundary', blocksEntry: false },
    { id: '2627-mid-s1-1011', academicYear: '2026-2027', title: 'اختبارات منتصف الفصل الأول للصفين (10–11)', start: '2026-10-13', end: '2026-10-22', category: 'exam', blocksEntry: false },
    { id: '2627-mid-s1-19', academicYear: '2026-2027', title: 'اختبارات منتصف الفصل الأول للصفوف (1–9)', start: '2026-10-14', end: '2026-10-22', category: 'exam', blocksEntry: false },
    // Holidays (Block Data Entry)
    { id: '2627-hol-mid-s1', academicYear: '2026-2027', title: 'إجازة منتصف الفصل الدراسي الأول', start: '2026-10-25', end: '2026-10-29', category: 'holiday', blocksEntry: true, notes: 'يعود الدوام الأحد 1 نوفمبر 2026' },
    { id: '2627-return-mid-s1', academicYear: '2026-2027', title: 'بدء الدوام بعد إجازة منتصف الفصل الأول', start: '2026-11-01', end: '2026-11-01', category: 'term_boundary', blocksEntry: false },
    { id: '2627-fin-s1-1012', academicYear: '2026-2027', title: 'اختبارات نهاية الفصل الأول للصفوف (10–12)', start: '2026-12-06', end: '2026-12-15', category: 'exam', blocksEntry: false },
    { id: '2627-fin-s1-19', academicYear: '2026-2027', title: 'اختبارات نهاية الفصل الأول للصفوف (1–9)', start: '2026-12-07', end: '2026-12-15', category: 'exam', blocksEntry: false },
    { id: '2627-hol-qnd', academicYear: '2026-2027', title: 'اليوم الوطني لدولة قطر', start: '2026-12-18', end: '2026-12-18', category: 'holiday', blocksEntry: true },
    { id: '2627-hol-midyear', academicYear: '2026-2027', title: 'إجازة منتصف العام الأكاديمي', start: '2026-12-19', end: '2027-01-02', category: 'holiday', blocksEntry: true, notes: 'تبدأ الإجازة الرسمية 20 ديسمبر 2026 وحتى بدء دوام الموظفين 3 يناير 2027' },
    // Term 2
    { id: '2627-s2-system', academicYear: '2026-2027', title: 'نطاق الفصل الدراسي الثاني في النظام (1 يناير – 27 يونيو)', start: '2027-01-01', end: '2027-06-27', category: 'term_boundary', blocksEntry: false },
    { id: '2627-s2-staff-start', academicYear: '2026-2027', title: 'بدء دوام الموظفين للفصل الدراسي الثاني', start: '2027-01-03', end: '2027-01-03', category: 'term_boundary', blocksEntry: false },
    { id: '2627-s2-students-start', academicYear: '2026-2027', title: 'بدء دوام الطلبة للفصل الدراسي الثاني', start: '2027-01-04', end: '2027-01-04', category: 'term_boundary', blocksEntry: false },
    { id: '2627-sup-s1', academicYear: '2026-2027', title: 'ملحق اختبارات نهاية الفصل الأول (1–12)', start: '2027-01-17', end: '2027-01-26', category: 'exam', blocksEntry: false },
    { id: '2627-hol-sport-day', academicYear: '2026-2027', title: 'اليوم الرياضي لدولة قطر (عطلة رسمية)', start: '2027-02-09', end: '2027-02-09', category: 'holiday', blocksEntry: true, notes: 'الثلاثاء الثاني من شهر فبراير' },
    { id: '2627-mid-s2-1011', academicYear: '2026-2027', title: 'اختبارات منتصف الفصل الثاني للصفين (10–11)', start: '2027-03-21', end: '2027-03-30', category: 'exam', blocksEntry: false },
    { id: '2627-mid-s2-19', academicYear: '2026-2027', title: 'اختبارات منتصف الفصل الثاني للصفوف (1–9)', start: '2027-03-22', end: '2027-03-30', category: 'exam', blocksEntry: false },
    { id: '2627-hol-long-wknd', academicYear: '2026-2027', title: 'إجازة نهاية أسبوع مطولة', start: '2027-03-31', end: '2027-04-01', category: 'holiday', blocksEntry: true, notes: 'يعود الدوام الأحد 4 أبريل 2027' },
    { id: '2627-return-long-wknd', academicYear: '2026-2027', title: 'بدء الدوام بعد إجازة نهاية الأسبوع المطولة', start: '2027-04-04', end: '2027-04-04', category: 'term_boundary', blocksEntry: false },
    { id: '2627-fin-s2-12', academicYear: '2026-2027', title: 'اختبارات نهاية الفصل الثاني للصف (12)', start: '2027-06-01', end: '2027-06-17', category: 'exam', blocksEntry: false },
    { id: '2627-fin-s2-1011', academicYear: '2026-2027', title: 'اختبارات نهاية الفصل الثاني للصفين (10–11)', start: '2027-06-03', end: '2027-06-15', category: 'exam', blocksEntry: false },
    { id: '2627-fin-s2-19', academicYear: '2026-2027', title: 'اختبارات نهاية الفصل الثاني للصفوف (1–9)', start: '2027-06-03', end: '2027-06-14', category: 'exam', blocksEntry: false },
    { id: '2627-hol-summer', academicYear: '2026-2027', title: 'إجازة الموظفين في المدارس (الإجازة الصيفية)', start: '2027-06-27', end: '2027-08-19', category: 'holiday', blocksEntry: true, notes: 'يعود دوام الموظفين 22 أغسطس 2027' },
  ],
  '2027-2028': [
    { id: '2728-staff-start', academicYear: '2027-2028', title: 'بدء دوام الموظفين للعام الأكاديمي 2027/2028', start: '2027-08-22', end: '2027-08-22', category: 'term_boundary', blocksEntry: false },
    { id: '2728-re-exam', academicYear: '2027-2028', title: 'اختبارات الدور الثاني (1–12) نهاري وتعليم الكبار', start: '2027-08-22', end: '2027-08-26', category: 'exam', blocksEntry: false },
    { id: '2728-students-start', academicYear: '2027-2028', title: 'بدء دوام الطلبة للعام الأكاديمي 2027/2028', start: '2027-08-29', end: '2027-08-29', category: 'term_boundary', blocksEntry: false },
    { id: '2728-s1-system', academicYear: '2027-2028', title: 'نطاق الفصل الدراسي الأول في النظام (1 سبتمبر – 18 ديسمبر)', start: '2027-09-01', end: '2027-12-18', category: 'term_boundary', blocksEntry: false },
    { id: '2728-mid-s1-1011', academicYear: '2027-2028', title: 'اختبارات منتصف الفصل الأول للصفين (10–11)', start: '2027-10-12', end: '2027-10-21', category: 'exam', blocksEntry: false },
    { id: '2728-mid-s1-19', academicYear: '2027-2028', title: 'اختبارات منتصف الفصل الأول للصفوف (1–9)', start: '2027-10-13', end: '2027-10-21', category: 'exam', blocksEntry: false },
    // Holidays
    { id: '2728-hol-mid-s1', academicYear: '2027-2028', title: 'إجازة منتصف الفصل الدراسي الأول', start: '2027-10-24', end: '2027-10-28', category: 'holiday', blocksEntry: true, notes: 'يعود الدوام الأحد 31 أكتوبر 2027' },
    { id: '2728-return-mid-s1', academicYear: '2027-2028', title: 'بدء الدوام بعد إجازة منتصف الفصل الأول', start: '2027-10-31', end: '2027-10-31', category: 'term_boundary', blocksEntry: false },
    { id: '2728-fin-s1-1012', academicYear: '2027-2028', title: 'اختبارات نهاية الفصل الأول للصفوف (10–12)', start: '2027-12-05', end: '2027-12-14', category: 'exam', blocksEntry: false },
    { id: '2728-fin-s1-19', academicYear: '2027-2028', title: 'اختبارات نهاية الفصل الأول للصفوف (1–9)', start: '2027-12-06', end: '2027-12-14', category: 'exam', blocksEntry: false },
    { id: '2728-hol-qnd', academicYear: '2027-2028', title: 'اليوم الوطني لدولة قطر', start: '2027-12-18', end: '2027-12-18', category: 'holiday', blocksEntry: true },
    { id: '2728-hol-midyear', academicYear: '2027-2028', title: 'إجازة منتصف العام الأكاديمي', start: '2027-12-19', end: '2028-01-01', category: 'holiday', blocksEntry: true, notes: 'يعود دوام الموظفين الأحد 2 يناير 2028' },
    // Term 2
    { id: '2728-s2-system', academicYear: '2027-2028', title: 'نطاق الفصل الدراسي الثاني في النظام (1 يناير – 27 يونيو)', start: '2028-01-01', end: '2028-06-27', category: 'term_boundary', blocksEntry: false },
    { id: '2728-s2-staff-start', academicYear: '2027-2028', title: 'بدء دوام الموظفين للفصل الدراسي الثاني', start: '2028-01-02', end: '2028-01-02', category: 'term_boundary', blocksEntry: false },
    { id: '2728-s2-students-start', academicYear: '2027-2028', title: 'بدء دوام الطلبة للفصل الدراسي الثاني', start: '2028-01-03', end: '2028-01-03', category: 'term_boundary', blocksEntry: false },
    { id: '2728-sup-s1', academicYear: '2027-2028', title: 'ملحق اختبارات نهاية الفصل الأول (1–12)', start: '2028-01-16', end: '2028-01-25', category: 'exam', blocksEntry: false },
    { id: '2728-hol-sport-day', academicYear: '2027-2028', title: 'اليوم الرياضي لدولة قطر (عطلة رسمية)', start: '2028-02-08', end: '2028-02-08', category: 'holiday', blocksEntry: true, notes: 'الثلاثاء الثاني من شهر فبراير' },
    { id: '2728-hol-ramadan', academicYear: '2027-2028', title: 'إجازة (رمضان)', start: '2028-02-22', end: '2028-02-23', category: 'holiday', blocksEntry: true },
    { id: '2728-mid-s2-1011', academicYear: '2027-2028', title: 'اختبارات منتصف الفصل الثاني للصفين (10–11)', start: '2028-03-19', end: '2028-03-28', category: 'exam', blocksEntry: false },
    { id: '2728-mid-s2-19', academicYear: '2027-2028', title: 'اختبارات منتصف الفصل الثاني للصفوف (1–9)', start: '2028-03-20', end: '2028-03-28', category: 'exam', blocksEntry: false },
    { id: '2728-hol-long-wknd', academicYear: '2027-2028', title: 'إجازة نهاية أسبوع مطولة', start: '2028-03-29', end: '2028-03-30', category: 'holiday', blocksEntry: true, notes: 'يعود الدوام الأحد 2 أبريل 2028' },
    { id: '2728-return-long-wknd', academicYear: '2027-2028', title: 'بدء الدوام بعد إجازة نهاية الأسبوع المطولة', start: '2028-04-02', end: '2028-04-02', category: 'term_boundary', blocksEntry: false },
    { id: '2728-fin-s2-12', academicYear: '2027-2028', title: 'اختبارات نهاية الفصل الثاني للصف (12)', start: '2028-05-30', end: '2028-06-15', category: 'exam', blocksEntry: false },
    { id: '2728-fin-s2-1011', academicYear: '2027-2028', title: 'اختبارات نهاية الفصل الثاني للصفين (10–11)', start: '2028-06-01', end: '2028-06-13', category: 'exam', blocksEntry: false },
    { id: '2728-fin-s2-19', academicYear: '2027-2028', title: 'اختبارات نهاية الفصل الثاني للصفوف (1–9)', start: '2028-06-01', end: '2028-06-12', category: 'exam', blocksEntry: false },
    { id: '2728-hol-summer', academicYear: '2027-2028', title: 'إجازة الموظفين في المدارس (الإجازة الصيفية)', start: '2028-06-25', end: '2028-08-17', category: 'holiday', blocksEntry: true, notes: 'يعود دوام الموظفين 20 أغسطس 2028' },
  ],
};

export const ALL_BLOCKED_HOLIDAYS: SchoolCalendarEntry[] = Object.values(OFFICIAL_SCHOOL_CALENDARS)
  .flat()
  .filter((e) => e.blocksEntry);

export const ALL_EXAM_WINDOWS: SchoolCalendarEntry[] = Object.values(OFFICIAL_SCHOOL_CALENDARS)
  .flat()
  .filter((e) => e.category === 'exam');

export function normalizeDateStr(dateStr?: string): string | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  return null;
}

export function getDayOfWeekUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 Sun .. 5 Fri .. 6 Sat
}

export const ARABIC_WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export interface WorkdayValidationResult {
  valid: boolean;
  isoDate: string;
  weekdayAr: string;
  reason?: string;
  holidayTitle?: string;
  examNote?: string;
  suggestedNextDate?: string;
}

export function findHolidayForDate(isoDate: string): SchoolCalendarEntry | null {
  for (const hol of ALL_BLOCKED_HOLIDAYS) {
    if (isoDate >= hol.start && isoDate <= hol.end) {
      return hol;
    }
  }
  return null;
}

export function findExamForDate(isoDate: string): SchoolCalendarEntry | null {
  for (const ex of ALL_EXAM_WINDOWS) {
    if (isoDate >= ex.start && isoDate <= ex.end) {
      return ex;
    }
  }
  return null;
}

export function getNextWorkday(dateStr: string): string {
  const iso = normalizeDateStr(dateStr);
  if (!iso) return dateStr;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  for (let i = 0; i < 120; i++) {
    dt.setUTCDate(dt.getUTCDate() + 1);
    const nextIso = dt.toISOString().slice(0, 10);
    const dow = dt.getUTCDay();
    if (dow !== 5 && dow !== 6 && !findHolidayForDate(nextIso)) {
      return nextIso;
    }
  }
  return iso;
}

/**
 * Validates that a chosen date is NOT Friday, NOT Saturday, and NOT an official
 * holiday/break in the Qatar Ministry of Education school calendars (2026/2027 & 2027/2028).
 */
export function validateSchoolWorkday(dateStr?: string): WorkdayValidationResult {
  const iso = normalizeDateStr(dateStr);
  if (!iso) {
    return { valid: true, isoDate: '', weekdayAr: '' };
  }
  const dow = getDayOfWeekUtc(iso);
  const weekdayAr = ARABIC_WEEKDAYS[dow] || '';

  if (dow === 5 || dow === 6) {
    const next = getNextWorkday(iso);
    return {
      valid: false,
      isoDate: iso,
      weekdayAr,
      reason: `لا يمكن تسجيل مدخلات في عطلة نهاية الأسبوع (يوم ${weekdayAr} ${iso}). يرجى اختيار يوم عمل رسمي (الأحد – الخميس).`,
      suggestedNextDate: next,
    };
  }

  const holiday = findHolidayForDate(iso);
  if (holiday) {
    const next = getNextWorkday(iso);
    return {
      valid: false,
      isoDate: iso,
      weekdayAr,
      holidayTitle: holiday.title,
      reason: `هذا التاريخ (${iso}) يقع ضمن عطلة رسمية: «${holiday.title}». يُستثنى من جميع المدخلات والورش والفعاليات.`,
      suggestedNextDate: next,
    };
  }

  const exam = findExamForDate(iso);
  return {
    valid: true,
    isoDate: iso,
    weekdayAr,
    examNote: exam ? `تنبيه تقويمي: يوافق فترة «${exam.title}».` : undefined,
  };
}

/**
 * Alerts the user and returns false if the provided date falls on Friday,
 * Saturday, or an official school holiday. Intended as a hard guard in save handlers.
 */
export function guardSchoolWorkdayOrAlert(dateStr?: string, fieldLabel = 'التاريخ'): boolean {
  const res = validateSchoolWorkday(dateStr);
  if (!res.valid) {
    alert(
      `⚠️ ${fieldLabel} غير مسموح به حسب التقويم المدرسي الرسمي:\n\n${res.reason}\n\nأقرب يوم دوام رسمي مقترح: ${res.suggestedNextDate || ''}`
    );
    return false;
  }
  return true;
}

export function getSemesterIdForDate(dateStr?: string): SemesterId {
  const iso = normalizeDateStr(dateStr);
  if (!iso) return 's1';
  const month = Number(iso.slice(5, 7));
  if (month >= 1 && month <= 6) return 's2';
  return 's1';
}

export function getSemesterLabelFromId(sem: SemesterId): string {
  return SEMESTER_META[sem].label;
}

export function getTermBoundsForYear(academicYear: string): {
  s1Start: string;
  s1End: string;
  s2Start: string;
  s2End: string;
} {
  const parts = academicYear.split('-').map(Number);
  const y1 = parts[0] || 2026;
  const y2 = parts[1] || y1 + 1;
  return {
    s1Start: `${y1}-09-01`,
    s1End: `${y1}-12-18`,
    s2Start: `${y2}-01-01`,
    s2End: `${y2}-06-27`,
  };
}
