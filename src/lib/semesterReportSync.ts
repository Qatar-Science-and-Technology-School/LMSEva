// =============================================================================
// محرك المزامنة التلقائية والمباشرة للتقرير الفصلي مع كافة صفحات النظام
// Live Synchronization Engine: Links all LMS System entries to SemesterReportData
// =============================================================================

import {
  db,
  isExcludedTeacher,
  type Teacher,
  type Evaluation,
  type ModelLessonEvaluation,
  type ModelLessonScheduleItem,
  type Achievement,
  type ElearningSms,
} from './data';
import { STUDENTS_DATA } from './studentsData';
import {
  loadSelfDevelopmentRecords,
  type SelfDevelopmentRecord,
} from './selfDevelopmentData';
import {
  loadEventsMeetings,
  type EventMeetingItem,
} from './eventsMeetingsData';
import {
  loadDistanceLearningRecords,
  loadTeacherDistanceLessons,
  fetchTeacherDistanceLessonsFromCloud,
  type DistanceLearningRecord,
  type TeacherDistanceLesson,
} from './distanceLearningData';
import {
  COLLECTIONS,
  getCollection,
  isAuthorizedToSave,
} from './firestoreDb';
import {
  SEMESTER_CONFIG,
  DEFAULT_SEMESTER_1_2026_2027_REPORT,
  loadSemesterReport,
  saveSemesterReport,
  sumMonthlyRow,
  type SemesterKey,
  type SemesterReportData,
  type ReportWorkshopRow,
  type SelfDevTopicItem,
  type SemesterSyncSourceCounts,
} from './semesterReportData';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers: Arabic/English Normalization, Dates, Months & Academic Year Matching
// ─────────────────────────────────────────────────────────────────────────────

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function toWesternDigits(str?: string): string {
  if (!str) return '';
  return String(str).replace(/[٠-٩]/g, d => String(ARABIC_DIGITS.indexOf(d)));
}

export function normalizeTextForMatch(text?: string): string {
  if (!text) return '';
  return toWesternDigits(text)
    .toLowerCase()
    .replace(/^(ورشة\s*عمل|ورشة|دورة|برنامج|محاضرة|لقاء|ندوة|workshop|training|course)\s*[:\-–—]?\s*/i, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function titlesLookSimilar(a?: string, b?: string): boolean {
  const na = normalizeTextForMatch(a);
  const nb = normalizeTextForMatch(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const shorter = na.length <= nb.length ? na : nb;
  const longer = na.length <= nb.length ? nb : na;
  if (shorter.length >= 8 && longer.includes(shorter)) return true;

  const wordsA = na.split(' ').filter(w => w.length >= 3);
  const wordsB = new Set(nb.split(' ').filter(w => w.length >= 3));
  if (wordsA.length >= 2 && wordsB.size >= 2) {
    const overlap = wordsA.filter(w => wordsB.has(w)).length;
    const ratio = overlap / Math.min(wordsA.length, wordsB.size);
    if (ratio >= 0.7) return true;
  }
  return false;
}

const MONTH_NUMBER_TO_KEY: Record<number, string> = {
  1: 'january',
  2: 'february',
  3: 'march',
  4: 'april',
  5: 'may',
  6: 'june',
  9: 'september',
  10: 'october',
  11: 'november',
  12: 'december',
};

const MONTH_TEXT_PATTERNS: { key: string; patterns: string[] }[] = [
  { key: 'september', patterns: ['سبتمبر', 'أيلول', 'ايلول', 'september', 'sept', 'sep'] },
  { key: 'october', patterns: ['أكتوبر', 'اكتوبر', 'تشرين الأول', 'تشرين الاول', 'october', 'oct'] },
  { key: 'november', patterns: ['نوفمبر', 'تشرين الثاني', 'november', 'nov'] },
  { key: 'december', patterns: ['ديسمبر', 'كانون الأول', 'كانون الاول', 'december', 'dec'] },
  { key: 'january', patterns: ['يناير', 'كانون الثاني', 'january', 'jan'] },
  { key: 'february', patterns: ['فبراير', 'شباط', 'february', 'feb'] },
  { key: 'march', patterns: ['مارس', 'آذار', 'اذار', 'march', 'mar'] },
  { key: 'april', patterns: ['أبريل', 'ابريل', 'نيسان', 'april', 'apr'] },
  { key: 'may', patterns: ['مايو', 'أيار', 'ايار', 'may'] },
  { key: 'june', patterns: ['يونيو', 'حزيران', 'june', 'jun'] },
];

export function parseDateParts(dateStr?: string): { year?: number; month?: number; day?: number } {
  if (!dateStr) return {};
  const clean = toWesternDigits(String(dateStr)).trim();

  // YYYY-MM-DD or YYYY/MM/DD
  let m = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) {
    return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  }

  // DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY
  m = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) {
    return { day: Number(m[1]), month: Number(m[2]), year: Number(m[3]) };
  }

  // ISO timestamp fallback
  const dt = new Date(clean);
  if (!Number.isNaN(dt.getTime())) {
    return { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate() };
  }

  return {};
}

export function extractMonthKey(monthStr?: string, dateStr?: string): string | null {
  if (monthStr) {
    const low = toWesternDigits(String(monthStr)).toLowerCase().trim();
    for (const item of MONTH_TEXT_PATTERNS) {
      if (item.patterns.some(p => low.includes(p))) {
        return item.key;
      }
    }
  }
  const parts = parseDateParts(dateStr);
  if (parts.month && MONTH_NUMBER_TO_KEY[parts.month]) {
    return MONTH_NUMBER_TO_KEY[parts.month];
  }
  return null;
}

export function formatShortDisplayDate(dateStr?: string): string {
  if (!dateStr) return '-';
  const parts = parseDateParts(dateStr);
  if (parts.day && parts.month && parts.year) {
    return `${parts.day}/${parts.month}/${parts.year}`;
  }
  return toWesternDigits(dateStr);
}

export function matchesAcademicYear(
  itemYear?: string,
  dateStr?: string,
  targetYear: string = '2026-2027'
): boolean {
  const normTarget = toWesternDigits(targetYear).replace(/\s+/g, '');
  if (itemYear) {
    const normItem = toWesternDigits(itemYear).replace(/\s+/g, '');
    if (normItem === normTarget) return true;
    // Also support reverse or partial like 2026/2027
    if (normItem.replace('/', '-') === normTarget) return true;
    return false;
  }

  // Infer from date if academicYear is absent
  const [startYearStr, endYearStr] = normTarget.split('-');
  const startYear = Number(startYearStr);
  const endYear = Number(endYearStr);
  const parts = parseDateParts(dateStr);
  if (parts.year && parts.month && startYear && endYear) {
    if (parts.month >= 8 && parts.year === startYear) return true;
    if (parts.month <= 7 && parts.year === endYear) return true;
  }
  return false;
}

function getSemesterMonthKeys(semesterKey: SemesterKey): Set<string> {
  return new Set(SEMESTER_CONFIG[semesterKey].months.map(m => m.key));
}

function parseHoursNumber(rawHours?: string | number, durationHours?: number): number {
  if (typeof durationHours === 'number' && !Number.isNaN(durationHours) && durationHours > 0) {
    return Math.round(durationHours * 10) / 10;
  }
  if (typeof rawHours === 'number' && !Number.isNaN(rawHours) && rawHours > 0) {
    return Math.round(rawHours * 10) / 10;
  }
  if (typeof rawHours === 'string') {
    const clean = toWesternDigits(rawHours);
    const match = clean.match(/(\d+(?:\.\d+)?)/);
    if (match) {
      const val = parseFloat(match[1]);
      if (!Number.isNaN(val) && val > 0) return Math.round(val * 10) / 10;
    }
  }
  return 1;
}

type WorkshopAudienceBucket = 'teachers' | 'admin' | 'students' | 'parents' | 'newTeachers';

function classifyWorkshopAudience(w: any): WorkshopAudienceBucket {
  const audience = normalizeTextForMatch(`${w.targetAudience || ''} ${w.targetGroup || ''}`);
  const title = normalizeTextForMatch(`${w.titleAr || ''} ${w.titleEn || ''}`);
  const combined = `${audience} ${title}`;

  const mentionsTeachers = /معلم|teacher|الهيئه التدريس|منسق/.test(audience);
  const mentionsNewTeachers = /مستجد|جدد|جديد|new teacher/.test(audience) && mentionsTeachers;
  const mentionsParents = /ولي|اولياء|الاسره|اسره|parent|guardian/.test(audience);
  const mentionsStudents = /طالب|طلاب|طلبه|الصف|student|grade/.test(audience);
  const mentionsAdmin = /اداري|اداريه|موظف|admin|staff/.test(audience);

  if (mentionsNewTeachers) return 'newTeachers';
  if (mentionsParents && !mentionsTeachers && !mentionsStudents) return 'parents';
  if (mentionsStudents && !mentionsTeachers && !mentionsAdmin) return 'students';
  if (mentionsAdmin && !mentionsTeachers) return 'admin';
  if (mentionsTeachers) return 'teachers';

  // Fallback to title keywords if targetAudience was blank/generic
  if (/اولياء الامور|ولي امر|parents/.test(combined)) return 'parents';
  if (/للطلاب|للطلبة|طلاب|students/.test(combined)) return 'students';
  if (/للاداريين|العمل الاداري|الاطار الاداري|المهام الاداريه|administrators/.test(combined)) return 'admin';
  if (/المعلمين الجدد|المعلمون الجدد|المعلمين المستجدين/.test(combined)) return 'newTeachers';

  return 'teachers';
}

function classifyWorkshopCategory(w: any, bucket: WorkshopAudienceBucket): string {
  const cat = normalizeTextForMatch(`${w.category || ''} ${w.trainingMode || ''}`);
  if (bucket === 'students' || bucket === 'parents') return 'إثرائية';
  if (/تخصص|تقن|ذكاء|classpoint|edpuzzle|miee|vr|روبوت|برمج|اداري/.test(`${cat} ${normalizeTextForMatch(w.titleAr || w.titleEn)}`)) {
    return 'تخصصية';
  }
  if (/اثرائ/.test(cat)) return 'إثرائية';
  return 'عامة';
}

// Baseline seed cutoff for official S1 2026-2027 PDF report:
// Pre-seeded historical records created before the official 13-page report was uploaded (Dec 20, 2026)
// are already summarized in the official report. Any NEW entry added after that (or ANY entry in S2 / other years)
// is automatically synced into the report in real time!
const S1_2627_BASELINE_CUTOFF_MS = Date.parse('2026-12-20T19:00:00Z');

function isPreSeededS1Record(record: any, idPrefixes: string[]): boolean {
  const id = String(record?.id || '');
  const updatedMs = record?.updatedAt ? Date.parse(record.updatedAt) : NaN;
  const createdMs = record?.createdAt ? Date.parse(record.createdAt) : NaN;

  // If created or explicitly updated after the cutoff, treat as fresh live user input!
  if (!Number.isNaN(createdMs) && createdMs >= S1_2627_BASELINE_CUTOFF_MS) return false;
  if (!Number.isNaN(updatedMs) && updatedMs >= S1_2627_BASELINE_CUTOFF_MS) return false;

  if (idPrefixes.some(p => id.startsWith(p))) return true;
  if (!Number.isNaN(createdMs) && createdMs < S1_2627_BASELINE_CUTOFF_MS) return true;
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Live Synchronization Engine
// ─────────────────────────────────────────────────────────────────────────────

export interface SemesterSyncResult {
  report: SemesterReportData;
  hasChanges: boolean;
  addedCount: number;
  updatedCount: number;
  sourceCounts: SemesterSyncSourceCounts;
}

export async function syncSemesterReportWithSystem(
  baseReport: SemesterReportData,
  academicYear: string,
  semesterKey: SemesterKey,
  options?: { includeHistoricalS1Seeds?: boolean }
): Promise<SemesterSyncResult> {
  const isOfficialS1Baseline = academicYear === '2026-2027' && semesterKey === 's1';
  const includeHistorical = options?.includeHistoricalS1Seeds === true || !isOfficialS1Baseline;
  const semMonths = SEMESTER_CONFIG[semesterKey].months;
  const allowedMonthKeys = getSemesterMonthKeys(semesterKey);

  // Clone base report so we never mutate React state directly
  const next: SemesterReportData = structuredClone(baseReport);
  const excludedSet = new Set<string>(next.excludedSourceKeys || []);
  const prevTextRefs = { ...(next.syncedTextRefs || {}) };
  const nextTextRefs: Record<string, { bucket: 'teacherInitiatives' | 'studentInitiatives' | 'extraTasks'; text: string }> = {};

  let addedCount = 0;
  let updatedCount = 0;

  // 1. Fetch ALL live data sources in parallel (resilient with safe fallbacks)
  const [
    teachersRaw,
    workshopsRaw,
    individualPdRaw,
    meeeRaw,
    modelLessonsRaw,
    modelSchedulesRaw,
    evaluationsRaw,
    achievementsRaw,
    smsRaw,
    cloudSelfDev,
    cloudEvents,
    cloudTeacherDl,
  ] = await Promise.all([
    db.getTeachers().catch(() => [] as Teacher[]),
    db.getWorkshops().catch(() => [] as any[]),
    db.getIndividualPDRecords().catch(() => [] as any[]),
    db.getMeeeRecords().catch(() => [] as any[]),
    db.getModelLessonEvaluations().catch(() => [] as ModelLessonEvaluation[]),
    db.getModelLessonSchedules().catch(() => [] as ModelLessonScheduleItem[]),
    db.getEvaluations().catch(() => [] as Evaluation[]),
    db.getAchievements().catch(() => [] as Achievement[]),
    db.getElearningSms().catch(() => [] as ElearningSms[]),
    getCollection<SelfDevelopmentRecord>(COLLECTIONS.selfDevelopment).catch(() => [] as SelfDevelopmentRecord[]),
    getCollection<EventMeetingItem>(COLLECTIONS.eventsMeetings).catch(() => [] as EventMeetingItem[]),
    fetchTeacherDistanceLessonsFromCloud(academicYear).catch(() => loadTeacherDistanceLessons(academicYear)),
  ]);

  const localSelfDev = loadSelfDevelopmentRecords(academicYear);
  const selfDevMap = new Map<string, SelfDevelopmentRecord>();
  [...localSelfDev, ...cloudSelfDev].forEach(r => {
    if (r?.id) selfDevMap.set(r.id, r);
  });
  const allSelfDev = Array.from(selfDevMap.values());

  const localEvents = loadEventsMeetings();
  const eventsMap = new Map<string, EventMeetingItem>();
  [...localEvents, ...cloudEvents].forEach(e => {
    if (e?.id) eventsMap.set(e.id, e);
  });
  const allEvents = Array.from(eventsMap.values());

  const distanceRecords: DistanceLearningRecord[] = loadDistanceLearningRecords(academicYear);
  const teacherDistanceLessons: TeacherDistanceLesson[] = cloudTeacherDl || [];

  // 2. Active Teachers (Q16) & Students (Q9)
  const activeTeachers = teachersRaw.filter(
    t =>
      !isExcludedTeacher(t) &&
      t.status === 'active' &&
      !(t.excludedYears && t.excludedYears.includes(academicYear))
  );
  const activeTeachersCount = activeTeachers.length || next.staffDev.totalTeachers || 65;
  const studentsCount = STUDENTS_DATA.length || next.basicInfo.totalStudents || 281;

  if (!isOfficialS1Baseline) {
    if (activeTeachers.length > 0 && next.staffDev.totalTeachers !== activeTeachers.length) {
      next.staffDev.totalTeachers = activeTeachers.length;
    }
    if (studentsCount > 0 && (!next.basicInfo.totalStudents || next.basicInfo.totalStudents === 281)) {
      next.basicInfo.totalStudents = studentsCount;
    }
  }

  // 3. Filter each collection by Academic Year + Active Semester Months
  const semWorkshops = workshopsRaw.filter((w: any) => {
    if (!matchesAcademicYear(w.academicYear, w.date, academicYear)) return false;
    const mk = extractMonthKey(w.month, w.date);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const semIndividualPd = individualPdRaw.filter((r: any) => {
    if (isExcludedTeacher(r)) return false;
    if (!matchesAcademicYear(r.academicYear, r.trainingDate, academicYear)) return false;
    const mk = extractMonthKey(r.month, r.trainingDate);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const semSelfDev = allSelfDev.filter(r => {
    if (!matchesAcademicYear(r.academicYear, r.issueDate, academicYear)) return false;
    const mk = extractMonthKey(undefined, r.issueDate);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const semModelLessons = modelLessonsRaw.filter(l => {
    if (!matchesAcademicYear(l.academicYear, l.date, academicYear)) return false;
    const mk = extractMonthKey(l.month, l.date);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const semExecutedSchedules = modelSchedulesRaw.filter(s => {
    if (s.status !== 'تم التنفيذ') return false;
    if (!matchesAcademicYear(s.academicYear, s.date, academicYear)) return false;
    const mk = extractMonthKey(undefined, s.date);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const semEvaluations = evaluationsRaw.filter(e => {
    if (!matchesAcademicYear(e.academicYear, e.evaluationDate, academicYear)) return false;
    const mk = extractMonthKey(e.month, e.evaluationDate);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const yearMeeeCertified = meeeRaw.filter(
    (m: any) =>
      !isExcludedTeacher(m) &&
      matchesAcademicYear(m.academicYear, m.certifiedDate || m.date, academicYear) &&
      (m.status === 'معتمد' || m.status === 'حاصل على الشهادة' || m.certified === true || Boolean(m.certificateUrl) || /حاصل|معتمد|certified/i.test(String(m.status || '')))
  );

  const semAchievements = achievementsRaw.filter(a => {
    if (!matchesAcademicYear(a.academicYear, a.achievementDate, academicYear)) return false;
    if (a.achievementDate) {
      const mk = extractMonthKey(undefined, a.achievementDate);
      if (mk !== null) return allowedMonthKeys.has(mk);
    }
    // Achievements without explicit month belong to current year (avoid duplicating S1 baseline unless fresh)
    return includeHistorical || !isPreSeededS1Record(a, ['ach-']);
  });

  const semEvents = allEvents.filter(e => {
    if (!matchesAcademicYear(e.academicYear, e.date, academicYear)) return false;
    const mk = extractMonthKey(undefined, e.date);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const semDistanceRecords = distanceRecords.filter(d => {
    if (!matchesAcademicYear(d.academicYear, d.fromDate, academicYear)) return false;
    const mk = extractMonthKey(undefined, d.fromDate);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const semTeacherDlLessons = teacherDistanceLessons.filter(l => {
    if (!matchesAcademicYear(l.academicYear, l.date, academicYear)) return false;
    const mk = extractMonthKey(undefined, l.date);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  const semSms = smsRaw.filter(s => {
    if (!matchesAcademicYear(s.academicYear, s.sentDate, academicYear)) return false;
    const mk = extractMonthKey(undefined, s.sentDate);
    return mk !== null && allowedMonthKeys.has(mk);
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Sync Section 1 — Q12: Self-Development Topics (التطوير الذاتي)
  // ───────────────────────────────────────────────────────────────────────────
  const eligibleSelfDev = includeHistorical
    ? semSelfDev
    : semSelfDev.filter(r => !isPreSeededS1Record(r, ['sd-2627-', 'sd-']));

  const activeSelfDevKeys = new Set<string>();
  const existingManualSelfDev = next.basicInfo.selfDevTopics.filter(t => !t.isAutoSynced);
  const existingSyncedSelfDevMap = new Map<string, SelfDevTopicItem>();
  next.basicInfo.selfDevTopics
    .filter(t => t.isAutoSynced && t.sourceKey)
    .forEach(t => existingSyncedSelfDevMap.set(t.sourceKey!, t));

  const syncedSelfDevList: SelfDevTopicItem[] = [];
  for (const r of eligibleSelfDev) {
    const sourceKey = `sd:${r.id}`;
    if (excludedSet.has(sourceKey)) continue;
    const topicTitle = r.titleEn && r.title && r.title !== r.titleEn
      ? `${r.title} (${r.titleEn})`
      : (r.title || r.titleEn || 'دورة تطوير ذاتي');

    // Avoid duplicating any manual/official S1 row
    if (existingManualSelfDev.some(m => titlesLookSimilar(m.topic, r.title) || titlesLookSimilar(m.topic, r.titleEn))) {
      continue;
    }

    activeSelfDevKeys.add(sourceKey);
    const prev = existingSyncedSelfDevMap.get(sourceKey);
    const itemHours = Number(r.hours) || 1;
    if (!prev) {
      addedCount++;
    } else if (prev.topic !== topicTitle || prev.hours !== itemHours) {
      updatedCount++;
    }
    syncedSelfDevList.push({
      id: prev?.id || `sync-sd-${r.id}`,
      order: 0,
      hours: itemHours,
      topic: topicTitle,
      sourceKey,
      isAutoSynced: true,
    });
  }
  next.basicInfo.selfDevTopics = [...existingManualSelfDev, ...syncedSelfDevList].map((item, idx) => ({
    ...item,
    order: idx + 1,
  }));

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Sync Workshops into Q15 (New Teachers), Q19/Q21 (Teachers),
  //    Q20/Q22 (Admins), Q27/Q28 (Students), Q31/Q32 (Parents)
  // ───────────────────────────────────────────────────────────────────────────
  const eligibleWorkshops = includeHistorical
    ? semWorkshops
    : semWorkshops.filter((w: any) => !isPreSeededS1Record(w, ['PD-2627-', 'PD-2526-', 'PD-2425-', 'PD-2324-']));

  const bucketedWorkshops: Record<WorkshopAudienceBucket, any[]> = {
    teachers: [],
    admin: [],
    students: [],
    parents: [],
    newTeachers: [],
  };

  for (const w of eligibleWorkshops) {
    const bucket = classifyWorkshopAudience(w);
    bucketedWorkshops[bucket].push(w);
  }

  // Also count ALL semester workshops by bucket for live stats display
  const allSemBucketCounts: Record<WorkshopAudienceBucket, number> = {
    teachers: 0,
    admin: 0,
    students: 0,
    parents: 0,
    newTeachers: 0,
  };
  semWorkshops.forEach((w: any) => {
    allSemBucketCounts[classifyWorkshopAudience(w)]++;
  });

  function mergeWorkshopTable(
    existingRows: ReportWorkshopRow[],
    sourceWorkshops: any[],
    bucket: WorkshopAudienceBucket,
    defaultAttendees: number
  ): ReportWorkshopRow[] {
    const manualRows = existingRows.filter(r => !r.isAutoSynced);
    const prevSyncedMap = new Map<string, ReportWorkshopRow>();
    existingRows
      .filter(r => r.isAutoSynced && r.sourceKey)
      .forEach(r => prevSyncedMap.set(r.sourceKey!, r));

    const newSyncedRows: ReportWorkshopRow[] = [];
    for (const w of sourceWorkshops) {
      const sourceKey = `ws:${bucket}:${w.id}`;
      if (excludedSet.has(sourceKey)) continue;

      const title = String(w.titleAr || w.titleEn || w.nameAr || 'ورشة تدريبية').trim();
      const titleAlt = String(w.titleEn || w.titleAr || '').trim();

      // Avoid duplicating an existing manual/PDF workshop
      if (
        manualRows.some(
          m => titlesLookSimilar(m.name, title) || (titleAlt && titlesLookSimilar(m.name, titleAlt))
        )
      ) {
        continue;
      }

      const hours = parseHoursNumber(w.hours, w.durationHours);
      const attendees =
        Number(w.attendanceCount) ||
        (Array.isArray(w.attendees) && w.attendees.length > 0 ? w.attendees.length : defaultAttendees);
      const formattedDate = formatShortDisplayDate(w.date || w.originalDateText);
      const category = classifyWorkshopCategory(w, bucket);

      const prev = prevSyncedMap.get(sourceKey);
      if (!prev) {
        addedCount++;
      } else if (
        prev.name !== title ||
        prev.date !== formattedDate ||
        prev.hours !== hours ||
        prev.attendees !== attendees ||
        prev.category !== category
      ) {
        updatedCount++;
      }

      newSyncedRows.push({
        id: prev?.id || `sync-ws-${bucket}-${w.id}`,
        order: 0,
        name: title,
        date: formattedDate,
        category,
        hours,
        attendees,
        sourceKey,
        isAutoSynced: true,
      });
    }

    return [...manualRows, ...newSyncedRows].map((row, idx) => ({
      ...row,
      order: idx + 1,
    }));
  }

  next.staffDev.teacherWorkshops = mergeWorkshopTable(
    next.staffDev.teacherWorkshops,
    bucketedWorkshops.teachers,
    'teachers',
    activeTeachersCount
  );
  next.staffDev.adminWorkshops = mergeWorkshopTable(
    next.staffDev.adminWorkshops,
    bucketedWorkshops.admin,
    'admin',
    20
  );
  next.studentsDev.workshops = mergeWorkshopTable(
    next.studentsDev.workshops,
    bucketedWorkshops.students,
    'students',
    50
  );
  next.parentsDev.workshops = mergeWorkshopTable(
    next.parentsDev.workshops,
    bucketedWorkshops.parents,
    'parents',
    100
  );

  // Add newly synced teacher workshop titles into Q18 other domains if not already listed
  const existingDomainsNorm = new Set(
    [...next.staffDev.teacherWorkshopDomains, ...next.staffDev.teacherWorkshopOtherDomains].map(d =>
      normalizeTextForMatch(d)
    )
  );
  for (const row of next.staffDev.teacherWorkshops.filter(r => r.isAutoSynced)) {
    const norm = normalizeTextForMatch(row.name);
    if (norm && !existingDomainsNorm.has(norm)) {
      next.staffDev.teacherWorkshopOtherDomains.push(row.name);
      existingDomainsNorm.add(norm);
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Sync Monthly Hours & Beneficiaries (Q15, Q19, Q20, Q27, Q31)
  // ───────────────────────────────────────────────────────────────────────────
  function computeMonthlyMetricsFromRows(
    rows: ReportWorkshopRow[],
    extraHoursByMonth?: Record<string, number>,
    extraBeneficiariesByMonth?: Record<string, number>
  ): { hours: Record<string, number>; beneficiaries: Record<string, number> } {
    const hours: Record<string, number> = {};
    const beneficiaries: Record<string, number> = {};
    semMonths.forEach(m => {
      hours[m.key] = 0;
      beneficiaries[m.key] = 0;
    });

    for (const row of rows) {
      const mk = extractMonthKey(undefined, row.date);
      if (mk && allowedMonthKeys.has(mk)) {
        hours[mk] = Math.round(((hours[mk] || 0) + (Number(row.hours) || 0)) * 10) / 10;
        beneficiaries[mk] = Math.max(beneficiaries[mk] || 0, Number(row.attendees) || 0);
      }
    }

    if (extraHoursByMonth) {
      semMonths.forEach(m => {
        hours[m.key] = Math.round(((hours[m.key] || 0) + (extraHoursByMonth[m.key] || 0)) * 10) / 10;
      });
    }
    if (extraBeneficiariesByMonth) {
      semMonths.forEach(m => {
        beneficiaries[m.key] = Math.max(beneficiaries[m.key] || 0, extraBeneficiariesByMonth[m.key] || 0);
      });
    }

    return { hours, beneficiaries };
  }

  // Compute individual PD hours & unique teachers per month
  const indivHoursByMonth: Record<string, number> = {};
  const indivTeachersByMonth: Record<string, Set<string>> = {};
  semMonths.forEach(m => {
    indivHoursByMonth[m.key] = 0;
    indivTeachersByMonth[m.key] = new Set<string>();
  });

  const eligibleIndivPd = includeHistorical
    ? semIndividualPd
    : semIndividualPd.filter((r: any) => !isPreSeededS1Record(r, ['IND-2627-', 'ind-2627-', 'IND-']));

  for (const rec of eligibleIndivPd) {
    const mk = extractMonthKey(rec.month, rec.trainingDate);
    if (mk && allowedMonthKeys.has(mk)) {
      const mins = Number(rec.durationMinutes) || 30;
      indivHoursByMonth[mk] = (indivHoursByMonth[mk] || 0) + mins / 60;
      const tKey = String(rec.teacherId || rec.traineeNameAr || rec.id);
      indivTeachersByMonth[mk].add(tKey);
    }
  }
  const indivUniqueCountByMonth: Record<string, number> = {};
  semMonths.forEach(m => {
    indivHoursByMonth[m.key] = Math.round((indivHoursByMonth[m.key] || 0) * 10) / 10;
    indivUniqueCountByMonth[m.key] = indivTeachersByMonth[m.key].size;
  });

  // New teachers workshops monthly hours & beneficiaries
  const newTeacherHoursByMonth: Record<string, number> = {};
  const newTeacherBenByMonth: Record<string, number> = {};
  semMonths.forEach(m => {
    newTeacherHoursByMonth[m.key] = 0;
    newTeacherBenByMonth[m.key] = 0;
  });
  for (const w of bucketedWorkshops.newTeachers) {
    const mk = extractMonthKey(w.month, w.date);
    if (mk && allowedMonthKeys.has(mk)) {
      newTeacherHoursByMonth[mk] += parseHoursNumber(w.hours, w.durationHours);
      const att = Number(w.attendanceCount) || (Array.isArray(w.attendees) ? w.attendees.length : 0) || next.newTeachersDev.newTeachersCount || 8;
      newTeacherBenByMonth[mk] = Math.max(newTeacherBenByMonth[mk], att);
    }
  }

  if (isOfficialS1Baseline) {
    // Official S1 2026-2027 baseline: preserve submitted PDF baseline + increment ONLY for newly synced rows
    const baseline = DEFAULT_SEMESTER_1_2026_2027_REPORT;

    const addSyncedDelta = (
      targetHours: Record<string, number>,
      targetBen: Record<string, number>,
      baseHours: Record<string, number>,
      baseBen: Record<string, number>,
      syncedRows: ReportWorkshopRow[],
      extraH?: Record<string, number>,
      extraB?: Record<string, number>
    ) => {
      const syncedOnly = computeMonthlyMetricsFromRows(
        syncedRows.filter(r => r.isAutoSynced),
        extraH,
        extraB
      );
      semMonths.forEach(m => {
        const addedH = syncedOnly.hours[m.key] || 0;
        const addedB = syncedOnly.beneficiaries[m.key] || 0;
        if (addedH > 0) {
          targetHours[m.key] = Math.round(((baseHours[m.key] || 0) + addedH) * 10) / 10;
        }
        if (addedB > 0) {
          targetBen[m.key] = Math.max(targetBen[m.key] || baseBen[m.key] || 0, addedB);
        }
      });
    };

    addSyncedDelta(
      next.staffDev.teacherMonthlyHours,
      next.staffDev.teacherMonthlyBeneficiaries,
      baseline.staffDev.teacherMonthlyHours,
      baseline.staffDev.teacherMonthlyBeneficiaries,
      next.staffDev.teacherWorkshops,
      indivHoursByMonth,
      indivUniqueCountByMonth
    );
    addSyncedDelta(
      next.staffDev.adminMonthlyHours,
      next.staffDev.adminMonthlyBeneficiaries,
      baseline.staffDev.adminMonthlyHours,
      baseline.staffDev.adminMonthlyBeneficiaries,
      next.staffDev.adminWorkshops
    );
    addSyncedDelta(
      next.studentsDev.monthlyHours,
      next.studentsDev.monthlyBeneficiaries,
      baseline.studentsDev.monthlyHours,
      baseline.studentsDev.monthlyBeneficiaries,
      next.studentsDev.workshops
    );
    addSyncedDelta(
      next.parentsDev.monthlyHours,
      next.parentsDev.monthlyBeneficiaries,
      baseline.parentsDev.monthlyHours,
      baseline.parentsDev.monthlyBeneficiaries,
      next.parentsDev.workshops
    );
    semMonths.forEach(m => {
      if ((newTeacherHoursByMonth[m.key] || 0) > 0) {
        next.newTeachersDev.monthlyHours[m.key] =
          Math.round(((baseline.newTeachersDev.monthlyHours[m.key] || 0) + newTeacherHoursByMonth[m.key]) * 10) / 10;
        next.newTeachersDev.monthlyBeneficiaries[m.key] = Math.max(
          next.newTeachersDev.monthlyBeneficiaries[m.key] || baseline.newTeachersDev.monthlyBeneficiaries[m.key] || 0,
          newTeacherBenByMonth[m.key] || 0
        );
      }
    });
  } else {
    // Semester 2 (Jan–Jun) & all other academic years: live computed from all synced + manual rows!
    const teacherCalc = computeMonthlyMetricsFromRows(
      next.staffDev.teacherWorkshops,
      indivHoursByMonth,
      indivUniqueCountByMonth
    );
    const adminCalc = computeMonthlyMetricsFromRows(next.staffDev.adminWorkshops);
    const studentCalc = computeMonthlyMetricsFromRows(next.studentsDev.workshops);
    const parentCalc = computeMonthlyMetricsFromRows(next.parentsDev.workshops);

    semMonths.forEach(m => {
      next.staffDev.teacherMonthlyHours[m.key] = teacherCalc.hours[m.key];
      next.staffDev.teacherMonthlyBeneficiaries[m.key] = teacherCalc.beneficiaries[m.key];
      next.staffDev.adminMonthlyHours[m.key] = adminCalc.hours[m.key];
      next.staffDev.adminMonthlyBeneficiaries[m.key] = adminCalc.beneficiaries[m.key];
      next.studentsDev.monthlyHours[m.key] = studentCalc.hours[m.key];
      next.studentsDev.monthlyBeneficiaries[m.key] = studentCalc.beneficiaries[m.key];
      next.parentsDev.monthlyHours[m.key] = parentCalc.hours[m.key];
      next.parentsDev.monthlyBeneficiaries[m.key] = parentCalc.beneficiaries[m.key];

      if (newTeacherHoursByMonth[m.key] > 0) {
        next.newTeachersDev.monthlyHours[m.key] = Math.round(newTeacherHoursByMonth[m.key] * 10) / 10;
        next.newTeachersDev.monthlyBeneficiaries[m.key] = newTeacherBenByMonth[m.key];
        next.basicInfo.hasNewTeachers = true;
      }
    });
  }

  // Always keep Parents Q31 totals in sync
  next.parentsDev.totalHours = sumMonthlyRow(next.parentsDev.monthlyHours, semesterKey);
  next.parentsDev.totalBeneficiaries = Math.max(
    ...semMonths.map(m => Number(next.parentsDev.monthlyBeneficiaries[m.key]) || 0),
    0
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 7. Sync Q17 (Monthly Plan Execution), Q23 (E-Learning Lesson % Teachers),
  //    Q24 (Lab/Tablet E-Learning Lessons Count), and Q40 (QES End-of-Semester Report)
  // ───────────────────────────────────────────────────────────────────────────
  const evalsByMonth = new Map<string, number>();
  semEvaluations.forEach(e => {
    const mk = extractMonthKey(e.month, e.evaluationDate);
    if (mk && allowedMonthKeys.has(mk)) {
      evalsByMonth.set(mk, (evalsByMonth.get(mk) || 0) + 1);
    }
  });

  const modelLessonTeachersByMonth = new Map<string, Set<string>>();
  const modelLessonCountByMonth = new Map<string, number>();
  const allSemesterModelLessonTeachers = new Set<string>();
  const seenLessonKeys = new Set<string>();

  semMonths.forEach(m => {
    modelLessonTeachersByMonth.set(m.key, new Set<string>());
    modelLessonCountByMonth.set(m.key, 0);
  });

  for (const l of semModelLessons) {
    const mk = extractMonthKey(l.month, l.date);
    if (!mk || !allowedMonthKeys.has(mk)) continue;
    const dedupeKey = `${l.teacherId || l.teacherNameAr}_${l.date}_${l.period || ''}`;
    seenLessonKeys.add(dedupeKey);
    const tKey = String(l.teacherId || l.teacherNameAr || l.id);
    modelLessonTeachersByMonth.get(mk)!.add(tKey);
    allSemesterModelLessonTeachers.add(tKey);
    modelLessonCountByMonth.set(mk, (modelLessonCountByMonth.get(mk) || 0) + 1);
  }

  for (const s of semExecutedSchedules) {
    const mk = extractMonthKey(undefined, s.date);
    if (!mk || !allowedMonthKeys.has(mk)) continue;
    const dedupeKey = `${s.teacherId || s.teacherNameAr}_${s.date}_${s.period || ''}`;
    if (seenLessonKeys.has(dedupeKey)) continue;
    seenLessonKeys.add(dedupeKey);
    const tKey = String(s.teacherId || s.teacherNameAr || s.id);
    modelLessonTeachersByMonth.get(mk)!.add(tKey);
    allSemesterModelLessonTeachers.add(tKey);
    modelLessonCountByMonth.set(mk, (modelLessonCountByMonth.get(mk) || 0) + 1);
  }

  semMonths.forEach(m => {
    const hasActivityInMonth =
      (evalsByMonth.get(m.key) || 0) > 0 ||
      (next.staffDev.teacherMonthlyHours[m.key] || 0) > 0 ||
      (modelLessonCountByMonth.get(m.key) || 0) > 0;
    if (hasActivityInMonth) {
      next.staffDev.planExecution[m.key] = true;
    }

    const uniqueLessonTeachers = modelLessonTeachersByMonth.get(m.key)?.size || 0;
    const lessonCount = modelLessonCountByMonth.get(m.key) || 0;

    if (!isOfficialS1Baseline) {
      const pct = activeTeachersCount > 0 ? Math.round((uniqueLessonTeachers / activeTeachersCount) * 100) : 0;
      if (uniqueLessonTeachers > 0 || !next.staffDev.eLearningLessonTeachersPercent[m.key]) {
        next.staffDev.eLearningLessonTeachersPercent[m.key] = `${pct}%`;
      }
      if (lessonCount > (next.staffDev.labTabletLessonsCount[m.key] || 0)) {
        next.staffDev.labTabletLessonsCount[m.key] = lessonCount;
      }
    } else if (uniqueLessonTeachers > 0) {
      // In S1 2026-2027, only elevate if live count exceeds official PDF percentage
      const currentPctNum = parseInt(String(next.staffDev.eLearningLessonTeachersPercent[m.key] || '0'), 10) || 0;
      const livePct = activeTeachersCount > 0 ? Math.round((uniqueLessonTeachers / activeTeachersCount) * 100) : 0;
      if (livePct > currentPctNum) {
        next.staffDev.eLearningLessonTeachersPercent[m.key] = `${livePct}%`;
      }
    }
  });

  if (!isOfficialS1Baseline) {
    const totalPct =
      activeTeachersCount > 0
        ? Math.round((allSemesterModelLessonTeachers.size / activeTeachersCount) * 100)
        : 0;
    if (allSemesterModelLessonTeachers.size > 0 || !next.staffDev.eLearningLessonTeachersPercent.total) {
      next.staffDev.eLearningLessonTeachersPercent.total = `${totalPct}%`;
    }
  }

  if (semEvaluations.length > 0) {
    next.additionalInfo.qesEndOfSemesterReportIssued = true;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 8. Sync String Lists: Q25 (Teacher Initiatives), Q29 (Student Initiatives),
  //    Q38 (Extra Tasks) via Managed Synced Text Refs (in-place updates, zero dupes)
  // ───────────────────────────────────────────────────────────────────────────
  function syncTextItem(
    sourceKey: string,
    bucket: 'teacherInitiatives' | 'studentInitiatives' | 'extraTasks',
    newText: string,
    matchAgainstList?: string[]
  ) {
    if (excludedSet.has(sourceKey)) return;
    const targetList =
      bucket === 'teacherInitiatives'
        ? next.staffDev.teacherInitiatives
        : bucket === 'studentInitiatives'
        ? next.studentsDev.initiatives
        : next.additionalInfo.extraTasks;

    const prevRef = prevTextRefs[sourceKey];
    if (prevRef && prevRef.bucket === bucket) {
      const idx = targetList.indexOf(prevRef.text);
      if (idx !== -1) {
        if (targetList[idx] !== newText) {
          targetList[idx] = newText;
          updatedCount++;
        }
        nextTextRefs[sourceKey] = { bucket, text: newText };
        return;
      }
    }

    // Check if an equivalent manual item already exists
    const compareList = matchAgainstList || targetList;
    if (compareList.some(existing => titlesLookSimilar(existing, newText))) {
      return;
    }

    targetList.push(newText);
    nextTextRefs[sourceKey] = { bucket, text: newText };
    addedCount++;
  }

  // 8a. MEEE Certified Teachers Summary -> Q25 (Teacher Initiatives)
  if (yearMeeeCertified.length > 0 && !isOfficialS1Baseline) {
    syncTextItem(
      `meee:summary:${academicYear}`,
      'teacherInitiatives',
      `حصول (${yearMeeeCertified.length}) معلم على شهادة معلم مايكروسوفت الخبير (Microsoft Elevate Educator Expert - MEEE) للعام الأكاديمي ${academicYear}.`
    );
  }

  // 8b. Achievements -> Q25 (School/Teacher) & Q29 (Students)
  const eligibleAchievements = includeHistorical
    ? semAchievements
    : semAchievements.filter(a => !isPreSeededS1Record(a, ['ach-']));

  for (const ach of eligibleAchievements) {
    const label = `${ach.achievementName}${ach.result ? ` — ${ach.result}` : ''}${ach.organizer ? ` (${ach.organizer})` : ''}`;
    const isSchoolOrTeacher = /مدرسة|معلم|مايكروسوفت|classpoint|showcase|اعتماد|يونسكو/i.test(
      `${ach.achievementName} ${ach.participationType || ''}`
    );
    syncTextItem(
      `ach:${ach.id}`,
      isSchoolOrTeacher ? 'teacherInitiatives' : 'studentInitiatives',
      label
    );
  }

  // 8c. Events & Meetings -> Q29 (Student Supervision/Competitions) & Q38 (Meetings/Visits/Tasks)
  const eligibleEvents = includeHistorical
    ? semEvents
    : semEvents.filter(e => !isPreSeededS1Record(e, ['evt-sep-2026-', 'evt-2026-', 'evt-']));

  for (const evt of eligibleEvents) {
    const dateLabel = formatShortDisplayDate(evt.date);
    const label = `${evt.title}${evt.location ? ` — ${evt.location}` : ''} (${dateLabel})`;
    const isStudentEvent =
      evt.nature === 'إشراف على طلاب' ||
      evt.category === 'مسابقة' ||
      /طالب|طلاب|طلبة/.test(evt.targetAudience || '');

    syncTextItem(
      `evt:${evt.id}`,
      isStudentEvent ? 'studentInitiatives' : 'extraTasks',
      label
    );
  }

  // 8d. Distance Learning Summary -> Q29 (Students Initiatives)
  const totalDlEvents = semDistanceRecords.length + semTeacherDlLessons.length;
  if (totalDlEvents > 0 && (!isOfficialS1Baseline || semTeacherDlLessons.length > 0)) {
    const dlSummaryParts: string[] = [];
    if (semTeacherDlLessons.length > 0) {
      dlSummaryParts.push(`${semTeacherDlLessons.length} حصة بث مباشر عبر Microsoft Teams`);
    }
    if (semDistanceRecords.length > 0) {
      dlSummaryParts.push(`${semDistanceRecords.length} حالة متابعة طلابية للتعلم عن بعد`);
    }
    if (!isOfficialS1Baseline || semTeacherDlLessons.some(l => !isPreSeededS1Record(l, ['tdl-seed-']))) {
      syncTextItem(
        `dl:summary:${academicYear}:${semesterKey}`,
        'studentInitiatives',
        `تفعيل منظومة التعلم عن بعد خلال ${SEMESTER_CONFIG[semesterKey].label}: ${dlSummaryParts.join(' و ')}.`
      );
    }
  }

  // 8e. Model E-Learning Lessons Summary -> Q29 (Students Initiatives) for S2/future years
  const totalLiveModelLessons = seenLessonKeys.size;
  if (totalLiveModelLessons > 0 && !isOfficialS1Baseline) {
    syncTextItem(
      `ml:summary:${academicYear}:${semesterKey}`,
      'studentInitiatives',
      `تنفيذ وتقييم (${totalLiveModelLessons}) حصة تعليم إلكتروني نموذجية بمشاركة (${allSemesterModelLessonTeachers.size}) معلم خلال ${SEMESTER_CONFIG[semesterKey].label} بتوظيف الأدوات الرقمية والذكاء الاصطناعي.`
    );
  }

  // 8f. E-Learning SMS Summary -> Q38 (Extra Tasks)
  const eligibleSms = includeHistorical
    ? semSms
    : semSms.filter(s => !isPreSeededS1Record(s, ['sms-']));
  if (eligibleSms.length > 0) {
    syncTextItem(
      `sms:summary:${academicYear}:${semesterKey}`,
      'extraTasks',
      `إرسال (${eligibleSms.length}) رسالة توعوية وإرشادية لأولياء الأمور والمجتمع المدرسي عبر نظام E-Learning SMS خلال ${SEMESTER_CONFIG[semesterKey].label}.`
    );
  }

  // Clean up stale synced text refs whose source records were deleted from source modules
  for (const [oldKey, oldRef] of Object.entries(prevTextRefs)) {
    if (!nextTextRefs[oldKey]) {
      const targetList =
        oldRef.bucket === 'teacherInitiatives'
          ? next.staffDev.teacherInitiatives
          : oldRef.bucket === 'studentInitiatives'
          ? next.studentsDev.initiatives
          : next.additionalInfo.extraTasks;
      const idx = targetList.indexOf(oldRef.text);
      if (idx !== -1) {
        targetList.splice(idx, 1);
        updatedCount++;
      }
    }
  }

  next.syncedTextRefs = nextTextRefs;

  // ───────────────────────────────────────────────────────────────────────────
  // 9. Attach Live Source Counts & Metadata
  // ───────────────────────────────────────────────────────────────────────────
  const sourceCounts: SemesterSyncSourceCounts = {
    teachers: activeTeachers.length,
    students: studentsCount,
    workshopsTotal: semWorkshops.length,
    teacherWorkshops: allSemBucketCounts.teachers,
    adminWorkshops: allSemBucketCounts.admin,
    studentWorkshops: allSemBucketCounts.students,
    parentWorkshops: allSemBucketCounts.parents,
    newTeacherWorkshops: allSemBucketCounts.newTeachers,
    individualPdRecords: semIndividualPd.length,
    selfDevRecords: semSelfDev.length,
    modelLessons: totalLiveModelLessons,
    lmsEvaluations: semEvaluations.length,
    meeeCertified: yearMeeeCertified.length,
    achievements: semAchievements.length,
    eventsMeetings: semEvents.length,
    distanceLearning: totalDlEvents,
    smsCampaigns: semSms.length,
  };

  // Detect meaningful content differences (excluding timestamps)
  const stripVolatile = (r: SemesterReportData) => ({
    ...r,
    updatedAt: undefined,
    syncMeta: undefined,
  });
  const hasChanges =
    addedCount > 0 ||
    updatedCount > 0 ||
    JSON.stringify(stripVolatile(baseReport)) !== JSON.stringify(stripVolatile(next));

  next.syncMeta = {
    lastSyncedAt: new Date().toISOString(),
    autoSyncEnabled: true,
    sourceCounts,
    syncedItemsAdded: addedCount,
    syncedItemsUpdated: updatedCount,
  };

  return {
    report: next,
    hasChanges,
    addedCount,
    updatedCount,
    sourceCounts,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Background Auto-Sync Helper (Called from AppShell when ANY module saves data)
// ─────────────────────────────────────────────────────────────────────────────

let bgSyncRunning = false;

export async function backgroundSyncSemesterReports(academicYear: string): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!isAuthorizedToSave()) return;
  if (bgSyncRunning) return;

  const year = academicYear && academicYear !== 'all' ? academicYear : '2026-2027';
  bgSyncRunning = true;

  try {
    const semesters: SemesterKey[] = ['s1', 's2'];
    for (const semKey of semesters) {
      const current = await loadSemesterReport(year, semKey);
      const result = await syncSemesterReportWithSystem(current, year, semKey);
      if (result.hasChanges) {
        await saveSemesterReport(result.report);
      }
    }
  } catch (err) {
    console.warn('[SemesterReport Background Sync] Error:', err);
  } finally {
    bgSyncRunning = false;
  }
}
