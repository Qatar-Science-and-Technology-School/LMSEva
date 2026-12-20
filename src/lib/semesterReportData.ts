import {
  COLLECTIONS,
  getCollection,
  saveCollection,
  isAuthorizedToSave,
} from './firestoreDb';

export type SemesterKey = 's1' | 's2';

export interface SemesterMonthDef {
  key: string;
  label: string;
}

export interface SemesterConfigItem {
  key: SemesterKey;
  label: string;
  shortLabel: string;
  periodLabel: string;
  months: SemesterMonthDef[];
}

export const SEMESTER_CONFIG: Record<SemesterKey, SemesterConfigItem> = {
  s1: {
    key: 's1',
    label: 'الفصل الدراسي الأول',
    shortLabel: 'الفصل الأول',
    periodLabel: 'سبتمبر – ديسمبر',
    months: [
      { key: 'september', label: 'سبتمبر' },
      { key: 'october', label: 'أكتوبر' },
      { key: 'november', label: 'نوفمبر' },
      { key: 'december', label: 'ديسمبر' },
    ],
  },
  s2: {
    key: 's2',
    label: 'الفصل الدراسي الثاني',
    shortLabel: 'الفصل الثاني',
    periodLabel: 'يناير – يونيو',
    months: [
      { key: 'january', label: 'يناير' },
      { key: 'february', label: 'فبراير' },
      { key: 'march', label: 'مارس' },
      { key: 'april', label: 'أبريل' },
      { key: 'may', label: 'مايو' },
      { key: 'june', label: 'يونيو' },
    ],
  },
};

export const REPORT_ACADEMIC_YEARS = [
  '2025-2026',
  '2026-2027',
  '2027-2028',
];

export interface SelfDevTopicItem {
  id: string;
  order: number;
  hours: number;
  topic: string;
  sourceKey?: string;
  isAutoSynced?: boolean;
}

export type MonthlyMetricRow = Record<string, number>;
export type MonthlyPlanExecution = Record<string, boolean>;

export interface ReportWorkshopRow {
  id: string;
  order: number;
  name: string;
  date: string;
  category: string;
  hours: number;
  attendees: number;
  sourceKey?: string;
  isAutoSynced?: boolean;
}

export interface ChallengeItem {
  id: string;
  order: number;
  challenge: string;
  solution: string;
  implemented: boolean;
}

export interface ImpactMeasurementRow {
  id: string;
  groupLabel: string;
  prePercent: number;
  postPercent: number;
  deltaPoints: number;
}

export interface ModelLessonMonthRow {
  month: string;
  count: number;
  teachers: string;
}

export interface ClassDojoStats {
  asOfDate: string;
  sectionsLabel: string;
  trackedStudents: number;
  positivePoints: number;
  needsWorkPoints: number;
  positiveRate: string;
  observedSkills: string;
}

export interface QesSemesterMetrics {
  activeSubjectsAndTeachers: string;
  assignedAssessments: string;
  submissions: string;
  completionRate: string;
  gradingRate: string;
  leaderboardParticipation: string;
}

export interface ReportNarratives {
  basicInfoDetails: string[];
  selfDevDetails: string[];
  newTeachersDetails: string[];
  planExecutionNote: string;
  teacherWorkshopsDetails: string[];
  adminWorkshopsNote: string;
  labLessonsNote: string;
  teacherSupportingInitiatives: string[];
  parentsIntroNote: string;
  leadingPracticeCandidate: string;
  challengesSummaryNote: string;
  recognitionDetails: string[];
}

export interface ExecutiveSummaryData {
  subtitle: string;
  overviewParagraph: string;
  classPointCertifiedCount: number;
  meeeCertifiedCount: number;
  modelLessonsCount: number;
  highlights: string[];
}

export interface SemesterSyncSourceCounts {
  teachers: number;
  students: number;
  workshopsTotal: number;
  teacherWorkshops: number;
  adminWorkshops: number;
  studentWorkshops: number;
  parentWorkshops: number;
  newTeacherWorkshops: number;
  individualPdRecords: number;
  selfDevRecords: number;
  modelLessons: number;
  lmsEvaluations: number;
  meeeCertified: number;
  achievements: number;
  eventsMeetings: number;
  distanceLearning: number;
  smsCampaigns: number;
}

export interface SemesterSyncMeta {
  lastSyncedAt: string;
  autoSyncEnabled: boolean;
  sourceCounts: SemesterSyncSourceCounts;
  syncedItemsAdded: number;
  syncedItemsUpdated: number;
}

export interface SemesterReportData {
  id: string;
  schemaVersion?: number;
  title: string;
  semesterKey: SemesterKey;
  semester: string;
  academicYear: string;
  submittedDate: string;
  submittedDateDisplay?: string;
  targetEntity?: string;
  updatedAt?: string;
  syncMeta?: SemesterSyncMeta;
  excludedSourceKeys?: string[];
  syncedTextRefs?: Record<string, { bucket: 'teacherInitiatives' | 'studentInitiatives' | 'extraTasks'; text: string }>;

  // Section 00: الملخص التنفيذي
  executiveSummary?: ExecutiveSummaryData;

  // Section 1: معلومات أساسية (Q1 - Q13)
  basicInfo: {
    schoolName: string; // Q1
    coordinatorName: string; // Q2
    specialistName: string; // Q3
    educationStage: string; // Q4
    studentGender: string; // Q5
    schoolType: string; // Q6
    totalStudents: number; // Q9
    coordinatorsCount: number; // Q10
    selfDevTopics: SelfDevTopicItem[]; // Q12
    hasNewTeachers: boolean; // Q13
  };

  // Section 2: تطوير المهارات الرقمية للمعلمين المستجدين (Q14 - Q15)
  newTeachersDev: {
    newTeachersCount: number; // Q14
    monthlyHours: MonthlyMetricRow; // Q15 row 1
    monthlyBeneficiaries: MonthlyMetricRow; // Q15 row 2
  };

  // Section 3: تطوير المهارات الرقمية للمعلمين والإداريين (Q16 - Q25)
  staffDev: {
    totalTeachers: number; // Q16
    planExecution: MonthlyPlanExecution; // Q17
    teacherWorkshopDomains: string[]; // Q18 core domains
    teacherWorkshopOtherDomains: string[]; // Q18 other domains
    teacherMonthlyHours: MonthlyMetricRow; // Q19 row 1
    teacherMonthlyBeneficiaries: MonthlyMetricRow; // Q19 row 2
    adminMonthlyHours: MonthlyMetricRow; // Q20 row 1
    adminMonthlyBeneficiaries: MonthlyMetricRow; // Q20 row 2
    teacherWorkshops: ReportWorkshopRow[]; // Q21
    adminWorkshops: ReportWorkshopRow[]; // Q22
    eLearningLessonTeachersPercent: Record<string, string> & { total: string }; // Q23
    labTabletLessonsCount: MonthlyMetricRow; // Q24
    teacherInitiatives: string[]; // Q25
  };

  // قياس الأثر التدريبي (قبل وبعد التدريب)
  impactMeasurement?: {
    title: string;
    subtitle: string;
    rows: ImpactMeasurementRow[];
  };

  // تفاصيل الحصص النموذجية للتعليم الإلكتروني (Q23 breakdown)
  modelLessonsByMonth?: ModelLessonMonthRow[];

  // Section 4: تطوير المهارات الرقمية للطلبة (Q26 - Q29)
  studentsDev: {
    domains: string[]; // Q26
    monthlyHours: MonthlyMetricRow; // Q27 row 1
    monthlyBeneficiaries: MonthlyMetricRow; // Q27 row 2
    workshops: ReportWorkshopRow[]; // Q28
    initiatives: string[]; // Q29
  };

  // مؤشرات ClassDojo
  classDojoStats?: ClassDojoStats;

  // Section 5: تطوير المهارات الرقمية لأولياء الأمور (Q30 - Q33)
  parentsDev: {
    domains: string[]; // Q30
    otherDomains: string[]; // Q30 other
    monthlyHours: MonthlyMetricRow; // Q31 row 1
    totalHours: number; // Q31 total
    monthlyBeneficiaries: MonthlyMetricRow; // Q31 row 2
    totalBeneficiaries: number; // Q31 total
    workshops: ReportWorkshopRow[]; // Q32
    hasLeadingPractice: boolean; // Q33
    leadingPracticeNote?: string;
  };

  // Section 6: معلومات إضافية (Q37 - Q40)
  additionalInfo: {
    challenges: ChallengeItem[]; // Q37
    extraTasks: string[]; // Q38
    motivations: string[]; // Q39
    qesEndOfSemesterReportIssued: boolean; // Q40
  };

  // مؤشرات التقرير الشامل الفصلي لنظام قطر للتعليم (Q40 breakdown)
  qesSemesterMetrics?: QesSemesterMetrics;

  // تفاصيل وشواهد كافة الأقسام
  narratives?: ReportNarratives;

  // Section 7: التوصيات وخطة الفصل القادم
  recommendations?: string[];
}

export function getSemesterReportDocId(academicYear: string, semesterKey: SemesterKey): string {
  const safeYear = academicYear.replace(/[^0-9-]/g, '-');
  return `semester_report_${safeYear}_${semesterKey}`;
}

const LEGACY_S1_2627_DOC_ID = 'semester_report_2026_2027_s1';
const STORAGE_PREFIX = 'qstss_semester_report_v3_';
const LEGACY_STORAGE_PREFIX = 'qstss_semester_report_v2_';

function makeZeroMonthRow(semesterKey: SemesterKey): MonthlyMetricRow {
  const out: MonthlyMetricRow = {};
  SEMESTER_CONFIG[semesterKey].months.forEach(m => {
    out[m.key] = 0;
  });
  return out;
}

function makePlanRow(semesterKey: SemesterKey, defaultVal = false): MonthlyPlanExecution {
  const out: MonthlyPlanExecution = {};
  SEMESTER_CONFIG[semesterKey].months.forEach(m => {
    out[m.key] = defaultVal;
  });
  return out;
}

function makePercentRow(semesterKey: SemesterKey): Record<string, string> & { total: string } {
  const out: Record<string, string> & { total: string } = { total: '0%' };
  SEMESTER_CONFIG[semesterKey].months.forEach(m => {
    out[m.key] = '0%';
  });
  return out;
}

export const DEFAULT_SEMESTER_1_2026_2027_REPORT: SemesterReportData = {
  id: getSemesterReportDocId('2026-2027', 's1'),
  schemaVersion: 3,
  title: 'التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — الفصل الدراسي الأول 2026-2027',
  semesterKey: 's1',
  semester: 'الفصل الدراسي الأول',
  academicYear: '2026-2027',
  submittedDate: '2026-12-08',
  submittedDateDisplay: '8 ديسمبر 2026م',
  targetEntity: 'وزارة التربية والتعليم والتعليم العالي – إدارة التعليم الإلكتروني والحلول الرقمية',

  executiveSummary: {
    subtitle: 'صورة شاملة لأداء التعليم الإلكتروني والحلول الرقمية في الفصل الدراسي الأول',
    overviewParagraph:
      'شهد الفصل الدراسي الأول تنفيذ خطة التطوير المهني للتعليم الإلكتروني وفق الخطة المعتمدة في أشهر سبتمبر وأكتوبر ونوفمبر، مع توقف مستحق في ديسمبر لبدء اختبارات نهاية الفصل في 6 ديسمبر 2026م. شمل التدريب جميع الفئات المستهدفة في الدليل الإجرائي: المعلمين المستجدين والمعلمين والإداريين والطلبة وأولياء الأمور، بإجمالي 18 ورشة و60 ساعة تدريبية، إلى جانب 14 حصة تعليم إلكتروني نموذجية و400 حصة فُعّلت فيها الأجهزة اللوحية أو معامل الحاسب.',
    classPointCertifiedCount: 49,
    meeeCertifiedCount: 37,
    modelLessonsCount: 14,
    highlights: [
      'اعتماد المدرسة مدرسةً نموذجية من Microsoft (Microsoft Showcase School) للعام 2026–2027.',
      'حصول المدرسة على اعتماد ClassPoint للعام 2026–2027.',
      'إطلاق دليل تفعيل الأدوات التقنية ونشره لمجتمع المدرسة عبر المنصة الرسمية qstssdg.web.app.',
      'ارتفاع متوسط أداء المعلمين في ورشة حماية البيانات من 34.8% إلى 87.9% وفق استمارة قياس الأثر.',
      '93.9% نسبة السلوك الإيجابي لطلبة 14 شعبة على ClassDojo.',
      'دعم تجهيز 4 مدارس تخصصية جديدة وتدريب معلميها وإدارييها ومنسقيها.',
    ],
  },

  basicInfo: {
    schoolName: 'قطر للعلوم والتكنولوجيا الثانوية للبنين',
    coordinatorName: 'أحمد عادل طبيشات',
    specialistName: 'حاكم مطاوع',
    educationStage: 'ثانوي',
    studentGender: 'بنين',
    schoolType: 'تخصصية',
    totalStudents: 281,
    coordinatorsCount: 1,
    selfDevTopics: [
      { id: 'sd-1', order: 1, hours: 5, topic: 'Microsoft Innovative Educator Expert (MIEE) 2026-2027' },
      { id: 'sd-2', order: 2, hours: 3, topic: 'ClassPoint Certified Educator 2026-2027' },
      { id: 'sd-3', order: 3, hours: 10, topic: 'UNESCO Global MOOC on the Ethics of AI' },
      { id: 'sd-4', order: 4, hours: 2, topic: 'CANVA – AI in the Classroom' },
      { id: 'sd-5', order: 5, hours: 20, topic: 'DIGITAL TRANSFORMATION' },
    ],
    hasNewTeachers: true,
  },

  newTeachersDev: {
    newTeachersCount: 8,
    monthlyHours: { september: 10, october: 10, november: 10, december: 0 },
    monthlyBeneficiaries: { september: 8, october: 8, november: 8, december: 0 },
  },

  staffDev: {
    totalTeachers: 65,
    planExecution: { september: true, october: true, november: true, december: false },
    teacherWorkshopDomains: [
      'استخدام التكنولوجيا في التخطيط والتعليم',
      'استخدام التكنولوجيا في التقييم والمتابعة',
      'استخدام الذكاء الاصطناعي لدعم التعليم والتعلم',
    ],
    teacherWorkshopOtherDomains: [
      'Microsoft Innovative Educator Expert (MIEE)',
      'Managing And Protecting Personal Data For Teachers',
      'Digital Citizenship – A Digitally Conscious Family',
      'AI Integration in Education Policy (ED-P01)',
      'Interactive Whiteboard Workshop',
      'Designing Digital Educational Plans',
      'ClassPoint Educator Certified',
      'Delivering Interactive Digital Lessons',
      'Qatar Education System Workshops For New Teachers',
      'VR',
      'Edpuzzle',
      'ClassPoint',
    ],
    teacherMonthlyHours: { september: 8, october: 8, november: 4, december: 0 },
    teacherMonthlyBeneficiaries: { september: 65, october: 65, november: 65, december: 0 },
    adminMonthlyHours: { september: 2, october: 2, november: 1, december: 0 },
    adminMonthlyBeneficiaries: { september: 20, october: 20, november: 20, december: 0 },
    teacherWorkshops: [
      { id: 'tw-1', order: 1, name: 'Microsoft Innovative Educator Expert (MIEE)', date: '1/9/2026', category: 'تخصصية', hours: 2, attendees: 65 },
      { id: 'tw-2', order: 2, name: 'الواقع الافتراضي في التعليم (VR)', date: '16/9/2026', category: 'تخصصية', hours: 2, attendees: 65 },
      { id: 'tw-3', order: 3, name: 'ClassPoint Educator Certified', date: '29/9/2026', category: 'تخصصية', hours: 2, attendees: 65 },
      { id: 'tw-4', order: 4, name: 'تطوير أدوات تقييم رقمية – Edpuzzle', date: '13/10/2026', category: 'تخصصية', hours: 2, attendees: 65 },
      { id: 'tw-5', order: 5, name: 'تنفيذ دروس رقمية تفاعلية', date: '15/10/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-6', order: 6, name: 'Delivering Interactive Digital Lessons', date: '22/10/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-7', order: 7, name: 'استخدام الذكاء الاصطناعي لدعم التعليم والتعلم', date: '29/10/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-8', order: 8, name: 'Designing Digital Educational Plans – Digital Citizenship: A Digitally Conscious Family', date: '5/11/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-9', order: 9, name: 'Managing And Protecting Personal Data For Teachers', date: '12/11/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-10', order: 10, name: 'Digital Citizenship – A Digitally Conscious Family', date: '19/11/2026', category: 'عامة', hours: 2, attendees: 65 },
    ],
    adminWorkshops: [
      { id: 'aw-1', order: 1, name: 'ورشة عمل للإداريين عن تقنيات الذكاء الاصطناعي في تسريع المهام الإدارية', date: '13/9/2026', category: 'تخصصية', hours: 1, attendees: 20 },
      { id: 'aw-2', order: 2, name: 'إدارة المخاطر في حالات الأزمات والطوارئ', date: '14/10/2026', category: 'تخصصية', hours: 1, attendees: 20 },
      { id: 'aw-3', order: 3, name: 'التنمية المستدامة في العمل الإداري', date: '26/10/2026', category: 'تخصصية', hours: 2, attendees: 20 },
      { id: 'aw-4', order: 4, name: 'المواطنة الرقمية – أسرة واعية رقمياً (للهيئة الإدارية)', date: '26/11/2026', category: 'تخصصية', hours: 1, attendees: 20 },
    ],
    eLearningLessonTeachersPercent: {
      september: '6%',
      october: '6%',
      november: '7%',
      december: '0',
      total: '25%',
    },
    labTabletLessonsCount: { september: 100, october: 100, november: 100, december: 100 },
    teacherInitiatives: [
      'دليل تفعيل الأدوات التقنية: إعداده ونشره لجميع أفراد المجتمع المدرسي عبر المنصة الرسمية qstssdg.web.app.',
      'شهادة ClassPoint: حصول 49 معلماً على شهادة ClassPoint Certified Educator بعد ورشة الاعتماد التي عُقدت في المدرسة.',
      'مدرسة Microsoft النموذجية: حصول المدرسة على اعتماد Microsoft Showcase School للعام 2026–2027.',
      'اعتماد ClassPoint: حصول المدرسة على اعتماد ClassPoint للعام 2026–2027.',
      'خبراء Microsoft: حصول 37 معلماً على شهادة Microsoft Elevate Educator Expert (57% من المعلمين).',
      'دعم المدارس التخصصية الجديدة: تدريب المعلمين والإداريين ومنسقي المشاريع الإلكترونية فيها على الأنظمة التعليمية والأدوات التقنية ودمجها في التعليم والتعلم.',
    ],
  },

  impactMeasurement: {
    title: 'قياس الأثر التدريبي: ورشة «مهارات إدارة البيانات الشخصية للطلبة وحمايتها وسياسات التعليم الإلكتروني»',
    subtitle: 'استمارة قياس أثر التدريب 2026–2027 · مقياس من 0 إلى 4 · أدوات القياس: اختبارات قبلية وبعدية للمعلمين، وتحليل الوثائق للإداريين والطلبة، والمقابلات لأولياء الأمور',
    rows: [
      { id: 'imp-1', groupLabel: 'المعلمون (64)', prePercent: 34.8, postPercent: 87.9, deltaPoints: 53.1 },
      { id: 'imp-2', groupLabel: 'الهيئة الإدارية (34)', prePercent: 8.1, postPercent: 92.6, deltaPoints: 84.5 },
      { id: 'imp-3', groupLabel: 'الطلبة (14 شعبة)', prePercent: 35.7, postPercent: 87.5, deltaPoints: 51.8 },
      { id: 'imp-4', groupLabel: 'أولياء الأمور (عينة 7 شعب)', prePercent: 17.9, postPercent: 75.0, deltaPoints: 57.1 },
    ],
  },

  modelLessonsByMonth: [
    {
      month: 'سبتمبر',
      count: 3,
      teachers: 'Mohammed Dadey (7A – STEM) · Cafer Yasli (9C – Math) · Karim Waljee (10D – CS)',
    },
    {
      month: 'أكتوبر',
      count: 4,
      teachers: 'Dr Hossam Albanawi · Dr Alaa Husni · Mohammed Shafatha · Mohammed Omar',
    },
    {
      month: 'نوفمبر',
      count: 7,
      teachers: 'Ibrahim Helmi · Anas Jaradat · Hossam Banawi · Roy Makhoul · Suleman Miah · Samir Bellafqi · Mohammad Al-Kafri',
    },
  ],

  studentsDev: {
    domains: [
      'المهارات التقنية الأساسية',
      'الأمان الرقمي والوعي السيبراني',
      'المواطنة الرقمية',
    ],
    monthlyHours: { september: 2, october: 1, november: 1, december: 0 },
    monthlyBeneficiaries: { september: 48, october: 200, november: 200, december: 0 },
    workshops: [
      { id: 'sw-1', order: 1, name: 'المهارات التقنية الأساسية', date: '2/9/2026', category: 'إثرائية', hours: 2, attendees: 48 },
      { id: 'sw-2', order: 2, name: 'الأمان الرقمي والوعي السيبراني', date: '7/10/2026', category: 'إثرائية', hours: 1, attendees: 200 },
      { id: 'sw-3', order: 3, name: 'المواطنة الرقمية', date: '4/11/2026', category: 'إثرائية', hours: 1, attendees: 200 },
    ],
    initiatives: [
      'سياسة دمج الذكاء الاصطناعي (ED-P01): ورش توعوية لجميع الطلبة في حصص علوم الحاسب والبحث العلمي بالعروض والفيديوهات القصيرة، ثم ورقة عمل تقييمية عن السياسة لجميع الصفوف.',
      'المواطنة الرقمية للصف التاسع: مفهوم المواطنة الرقمية، ومثلث أمن المعلومات (CIA)، والاستخدام الآمن والمسؤول للتكنولوجيا.',
      'تهيئة طلبة الصف السابع الجدد: جلسة تدريبية على نظام قطر للتعليم، تبعتها ورشة تطبيقية لرفع أوراق العمل والواجبات على النظام.',
      'تهيئة طلبة الصف التاسع الجدد: ورش على نظام قطر للتعليم وMicrosoft Teams وOneDrive والحوسبة السحابية والبث المباشر، بالتعاون مع معلمي علوم الحاسب والدراسات الاجتماعية والتربية البدنية.',
      'لقاء تعريفي بتحديثات نظام قطر للتعليم وضوابط رفع الدروس والتقييمات، ونشر دليل تفعيل الأدوات التقنية للطلبة وأولياء الأمور عبر qstssdg.web.app.',
      '14 حصة تعليم إلكتروني نموذجية استخدم فيها الطلبة محاكيات PhET والواقع الافتراضي وEdpuzzle وClassPoint وDesmos وأدوات الذكاء الاصطناعي، منها حصص بلا ورق في أسبوع الاستدامة.',
      'التحفيز عبر ClassDojo: متابعة مهارات الطلبة وسلوكهم وشهادات تقدير شهرية للمتميزين (14 طالباً في سبتمبر بواقع طالب لكل شعبة).',
      'المشاريع البحثية والتقنية: الإشراف على مشاريع في الذكاء الاصطناعي والروبوتات مثل CoVision وHelmetVision وChemistry Calculator، ودعم المشاركة في ITEX وWorldSkills ومسابقة SAIF ومعرض يوم المعلم.',
      'التعلم عن بُعد: حصص مراجعة عبر Microsoft Teams قبل اختبارات منتصف الفصل الأول لجميع الصفوف (7–12) وفق جدول معلن.',
    ],
  },

  classDojoStats: {
    asOfDate: '19 ديسمبر 2026',
    sectionsLabel: '14 شعبة في الصفوف 7 و9 و10 و11',
    trackedStudents: 220,
    positivePoints: 30447,
    needsWorkPoints: 1973,
    positiveRate: '93.9%',
    observedSkills:
      'المشاركة الصفية، والتواصل، والتعاون، والابتكار، والتفكير الناقد، وطلب العلم، والمبادرة، والمسؤولية الذاتية، والاحترام، والانضباط، والإتقان، والإنجاز.',
  },

  parentsDev: {
    domains: ['المواطنة الرقمية'],
    otherDomains: ['أسرة واعية رقمياً'],
    monthlyHours: { september: 0, october: 1, november: 0, december: 0 },
    totalHours: 1,
    monthlyBeneficiaries: { september: 0, october: 180, november: 0, december: 0 },
    totalBeneficiaries: 180,
    workshops: [
      { id: 'pw-1', order: 1, name: 'أسرة واعية رقمياً – المواطنة الرقمية', date: '11/10/2026', category: 'إثرائية', hours: 1, attendees: 180 },
    ],
    hasLeadingPractice: false,
    leadingPracticeNote:
      'ممارسة مرشّحة للفصل الثاني: «المتابعة الرقمية الذكية لتفعيل نظام قطر للتعليم بمؤشرات أداء مركّبة»، ومسودتها جاهزة للتقديم.',
  },

  additionalInfo: {
    challenges: [
      {
        id: 'ch-1',
        order: 1,
        challenge: 'ضيق الوقت المتاح للتطوير المهني الجماعي، إذ يقتصر غالباً على يوم الخميس بعد انتهاء اليوم الدراسي',
        solution: 'نُفّذت بعض الورش على دفعات.',
        implemented: true,
      },
      {
        id: 'ch-2',
        order: 2,
        challenge: 'زيادة أعداد المعلمين والموظفين الجدد مع افتتاح مدارس تخصصية جديدة',
        solution: 'التدريب المستمر على طول الفصل الدراسي الأول.',
        implemented: true,
      },
      {
        id: 'ch-3',
        order: 3,
        challenge: 'تنوع لغات الهيئة التدريسية، ففيها عدد كبير من المعلمين الناطقين بغير العربية في مواد العلوم المتقدمة وAP وSTEM',
        solution: 'إعداد المواد التدريبية والأدلة بلغتين.',
        implemented: true,
      },
      {
        id: 'ch-4',
        order: 4,
        challenge: 'سرعة الإنترنت والمنصات التعليمية الرقمية',
        solution: 'زيادة سرعة الإنترنت في المدرسة.',
        implemented: false,
      },
    ],
    extraTasks: [
      'المشاركة في المسابقات والمشاريع البحثية والابتكارية: CoVision (ITEX ومسابقة SAIF السعودية ومعرض يوم المعلم)، وHelmetVision، وChemistry Calculator (Raspberry Pi – باحث 10)، ومسابقة WorldSkills الداخلية.',
      'المشاركة في تجهيزات المدارس التخصصية الجديدة وعددها 4: اجتماعات تصميم المعامل، والمواصفات الفنية لمعامل الاتصالات والحاسب واللغات والشبكات، وقوائم تجهيزات المدرستين 13 و14، ومتابعة اشتراكات المنصات لمدرستي السخامة وروضة الحمامة.',
      'المشاركة في تبادل الخبرات مع المدارس الأخرى والتخصصية: لقاء منسقي المدارس التخصصية الثلاث (27 أغسطس)، واستضافة فريق مدرسة البنات – روضة الحمامة (7 سبتمبر) حول البوابة والحسابات وإعداد Teams وOutlook.',
    ],
    motivations: [
      'تم تكريم المعلمين على التفعيل الجيد للحلول الإلكترونية',
      'تم تكريم الطلبة على التفعيل الجيد للحلول الإلكترونية',
    ],
    qesEndOfSemesterReportIssued: true,
  },

  qesSemesterMetrics: {
    activeSubjectsAndTeachers: '137 مادة · 35 معلماً',
    assignedAssessments: '1,040 (89.1%)',
    submissions: '11,369',
    completionRate: '74.0%',
    gradingRate: '84.4%',
    leaderboardParticipation: '68.9%',
  },

  narratives: {
    basicInfoDetails: [
      'المدرسة هي المدرسة المؤسِّسة لشبكة مدارس قطر للعلوم والتكنولوجيا (أم السنيم)، وتضم الشبكة في 2026–2027 ثلاث مدارس: أم السنيم، والسخامة للبنين، وروضة الحمامة للبنات، وتتوسع إلى خمس مدارس في 2027–2028.',
      'تضم المدرسة الصفوف 7 و9 و10 و11 و12، ويتوزع طلابها البالغ عددهم 281 طالباً على 20 شعبة، مع مسارات متقدمة في العلوم ومقررات AP وSTEM.',
      'يتولى منسق المشاريع الإلكترونية جميع مهام الملفات الخمسة المعتمدة في «الدليل الإجرائي لتفعيل التعليم الإلكتروني والحلول الرقمية 2026–2027»: التخطيط والمتابعة، وتطوير المهارات الرقمية، والزيارات والاجتماعات، وحصص التعليم الإلكتروني، والممارسات.',
      'انضم إلى المدرسة 8 معلمين مستجدين مع التوسع في المدارس التخصصية، وأُعدّت لهم «خطة التهيئة الشاملة للموظفين 2026–2027» (الإصدار الرابع).',
      'الموقع الرسمي للمدرسة: qstssboys.qa · بوابة الأنظمة: qstssboys.qa/portal',
    ],
    selfDevDetails: [
      '5 برامج وشهادات دولية في التحول الرقمي وأخلاقيات الذكاء الاصطناعي وأدوات التعليم التفاعلي.',
      'شهادات إضافية موثقة في ملف التطوير الذاتي: Canva AI Essentials، وحماية البيانات الشخصية، والتحول الرقمي في التعليم المهني، وشارات Hour of AI Educator (8–9 ديسمبر 2026).',
      'انعكس هذا التطوير مباشرة على ورش المعلمين (MIEE وClassPoint والذكاء الاصطناعي) وعلى تطبيق سياسة دمج الذكاء الاصطناعي ED-P01.',
    ],
    newTeachersDetails: [
      'يوم التهيئة التقنية (26 أغسطس): أربع ورش متوازية للكادر التخصصي الجديد: ClassPoint، وNotebookLM وGrok AI، وEdpuzzle، وClassDojo وCanva.',
      'برنامج خطة التهيئة الشاملة: جلسات Microsoft 365 والسبورات التفاعلية، وأنظمة الوزارة الإلكترونية، ونظام قطر للتعليم (إدارة المقررات والدروس والتقييمات).',
      'جلسات فردية موثقة: نحو 28 كشف تدريب فردي موقّع (أغسطس – سبتمبر) شملت نظام قطر للتعليم، والبث المباشر عبر Teams، وGoogle AI Studio، وCalameo.',
      'إجمالي الفصل: 30 ساعة، و8 مستفيدين بنسبة تغطية 100%. ديسمبر = 0 لتزامنه مع اختبارات نهاية الفصل التي بدأت في 6 ديسمبر 2026م.',
    ],
    planExecutionNote:
      'نُفّذت الخطة الداخلية للتطوير المهني (الرمز QSTSS-PD-PLAN-2026-2027-T1)، وهي خطة حيّة من 51 بنداً تُحدَّث مع إضافة كل ورشة، ووُثّقت تقارير الورش ضمن الخطة المعتمدة. لم تُنفّذ برامج في ديسمبر بسبب اختبارات نهاية الفصل.',
    teacherWorkshopsDetails: [
      'ورشة Edpuzzle (13 أكتوبر): قدّمتها مدربة معتمدة من شركة Edpuzzle في مسرح المدرسة لجميع المعلمين، بتطبيق عملي: إنشاء صف تجريبي، وإضافة أسئلة تفاعلية وتوليدها بالذكاء الاصطناعي، وإسناد الدرس عبر Microsoft Teams مع منع التقديم السريع، وقراءة تقارير أداء الطلبة. من توصياتها: درس تفاعلي واحد على الأقل شهرياً لكل معلم، وبنك دروس تفاعلية لكل قسم.',
      'ورشة الذكاء الاصطناعي لدعم التعليم والتعلم (29 أكتوبر): تناولت مفهوم الذكاء الاصطناعي وفق تعريف اليونسكو وتقنياته، وتطبيقاته للمعلم والطالب، ومحاور سياسة ED-P01 الخمسة والممارسات المسموحة والمحظورة، مع نشاط لتحليل مواقف واقعية. من توصياتها: الاقتصار على الأدوات المعتمدة، وعدم إدخال بيانات الطلبة، وتوقيع إقرارات الاستخدام المسؤول.',
      'كل ورشة موثّقة بتقرير «Reporting PD Sessions» معتمد من النائب الأكاديمي، مع العرض التقديمي وكشف الحضور، ومتابعة الأثر عبر تخطيط الدروس والمشاهدات الصفية ونتائج الطلبة.',
    ],
    adminWorkshopsNote:
      'إضافة إلى ذلك قُدّمت في 15 أكتوبر 2026 ورشتا «مهارات إدارة البيانات الشخصية للطلبة وحمايتها» و«سياسات التعليم الإلكتروني والاستخدام الأخلاقي للتكنولوجيا» لجميع الفئات الأربع، ومنها الهيئة الإدارية، بمحتوى خاص بالإداريين: المبادئ السبعة لحماية البيانات، وضبط الصلاحيات وفق مبدأ «الحاجة إلى المعرفة»، والمشاركة الآمنة للملفات عبر OneDrive، وخطوات الاستجابة للحوادث.',
    labLessonsNote:
      'بمعدل 100 حصة شهرياً طوال الفصل، يدعمها اشتراك المدرسة في منصات معتمدة مثل Edpuzzle وALEKS وKhan Academy وGizmos وClassPoint.',
    teacherSupportingInitiatives: [
      'دليل الروابط والمنصات (qstssdg.web.app لأولياء الأمور والطلبة · qstssboys.qa/portal · qstsselearning.web.app للمنسقين والإدارة).',
      'دليل المعلم لأنظمة المدرسة الإلكترونية (ثنائي اللغة، 7 نوفمبر 2026).',
      'تقارير متابعة شهرية تحليلية لنظام قطر للتعليم (سبتمبر، أكتوبر، نوفمبر) مع خطط تدخل للشعب ذات الأولوية.',
      'آلية معتمدة لأنشطة التقييم الإلكتروني الصفية: تكوينية، 15 دقيقة كحد موصى به، وتصحيح خلال 3 أيام عمل.',
      'استبانة Edpuzzle وGizmos للمعلمين (54 استجابة): 2,386 فيديو على قنوات المعلمين، 91.7% منها في مواد STEM.',
      'إجراءات اعتماد 15 منصة تعليمية (منها Edpuzzle وIXL وALEKS وKhan Academy وGizmos وAP Classroom).',
    ],
    parentsIntroNote:
      'إضافة إلى اللقاء التعريفي الأول لأولياء الأمور (14 سبتمبر) عن التعليم الإلكتروني والحلول الرقمية، ودليل دخول أولياء الأمور إلى نظام قطر للتعليم.',
    leadingPracticeCandidate:
      'ممارسة مرشّحة للفصل الثاني: «المتابعة الرقمية الذكية لتفعيل نظام قطر للتعليم بمؤشرات أداء مركّبة»، ومسودتها جاهزة للتقديم.',
    challengesSummaryNote:
      'نُفّذت حلول 3 من 4 تحديات (75%). يتطلب تحدي سرعة الإنترنت دعماً من الجهات المختصة، وقد أُعدّ جرد للتطبيقات في المدارس التقنية يوضح احتياجات النطاق الترددي وجودة الخدمة لكل تطبيق.',
    recognitionDetails: [
      'شهادات تقدير للمعلمين: 10 معلمين (14 أكتوبر) و10 معلمين عن شهر نوفمبر (7 ديسمبر) هم: إبراهيم عوني النعيمي، وأوزدن أوزغور، وإياد أحمد سلمان، وإيلفيس إيلوم تيتي، وجعفر ياشلي، وسمير بلفقي، وكريم ولجي، ومحمد شفاتا أحمد، ومحمد عيسى دادي، وناصر أحمد حلوة.',
      'الطلبة المتميزون شهرياً على ClassDojo مع شهادات تقدير (14 طالباً في سبتمبر).',
      'تحفيز خاص للمعلمين المستجدين.',
    ],
  },

  recommendations: [
    'رفع نسبة المعلمين المقدمين لحصص التعليم الإلكتروني عبر جدول شهري معلن للحصص النموذجية.',
    'تقديم الممارسة الرقمية الرائدة «المتابعة الرقمية الذكية لتفعيل نظام قطر للتعليم» في تقرير الفصل الثاني.',
    'التركيز في متابعة نظام قطر للتعليم على الصف الثاني عشر ومقررات AP ومعالجة تراكم التصحيح.',
    'توحيد طريقة احتساب الساعات والحضور الشهرية من كشوف الحضور الفعلية.',
    'متابعة طلب رفع سرعة الإنترنت مع الجهات المختصة لدعم المنصات الرقمية.',
  ],
};

export function createDefaultSemesterReport(
  academicYear: string,
  semesterKey: SemesterKey
): SemesterReportData {
  if (academicYear === '2026-2027' && semesterKey === 's1') {
    return structuredClone(DEFAULT_SEMESTER_1_2026_2027_REPORT);
  }

  const cfg = SEMESTER_CONFIG[semesterKey];
  return {
    id: getSemesterReportDocId(academicYear, semesterKey),
    schemaVersion: 3,
    title: `التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — ${cfg.label} ${academicYear}`,
    semesterKey,
    semester: cfg.label,
    academicYear,
    submittedDate: new Date().toISOString().slice(0, 10),
    targetEntity: 'وزارة التربية والتعليم والتعليم العالي – إدارة التعليم الإلكتروني والحلول الرقمية',

    executiveSummary: {
      subtitle: `صورة شاملة لأداء التعليم الإلكتروني والحلول الرقمية في ${cfg.label} (${cfg.periodLabel})`,
      overviewParagraph: `يتضمن هذا التقرير جميع أنشطة التطوير المهني والتمكين الرقمي المنفذة خلال ${cfg.label} (${cfg.periodLabel}) للعام الأكاديمي ${academicYear}م، ويُحدّث تلقائياً ومباشرة من مدخلات النظام.`,
      classPointCertifiedCount: 0,
      meeeCertifiedCount: 0,
      modelLessonsCount: 0,
      highlights: [],
    },

    basicInfo: {
      schoolName: 'قطر للعلوم والتكنولوجيا الثانوية للبنين',
      coordinatorName: 'أحمد عادل طبيشات',
      specialistName: 'حاكم مطاوع',
      educationStage: 'ثانوي',
      studentGender: 'بنين',
      schoolType: 'تخصصية',
      totalStudents: 281,
      coordinatorsCount: 1,
      selfDevTopics: [],
      hasNewTeachers: false,
    },

    newTeachersDev: {
      newTeachersCount: 0,
      monthlyHours: makeZeroMonthRow(semesterKey),
      monthlyBeneficiaries: makeZeroMonthRow(semesterKey),
    },

    staffDev: {
      totalTeachers: 65,
      planExecution: makePlanRow(semesterKey, false),
      teacherWorkshopDomains: [
        'استخدام التكنولوجيا في التخطيط والتعليم',
        'استخدام التكنولوجيا في التقييم والمتابعة',
        'استخدام الذكاء الاصطناعي لدعم التعليم والتعلم',
      ],
      teacherWorkshopOtherDomains: [],
      teacherMonthlyHours: makeZeroMonthRow(semesterKey),
      teacherMonthlyBeneficiaries: makeZeroMonthRow(semesterKey),
      adminMonthlyHours: makeZeroMonthRow(semesterKey),
      adminMonthlyBeneficiaries: makeZeroMonthRow(semesterKey),
      teacherWorkshops: [],
      adminWorkshops: [],
      eLearningLessonTeachersPercent: makePercentRow(semesterKey),
      labTabletLessonsCount: makeZeroMonthRow(semesterKey),
      teacherInitiatives: [],
    },

    studentsDev: {
      domains: [
        'المهارات التقنية الأساسية',
        'الأمان الرقمي والوعي السيبراني',
        'المواطنة الرقمية',
      ],
      monthlyHours: makeZeroMonthRow(semesterKey),
      monthlyBeneficiaries: makeZeroMonthRow(semesterKey),
      workshops: [],
      initiatives: [],
    },

    parentsDev: {
      domains: ['المواطنة الرقمية'],
      otherDomains: ['أسرة واعية رقمياً'],
      monthlyHours: makeZeroMonthRow(semesterKey),
      totalHours: 0,
      monthlyBeneficiaries: makeZeroMonthRow(semesterKey),
      totalBeneficiaries: 0,
      workshops: [],
      hasLeadingPractice: false,
    },

    additionalInfo: {
      challenges: [],
      extraTasks: [],
      motivations: [
        'تم تكريم المعلمين على التفعيل الجيد للحلول الإلكترونية',
        'تم تكريم الطلبة على التفعيل الجيد للحلول الإلكترونية',
      ],
      qesEndOfSemesterReportIssued: false,
    },

    recommendations: [],
  };
}

export function sumMonthlyRow(row: MonthlyMetricRow, semesterKey: SemesterKey): number {
  const months = SEMESTER_CONFIG[semesterKey].months;
  return months.reduce((sum, m) => sum + (Number(row?.[m.key]) || 0), 0);
}

function normalizeLoadedReport(
  raw: SemesterReportData,
  academicYear: string,
  semesterKey: SemesterKey
): SemesterReportData {
  const cfg = SEMESTER_CONFIG[semesterKey];
  const isOfficialS1 = academicYear === '2026-2027' && semesterKey === 's1';
  const def = isOfficialS1 ? DEFAULT_SEMESTER_1_2026_2027_REPORT : null;

  // Ensure every active semester month exists (e.g., migrating S1 reports to include December)
  const ensureMonths = (row: MonthlyMetricRow | undefined, fallback?: MonthlyMetricRow): MonthlyMetricRow => {
    const out: MonthlyMetricRow = { ...(row || {}) };
    cfg.months.forEach(m => {
      if (out[m.key] === undefined || out[m.key] === null) {
        out[m.key] = fallback?.[m.key] ?? 0;
      }
    });
    return out;
  };
  const ensurePlan = (row: MonthlyPlanExecution | undefined, fallback?: MonthlyPlanExecution): MonthlyPlanExecution => {
    const out: MonthlyPlanExecution = { ...(row || {}) };
    cfg.months.forEach(m => {
      if (out[m.key] === undefined || out[m.key] === null) {
        out[m.key] = fallback?.[m.key] ?? false;
      }
    });
    return out;
  };
  const ensurePct = (
    row: (Record<string, string> & { total: string }) | undefined,
    fallback?: Record<string, string> & { total: string }
  ): Record<string, string> & { total: string } => {
    const out: Record<string, string> & { total: string } = {
      ...(row || {}),
      total: row?.total ?? fallback?.total ?? '0%',
    };
    cfg.months.forEach(m => {
      if (out[m.key] === undefined || out[m.key] === null) {
        out[m.key] = fallback?.[m.key] ?? '0%';
      }
    });
    return out;
  };

  // Preserve any newly auto-synced items when enriching an older schema v1/v2 S1 2026-2027 report to schema v3
  const upgradeToV3 = isOfficialS1 && (raw.schemaVersion || 1) < 3;
  if (upgradeToV3 && def) {
    const syncedSelfDev = (raw.basicInfo?.selfDevTopics || []).filter(t => t.isAutoSynced);
    const syncedTeacherWs = (raw.staffDev?.teacherWorkshops || []).filter(w => w.isAutoSynced);
    const syncedAdminWs = (raw.staffDev?.adminWorkshops || []).filter(w => w.isAutoSynced);
    const syncedStudentWs = (raw.studentsDev?.workshops || []).filter(w => w.isAutoSynced);
    const syncedParentWs = (raw.parentsDev?.workshops || []).filter(w => w.isAutoSynced);

    const enriched: SemesterReportData = {
      ...structuredClone(def),
      excludedSourceKeys: raw.excludedSourceKeys || [],
      syncedTextRefs: raw.syncedTextRefs || {},
      syncMeta: raw.syncMeta,
      updatedAt: raw.updatedAt,
    };
    if (syncedSelfDev.length > 0) enriched.basicInfo.selfDevTopics.push(...syncedSelfDev);
    if (syncedTeacherWs.length > 0) enriched.staffDev.teacherWorkshops.push(...syncedTeacherWs);
    if (syncedAdminWs.length > 0) enriched.staffDev.adminWorkshops.push(...syncedAdminWs);
    if (syncedStudentWs.length > 0) enriched.studentsDev.workshops.push(...syncedStudentWs);
    if (syncedParentWs.length > 0) enriched.parentsDev.workshops.push(...syncedParentWs);
    return enriched;
  }

  return {
    ...raw,
    id: getSemesterReportDocId(academicYear, semesterKey),
    schemaVersion: 3,
    academicYear,
    semesterKey,
    semester: cfg.label,
    title: `التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — ${cfg.label} ${academicYear}`,
    submittedDateDisplay: raw.submittedDateDisplay || def?.submittedDateDisplay,
    targetEntity: raw.targetEntity || def?.targetEntity || 'وزارة التربية والتعليم والتعليم العالي – إدارة التعليم الإلكتروني والحلول الرقمية',
    executiveSummary: raw.executiveSummary || def?.executiveSummary,
    newTeachersDev: {
      ...raw.newTeachersDev,
      monthlyHours: ensureMonths(raw.newTeachersDev?.monthlyHours, def?.newTeachersDev.monthlyHours),
      monthlyBeneficiaries: ensureMonths(raw.newTeachersDev?.monthlyBeneficiaries, def?.newTeachersDev.monthlyBeneficiaries),
    },
    staffDev: {
      ...raw.staffDev,
      planExecution: ensurePlan(raw.staffDev?.planExecution, def?.staffDev.planExecution),
      teacherMonthlyHours: ensureMonths(raw.staffDev?.teacherMonthlyHours, def?.staffDev.teacherMonthlyHours),
      teacherMonthlyBeneficiaries: ensureMonths(raw.staffDev?.teacherMonthlyBeneficiaries, def?.staffDev.teacherMonthlyBeneficiaries),
      adminMonthlyHours: ensureMonths(raw.staffDev?.adminMonthlyHours, def?.staffDev.adminMonthlyHours),
      adminMonthlyBeneficiaries: ensureMonths(raw.staffDev?.adminMonthlyBeneficiaries, def?.staffDev.adminMonthlyBeneficiaries),
      eLearningLessonTeachersPercent: ensurePct(raw.staffDev?.eLearningLessonTeachersPercent, def?.staffDev.eLearningLessonTeachersPercent),
      labTabletLessonsCount: ensureMonths(raw.staffDev?.labTabletLessonsCount, def?.staffDev.labTabletLessonsCount),
    },
    studentsDev: {
      ...raw.studentsDev,
      monthlyHours: ensureMonths(raw.studentsDev?.monthlyHours, def?.studentsDev.monthlyHours),
      monthlyBeneficiaries: ensureMonths(raw.studentsDev?.monthlyBeneficiaries, def?.studentsDev.monthlyBeneficiaries),
    },
    parentsDev: {
      ...raw.parentsDev,
      monthlyHours: ensureMonths(raw.parentsDev?.monthlyHours, def?.parentsDev.monthlyHours),
      monthlyBeneficiaries: ensureMonths(raw.parentsDev?.monthlyBeneficiaries, def?.parentsDev.monthlyBeneficiaries),
      leadingPracticeNote: raw.parentsDev?.leadingPracticeNote ?? def?.parentsDev.leadingPracticeNote,
    },
    impactMeasurement: raw.impactMeasurement || def?.impactMeasurement,
    modelLessonsByMonth: raw.modelLessonsByMonth || def?.modelLessonsByMonth,
    classDojoStats: raw.classDojoStats || def?.classDojoStats,
    qesSemesterMetrics: raw.qesSemesterMetrics || def?.qesSemesterMetrics,
    narratives: raw.narratives || def?.narratives,
    recommendations: raw.recommendations || def?.recommendations,
  };
}

export async function loadSemesterReport(
  academicYear: string,
  semesterKey: SemesterKey
): Promise<SemesterReportData> {
  const docId = getSemesterReportDocId(academicYear, semesterKey);

  try {
    const docs = await getCollection<SemesterReportData>(COLLECTIONS.semesterReports);
    const found =
      docs.find((d: SemesterReportData) => d.id === docId) ||
      (academicYear === '2026-2027' && semesterKey === 's1'
        ? docs.find((d: SemesterReportData) => d.id === LEGACY_S1_2627_DOC_ID)
        : undefined);
    if (found && found.basicInfo && found.staffDev) {
      return normalizeLoadedReport(found, academicYear, semesterKey);
    }
  } catch (err) {
    console.warn('Error loading semester report from Firestore:', err);
  }

  if (typeof window !== 'undefined') {
    try {
      const raw =
        localStorage.getItem(`${STORAGE_PREFIX}${docId}`) ||
        localStorage.getItem(`${LEGACY_STORAGE_PREFIX}${docId}`);
      if (raw) {
        const parsed = JSON.parse(raw) as SemesterReportData;
        if (parsed && parsed.basicInfo && parsed.staffDev) {
          return normalizeLoadedReport(parsed, academicYear, semesterKey);
        }
      }
    } catch {
      // ignore
    }
  }

  return createDefaultSemesterReport(academicYear, semesterKey);
}

export async function saveSemesterReport(report: SemesterReportData): Promise<boolean> {
  if (!isAuthorizedToSave()) {
    console.warn('[Permission Denied] Semester report save blocked.');
    return false;
  }

  const docId = getSemesterReportDocId(report.academicYear, report.semesterKey);
  const cfg = SEMESTER_CONFIG[report.semesterKey];
  const payload: SemesterReportData = {
    ...report,
    id: docId,
    schemaVersion: 3,
    semester: cfg.label,
    title: `التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — ${cfg.label} ${report.academicYear}`,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${docId}`, JSON.stringify(payload));
      window.dispatchEvent(
        new CustomEvent('qstss_semester_report_updated', {
          detail: { academicYear: report.academicYear, semesterKey: report.semesterKey, timestamp: Date.now() },
        })
      );
    } catch {
      // ignore
    }
  }

  try {
    const existing = await getCollection<SemesterReportData>(COLLECTIONS.semesterReports).catch(() => []);
    const merged = [
      ...existing.filter(d => d.id !== docId && !(report.academicYear === '2026-2027' && report.semesterKey === 's1' && d.id === LEGACY_S1_2627_DOC_ID)),
      payload,
    ];
    await saveCollection(COLLECTIONS.semesterReports, merged);
    return true;
  } catch (err) {
    console.warn('Failed to sync semester report to Firestore:', err);
    return false;
  }
}
