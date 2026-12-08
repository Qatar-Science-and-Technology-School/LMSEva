import {
  COLLECTIONS,
  getCollection,
  saveCollection,
  isAuthorizedToSave,
} from './firestoreDb';

export interface SelfDevTopicItem {
  id: string;
  order: number;
  hours: number;
  topic: string;
}

export interface MonthlyMetricRow {
  september: number;
  october: number;
  november: number;
  december: number;
}

export interface MonthlyPlanExecution {
  september: boolean;
  october: boolean;
  november: boolean;
  december: boolean;
}

export interface ReportWorkshopRow {
  id: string;
  order: number;
  name: string;
  date: string;
  category: string;
  hours: number;
  attendees: number;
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
  semester: string;
  academicYear: string;
  submittedDate: string;
  updatedAt?: string;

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
    eLearningLessonTeachersPercent: {
      september: string;
      october: string;
      november: string;
      december: string;
      total: string;
    }; // Q23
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

export const SEMESTER_1_2026_2027_DOC_ID = 'semester_report_2026_2027_s1';
const STORAGE_KEY = 'qstss_semester_report_2026_2027_s1_v1';

export const DEFAULT_SEMESTER_1_2026_2027_REPORT: SemesterReportData = {
  id: SEMESTER_1_2026_2027_DOC_ID,
  title: 'التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — الفصل الدراسي الأول ٢٠٢٦-٢٠٢٧',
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
      december: '0',
      total: '25%',
    },
    labTabletLessonsCount: { september: 100, october: 100, november: 100, december: 100 },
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
    monthlyHours: { september: 2, october: 1, november: 1, december: 0 },
    monthlyBeneficiaries: { september: 48, october: 200, november: 200, december: 0 },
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
    monthlyHours: { september: 0, october: 1, november: 0, december: 0 },
    totalHours: 1,
    monthlyBeneficiaries: { september: 0, october: 180, november: 0, december: 0 },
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

export function sumMonthlyRow(row: MonthlyMetricRow): number {
  return (Number(row.september) || 0) + (Number(row.october) || 0) + (Number(row.november) || 0) + (Number(row.december) || 0);
}

export async function loadSemesterReport(): Promise<SemesterReportData> {
  try {
    const docs = await getCollection<SemesterReportData>(COLLECTIONS.semesterReports);
    const found = docs.find((d: SemesterReportData) => d.id === SEMESTER_1_2026_2027_DOC_ID);
    if (found && found.basicInfo && found.staffDev) {
      return found;
    }
  } catch (err) {
    console.warn('Error loading semester report from Firestore:', err);
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SemesterReportData;
        if (parsed && parsed.basicInfo && parsed.staffDev) return parsed;
      }
    } catch {
      // ignore
    }
  }

  return structuredClone(DEFAULT_SEMESTER_1_2026_2027_REPORT);
}

export async function saveSemesterReport(report: SemesterReportData): Promise<boolean> {
  if (!isAuthorizedToSave()) {
    console.warn('[Permission Denied] Semester report save blocked.');
    return false;
  }

  const payload: SemesterReportData = {
    ...report,
    id: SEMESTER_1_2026_2027_DOC_ID,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  try {
    await saveCollection(COLLECTIONS.semesterReports, [payload]);
    return true;
  } catch (err) {
    console.warn('Failed to sync semester report to Firestore:', err);
    return false;
  }
}
