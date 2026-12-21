// =============================================================================
// محرك طباعة التقارير الرسمية ومحاضر الفعاليات والاجتماعات
// مدرسة قطر للعلوم والتكنولوجيا الثانوية للبنين - قسم التعليم الإلكتروني
// =============================================================================

import {
  EventMeetingItem,
  EVENT_CATEGORY_CONFIG,
  EVENT_TYPE_CONFIG,
  EVENT_NATURE_CONFIG,
  EVENT_STATUS_CONFIG,
} from './eventsMeetingsData';
import { openLetterheadPrintWindow } from './letterhead';
import { enrichEventMeeting } from './pdEventsEnrichment';

interface PrintOptions {
  title?: string;
  subtitle?: string;
  academicYear?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// أنماط الطباعة المشتركة (A3 Landscape - 0 Margins)
// ─────────────────────────────────────────────────────────────────────────────
const COMMON_A3_STYLES = `
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  @page {
    size: A3 landscape;
    margin: 0 !important;
  }

  body {
    font-family: 'Cairo', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    background: #ffffff;
    color: #1E293B;
    direction: rtl;
    font-size: 11px;
    line-height: 1.4;
    margin: 0 !important;
    padding: 10mm 14mm !important;
  }

  .avoid-break {
    page-break-inside: avoid;
    break-inside: avoid;
  }

  /* Official Header (Centered & Organized) */
  .official-header {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    border-bottom: 2.5px solid #0F2044;
    padding-bottom: 10px;
    margin-bottom: 12px;
    gap: 6px;
  }

  .header-logos {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 24px;
    margin-bottom: 3px;
  }

  .header-logo {
    height: 58px;
    object-fit: contain;
  }

  .header-logos-divider {
    width: 1px;
    height: 40px;
    background: #CBD5E1;
  }

  .header-text {
    text-align: center;
  }

  .header-text .country-title {
    font-size: 11.5px;
    font-weight: 800;
    color: #0F2044;
    margin-bottom: 2px;
  }

  .header-text .school-title {
    font-size: 15.5px;
    font-weight: 900;
    color: #0F2044;
    letter-spacing: -0.2px;
  }

  .header-text .dept-title {
    font-size: 11px;
    font-weight: 800;
    color: #0096C7;
  }

  .header-text .doc-title {
    font-size: 13px;
    font-weight: 900;
    color: #0F2044;
    background: #F1F5F9;
    padding: 3px 18px;
    border-radius: 999px;
    display: inline-block;
    margin-top: 4px;
    border: 1px solid #CBD5E1;
  }

  /* Meta Bar */
  .meta-bar {
    display: flex;
    justifyContent: space-between;
    align-items: center;
    background: #F8FAFC;
    border: 1.5px solid #CBD5E1;
    border-radius: 8px;
    padding: 6px 14px;
    margin-bottom: 12px;
    font-size: 9.5px;
  }

  .meta-bar strong {
    color: #0F2044;
  }

  /* KPIs Cards */
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 8px;
    margin-bottom: 12px;
  }

  .kpi-card {
    background: #FAFAFA;
    border: 1.5px solid #CBD5E1;
    border-radius: 8px;
    padding: 6px 8px;
    text-align: center;
  }

  .kpi-title {
    font-size: 9px;
    color: #64748B;
    font-weight: 700;
    margin-bottom: 2px;
  }

  .kpi-val {
    font-size: 14px;
    font-weight: 900;
    line-height: 1.1;
  }

  /* Tables */
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 9px;
    margin-bottom: 12px;
  }

  th {
    background: #0F2044;
    color: #ffffff;
    font-weight: 800;
    padding: 6px 6px;
    text-align: right;
    border: 1px solid #0F2044;
    white-space: nowrap;
  }

  th.text-center, td.text-center {
    text-align: center;
  }

  td {
    padding: 5px 6px;
    border: 1px solid #CBD5E1;
    vertical-align: middle;
  }

  tr:nth-child(even) {
    background-color: #F8FAFC;
  }

  /* Badges */
  .badge {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 4px;
    font-weight: 800;
    font-size: 8px;
    text-align: center;
    white-space: nowrap;
  }

  /* Signatures Box */
  .signatures-container {
    margin-top: 14px;
    padding-top: 10px;
    border-top: 2px solid #0F2044;
    display: flex;
    justifyContent: space-between;
    align-items: flex-start;
  }

  .sig-box {
    text-align: center;
    width: 30%;
    background: #FAFAFA;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    padding: 8px 10px;
  }

  .sig-title {
    font-size: 10px;
    font-weight: 800;
    color: #0F2044;
    margin-bottom: 2px;
  }

  .sig-name {
    font-size: 10.5px;
    font-weight: 900;
    color: #0F2044;
    margin-bottom: 3px;
  }

  .sig-role {
    font-size: 8.5px;
    color: #64748B;
    margin-bottom: 3px;
  }

  .sig-img-container {
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .sig-img {
    max-height: 42px;
    max-width: 140px;
    object-fit: contain;
  }

  .footer-note {
    margin-top: 8px;
    font-size: 8.5px;
    color: #94A3B8;
    text-align: center;
  }
`;

// ─────────────────────────────────────────────────────────────────────────────
// أنماط طباعة المحضر الفردي (A4 Landscape - أفقي - 0 Margins)
// ─────────────────────────────────────────────────────────────────────────────
const COMMON_LANDSCAPE_SINGLE_STYLES = `
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  @page {
    size: A4 landscape;
    margin: 0 !important;
  }

  body {
    font-family: 'Cairo', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    background: #ffffff;
    color: #1E293B;
    direction: rtl;
    font-size: 10px;
    line-height: 1.4;
    margin: 0 !important;
    padding: 8mm 12mm !important;
  }

  .avoid-break {
    page-break-inside: avoid;
    break-inside: avoid;
  }

  /* Official Header (Centered & Organized) */
  .official-header {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    border-bottom: 2px solid #0F2044;
    padding-bottom: 7px;
    margin-bottom: 9px;
    gap: 4px;
  }

  .header-logos {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 20px;
    margin-bottom: 2px;
  }

  .header-logo {
    height: 50px;
    object-fit: contain;
  }

  .header-logos-divider {
    width: 1px;
    height: 36px;
    background: #CBD5E1;
  }

  .header-text {
    text-align: center;
  }

  .header-text .country-title {
    font-size: 10.5px;
    font-weight: 800;
    color: #0F2044;
    margin-bottom: 1px;
  }

  .header-text .school-title {
    font-size: 14.5px;
    font-weight: 900;
    color: #0F2044;
  }

  .header-text .dept-title {
    font-size: 10px;
    font-weight: 800;
    color: #0096C7;
  }

  .header-text .doc-title {
    font-size: 11.5px;
    font-weight: 900;
    color: #0F2044;
    background: #F1F5F9;
    padding: 2px 14px;
    border-radius: 999px;
    display: inline-block;
    margin-top: 3px;
    border: 1px solid #CBD5E1;
  }

  /* Info Grid (4 Columns in Landscape) */
  .info-box {
    background: #F8FAFC;
    border: 1.5px solid #E2E8F0;
    border-radius: 8px;
    padding: 8px 12px;
    margin-bottom: 9px;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px 12px;
    font-size: 9.5px;
  }

  .info-item {
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .info-label {
    color: #64748B;
    font-weight: 700;
    white-space: nowrap;
  }

  .info-val {
    color: #0F2044;
    font-weight: 800;
  }

  /* Horizontal Grid for Content Cards */
  .content-grid-2col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9px;
    margin-bottom: 8px;
  }

  /* Section Card */
  .section-card {
    border: 1.5px solid #CBD5E1;
    border-radius: 8px;
    padding: 8px 11px;
    background: #ffffff;
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .section-card-title {
    font-size: 10.5px;
    font-weight: 900;
    color: #0F2044;
    border-bottom: 1.5px solid #E2E8F0;
    padding-bottom: 3px;
    margin-bottom: 6px;
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .bullet-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .bullet-list li {
    font-size: 9.5px;
    color: #334155;
    display: flex;
    align-items: flex-start;
    gap: 5px;
    line-height: 1.35;
  }

  .bullet-list li::before {
    content: "•";
    color: #0284C7;
    font-size: 13px;
    line-height: 1;
    font-weight: 900;
  }

  /* Badges */
  .badge {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 4px;
    font-weight: 800;
    font-size: 8.5px;
  }

  /* Signatures Box */
  .signatures-container {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 2px solid #0F2044;
    display: flex;
    justifyContent: space-between;
    align-items: flex-start;
  }

  .sig-box {
    text-align: center;
    width: 31%;
    background: #FAFAFA;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    padding: 6px 8px;
  }

  .sig-title {
    font-size: 9px;
    font-weight: 800;
    color: #0F2044;
    margin-bottom: 2px;
  }

  .sig-name {
    font-size: 10px;
    font-weight: 900;
    color: #0F2044;
    margin-bottom: 2px;
  }

  .sig-role {
    font-size: 8px;
    color: #64748B;
    margin-bottom: 2px;
  }

  .sig-img-container {
    height: 36px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .sig-img {
    max-height: 34px;
    max-width: 125px;
    object-fit: contain;
  }

  .footer-note {
    margin-top: 5px;
    font-size: 8px;
    color: #94A3B8;
    text-align: center;
  }
`;

// ─────────────────────────────────────────────────────────────────────────────
// التوقيعات الرسمية الثلاثية المشتركة
// ─────────────────────────────────────────────────────────────────────────────
const COMMON_SIGNATURES_HTML = `
  <div class="signatures-container avoid-break">
    <!-- 1. Ahmad -->
    <div class="sig-box">
      <div class="sig-title">إعداد وتوثيق الفعالية / الاجتماع</div>
      <div class="sig-name">م. أحمد عادل طبيشات</div>
      <div class="sig-role">منسق المشاريع والتعليم الإلكتروني</div>
      <div class="sig-img-container">
        <img class="sig-img" src="/signature-ahmad.png" alt="توقيع م. أحمد عادل طبيشات" />
      </div>
    </div>

    <!-- 2. Rani -->
    <div class="sig-box">
      <div class="sig-title">مراجعة واعتماد</div>
      <div class="sig-name">د. راني التوم</div>
      <div class="sig-role">النائب الأكاديمي للمدرسة</div>
      <div class="sig-img-container">
        <img class="sig-img" src="/signature-rani.png" alt="توقيع د. راني التوم" />
      </div>
    </div>

    <!-- 3. School Principal: STRICTLY Mohammad Ali Mandani Al-Emadi with signature UNDERNEATH -->
    <div class="sig-box" style="border: 1.5px solid #0F2044; background: #FFFFFF;">
      <div class="sig-title">يعتمد، مدير المدرسة</div>
      <div class="sig-name" style="font-size: 11px; color: #0F2044;">محمد علي مندني العمادي</div>
      <div class="sig-role">مدير مدرسة قطر للعلوم والتكنولوجيا</div>
      <div class="sig-img-container">
        <img class="sig-img" src="/principal-signature.png" alt="توقيع مدير المدرسة محمد علي مندني العمادي" />
      </div>
    </div>
  </div>
  <div class="footer-note">
    وثيقة رسمية معتمدة صادرة عن مدرسة قطر للعلوم والتكنولوجيا الثانوية للبنين — وزارة التربية والتعليم والتعليم العالي
  </div>
`;

// Helper: Open print window wrapped in Official School Letterhead
function openPrintWindow(docTitle: string, content: string, styles: string, isSingleLandscapeA4 = false) {
  const html = `
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8" />
        <title>${docTitle}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
        <style>${styles}</style>
      </head>
      <body>
        ${content}
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 600);
          };
        </script>
      </body>
    </html>
  `;
  openLetterheadPrintWindow(html, {
    orientation: 'landscape',
    paperSize: isSingleLandscapeA4 ? 'A4' : 'A3',
    singlePage: isSingleLandscapeA4,
    hideInlineLogos: true,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. التقرير الرسمي الشامل للفعاليات والاجتماعات (A3 Landscape - 0 Margins)
// ─────────────────────────────────────────────────────────────────────────────
export function printComprehensiveEventsMeetingsReport(
  items: EventMeetingItem[],
  options: PrintOptions = {}
) {
  const {
    title = 'التقرير الرسمي الشامل لحصر وتوثيق الفعاليات والاجتماعات المدرسية',
    academicYear = '2026-2027',
  } = options;

  const totalEvents = items.length;
  const meetingsCount = items.filter(i => i.category === 'اجتماع').length;
  const eventsCount = items.filter(i => i.category === 'فعالية').length;
  const tasksCount = items.filter(i => i.category === 'مهمة').length;
  const visitsCount = items.filter(i => i.category === 'زيارة').length;
  const workshopsCount = items.filter(i => i.category === 'ورشة').length;
  const compCount = items.filter(i => i.category === 'مسابقة').length;
  const studentSupervisionCount = items.filter(i => i.nature === 'إشراف على طلاب').length;
  const workMeetingsCount = items.filter(i => i.nature === 'اجتماع عمل').length;
  const totalBeneficiaries = items.reduce((acc, curr) => acc + (curr.participantsCount || 0), 0);
  const implementedCount = items.filter(i => i.status === 'منفذة' || i.status === 'مكتملة').length;
  const ongoingCount = items.filter(i => i.status === 'جارية').length;
  const upcomingCount = items.filter(i => i.status === 'قادمة').length;
  const needsConfirmCount = items.filter(i => i.status === 'بحاجة لتأكيد').length;

  const content = `
    <!-- Header (Centered Logos & Title) -->
    <div class="official-header">
      <div class="header-logos">
        <img class="header-logo" src="/ministry-logo.png" alt="وزارة التربية والتعليم والتعليم العالي" />
        <div class="header-logos-divider"></div>
        <img class="header-logo" src="/school-logo.png" alt="مدرسة قطر للعلوم والتكنولوجيا الثانوية للبنين" />
      </div>
      <div class="header-text">
        <div class="country-title">دولة قطر — وزارة التربية والتعليم والتعليم العالي</div>
        <div class="school-title">مدرسة قطر للعلوم والتكنولوجيا الثانوية للبنين</div>
        <div class="dept-title">قسم المشاريع والتعليم الإلكتروني والحلول الرقمية</div>
        <div class="doc-title">${title}</div>
      </div>
    </div>

    <!-- Metadata Bar -->
    <div class="meta-bar">
      <div>العام الأكاديمي: <strong>${academicYear}</strong></div>
      <div>كود الوثيقة: <strong>QES-REP-EVENTS-MEETINGS-A3</strong></div>
      <div>المقاس المعتمد: <strong>A3 Landscape (0 Margins)</strong></div>
      <div>إجمالي السجلات: <strong>${totalEvents} فعالية واجتماع</strong></div>
      <div>تاريخ إصدار التقرير: <strong>${new Date().toLocaleDateString('ar-QA')}</strong></div>
      <div>حالة الاعتماد: <strong>معتمد رسمياً من الإدارة المدرسية</strong></div>
    </div>

    <!-- KPIs Grid -->
    <div class="kpi-grid">
      <div class="kpi-card" style="border-top: 3px solid #0F2044;">
        <div class="kpi-title">إجمالي الفعاليات والاجتماعات</div>
        <div class="kpi-val" style="color: #0F2044;">${totalEvents}</div>
      </div>
      <div class="kpi-card" style="border-top: 3px solid #0284C7;">
        <div class="kpi-title">اجتماعات العمل الرسمية</div>
        <div class="kpi-val" style="color: #0284C7;">${meetingsCount}</div>
      </div>
      <div class="kpi-card" style="border-top: 3px solid #7C3AED;">
        <div class="kpi-title">الفعاليات والمسابقات والورش</div>
        <div class="kpi-val" style="color: #7C3AED;">${eventsCount + compCount + workshopsCount}</div>
      </div>
      <div class="kpi-card" style="border-top: 3px solid #0D9488;">
        <div class="kpi-title">الزيارات والمهام الفنية</div>
        <div class="kpi-val" style="color: #0D9488;">${tasksCount + visitsCount}</div>
      </div>
      <div class="kpi-card" style="border-top: 3px solid #16A34A;">
        <div class="kpi-title">السجلات المنفذة والموثقة</div>
        <div class="kpi-val" style="color: #16A34A;">${implementedCount} (${totalEvents > 0 ? Math.round((implementedCount / totalEvents) * 100) : 0}%)</div>
      </div>
      <div class="kpi-card" style="border-top: 3px solid #C2410C;">
        <div class="kpi-title">جارية / قادمة / قيد التأكيد</div>
        <div class="kpi-val" style="color: #C2410C;">${ongoingCount + upcomingCount + needsConfirmCount}</div>
      </div>
    </div>

    <!-- Comprehensive Table -->
    <table>
      <thead>
        <tr>
          <th style="width: 28px;" class="text-center">#</th>
          <th style="width: 120px;">العنوان والموضوع</th>
          <th class="text-center" style="width: 68px;">التصنيف / النوع</th>
          <th style="width: 72px;">التاريخ / المقر</th>
          <th style="width: 90px;">الفئة والعدد</th>
          <th style="width: 155px;">الأهداف</th>
          <th style="width: 145px;">المخرجات والقرارات</th>
          <th style="width: 145px;">التوصيات المعتمدة</th>
          <th style="width: 150px;">قياس الأثر والمتابعة</th>
          <th class="text-center" style="width: 66px;">الحالة</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((rawIt, idx) => {
          const it = enrichEventMeeting(rawIt);
          const catConf = EVENT_CATEGORY_CONFIG[it.category] || { label: it.category, color: '#0369A1', bg: '#E0F2FE', border: '#BAE6FD', icon: '💼' };
          const typeConf = EVENT_TYPE_CONFIG[it.type] || EVENT_TYPE_CONFIG['داخلي'];
          const natureConf = EVENT_NATURE_CONFIG[it.nature] || EVENT_NATURE_CONFIG['اجتماع عمل'];
          const statusConf = EVENT_STATUS_CONFIG[it.status] || EVENT_STATUS_CONFIG['منفذة'] || EVENT_STATUS_CONFIG['مكتملة'];

          return `
            <tr>
              <td class="text-center font-bold" style="color: #64748B;">${idx + 1}</td>
              <td>
                <strong style="color: #0F2044; font-size: 9px; display: block;">${it.title}</strong>
                <span style="font-size: 7.5px; color: #64748B;">المسؤول: ${it.organizer}</span>
              </td>
              <td class="text-center">
                <span class="badge" style="background: ${catConf.bg}; color: ${catConf.color}; border: 1px solid ${catConf.border}; margin-bottom: 2px; display: inline-block;">
                  ${catConf.icon} ${catConf.label}
                </span>
                <div style="font-size: 7px; color: ${typeConf.color}; font-weight: 700;">${typeConf.label} · ${natureConf.label}</div>
              </td>
              <td style="font-size: 7.8px; color: #0F2044;">
                <div style="font-weight: 800;">${it.date}</div>
                <div style="font-size: 7.2px; color: #475569;">${it.location}</div>
              </td>
              <td style="font-size: 7.6px; color: #334155;">
                <div>${it.targetAudience}</div>
                <div style="font-weight: 900; color: #0284C7; margin-top: 2px;">${it.participantsCount} مشاركاً</div>
              </td>
              <td style="font-size: 7.4px; color: #1E293B; line-height: 1.35;">
                <ul style="margin: 0; padding-right: 11px;">
                  ${(it.objectives || []).slice(0, 3).map(ob => `<li>${ob}</li>`).join('')}
                </ul>
              </td>
              <td style="font-size: 7.4px; color: #166534; line-height: 1.35;">
                <ul style="margin: 0; padding-right: 11px;">
                  ${(it.outcomes || []).slice(0, 3).map(out => `<li>${out}</li>`).join('')}
                </ul>
              </td>
              <td style="font-size: 7.4px; color: #92400E; line-height: 1.35;">
                <ul style="margin: 0; padding-right: 11px;">
                  ${(it.recommendations || []).slice(0, 3).map(rec => `<li>${rec}</li>`).join('')}
                </ul>
              </td>
              <td style="font-size: 7.3px; color: #0F2044; line-height: 1.35;">
                <div>${it.impact || ''}</div>
                ${it.followUpPlan ? `<div style="margin-top: 2px; font-size: 6.9px; color: #475569; border-top: 1px dashed #CBD5E1; padding-top: 2px;"><strong>المتابعة:</strong> ${it.followUpPlan}</div>` : ''}
              </td>
              <td class="text-center">
                <span class="badge" style="background: ${statusConf.bg}; color: ${statusConf.color};">
                  ${statusConf.icon} ${statusConf.label}
                </span>
              </td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>

    ${COMMON_SIGNATURES_HTML}
  `;

  openPrintWindow(`التقرير الشامل للفعاليات والاجتماعات (A3) - ${academicYear}`, content, COMMON_A3_STYLES);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. محضر اجتماع رسمي / تقرير فعالية رسمي فردي (A4 Landscape - أفقي - 0 Margins)
// ─────────────────────────────────────────────────────────────────────────────
export function printSingleEventMeetingReport(rawItem: EventMeetingItem) {
  const item = enrichEventMeeting(rawItem);
  const isMeeting = item.category === 'اجتماع';
  let docTypeLabel = 'تقرير توثيق رسمي';
  if (item.category === 'اجتماع') docTypeLabel = 'محضر اجتماع رسمي';
  else if (item.category === 'فعالية') docTypeLabel = 'تقرير توثيق فعالية مدرسية';
  else if (item.category === 'زيارة') docTypeLabel = 'تقرير زيارة تبادل خبرات';
  else if (item.category === 'ورشة') docTypeLabel = 'تقرير ورشة عمل تدريبية';
  else if (item.category === 'مسابقة') docTypeLabel = 'تقرير المشاركة في مسابقة';
  else if (item.category === 'مهمة') docTypeLabel = 'تقرير مهمة وتكليف فني';

  const catConf = EVENT_CATEGORY_CONFIG[item.category] || { label: item.category, color: '#0369A1', bg: '#E0F2FE', border: '#BAE6FD', icon: '💼' };
  const typeConf = EVENT_TYPE_CONFIG[item.type] || EVENT_TYPE_CONFIG['داخلي'];
  const natureConf = EVENT_NATURE_CONFIG[item.nature] || EVENT_NATURE_CONFIG['اجتماع عمل'];
  const statusConf = EVENT_STATUS_CONFIG[item.status] || EVENT_STATUS_CONFIG['منفذة'] || EVENT_STATUS_CONFIG['مكتملة'];

  const content = `
    <!-- Header (Centered Logos & Title) -->
    <div class="official-header">
      <div class="header-logos">
        <img class="header-logo" src="/ministry-logo.png" alt="وزارة التربية والتعليم والتعليم العالي" />
        <div class="header-logos-divider"></div>
        <img class="header-logo" src="/school-logo.png" alt="مدرسة قطر للعلوم والتكنولوجيا الثانوية للبنين" />
      </div>
      <div class="header-text">
        <div class="country-title">دولة قطر — وزارة التربية والتعليم والتعليم العالي</div>
        <div class="school-title">مدرسة قطر للعلوم والتكنولوجيا الثانوية للبنين</div>
        <div class="dept-title">قسم المشاريع والتعليم الإلكتروني والحلول الرقمية</div>
        <div class="doc-title">${docTypeLabel} (${item.id})</div>
      </div>
    </div>

    <!-- Title Bar -->
    <div style="background: linear-gradient(135deg, #0F2044 0%, #1E3A8A 100%); color: #ffffff; padding: 7px 12px; border-radius: 7px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
      <div>
        <h2 style="font-size: 12.5px; font-weight: 900; margin: 0 0 2px;">${item.title}</h2>
        <span style="font-size: 8.5px; color: #BAE6FD;">العام الأكاديمي: ${item.academicYear} | كود الوثيقة: QES-DOC-${item.id} | النمط: تقرير رسمي أفقي (Landscape)</span>
      </div>
      <div style="display: flex; gap: 5px;">
        <span class="badge" style="background: ${catConf.bg}; color: ${catConf.color}; border: 1px solid ${catConf.border};">
          ${catConf.icon} ${catConf.label}
        </span>
        <span class="badge" style="background: ${typeConf.bg}; color: ${typeConf.color};">
          ${typeConf.icon} ${typeConf.label}
        </span>
        <span class="badge" style="background: ${natureConf.bg}; color: ${natureConf.color};">
          ${natureConf.icon} ${natureConf.label}
        </span>
      </div>
    </div>

    <!-- Info Box (4 Columns) -->
    <div class="info-box">
      <div class="info-item">
        <span class="info-label">📅 تاريخ الانعقاد:</span>
        <span class="info-val">${item.date}</span>
      </div>
      <div class="info-item">
        <span class="info-label">⏰ التوقيت والمدة:</span>
        <span class="info-val">${item.time || 'خلال ساعات الدوام الرسمي'}</span>
      </div>
      <div class="info-item">
        <span class="info-label">📍 المقر والمكان:</span>
        <span class="info-val">${item.location}</span>
      </div>
      <div class="info-item">
        <span class="info-label">👤 الجهة والمسؤول:</span>
        <span class="info-val">${item.organizer}</span>
      </div>
      <div class="info-item">
        <span class="info-label">👥 الفئة المستهدفة:</span>
        <span class="info-val">${item.targetAudience}</span>
      </div>
      <div class="info-item">
        <span class="info-label">📊 عدد الحضور / الطلاب:</span>
        <span class="info-val" style="color: #0284C7;">${item.participantsCount} مشاركاً</span>
      </div>
      <div class="info-item">
        <span class="info-label">📋 طبيعة الفعالية:</span>
        <span class="info-val">${item.nature}</span>
      </div>
      <div class="info-item">
        <span class="info-label">🔖 حالة الفعالية:</span>
        <span class="badge" style="background: ${statusConf.bg}; color: ${statusConf.color}; font-size: 8.5px;">
          ${statusConf.icon} ${statusConf.label}
        </span>
      </div>
    </div>

    <!-- Content Row 1: Objectives & Agenda (Side by Side in Landscape) -->
    <div class="content-grid-2col">
      <!-- Objectives (أهداف الفعالية / أهداف الاجتماع) -->
      <div class="section-card">
        <div class="section-card-title">
          <span>🎯</span>
          <span>${isMeeting ? 'أهداف الاجتماع ومبررات الانعقاد' : 'أهداف الفعالية المدرسية'}</span>
        </div>
        <ul class="bullet-list">
          ${(item.objectives || []).map(obj => `<li>${obj}</li>`).join('')}
        </ul>
      </div>

      <!-- Agenda (جدول الأعمال / المحاور) -->
      <div class="section-card">
        <div class="section-card-title">
          <span>📋</span>
          <span>${isMeeting ? 'جدول الأعمال والمحاور المطروحة للمناقشة' : 'برنامج الفعالية والأنشطة المنفذة'}</span>
        </div>
        <ul class="bullet-list">
          ${(item.agenda && item.agenda.length > 0)
            ? item.agenda.map(ag => `<li>${ag}</li>`).join('')
            : '<li>تم تنفيذ محاور الفعالية وفق الخطة التشغيلية المعتمدة للمدرسة.</li>'}
        </ul>
      </div>
    </div>

    <!-- Content Row 2: Outcomes & Recommendations (Side by Side in Landscape) -->
    <div class="content-grid-2col" style="margin-top: 6px;">
      <!-- Outcomes (المخرجات والقرارات) -->
      <div class="section-card" style="border-color: #BBF7D0; background: #F0FDF4;">
        <div class="section-card-title" style="color: #166534; border-bottom-color: #DCFCE7;">
          <span>✅</span>
          <span>${isMeeting ? 'القرارات المتخذة والتكليفات' : 'مخرجات الفعالية والنتائج'}</span>
        </div>
        <ul class="bullet-list">
          ${(item.outcomes || []).map(out => `<li style="color: #166534;">${out}</li>`).join('')}
        </ul>
      </div>

      <!-- Recommendations (التوصيات المعتمدة) -->
      <div class="section-card" style="border-color: #FDE68A; background: #FFFBEB;">
        <div class="section-card-title" style="color: #92400E; border-bottom-color: #FEF3C7;">
          <span>💡</span>
          <span>التوصيات المعتمدة والخطوات اللاحقة</span>
        </div>
        <ul class="bullet-list">
          ${(item.recommendations || []).map(rec => `<li style="color: #78350F;">${rec}</li>`).join('')}
        </ul>
      </div>
    </div>

    <!-- Content Row 3: Impact Measurement & Follow-up / Notes -->
    <div class="content-grid-2col" style="margin-top: 6px;">
      <div class="section-card" style="background: #EFF6FF; border-color: #BFDBFE;">
        <div class="section-card-title" style="color: #1E40AF; border-bottom-color: #DBEAFE;">
          <span>📊</span>
          <span>قياس الأثر ومؤشرات التحقق</span>
        </div>
        <p style="font-size: 8.8px; color: #1E3A8A; margin: 0; line-height: 1.45;">${item.impact || ''}</p>
      </div>

      <div class="section-card" style="background: #F8FAFC; border-color: #CBD5E1;">
        <div class="section-card-title" style="color: #0F2044; border-bottom-color: #E2E8F0;">
          <span>🔁</span>
          <span>آلية المتابعة وملاحظات التوثيق</span>
        </div>
        <p style="font-size: 8.6px; color: #334155; margin: 0 0 3px; line-height: 1.4;"><strong>خطة المتابعة:</strong> ${item.followUpPlan || ''}</p>
        ${item.notes ? `<p style="font-size: 8.2px; color: #475569; margin: 0; line-height: 1.35;"><strong>ملاحظات:</strong> ${item.notes}</p>` : ''}
      </div>
    </div>

    ${COMMON_SIGNATURES_HTML}
  `;

  openPrintWindow(`${docTypeLabel} (أفقي) - ${item.title}`, content, COMMON_LANDSCAPE_SINGLE_STYLES, true);
}
