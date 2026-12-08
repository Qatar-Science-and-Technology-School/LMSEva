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
    periodLabel: 'سبتمبر – نوفمبر',
    months: [
      { key: 'september', label: 'سبتمبر' },
      { key: 'october', label: 'أكتوبر' },
      { key: 'november', label: 'نوفمبر' },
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

export interface ChallengeItem {
  id: string;
  order: number;
  challenge: string;
  solution: string;
  implemented: boolean;
}

export interface SemesterReportData {
  id: string;
  title: string;
  semesterKey: SemesterKey;
  semester: string;
  academicYear: string;
  submittedDate: string;
  updatedAt?: string;
  syncMeta?: SemesterSyncMeta;
  excludedSourceKeys?: string[];
  syncedTextRefs?: Record<string, { bucket: 'teacherInitiatives' | 'studentInitiatives' | 'extraTasks'; text: string }>;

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

  // Section 4: تطوير المهارات الرقمية للطلبة (Q26 - Q29)
  studentsDev: {
    domains: string[]; // Q26
    monthlyHours: MonthlyMetricRow; // Q27 row 1
    monthlyBeneficiaries: MonthlyMetricRow; // Q27 row 2
    workshops: ReportWorkshopRow[]; // Q28
    initiatives: string[]; // Q29
  };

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
}

export function getSemesterReportDocId(academicYear: string, semesterKey: SemesterKey): string {
  const safeYear = academicYear.replace(/[^0-9-]/g, '-');
  return `semester_report_${safeYear}_${semesterKey}`;
}

const LEGACY_S1_2627_DOC_ID = 'semester_report_2026_2027_s1';
const STORAGE_PREFIX = 'qstss_semester_report_v2_';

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
  title: 'التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — الفصل الدراسي الأول 2026-2027',
  semesterKey: 's1',
  semester: 'الفصل الدراسي الأول',
  academicYear: '2026-2027',
  submittedDate: '2026-12-08',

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
      { id: 'sd-4', order: 4, hours: 2, topic: 'CANVA-AI IN THE CLASSROOM' },
      { id: 'sd-5', order: 5, hours: 20, topic: 'DIGITAL TRANSFORMATION' },
    ],
    hasNewTeachers: true,
  },

  newTeachersDev: {
    newTeachersCount: 8,
    monthlyHours: { september: 10, october: 10, november: 10 },
    monthlyBeneficiaries: { september: 8, october: 8, november: 8 },
  },

  staffDev: {
    totalTeachers: 65,
    planExecution: { september: true, october: true, november: true },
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
    teacherMonthlyHours: { september: 8, october: 8, november: 4 },
    teacherMonthlyBeneficiaries: { september: 65, october: 65, november: 65 },
    adminMonthlyHours: { september: 2, october: 2, november: 1 },
    adminMonthlyBeneficiaries: { september: 20, october: 20, november: 20 },
    teacherWorkshops: [
      { id: 'tw-1', order: 1, name: 'Edpuzzle - تطوير أدوات تقييم رقمية', date: '13/10/2026', category: 'تخصصية', hours: 2, attendees: 65 },
      { id: 'tw-2', order: 2, name: 'تنفيذ دروس رقمية تفاعلية', date: '15/10/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-3', order: 3, name: 'Microsoft Innovative Educator Expert (MIEE)', date: '1/9/2026', category: 'تخصصية', hours: 2, attendees: 65 },
      { id: 'tw-4', order: 4, name: 'Managing And Protecting Personal Data For Teachers', date: '12/11/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-5', order: 5, name: 'Digital Citizenship – A Digitally Conscious Family', date: '19/11/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-6', order: 6, name: 'استخدام الذكاء الاصطناعي لدعم التعليم والتعلم', date: '29/10/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-7', order: 7, name: 'Designing Digital Educational Plans — Digital Citizenship – A Digitally Conscious Family', date: '5/11/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-8', order: 8, name: 'ClassPoint Educator Certified', date: '29/9/2026', category: 'تخصصية', hours: 2, attendees: 65 },
      { id: 'tw-9', order: 9, name: 'Delivering Interactive Digital Lessons', date: '22/10/2026', category: 'عامة', hours: 2, attendees: 65 },
      { id: 'tw-10', order: 10, name: 'VR', date: '16/9/2026', category: 'تخصصية', hours: 2, attendees: 65 },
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
      total: '25%',
    },
    labTabletLessonsCount: { september: 100, october: 100, november: 100 },
    teacherInitiatives: [
      'Developed the Guide for Activating Technology Tools and published it to all members of the school community through the official platform (qstssdg.web.app).',
      '49 teachers earned the ClassPoint Certified Educator certificate after the certification workshop held at the school.',
      'The school earned Microsoft accreditation as a Microsoft Showcase School for 2026–2027.',
      'The school earned ClassPoint accreditation for 2026–2027.',
      '37 teachers earned the Microsoft Elevate Educator Expert certificate.',
      'Trained teachers, administrators and e-project coordinators at the new specialized schools to use educational systems and technology tools and to integrate them into teaching and learning.',
    ],
  },

  studentsDev: {
    domains: [
      'المهارات التقنية الأساسية',
      'الأمان الرقمي والوعي السيبراني',
      'المواطنة الرقمية',
    ],
    monthlyHours: { september: 2, october: 1, november: 1 },
    monthlyBeneficiaries: { september: 48, october: 200, november: 200 },
    workshops: [
      { id: 'sw-1', order: 1, name: 'المهارات التقنية الأساسية', date: '2/9/2026', category: 'إثرائية', hours: 2, attendees: 48 },
      { id: 'sw-2', order: 2, name: 'الأمان الرقمي والوعي السيبراني', date: '7/10/2026', category: 'إثرائية', hours: 1, attendees: 200 },
      { id: 'sw-3', order: 3, name: 'المواطنة الرقمية', date: '4/11/2026', category: 'إثرائية', hours: 1, attendees: 200 },
    ],
    initiatives: [
      'Delivered awareness workshops for all students on the AI Integration in Education Policy (ED-P01) in Computer Science and Scientific Research classes, using presentations and short explainer videos. All grades then completed an evaluation worksheet on the policy.',
      'Ran a Digital Citizenship workshop for Grade 9 students on the meaning of digital citizenship, the CIA triad of cybersecurity, and safe, responsible use of technology.',
      'Trained all new Grade 7 students on the Qatar Education System in one session, then followed up with a hands-on workshop on uploading worksheets and homework to the system.',
      'Held workshops for new Grade 9 students on the Qatar Education System, Microsoft Teams, OneDrive, cloud computing and live streaming, together with the Computer Science, Social Studies and Physical Education teachers.',
      'Held an orientation for teachers and students on the latest Qatar Education System updates and the rules for uploading lessons and assessments. Also published the Guide for Activating Technology Tools for students and parents on the official platform (qstssdg.web.app).',
      'Ran 14 model e-learning lessons during the semester in which students used a range of digital tools: PhET simulations, virtual reality (VR), Edpuzzle, ClassPoint, Desmos and AI tools. Some of these were paperless lessons held during Sustainability Week.',
      'Motivated students and tracked their skills and behavior on ClassDojo, with monthly certificates of appreciation for outstanding students.',
      "Supervised student research and technology projects in artificial intelligence and robotics, such as CoVision and HelmetVision, and helped students take part in competitions and exhibitions, including ITEX, WorldSkills, the Al-Saif Competition and the Teachers' Day Exhibition.",
      'Held remote review sessions on Microsoft Teams before the first-semester midterm exams to support continued learning.',
    ],
  },

  parentsDev: {
    domains: ['المواطنة الرقمية'],
    otherDomains: ['أسرة واعية رقمياً'],
    monthlyHours: { september: 0, october: 1, november: 0 },
    totalHours: 1,
    monthlyBeneficiaries: { september: 0, october: 180, november: 0 },
    totalBeneficiaries: 180,
    workshops: [
      { id: 'pw-1', order: 1, name: 'أسرة واعية رقمياً - المواطنة الرقمية', date: '11/10/2026', category: 'إثرائية', hours: 1, attendees: 180 },
    ],
    hasLeadingPractice: false,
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
        solution: 'التدريب المستمر على طول الفصل الدراسي الأول',
        implemented: true,
      },
      {
        id: 'ch-3',
        order: 3,
        challenge: 'تنوع لغات الهيئة التدريسية، ففيها عدد كبير من المعلمين الناطقين بغير العربية في مواد العلوم المتقدمة و AP و STEM',
        solution: 'إعداد المواد التدريبية والأدلة بلغتين.',
        implemented: true,
      },
      {
        id: 'ch-4',
        order: 4,
        challenge: 'سرعة الإنترنت والمنصات التعليمية الرقمية',
        solution: 'زيادة سرعة الإنترنت في المدرسة',
        implemented: false,
      },
    ],
    extraTasks: [
      'المشاركة في المسابقات والمشاريع البحثية والابتكارية',
      'المشاركة في تجهيزات المدارس التخصصية الجديدة وعددها ٤',
      'المشاركة في تبادل الخبرات مع المدارس الأخرى والتخصصية',
    ],
    motivations: [
      'تم تكريم المعلمين على التفعيل الجيد للحلول الإلكترونية',
      'تم تكريم الطلبة على التفعيل الجيد للحلول الإلكترونية',
    ],
    qesEndOfSemesterReportIssued: true,
  },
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
    title: `التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — ${cfg.label} ${academicYear}`,
    semesterKey,
    semester: cfg.label,
    academicYear,
    submittedDate: new Date().toISOString().split('T')[0],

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
      hasNewTeachers: true,
    },

    newTeachersDev: {
      newTeachersCount: 8,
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
  return {
    ...raw,
    id: getSemesterReportDocId(academicYear, semesterKey),
    academicYear,
    semesterKey,
    semester: cfg.label,
    title: `التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — ${cfg.label} ${academicYear}`,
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
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${docId}`);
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
    semester: cfg.label,
    title: `التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — ${cfg.label} ${report.academicYear}`,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${docId}`, JSON.stringify(payload));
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
