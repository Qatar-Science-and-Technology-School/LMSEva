// ============================================================================
// Official PDF Printer: Comprehensive Semester 1 QES Report (2026–2027)
// التقرير الشامل الفصلي لنظام قطر للتعليم — الفصل الدراسي الأول ٢٠٢٦–٢٠٢٧م
// Renders on Official QSTSS / MOEH A4 Portrait Letterhead
// ============================================================================

import {
  SEMESTER1_2026_LMS_METRICS,
  SEMESTER1_2026_DATA_SOURCES,
  SEMESTER1_2026_QUALITY_NOTES,
  SEMESTER1_2026_GRADE_STATS,
  SEMESTER1_2026_SECTIONS_STATS,
  SEMESTER1_2026_SUBJECTS_STATS,
  SEMESTER1_2026_OUTCOMES_LINKING,
  SEMESTER1_2026_TEACHER_MATRIX,
  SEMESTER1_2026_DISTINGUISHED_6,
  SEMESTER1_2026_TEACHERS,
  SEMESTER1_2026_TOP_15_BACKLOG,
  SEMESTER1_2026_LOW_SOLVE_37,
  SEMESTER1_2026_ALL_137_RECORDS,
  SEMESTER1_2026_STUDENT_LEADERBOARD_BY_GRADE,
  SEMESTER1_2026_STUDENT_LEVEL_DIST,
  SEMESTER1_2026_TOP_10_STUDENTS,
  SEMESTER1_2026_TOP_3_PER_GRADE,
  SEMESTER1_2026_STUDENT_CUMULATIVE_LEADERS,
  SEMESTER1_2026_TEACHER_LEVEL_DIST,
  SEMESTER1_2026_TOP_10_TEACHERS_LEVEL,
  SEMESTER1_2026_LEADERBOARD_POLICY_NOTE,
  SEMESTER1_2026_STRENGTHS,
  SEMESTER1_2026_OPPORTUNITIES,
  SEMESTER1_2026_ACTION_PLAN_9,
} from './lmsReportSemester1_2026';
import { openLetterheadPrintWindow } from './letterhead';

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pctTone(val: number | null | undefined, high = 80, mid = 50): string {
  if (val === null || val === undefined) return 'color:#64748B;';
  if (val >= high) return 'color:#065F46;background:#ECFDF5;';
  if (val >= mid) return 'color:#92400E;background:#FFFBEB;';
  return 'color:#991B1B;background:#FEF2F2;';
}

function barSvg(items: { label: string; value: number; max?: number; color?: string }[], title: string, height = 165): string {
  const W = 540;
  const H = height;
  const padL = 32;
  const padR = 14;
  const padT = 18;
  const padB = 34;
  const cW = W - padL - padR;
  const cH = H - padT - padB;
  const maxV = Math.max(1, ...items.map(i => i.max ?? i.value));
  const slot = cW / items.length;
  const bw = Math.min(30, slot * 0.62);

  const bars = items
    .map((it, idx) => {
      const cx = padL + idx * slot + slot / 2;
      const h = (it.value / maxV) * cH;
      const y = padT + cH - h;
      return `
        <rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" fill="${it.color || '#0E7490'}" rx="2" />
        <text x="${cx}" y="${Math.max(10, y - 4)}" text-anchor="middle" font-size="8" font-weight="800" fill="#0F2044">${it.value}</text>
        <text x="${cx}" y="${padT + cH + 14}" text-anchor="middle" font-size="7.6" font-weight="700" fill="#334155">${esc(it.label)}</text>
      `;
    })
    .join('');

  return `
    <div style="text-align:center;margin:8px 0;">
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:520px;height:auto;display:block;margin:0 auto;" dir="ltr">
        <line x1="${padL}" y1="${padT + cH}" x2="${W - padR}" y2="${padT + cH}" stroke="#CBD5E1" stroke-width="1" />
        ${bars}
      </svg>
      <div style="font-size:7.6pt;color:#64748B;font-weight:700;margin-top:2px;">${esc(title)}</div>
    </div>
  `;
}

function secHdr(num: string, title: string): string {
  return `<div class="sec-hdr avoid-break"><span class="sec-num">${esc(num)}</span><span class="sec-title">${esc(title)}</span></div>`;
}

export function printSemester1QesComprehensiveReport(): void {
  if (typeof window === 'undefined') return;
  const m = SEMESTER1_2026_LMS_METRICS;

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>التقرير الشامل الفصلي لنظام قطر للتعليم — الفصل الدراسي الأول 2026–2027م</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'Cairo', 'Segoe UI', Arial, sans-serif; color: #1E293B; direction: rtl; margin: 0; font-size: 7.8pt; line-height: 1.42; }
    .avoid-break { page-break-inside: avoid; break-inside: avoid; }
    .page-break { page-break-before: always; break-before: page; }
    .tc { text-align: center !important; }
    .b { font-weight: 800; }
    .cover { text-align: center; padding: 26mm 8mm 8mm; }
    .cover-kicker { color: #0E7490; font-size: 10pt; font-weight: 800; margin-bottom: 10px; }
    .cover-h1 { color: #0F2044; font-size: 27pt; font-weight: 900; line-height: 1.22; margin: 0; }
    .cover-h2 { color: #7A1E3A; font-size: 16pt; font-weight: 900; margin: 8px 0 12px; }
    .cover-rule { width: 95px; height: 3.5px; background: #0E7490; margin: 0 auto 14px; border-radius: 2px; }
    .cover-desc { max-width: 520px; margin: 0 auto 18px; color: #475569; font-size: 9.2pt; font-weight: 600; line-height: 1.7; }
    .cover-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 20px; }
    .ckpi { background: #F8FAFC; border: 1px solid #E2E8F0; border-top: 3.5px solid #0F2044; border-radius: 8px; padding: 10px 6px; }
    .ckpi.t2 { border-top-color: #0E7490; } .ckpi.t3 { border-top-color: #7A1E3A; }
    .ckpi-v { font-size: 19pt; font-weight: 900; color: #0F2044; line-height: 1.1; }
    .ckpi.t2 .ckpi-v { color: #0E7490; } .ckpi.t3 .ckpi-v { color: #7A1E3A; }
    .ckpi-l { font-size: 8.2pt; font-weight: 800; color: #1E293B; margin-top: 3px; }
    .ckpi-s { font-size: 6.7pt; color: #64748B; font-weight: 600; margin-top: 2px; }
    .meta-tbl { width: 100%; border-collapse: collapse; margin-top: 10px; border: 1px solid #E2E8F0; }
    .meta-tbl td { padding: 8px 11px; border-bottom: 1px solid #E2E8F0; font-size: 8.8pt; }
    .meta-tbl td.k { width: 28%; background: #F1F5F9; color: #0F2044; font-weight: 800; }
    .meta-tbl td.v { background: #fff; color: #334155; font-weight: 600; }

    .sec-hdr { display: flex; align-items: center; gap: 10px; background: #0F2044; color: #fff; padding: 6px 12px; border-radius: 6px; margin: 12px 0 8px; }
    .sec-num { background: #0E7490; color: #fff; font-weight: 900; font-size: 10.5pt; padding: 2px 8px; border-radius: 5px; }
    .sec-title { font-weight: 900; font-size: 11.2pt; }

    .kpi-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; margin: 8px 0 10px; }
    .mkpi { background: #F8FAFC; border: 1px solid #E2E8F0; border-top: 3px solid #0E7490; border-radius: 7px; padding: 7px 6px; text-align: center; }
    .mkpi.maroon { border-top-color: #7A1E3A; } .mkpi.navy { border-top-color: #0F2044; }
    .mkpi-v { font-size: 14pt; font-weight: 900; color: #0F2044; line-height: 1.1; }
    .mkpi.maroon .mkpi-v { color: #7A1E3A; } .mkpi .mkpi-v { color: #0E7490; }
    .mkpi-l { font-size: 7.2pt; font-weight: 800; color: #1E293B; margin-top: 2px; }
    .mkpi-s { font-size: 6.4pt; color: #64748B; font-weight: 600; }

    table.dt { width: 100%; border-collapse: collapse; margin: 5px 0 9px; font-size: 7.1pt; }
    table.dt th { background: #0F2044 !important; color: #fff !important; padding: 4px 4px; border: 1px solid #0B1936; font-weight: 800; text-align: center; }
    table.dt td { padding: 3.5px 4px; border: 1px solid #CBD5E1; vertical-align: middle; }
    table.dt tr:nth-child(even) td { background: #F8FAFC; }
    table.dt tr.tot td { background: #E2E8F0 !important; font-weight: 900; color: #0F2044; border-top: 2px solid #0F2044; }
    table.dt.compact { font-size: 6.35pt; }
    table.dt.compact th, table.dt.compact td { padding: 2.3px 3px; }

    .sub-h { font-size: 8.6pt; font-weight: 900; color: #0F2044; border-right: 3.5px solid #0E7490; padding-right: 7px; margin: 9px 0 4px; }
    .bul-list { margin: 3px 0 7px; padding: 0 16px 0 0; }
    .bul-list li { font-size: 7.5pt; color: #334155; font-weight: 600; padding: 1.5px 0; line-height: 1.48; }
    .note-box { background: #E0F2FE; border: 1px solid #BAE6FD; border-right: 4px solid #0284C7; border-radius: 6px; padding: 6px 10px; font-size: 7.3pt; color: #0C4A6E; font-weight: 700; margin: 6px 0; line-height: 1.55; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; margin: 6px 0; }
    .matrix-card { border: 1px solid #CBD5E1; border-radius: 7px; padding: 7px 9px; font-size: 7.2pt; }
    .matrix-card.green { background: #ECFDF5; border-color: #A7F3D0; }
    .matrix-card.amber { background: #FFFBEB; border-color: #FDE68A; }
    .matrix-card.blue { background: #F0F9FF; border-color: #BAE6FD; }
    .matrix-card.red { background: #FEF2F2; border-color: #FECACA; }
    .stack-bar { display: flex; height: 22px; border-radius: 5px; overflow: hidden; margin: 4px 0; border: 1px solid #E2E8F0; }
    .stack-seg { display: flex; align-items: center; justify-content: center; color: #fff; font-size: 7pt; font-weight: 900; }
    .sig-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 16px; border-top: 2px solid #0F2044; padding-top: 10px; text-align: center; }
    .sig-box { background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 7px; padding: 9px 6px; }
    .sig-role { font-size: 7.5pt; color: #64748B; font-weight: 700; }
    .sig-name { font-size: 9.2pt; color: #0F2044; font-weight: 900; margin: 3px 0 8px; }
  </style>
</head>
<body>

  <!-- COVER -->
  <div class="cover">
    <div class="cover-kicker">التعليم الإلكتروني والحلول الرقمية | منسق المشاريع الإلكترونية</div>
    <h1 class="cover-h1">التقرير الشامل الفصلي<br/>لنظام قطر للتعليم</h1>
    <div class="cover-h2">الفصل الدراسي الأول 2026–2027م</div>
    <div class="cover-rule"></div>
    <p class="cover-desc">تقرير إحصائي تحليلي لمؤشرات التقييمات الإلكترونية ولوحتَي صدارة الطلبة والمعلمين، على مستوى الصفوف والشعب والمواد الدراسية والمعلمين، مقارنةً بمؤشرات الأداء المعتمدة في خطة تفعيل نظام قطر للتعليم.</p>
    <div class="cover-kpis">
      <div class="ckpi"><div class="ckpi-v">137</div><div class="ckpi-l">مادة دراسية مفعّلة</div><div class="ckpi-s">في 20 شعبة و5 صفوف</div></div>
      <div class="ckpi t2"><div class="ckpi-v">1,040</div><div class="ckpi-l">تقييماً مُسنداً</div><div class="ckpi-s">من أصل 1,167 تقييماً منشأً</div></div>
      <div class="ckpi t3"><div class="ckpi-v">11,369</div><div class="ckpi-l">تسليماً طلابياً</div><div class="ckpi-s">من 281 طالباً</div></div>
      <div class="ckpi"><div class="ckpi-v">74.0%</div><div class="ckpi-l">نسبة حل التقييمات</div><div class="ckpi-s">المستهدف 80%</div></div>
    </div>
    <table class="meta-tbl">
      <tr><td class="k">المدرسة</td><td class="v">مدرسة قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين – أم السنيم</td></tr>
      <tr><td class="k">الفترة المشمولة</td><td class="v">الفصل الدراسي الأول: من 23 أغسطس إلى 19 ديسمبر 2026م</td></tr>
      <tr><td class="k">تاريخ استخراج البيانات</td><td class="v">السبت 19 ديسمبر 2026م</td></tr>
      <tr><td class="k">مصدر البيانات</td><td class="v">نظام قطر للتعليم: تقارير التقييمات المجمعة، ولوحة صدارة الطلاب، ولوحة صدارة المعلمين</td></tr>
      <tr><td class="k">إعداد</td><td class="v">م. أحمد عادل طبيشات – منسق المشاريع الإلكترونية</td></tr>
    </table>
  </div>

  <!-- 01 EXECUTIVE SUMMARY -->
  <div class="page-break"></div>
  ${secHdr('01', 'الملخص التنفيذي')}
  <p style="font-size:8pt;font-weight:600;color:#334155;margin:0 0 8px;">يستعرض هذا التقرير حصيلة تفعيل نظام قطر للتعليم في المدرسة خلال الفصل الدراسي الأول من العام الأكاديمي 2026–2027م، استناداً إلى التقارير المستخرجة من النظام بتاريخ 19 ديسمبر 2026م، ويقيس الأداء مقابل مؤشرات خطة تفعيل النظام والدليل الإجرائي.</p>
  <div class="kpi-grid-4 avoid-break">
    <div class="mkpi navy"><div class="mkpi-v">137</div><div class="mkpi-l">مادة دراسية مفعّلة</div><div class="mkpi-s">35 معلماً · 17 مقرراً</div></div>
    <div class="mkpi"><div class="mkpi-v">1,167</div><div class="mkpi-l">تقييماً مُنشأً</div><div class="mkpi-s">أُسند منها 1,040 (89.1%)</div></div>
    <div class="mkpi maroon"><div class="mkpi-v">11,369</div><div class="mkpi-l">تسليماً طلابياً</div><div class="mkpi-s">صُحّح منها 9,598</div></div>
    <div class="mkpi navy"><div class="mkpi-v">74.0%</div><div class="mkpi-l">نسبة حل التقييمات</div><div class="mkpi-s">المستهدف 80%</div></div>
    <div class="mkpi maroon"><div class="mkpi-v">84.4%</div><div class="mkpi-l">نسبة إتمام التصحيح</div><div class="mkpi-s">1,771 بانتظار التصحيح</div></div>
    <div class="mkpi"><div class="mkpi-v">0.65</div><div class="mkpi-l">تقييم أسبوعياً لكل مادة</div><div class="mkpi-s">المستهدف ≥ 1.00</div></div>
    <div class="mkpi navy"><div class="mkpi-v">19.2%</div><div class="mkpi-l">ربط بنتاجات التعلم</div><div class="mkpi-s">224 تقييماً مرتبطاً</div></div>
    <div class="mkpi maroon"><div class="mkpi-v">68.9%</div><div class="mkpi-l">مشاركة لوحة الصدارة</div><div class="mkpi-s">195 من 283 طالباً</div></div>
  </div>
  <div class="sub-h">أبرز النتائج</div>
  <ul class="bul-list">
    <li><strong>تفعيل شامل للنظام:</strong> فُعّلت 137 مادة دراسية لـ 35 معلماً و281 طالباً موزعين على 20 شعبة، وأُنشئ 1,167 تقييماً أُسند منها 1,040 (89.1%).</li>
    <li><strong>تفاعل طلابي قريب من المستهدف:</strong> بلغت نسبة الحل 74.0% مقابل 80%، وحققت 50 مادة (36.5%) المستهدف. تقاربت الصفوف 7–11 (76.4%–77.8%)، بينما انخفض الصف الثاني عشر إلى 54.2%.</li>
    <li><strong>التصحيح:</strong> صُحّح 9,598 تسليماً (84.4%) واكتمل التصحيح في 64 مادة، بينما يتركز 78.6% من المتأخرات (1,392 من 1,771) في علم الحاسوب (689)، والمختبرات التخصصية (526)، وعلم الحاسوب المتقدم AP (177).</li>
    <li><strong>الإسناد الأسبوعي:</strong> المعدل 0.65 تقييم أسبوعياً لكل مادة؛ حققت 36 مادة (26.3%) المعيار وبقي 127 تقييماً دون إسناد.</li>
    <li><strong>الربط بنتاجات التعلم:</strong> 224 تقييماً (19.2%) — اللغة العربية 169 (75.4%)، التربية الإسلامية 55.</li>
    <li><strong>لوحة صدارة الطلاب:</strong> حصد 195 طالباً (68.9%) نقاطاً منذ 13 ديسمبر 2026م، وتجاوز 208 طالباً (73.5%) المستوى صفر، وأقل الصفوف الصف العاشر (29.7%).</li>
    <li><strong>لوحة صدارة المعلمين:</strong> تجاوز 23 معلماً من 57 (40.4%) المستوى صفر، و4 معلمين حصدوا نقاطاً منذ 14 ديسمبر 2026م.</li>
  </ul>

  <!-- 02 METHODOLOGY -->
  ${secHdr('02', 'منهجية التقرير ومصادر البيانات')}
  <table class="dt avoid-break">
    <thead><tr><th>م</th><th>الملف</th><th>نوع التقرير</th><th>المحتوى</th><th>السجلات</th><th>المعالجة</th></tr></thead>
    <tbody>${SEMESTER1_2026_DATA_SOURCES.map(s => `<tr><td class="tc b">${s.id}</td><td class="tc" dir="ltr">${esc(s.file)}</td><td class="tc b">${esc(s.type)}</td><td>${esc(s.content)}</td><td class="tc b">${s.records}</td><td class="tc">${esc(s.handling)}</td></tr>`).join('')}</tbody>
  </table>
  <ul class="bul-list">${SEMESTER1_2026_QUALITY_NOTES.map(n => `<li>${esc(n)}</li>`).join('')}</ul>

  <!-- 03 OVERALL INDICATORS -->
  <div class="page-break"></div>
  ${secHdr('03', 'المؤشرات العامة للتقييمات الإلكترونية')}
  <table class="dt avoid-break">
    <thead><tr><th>المؤشر</th><th>القيمة المحققة</th><th>المستهدف</th><th>الحالة</th></tr></thead>
    <tbody>
      <tr><td class="b">نسبة حل التقييمات (التفاعل الطلابي)</td><td class="tc b">74.0%</td><td class="tc">80%</td><td class="tc b" style="background:#FFFBEB;color:#92400E;">قريب من المستهدف</td></tr>
      <tr><td class="b">نسبة إتمام التصحيح</td><td class="tc b">84.4%</td><td class="tc">100%</td><td class="tc b" style="background:#FFFBEB;color:#92400E;">جزئي</td></tr>
      <tr><td class="b">المعدل الأسبوعي للتقييمات المسندة لكل مادة</td><td class="tc b">0.65</td><td class="tc">1.00</td><td class="tc b" style="background:#FEF2F2;color:#991B1B;">دون المستهدف</td></tr>
      <tr><td class="b">المواد المحققة لمستهدف التفاعل</td><td class="tc b">50 من 137 (36.5%)</td><td class="tc">جميع المواد</td><td class="tc b" style="background:#FFFBEB;color:#92400E;">يحتاج تعزيزاً</td></tr>
      <tr><td class="b">المواد مكتملة التصحيح</td><td class="tc b">64 من 137 (46.7%)</td><td class="tc">جميع المواد</td><td class="tc b" style="background:#FFFBEB;color:#92400E;">يحتاج تعزيزاً</td></tr>
      <tr><td class="b">نسبة الربط بنتاجات التعلم</td><td class="tc b">19.2%</td><td class="tc">حيثما أمكن</td><td class="tc b" style="background:#FFFBEB;color:#92400E;">يحتاج توسعاً</td></tr>
      <tr><td class="b">نسبة إسناد التقييمات المنشأة</td><td class="tc b">89.1%</td><td class="tc">—</td><td class="tc">مؤشر متابعة</td></tr>
      <tr><td class="b">متوسط التقييمات المنشأة لكل مادة</td><td class="tc b">8.5</td><td class="tc">—</td><td class="tc">مؤشر متابعة</td></tr>
    </tbody>
  </table>
  <div class="sub-h">توزيع المواد الدراسية الـ 137 على فئات الأداء</div>
  <div class="avoid-break" style="font-size:7.3pt;font-weight:700;">
    <div>نسبة حل التقييمات (50 محقق · 47 قريب · 37 منخفض · 3 بلا مسند)</div>
    <div class="stack-bar"><div class="stack-seg" style="width:36.5%;background:#16A34A;">50</div><div class="stack-seg" style="width:34.3%;background:#D97706;">47</div><div class="stack-seg" style="width:27%;background:#DC2626;">37</div><div class="stack-seg" style="width:2.2%;background:#94A3B8;">3</div></div>
    <div>نسبة إتمام التصحيح (64 مكتمل · 19 جزئي · 48 متأخر · 6 بلا تسليمات)</div>
    <div class="stack-bar"><div class="stack-seg" style="width:46.7%;background:#16A34A;">64</div><div class="stack-seg" style="width:13.9%;background:#D97706;">19</div><div class="stack-seg" style="width:35%;background:#DC2626;">48</div><div class="stack-seg" style="width:4.4%;background:#94A3B8;">6</div></div>
    <div>المعدل الأسبوعي للتقييمات المسندة (36 ملتزم · 39 جزئي · 62 منخفض)</div>
    <div class="stack-bar"><div class="stack-seg" style="width:26.3%;background:#16A34A;">36</div><div class="stack-seg" style="width:28.5%;background:#D97706;">39</div><div class="stack-seg" style="width:45.2%;background:#DC2626;">62</div></div>
  </div>
  <div class="note-box">قراءة تحليلية: وسيط نسبة الحل <strong>72.3%</strong>، ووسيط نسبة التصحيح <strong>99.4%</strong>؛ بينما تقل وتيرة الإسناد في 62 مادة عن تقييم كل أسبوعين.</div>

  <!-- 04 GRADES -->
  ${secHdr('04', 'الأداء حسب الصف الدراسي')}
  <table class="dt avoid-break">
    <thead><tr><th>الصف</th><th>الشعب</th><th>الطلبة</th><th>المعلمون</th><th>المواد</th><th>المسندة</th><th>غير المسندة</th><th>التسليمات</th><th>نسبة الحل</th><th>نسبة التصحيح</th><th>غير المصححة</th><th>الربط بالنتاجات</th><th>المعدل الأسبوعي</th></tr></thead>
    <tbody>
      ${SEMESTER1_2026_GRADE_STATS.map(g => `<tr><td class="tc b">${esc(g.grade)}</td><td class="tc">${g.sectionsCount}</td><td class="tc">${g.studentsCount}</td><td class="tc">${g.evalTeachers}</td><td class="tc">${g.evalRecords}</td><td class="tc">${g.evalsCount}</td><td class="tc">${g.unassignedEvals}</td><td class="tc b">${g.submissions.toLocaleString('en-US')}</td><td class="tc b" style="${pctTone(g.solveRate)}">${g.solveRate.toFixed(1)}%</td><td class="tc b" style="${pctTone(g.gradingRate, 90, 75)}">${g.gradingRate.toFixed(1)}%</td><td class="tc b">${g.ungraded}</td><td class="tc">${g.outcomesLinkPercent.toFixed(1)}%</td><td class="tc">${g.weeklyRate.toFixed(2)}</td></tr>`).join('')}
      <tr class="tot"><td class="tc">الإجمالي</td><td class="tc">20</td><td class="tc">281</td><td class="tc">35</td><td class="tc">137</td><td class="tc">1,040</td><td class="tc">127</td><td class="tc">11,369</td><td class="tc">74.0%</td><td class="tc">84.4%</td><td class="tc">1,771</td><td class="tc">19.2%</td><td class="tc">0.65</td></tr>
    </tbody>
  </table>
  ${barSvg(SEMESTER1_2026_GRADE_STATS.map(g => ({ label: g.grade, value: g.solveRate, max: 100, color: g.solveRate >= 76 ? '#0E7490' : '#B91C1C' })), 'نسبة حل التقييمات حسب الصف مقارنة بالمستهدف 80%')}

  <!-- 05 SECTIONS -->
  <div class="page-break"></div>
  ${secHdr('05', 'الأداء حسب الشعبة الدراسية (20 شعبة)')}
  <table class="dt">
    <thead><tr><th>الشعبة</th><th>الطلبة</th><th>المواد</th><th>المسندة</th><th>التسليمات</th><th>نسبة الحل</th><th>نسبة التصحيح</th><th>غير المصححة</th><th>المعدل الأسبوعي</th><th>الحالة</th></tr></thead>
    <tbody>
      ${SEMESTER1_2026_SECTIONS_STATS.map(s => `<tr><td class="tc b" dir="ltr">${esc(s.section)}</td><td class="tc">${s.studentsCount}</td><td class="tc">${s.evalSubjectsCount}</td><td class="tc">${s.evalCount}</td><td class="tc b">${s.submissions}</td><td class="tc b" style="${pctTone(s.solveRate)}">${s.solveRate.toFixed(1)}%</td><td class="tc b" style="${pctTone(s.gradingRate, 90, 75)}">${s.gradingRate.toFixed(1)}%</td><td class="tc">${s.ungraded}</td><td class="tc">${s.weeklyRate.toFixed(2)}</td><td class="tc b" style="${pctTone(s.solveRate)}">${esc(s.statusLabel)}</td></tr>`).join('')}
    </tbody>
  </table>

  <!-- 06 SUBJECTS -->
  <div class="page-break"></div>
  ${secHdr('06', 'الأداء حسب المادة الدراسية وربط نتاجات التعلم')}
  <table class="dt">
    <thead><tr><th>المقرر</th><th>المواد</th><th>المعلمون</th><th>المسندة</th><th>غير المسندة</th><th>التسليمات</th><th>نسبة الحل</th><th>نسبة التصحيح</th><th>غير المصححة</th><th>الربط</th><th>المعدل الأسبوعي</th></tr></thead>
    <tbody>
      ${SEMESTER1_2026_SUBJECTS_STATS.map(s => `<tr><td class="b">${esc(s.name)}</td><td class="tc">${s.evalRecords}</td><td class="tc">${s.teachersCount}</td><td class="tc">${s.evalsCount}</td><td class="tc">${s.unassignedEvals}</td><td class="tc b">${s.submissions.toLocaleString('en-US')}</td><td class="tc b" style="${pctTone(s.solveRate)}">${s.solveRate.toFixed(1)}%</td><td class="tc b" style="${pctTone(s.gradingRate, 90, 75)}">${s.gradingRate.toFixed(1)}%</td><td class="tc">${s.ungraded}</td><td class="tc">${s.outcomesLinkPercent.toFixed(1)}%</td><td class="tc">${s.weeklyRate.toFixed(2)}</td></tr>`).join('')}
    </tbody>
  </table>
  <div class="sub-h">ربط التقييمات بنتاجات التعلم في المقررين المرتبطين</div>
  <table class="dt avoid-break">
    <thead><tr><th>المقرر</th><th>المواد</th><th>التقييمات المنشأة</th><th>المرتبطة بالنتاجات</th><th>نسبة الربط</th><th>مواد بها ربط واحد على الأقل</th></tr></thead>
    <tbody>${SEMESTER1_2026_OUTCOMES_LINKING.map(o => `<tr><td class="tc b">${esc(o.course)}</td><td class="tc">${o.subjects}</td><td class="tc">${o.created}</td><td class="tc b">${o.linked}</td><td class="tc b" style="color:#065F46;">${o.percent.toFixed(1)}%</td><td class="tc">${esc(o.withAtLeastOne)}</td></tr>`).join('')}</tbody>
  </table>

  <!-- 07 TEACHERS -->
  <div class="page-break"></div>
  ${secHdr('07', 'مؤشرات أداء المعلمين (35 معلماً)')}
  <div class="sub-h">مصفوفة تصنيف المعلمين (عتبة 80% للحل والتصحيح)</div>
  <div class="two-col avoid-break">
    <div class="matrix-card green"><strong>${esc(SEMESTER1_2026_TEACHER_MATRIX.highRegular.label)} (${SEMESTER1_2026_TEACHER_MATRIX.highRegular.count})</strong><div style="margin-top:3px;">${SEMESTER1_2026_TEACHER_MATRIX.highRegular.teachers.map(esc).join('، ')}</div></div>
    <div class="matrix-card amber"><strong>${esc(SEMESTER1_2026_TEACHER_MATRIX.regularSupport.label)} (${SEMESTER1_2026_TEACHER_MATRIX.regularSupport.count})</strong><div style="margin-top:3px;">${SEMESTER1_2026_TEACHER_MATRIX.regularSupport.teachers.map(esc).join('، ')}</div></div>
    <div class="matrix-card blue"><strong>${esc(SEMESTER1_2026_TEACHER_MATRIX.highDelayed.label)} (${SEMESTER1_2026_TEACHER_MATRIX.highDelayed.count})</strong><div style="margin-top:3px;">${SEMESTER1_2026_TEACHER_MATRIX.highDelayed.teachers.map(esc).join('، ')}</div></div>
    <div class="matrix-card red"><strong>${esc(SEMESTER1_2026_TEACHER_MATRIX.followupPriority.label)} (${SEMESTER1_2026_TEACHER_MATRIX.followupPriority.count})</strong><div style="margin-top:3px;">${SEMESTER1_2026_TEACHER_MATRIX.followupPriority.teachers.map(esc).join('، ')}</div></div>
  </div>
  <div style="font-size:7pt;color:#64748B;margin-bottom:6px;">ملاحظة: ${esc(SEMESTER1_2026_TEACHER_MATRIX.unclassifiedNote)}</div>

  <div class="sub-h">المعلمون المحققون لمعايير التفعيل المتميز (6 معلمين)</div>
  <table class="dt avoid-break">
    <thead><tr><th>م</th><th>المعلم</th><th>المقرر</th><th>الصفوف</th><th>المسندة</th><th>نسبة الحل</th><th>نسبة التصحيح</th><th>المعدل الأسبوعي</th><th>الربط</th></tr></thead>
    <tbody>${SEMESTER1_2026_DISTINGUISHED_6.map(t => `<tr><td class="tc b">${t.rank}</td><td class="b">${esc(t.name)}</td><td class="tc">${esc(t.course)}</td><td class="tc">${esc(t.grades)}</td><td class="tc">${t.assigned}</td><td class="tc b" style="background:#ECFDF5;color:#065F46;">${t.solveRate.toFixed(1)}%</td><td class="tc b" style="background:#ECFDF5;color:#065F46;">${t.gradingRate.toFixed(1)}%</td><td class="tc b">${t.weeklyRate.toFixed(2)}</td><td class="tc">${t.outcomesPct}%</td></tr>`).join('')}</tbody>
  </table>

  <div class="sub-h">جدول مؤشرات المعلمين التفصيلي (35 معلماً مرتبين تنازلياً حسب نسبة الحل)</div>
  <table class="dt compact">
    <thead><tr><th>م</th><th>المعلم</th><th>المقرر</th><th>الصفوف</th><th>المواد</th><th>المسندة</th><th>التسليمات</th><th>نسبة الحل</th><th>نسبة التصحيح</th><th>غير المصححة</th><th>الأسبوعي</th></tr></thead>
    <tbody>${SEMESTER1_2026_TEACHERS.map((t: any) => `<tr><td class="tc b">${t.rank}</td><td class="b">${esc(t.name)}</td><td class="tc">${esc(t.course)}</td><td class="tc">${esc(t.grades)}</td><td class="tc">${t.sectionsCount}</td><td class="tc">${t.evalAssigned}</td><td class="tc b">${t.submissionsReceived}</td><td class="tc b" style="${pctTone(t.solveRate)}">${t.solveRate.toFixed(1)}%</td><td class="tc b" style="${pctTone(t.gradingRate, 90, 75)}">${t.rank === 35 ? '—' : t.gradingRate.toFixed(1) + '%'}</td><td class="tc">${t.submissionsPending}</td><td class="tc">${t.weeklyRate.toFixed(2)}</td></tr>`).join('')}</tbody>
  </table>

  <!-- 08 FOLLOW-UP LISTS -->
  <div class="page-break"></div>
  ${secHdr('08', 'قوائم المتابعة: التصحيح والتفاعل')}
  <div class="sub-h">أعلى 15 مادة دراسية في التسليمات غير المصححة (تمثل 1,084 من 1,771 تسليماً)</div>
  <table class="dt avoid-break">
    <thead><tr><th>م</th><th>الشعبة</th><th>المادة</th><th>المعلم</th><th>التسليمات</th><th>المصححة</th><th>غير المصححة</th><th>نسبة التصحيح</th></tr></thead>
    <tbody>${SEMESTER1_2026_TOP_15_BACKLOG.map((r, i) => `<tr><td class="tc b">${i + 1}</td><td class="tc b" dir="ltr">${esc(r.section)}</td><td class="tc">${esc(r.subject)}</td><td>${esc(r.teacher)}</td><td class="tc">${r.submissions}</td><td class="tc">${r.graded}</td><td class="tc b" style="background:#FEF2F2;color:#991B1B;">${r.ungraded}</td><td class="tc b" style="${pctTone(r.gradingRate, 90, 75)}">${(r.gradingRate ?? 0).toFixed(1)}%</td></tr>`).join('')}</tbody>
  </table>
  <div class="sub-h">المواد التي تقل فيها نسبة الحل عن 50% (37 مادة)</div>
  <table class="dt compact">
    <thead><tr><th>م</th><th>الشعبة</th><th>المادة</th><th>المعلم</th><th>الطلبة</th><th>المسندة</th><th>التسليمات</th><th>نسبة الحل</th></tr></thead>
    <tbody>${SEMESTER1_2026_LOW_SOLVE_37.map((r, i) => `<tr><td class="tc b">${i + 1}</td><td class="tc b" dir="ltr">${esc(r.section)}</td><td class="tc">${esc(r.subject)}</td><td>${esc(r.teacher)}</td><td class="tc">${r.students}</td><td class="tc">${r.assigned}</td><td class="tc">${r.submissions}</td><td class="tc b" style="background:#FEF2F2;color:#991B1B;">${(r.solveRate ?? 0).toFixed(1)}%</td></tr>`).join('')}</tbody>
  </table>

  <!-- 09 & 10 LEADERBOARDS -->
  <div class="page-break"></div>
  ${secHdr('09', 'لوحة صدارة الطلاب 2026–2027')}
  <div class="kpi-grid-4 avoid-break">
    <div class="mkpi navy"><div class="mkpi-v">283</div><div class="mkpi-l">طالباً في اللوحة</div><div class="mkpi-s">جميع صفوف المدرسة</div></div>
    <div class="mkpi"><div class="mkpi-v">195</div><div class="mkpi-l">حصدوا نقاطاً</div><div class="mkpi-s">68.9% (منذ 13 ديسمبر)</div></div>
    <div class="mkpi maroon"><div class="mkpi-v">3,141</div><div class="mkpi-l">نقطة في الدورة</div><div class="mkpi-s">الوسيط 4 نقاط للطالب</div></div>
    <div class="mkpi navy"><div class="mkpi-v">54</div><div class="mkpi-l">المستوى 5 فأعلى</div><div class="mkpi-s">متوسط المستوى 2.52</div></div>
  </div>
  <table class="dt avoid-break">
    <thead><tr><th>الصف</th><th>الطلبة</th><th>حصدوا نقاطاً</th><th>نسبة المشاركة</th><th>مجموع النقاط</th><th>متوسط النقاط</th><th>أعلى نقاط</th><th>متوسط المستوى</th><th>المستوى صفر</th></tr></thead>
    <tbody>${SEMESTER1_2026_STUDENT_LEADERBOARD_BY_GRADE.map(g => `<tr><td class="tc b">${esc(g.grade)}</td><td class="tc">${g.students}</td><td class="tc b">${g.active}</td><td class="tc b" style="${pctTone(g.rate)}">${g.rate.toFixed(1)}%</td><td class="tc b">${g.points}</td><td class="tc">${g.avgPoints.toFixed(1)}</td><td class="tc">${g.maxPoints}</td><td class="tc">${g.avgLevel.toFixed(2)}</td><td class="tc">${g.levelZero}</td></tr>`).join('')}</tbody>
  </table>
  ${barSvg(SEMESTER1_2026_STUDENT_LEVEL_DIST.map(x => ({ label: `L${x.level}`, value: x.count, color: '#0E7490' })), 'توزيع الطلبة على مستويات اللوحة (الرصيد التراكمي)', 140)}
  <div class="sub-h">أعلى عشرة طلاب في نقاط الدورة الحالية</div>
  <table class="dt avoid-break">
    <thead><tr><th>الترتيب</th><th>اسم الطالب</th><th>الصف</th><th>النقاط</th><th>المستوى</th></tr></thead>
    <tbody>${SEMESTER1_2026_TOP_10_STUDENTS.map(s => `<tr><td class="tc b">${s.rank}</td><td class="b">${esc(s.name)}</td><td class="tc">${esc(s.grade)}</td><td class="tc b">${s.points}</td><td class="tc">${s.level}</td></tr>`).join('')}</tbody>
  </table>
  <div class="sub-h">الثلاثة الأوائل في كل صف</div>
  <table class="dt compact avoid-break">
    <thead><tr><th>الصف</th><th>الترتيب</th><th>اسم الطالب</th><th>النقاط</th><th>المستوى</th></tr></thead>
    <tbody>${SEMESTER1_2026_TOP_3_PER_GRADE.map(s => `<tr><td class="tc b">${esc(s.grade)}</td><td class="tc">${s.rank}</td><td class="b">${esc(s.name)}</td><td class="tc b">${s.points}</td><td class="tc">${s.level}</td></tr>`).join('')}</tbody>
  </table>
  <div class="note-box">${esc(SEMESTER1_2026_STUDENT_CUMULATIVE_LEADERS)}</div>

  ${secHdr('10', 'لوحة صدارة المعلمين 2026–2027')}
  <div class="kpi-grid-4 avoid-break">
    <div class="mkpi navy"><div class="mkpi-v">57</div><div class="mkpi-l">معلماً في اللوحة</div></div>
    <div class="mkpi"><div class="mkpi-v">23</div><div class="mkpi-l">تجاوزوا المستوى صفر</div><div class="mkpi-s">40.4%</div></div>
    <div class="mkpi maroon"><div class="mkpi-v">34</div><div class="mkpi-l">في المستوى صفر</div><div class="mkpi-s">59.6%</div></div>
    <div class="mkpi navy"><div class="mkpi-v">4</div><div class="mkpi-l">حصدوا نقاطاً</div><div class="mkpi-s">منذ 14 ديسمبر 2026م</div></div>
  </div>
  ${barSvg(SEMESTER1_2026_TEACHER_LEVEL_DIST.map(x => ({ label: `L${x.level}`, value: x.count, color: '#7A1E3A' })), 'توزيع المعلمين على مستويات اللوحة (الرصيد التراكمي)', 135)}
  <table class="dt avoid-break">
    <thead><tr><th>م</th><th>اسم المعلم</th><th>المستوى التراكمي</th><th>نقاط الدورة الحالية</th></tr></thead>
    <tbody>${SEMESTER1_2026_TOP_10_TEACHERS_LEVEL.map(t => `<tr><td class="tc b">${t.rank}</td><td class="b">${esc(t.name)}</td><td class="tc b">${esc(t.levelLabel)}</td><td class="tc">${t.cyclePoints}</td></tr>`).join('')}</tbody>
  </table>
  <div class="note-box"><strong>ملاحظة تنظيمية:</strong> ${esc(SEMESTER1_2026_LEADERBOARD_POLICY_NOTE)}</div>

  <!-- 11 & 12 STRENGTHS, OPPORTUNITIES, ACTION PLAN -->
  <div class="page-break"></div>
  ${secHdr('11', 'نقاط القوة وفرص التحسين')}
  <div class="two-col avoid-break">
    <div class="matrix-card green"><div class="b" style="color:#065F46;font-size:8.6pt;margin-bottom:4px;">نقاط القوة</div><ul class="bul-list">${SEMESTER1_2026_STRENGTHS.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
    <div class="matrix-card red"><div class="b" style="color:#991B1B;font-size:8.6pt;margin-bottom:4px;">فرص التحسين</div><ul class="bul-list">${SEMESTER1_2026_OPPORTUNITIES.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>
  </div>

  ${secHdr('12', 'التوصيات والإجراءات المقترحة للفصل الدراسي الثاني')}
  <table class="dt avoid-break">
    <thead><tr><th>م</th><th>الإجراء</th><th>المسؤول</th><th>التوقيت</th><th>مؤشر النجاح</th></tr></thead>
    <tbody>${SEMESTER1_2026_ACTION_PLAN_9.map(a => `<tr><td class="tc b">${a.id}</td><td class="b">${esc(a.action)}</td><td class="tc">${esc(a.owner)}</td><td class="tc">${esc(a.timing)}</td><td class="tc b" style="color:#0E7490;">${esc(a.kpi)}</td></tr>`).join('')}</tbody>
  </table>
  <div class="sig-grid avoid-break">
    <div class="sig-box"><div class="sig-role">إعداد — منسق المشاريع الإلكترونية</div><div class="sig-name">م. أحمد عادل طبيشات</div><div style="font-size:7.2pt;color:#64748B;">التوقيع: .......................</div></div>
    <div class="sig-box"><div class="sig-role">مراجعة — النائب الأكاديمي</div><div class="sig-name">د. راني محمد التوم</div><div style="font-size:7.2pt;color:#64748B;">التوقيع: .......................</div></div>
    <div class="sig-box"><div class="sig-role">اعتماد — مدير المدرسة</div><div class="sig-name">أ. محمد علي مندني العمادي</div><div style="font-size:7.2pt;color:#64748B;">التوقيع: .......................</div></div>
  </div>

  <!-- APPENDIX A: ALL 137 SUBJECTS -->
  <div class="page-break"></div>
  ${secHdr('أ', 'ملحق (أ): المؤشرات التفصيلية لجميع المواد الدراسية (137 مادة)')}
  <table class="dt compact">
    <thead><tr><th>الشعبة</th><th>المادة</th><th>المعلم</th><th>الطلبة</th><th>المسندة</th><th>غير المسندة</th><th>التسليمات</th><th>نسبة الحل</th><th>المصححة</th><th>غير المصححة</th><th>نسبة التصحيح</th><th>الربط</th></tr></thead>
    <tbody>${SEMESTER1_2026_ALL_137_RECORDS.map(r => `<tr><td class="tc b" dir="ltr">${esc(r.section)}</td><td class="b">${esc(r.subject)}</td><td>${esc(r.teacher)}</td><td class="tc">${r.students}</td><td class="tc">${r.assigned}</td><td class="tc">${r.unassigned}</td><td class="tc">${r.submissions}</td><td class="tc b" style="${pctTone(r.solveRate)}">${r.solveRate === null ? '—' : r.solveRate.toFixed(1) + '%'}</td><td class="tc">${r.graded}</td><td class="tc">${r.ungraded}</td><td class="tc b" style="${pctTone(r.gradingRate, 90, 75)}">${r.gradingRate === null ? '—' : r.gradingRate.toFixed(1) + '%'}</td><td class="tc">${r.linked}</td></tr>`).join('')}</tbody>
  </table>
  <div style="font-size:6.8pt;color:#64748B;margin-top:4px;">ملاحظة: نسب الحل كما يحتسبها النظام لكل مادة، ومنها قيمة 257.1% في علم الحاسوب المتقدم AP (12-3) الناتجة عن تسليمات على تقييمات غير مسندة.</div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 450); };</script>
</body>
</html>`;

  openLetterheadPrintWindow(html, { orientation: 'portrait', paperSize: 'A4', hideInlineLogos: true });
}
