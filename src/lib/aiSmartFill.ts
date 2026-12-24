// =============================================================================
// Dual-Mode AI Auto-Fill Engine for All Forms Across the QSTSS LMS Platform
// مدرسة قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين - أم السنيم
//
// Mode 1 (Optional Live LLM): Calls official Gemini API (gemini-2.5-flash)
//   when the admin adds a Gemini API key in Settings (stored locally only).
// Mode 2 (Built-in Smart Engine): Instant, offline-ready contextual drafting
//   powered by our QSTSS domain templates (pdEventsEnrichment.ts) + tailored
//   generators for model lessons, LMS evaluations, operational actions, and PD plans.
//
// Privacy: NEVER sends teacher employeeId (QID) or email to any external API.
// =============================================================================

import {
  enrichEventMeeting,
  enrichWorkshop,
  enrichIndividualPD,
} from './pdEventsEnrichment';

const GEMINI_KEY_STORAGE = 'qstss_gemini_api_key';
const GEMINI_MODEL = 'gemini-2.5-flash';

export type AiEngineSource = 'gemini' | 'builtin';

export function getStoredGeminiApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredGeminiApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = key.trim();
    if (!clean) localStorage.removeItem(GEMINI_KEY_STORAGE);
    else localStorage.setItem(GEMINI_KEY_STORAGE, clean);
  } catch {
    // ignore storage errors
  }
}

export function isLiveGeminiEnabled(): boolean {
  return Boolean(getStoredGeminiApiKey() || process.env.NEXT_PUBLIC_GEMINI_API_KEY);
}

function getEffectiveApiKey(): string {
  return getStoredGeminiApiKey() || (process.env.NEXT_PUBLIC_GEMINI_API_KEY || '').trim();
}

async function callGeminiJson<T extends object>(
  systemContext: string,
  userPrompt: string,
  expectedKeys: (keyof T)[]
): Promise<Partial<T> | null> {
  const apiKey = getEffectiveApiKey();
  if (!apiKey) return null;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const promptText = [
      systemContext,
      '',
      userPrompt,
      '',
      `أعد النتيجة بصيغة كائن JSON فقط يحتوي بدقة على المفاتيح التالية كنصوص عربية احترافية واضحة (استخدم • لبداية كل نقطة مفصولة بسطر جديد عند الحاجة): ${expectedKeys.map(String).join(', ')}`,
    ].join('\n');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.45,
          responseMimeType: 'application/json',
        },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') return null;

    const cleaned: Record<string, string> = {};
    for (const k of expectedKeys) {
      const val = parsed[String(k)];
      if (typeof val === 'string' && val.trim()) {
        cleaned[String(k)] = val.trim();
      } else if (Array.isArray(val)) {
        cleaned[String(k)] = val.map((x) => `• ${String(x).replace(/^[•\-*\s]+/, '').trim()}`).join('\n');
      }
    }
    return Object.keys(cleaned).length > 0 ? (cleaned as T) : null;
  } catch {
    return null;
  }
}

export async function testGeminiApiKey(apiKey: string): Promise<{ ok: boolean; message: string }> {
  const clean = apiKey.trim();
  if (!clean) return { ok: false, message: 'يرجى إدخال مفتاح API أولاً.' };
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(clean)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'أجب بكلمة واحدة فقط: جاهز' }] }],
        generationConfig: { maxOutputTokens: 10 },
      }),
    });
    if (!res.ok) {
      return { ok: false, message: `تعذر الاتصال (HTTP ${res.status}). تحقق من صلاحية المفتاح.` };
    }
    return { ok: true, message: 'تم الاتصال بنجاح بمحرك Gemini 2.5 Flash!' };
  } catch {
    return { ok: false, message: 'تعذر الاتصال بالشبكة أثناء اختبار المفتاح.' };
  }
}

const SCHOOL_CONTEXT =
  'أنت خبير تربوي وتقني في مدرسة قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين (QSTSS) التابعة لوزارة التربية والتعليم والتعليم العالي بدولة قطر، وتصيغ المحتوى بلغة عربية رسمية دقيقة ومباشرة قابلة للتوثيق الإداري والطباعة.';

// ─── 1. Events & Meetings (الفعاليات والاجتماعات) ────────────────────────────
export interface EventAiResult {
  objectivesText: string;
  agendaText: string;
  outcomesText: string;
  recommendationsText: string;
  impact: string;
  followUpPlan: string;
  notes: string;
}

export async function generateEventMeetingAiFields(ctx: {
  title: string;
  category: string;
  type?: string;
  nature?: string;
  targetAudience?: string;
  participantsCount?: number;
  location?: string;
  organizer?: string;
}): Promise<{ data: EventAiResult; source: AiEngineSource }> {
  const title = ctx.title.trim() || 'الفعالية المدرسية';
  const fallbackItem = enrichEventMeeting({
    id: 'tmp',
    title,
    category: (ctx.category || 'فعالية') as any,
    type: (ctx.type || 'داخلي') as any,
    nature: (ctx.nature || 'اجتماع عمل') as any,
    date: '',
    location: ctx.location || 'مقر المدرسة',
    targetAudience: ctx.targetAudience || 'الفئة المستهدفة',
    participantsCount: ctx.participantsCount || 0,
    organizer: ctx.organizer || 'قسم التعليم الإلكتروني والحلول الرقمية',
    status: 'قادمة',
    objectives: [],
    agenda: [],
    outcomes: [],
    recommendations: [],
    impact: '',
    followUpPlan: '',
    notes: '',
    academicYear: '2026-2027',
    createdAt: '',
  });

  const builtin: EventAiResult = {
    objectivesText: (fallbackItem.objectives || []).map((x) => `• ${x}`).join('\n'),
    agendaText: (fallbackItem.agenda || []).map((x) => `• ${x}`).join('\n'),
    outcomesText: (fallbackItem.outcomes || []).map((x) => `• ${x}`).join('\n'),
    recommendationsText: (fallbackItem.recommendations || []).map((x) => `• ${x}`).join('\n'),
    impact: fallbackItem.impact || '',
    followUpPlan: fallbackItem.followUpPlan || '',
    notes: fallbackItem.notes || '',
  };

  const live = await callGeminiJson<EventAiResult>(
    SCHOOL_CONTEXT,
    `أنشئ محتوى توثيق رسمي لـ (${ctx.category}) بعنوان: "${title}"، النوع: ${ctx.type || 'داخلي'}، الفئة المستهدفة: ${ctx.targetAudience || 'المستهدفون'}، عدد المشاركين: ${ctx.participantsCount || 'غير محدد'}، المكان: ${ctx.location || 'مقر المدرسة'}، الجهة المنظمة: ${ctx.organizer || 'قسم التعليم الإلكتروني'}.`,
    [
      'objectivesText',
      'agendaText',
      'outcomesText',
      'recommendationsText',
      'impact',
      'followUpPlan',
      'notes',
    ]
  );

  if (live) {
    return { data: { ...builtin, ...live }, source: 'gemini' };
  }
  return { data: builtin, source: 'builtin' };
}

// ─── 2. Group Workshops (الورش التدريبية الجماعية) ───────────────────────────
export interface WorkshopAiResult {
  objectives: string;
  keyPoints: string;
  recommendations: string;
  impact: string;
  followUpMethods: string;
  followUpTimeline: string;
  summaryAr: string;
  summaryEn: string;
}

export async function generateWorkshopAiFields(ctx: {
  titleAr: string;
  titleEn?: string;
  category?: string;
  targetAudience?: string;
  hours?: string;
  venue?: string;
  deliveryMethod?: string;
}): Promise<{ data: WorkshopAiResult; source: AiEngineSource }> {
  const titleAr = ctx.titleAr.trim() || 'ورشة عمل تدريبية';
  const enriched = enrichWorkshop({
    id: 'tmp',
    titleAr,
    titleEn: ctx.titleEn || '',
    category: ctx.category || 'تطوير مهني',
    targetAudience: ctx.targetAudience || 'المعلمون',
    hours: ctx.hours || '2',
    venue: ctx.venue || 'مدرسة قطر للعلوم والتكنولوجيا',
    deliveryMethod: ctx.deliveryMethod || 'حضوري',
  } as any);

  const builtin: WorkshopAiResult = {
    objectives: enriched.objectives || '',
    keyPoints: enriched.keyPoints || '',
    recommendations: enriched.recommendations || '',
    impact: enriched.impact || '',
    followUpMethods: enriched.followUpMethods || '',
    followUpTimeline: enriched.followUpTimeline || '',
    summaryAr: enriched.summaryAr || '',
    summaryEn: enriched.summaryEn || '',
  };

  const live = await callGeminiJson<WorkshopAiResult>(
    SCHOOL_CONTEXT,
    `أنشئ محتوى تقرير ورشة تدريبية رسمية بعنوان: "${titleAr}"${ctx.titleEn ? ` (${ctx.titleEn})` : ''}، التصنيف: ${ctx.category || 'تطوير مهني'}، الفئة المستهدفة: ${ctx.targetAudience || 'المعلمون'}، المدة: ${ctx.hours || '2'} ساعة، المكان: ${ctx.venue || 'المدرسة'}، طريقة التقديم: ${ctx.deliveryMethod || 'حضوري'}. اجعل summaryEn باللغة الإنجليزية المهنية.`,
    [
      'objectives',
      'keyPoints',
      'recommendations',
      'impact',
      'followUpMethods',
      'followUpTimeline',
      'summaryAr',
      'summaryEn',
    ]
  );

  if (live) return { data: { ...builtin, ...live }, source: 'gemini' };
  return { data: builtin, source: 'builtin' };
}

// ─── 3. Individual PD Session (التدريب الفردي) ────────────────────────────────
export interface IndividualPDAiResult {
  objectives: string;
  keyPoints: string;
  outcomes: string;
  recommendations: string;
  impact: string;
  notes: string;
}

export async function generateIndividualPDAiFields(ctx: {
  skillProvided: string;
  trainingType?: string;
  department?: string;
  durationMinutes?: number;
}): Promise<{ data: IndividualPDAiResult; source: AiEngineSource }> {
  const skill = ctx.skillProvided.trim() || 'تفعيل الأدوات الرقمية';
  const enriched = enrichIndividualPD({
    id: 'tmp',
    skillProvided: skill,
    trainingType: (ctx.trainingType || 'تدريب فردي') as any,
    department: ctx.department || 'الهيئة التدريسية',
    durationMinutes: ctx.durationMinutes || 20,
  } as any);

  const builtin: IndividualPDAiResult = {
    objectives: enriched.objectives || '',
    keyPoints: enriched.keyPoints || '',
    outcomes: enriched.outcomes || '',
    recommendations: enriched.recommendations || '',
    impact: enriched.impact || '',
    notes: enriched.notes || '',
  };

  const live = await callGeminiJson<IndividualPDAiResult>(
    SCHOOL_CONTEXT,
    `أنشئ محتوى توثيق جلسة تدريب فردي (${ctx.trainingType || 'تدريب فردي'}) حول المهارة: "${skill}" لقسم: ${ctx.department || 'الهيئة التدريسية'} بمدة ${ctx.durationMinutes || 20} دقيقة. لا تذكر أي أسماء أو أرقام شخصية.`,
    ['objectives', 'keyPoints', 'outcomes', 'recommendations', 'impact', 'notes']
  );

  if (live) return { data: { ...builtin, ...live }, source: 'gemini' };
  return { data: builtin, source: 'builtin' };
}

// ─── 4. Model Lesson Evaluation (تقييم حصة التعليم الإلكتروني) ───────────────
export interface ModelLessonAiResult {
  strengths: string;
  improvements: string;
  recommendations: string;
}

export async function generateModelLessonAiFields(ctx: {
  subject?: string;
  classGrade?: string;
  toolsUsed?: string;
  overallScore?: number; // out of 10
}): Promise<{ data: ModelLessonAiResult; source: AiEngineSource }> {
  const tools = ctx.toolsUsed?.trim() || 'نظام قطر للتعليم والأدوات الرقمية التفاعلية';
  const score = ctx.overallScore ?? 8;
  const builtin: ModelLessonAiResult =
    score >= 8.5
      ? {
          strengths: `• توظيف فاعل ومنظم لـ ${tools} في دعم أهداف الدرس.\n• تفاعل واضح ومشاركة إيجابية من طلبة ${ctx.classGrade || 'الصف'} خلال الأنشطة الرقمية.\n• وضوح تسلسل المحتوى وتقديم تغذية راجعة فورية للطلبة.`,
          improvements: `• التوسع في تصميم مهام تمايزية رقمية تراعي الفروق الفردية والطلبة المتفوقين.\n• توثيق أثر الأنشطة الرقمية على نواتج التعلم في ختام الحصة بشكل أوسع.`,
          recommendations: `• مشاركة تجربة الحصة النموذجية كممارسة متميزة مع معلمي قسم ${ctx.subject || 'المادة'}.\n• مواصلة تنويع أدوات التقويم البنائي الرقمي لقياس فهم الطلبة لحظياً.`,
        }
      : {
          strengths: `• جهد واضح في دمج ${tools} ضمن خطوات الحصة الدراسية.\n• التزام بتنظيم عناصر الدرس ومتابعة انضباط الطلبة أثناء استخدام الأجهزة.`,
          improvements: `• تعميق مستوى التوظيف التكنولوجي (وفق إطار SAMR) ليكون أكثر تفاعلية بدلاً من العرض فقط.\n• تعزيز إدارة الوقت المخصص للأنشطة الرقمية والتحقق الفوري من فهم الطلبة.`,
          recommendations: `• عقد جلسة دعم فردي قصيرة لتطوير الأنشطة التفاعلية والتقويم الفوري داخل الحصة.\n• تنفيذ حصة متابعة خلال أسبوعين لرصد التحسن في مشاركة الطلبة الرقمية.`,
        };

  const live = await callGeminiJson<ModelLessonAiResult>(
    SCHOOL_CONTEXT,
    `أنشئ تغذية راجعة مهنية لحصة تعليم إلكتروني نموذجية في مادة "${ctx.subject || 'تخصصية'}" للصف "${ctx.classGrade || 'الثانوي'}"، الأدوات المستخدمة: "${tools}"، التقييم العام: ${score} من 10.`,
    ['strengths', 'improvements', 'recommendations']
  );

  if (live) return { data: { ...builtin, ...live }, source: 'gemini' };
  return { data: builtin, source: 'builtin' };
}

// ─── 5. QES / LMS Evaluation (تقييم نظام قطر للتعليم) ────────────────────────
export interface EvaluationAiResult {
  strengths: string;
  improvementAreas: string;
  recommendations: string;
  actionPlan: string;
}

export async function generateEvaluationAiFields(ctx: {
  month?: string;
  totalScore?: number;
  subject?: string;
  weakCriteria?: string[];
}): Promise<{ data: EvaluationAiResult; source: AiEngineSource }> {
  const score = ctx.totalScore ?? 80;
  const weakList = ctx.weakCriteria && ctx.weakCriteria.length > 0 ? ctx.weakCriteria : [];
  const weakText = weakList.join('، ');

  const builtin: EvaluationAiResult = {
    strengths:
      score >= 85
        ? `• التزام متميز بتفعيل نظام قطر للتعليم خلال شهر ${ctx.month || 'الحالي'} (مؤشر ${score}%).\n• انتظام رفع الدروس والتقييمات وتقديم التغذية الراجعة للطلبة.\n• توظيف فاعل للأدوات التفاعلية الرقمية في مادة ${ctx.subject || 'التخصص'}.`
        : `• استمرار تفعيل العناصر الأساسية على نظام قطر للتعليم خلال شهر ${ctx.month || 'الحالي'}.\n• قابلية واضحة لتطوير مؤشرات التفاعل والتصحيح الإلكتروني.`,
    improvementAreas:
      weakList.length > 0
        ? weakList.map((w) => `• رفع مؤشر الأداء في بند: ${w}.`).join('\n')
        : `• الاستمرار في رفع نسب حل الطلبة للتقييمات الأسبوعية.\n• توثيق مزيد من الأنشطة التفاعلية والإثرائية على المنصة.`,
    recommendations:
      score >= 85
        ? `• الحفاظ على مستوى التميز ومشاركة الممارسات الناجحة مع زملاء القسم.\n• دمج أدوات الذكاء الاصطناعي والأنشطة التمايزية لتعزيز دافعية الطلبة.`
        : `• جدولة جلسة دعم فني فردية لمعالجة الفجوات في ${weakText || 'رفع الدروس والتقييمات'}.\n• المتابعة الأسبوعية لتصحيح التسليمات وتفعيل التنبيهات للطلبة المتأخرين.`,
    actionPlan:
      score >= 85
        ? `• الاستمرار على وتيرة الرصد الأسبوعي وتعميم النماذج المتميزة خلال الشهر القادم.`
        : `• تطبيق خطة تحسين لمدة 4 أسابيع تشمل جلسة تدريب فردي ومتابعة أسبوعية لمؤشرات المنصة.`,
  };

  const live = await callGeminiJson<EvaluationAiResult>(
    SCHOOL_CONTEXT,
    `صغ تغذية راجعة لتقييم معلم في نظام قطر للتعليم (LMS) لشهر ${ctx.month || 'الحالي'} بمادة ${ctx.subject || 'التخصص'}، النتيجة الكلية: ${score}%${weakText ? `، البنود التي تحتاج دعماً: ${weakText}` : ''}. لا تذكر أسماء أو أرقاماً شخصية.`,
    ['strengths', 'improvementAreas', 'recommendations', 'actionPlan']
  );

  if (live) return { data: { ...builtin, ...live }, source: 'gemini' };
  return { data: builtin, source: 'builtin' };
}

// ─── 6. Operational / Strategic Plan Action ──────────────────────────────────
export interface OperationalActionAiResult {
  notes: string;
  targetAudience: string;
}

export async function generateOperationalActionAiFields(ctx: {
  title: string;
  objectiveTitle?: string;
}): Promise<{ data: OperationalActionAiResult; source: AiEngineSource }> {
  const title = ctx.title.trim() || 'الإجراء التنفيذي';
  const builtin: OperationalActionAiResult = {
    targetAudience: 'الهيئة التدريسية ومنسقو الأقسام الأكاديمية والطلبة المعنيون',
    notes: `• الهدف: تنفيذ «${title}» بما يخدم الهدف الاستراتيجي (${ctx.objectiveTitle || 'التمكين الرقمي'}).\n• مؤشر التحقق: استكمال التوثيق والأدلة والشواهد بنسبة إنجاز ≥ 90%.\n• الأثر المتوقع: رفع جودة التفعيل الرقمي وتحسين الممارسات التعليمية داخل المدرسة.`,
  };

  const live = await callGeminiJson<OperationalActionAiResult>(
    SCHOOL_CONTEXT,
    `صغ الفئة المستهدفة وملاحظات التنفيذ ومؤشرات التحقق والأثر لإجراء في الخطة الإجرائية بعنوان: "${title}" ضمن الهدف: "${ctx.objectiveTitle || 'التعليم الإلكتروني والحلول الرقمية'}".`,
    ['targetAudience', 'notes']
  );

  if (live) return { data: { ...builtin, ...live }, source: 'gemini' };
  return { data: builtin, source: 'builtin' };
}

// ─── 7. PD Plan Row (خطة التطوير المهني) ──────────────────────────────────────
export interface PDPlanRowAiResult {
  procedure: string;
  followUp: string;
}

export async function generatePDPlanRowAiFields(ctx: {
  title: string;
  targetAudience?: string;
  rowType?: string;
}): Promise<{ data: PDPlanRowAiResult; source: AiEngineSource }> {
  const title = ctx.title.trim() || 'برنامج تطوير مهني';
  const audience = ctx.targetAudience || 'معلمو المدرسة';
  const builtin: PDPlanRowAiResult = {
    procedure: `• تنفيذ «${title}» بأسلوب تطبيقي عملي موجّه لـ ${audience} مع إنتاج مخرجات صفية قابلة للاستخدام المباشر وتوزيع أدلة مرجعية.`,
    followUp: `• متابعة التطبيق الميداني عبر الزيارات الصفية وتحليل الوثائق وتقارير نظام قطر للتعليم خلال أسبوعين من التنفيذ، وقياس أثر التدريب على الأداء.`,
  };

  const live = await callGeminiJson<PDPlanRowAiResult>(
    SCHOOL_CONTEXT,
    `صغ الإجراء التنفيذي وآلية المتابعة وقياس الأثر لبند في خطة التطوير المهني بعنوان: "${title}" (${ctx.rowType || 'ورشة جماعية'}) موجّه إلى: ${audience}.`,
    ['procedure', 'followUp']
  );

  if (live) return { data: { ...builtin, ...live }, source: 'gemini' };
  return { data: builtin, source: 'builtin' };
}
