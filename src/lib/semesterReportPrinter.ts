import { SEMESTER_CONFIG, sumMonthlyRow } from './semesterReportData';
import type { SemesterReportData, ReportWorkshopRow } from './semesterReportData';
import { openLetterheadPrintWindow } from './letterhead';

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildMonthlyStackedBarSvg(report: SemesterReportData): string {
  const semKey = report.semesterKey;
  const months = SEMESTER_CONFIG[semKey].months;
  const series = [
    { key: 'newT', label: 'المعلمون المستجدون', color: '#7A1E3A', data: report.newTeachersDev.monthlyHours },
    { key: 'teach', label: 'المعلمون', color: '#B04A67', data: report.staffDev.teacherMonthlyHours },
    { key: 'admin', label: 'الإداريون', color: '#C59B27', data: report.staffDev.adminMonthlyHours },
    { key: 'stud', label: 'الطلبة', color: '#1F6E8C', data: report.studentsDev.monthlyHours },
    { key: 'par', label: 'أولياء الأمور', color: '#2E8B57', data: report.parentsDev.monthlyHours },
  ];

  const totals = months.map(m => series.reduce((s, sr) => s + (Number(sr.data?.[m.key]) || 0), 0));
  const rawMax = Math.max(1, ...totals);
  const yMax = Math.ceil(rawMax / 6) * 6 || 6;

  const W = 350;
  const H = 195;
  const padL = 28;
  const padR = 14;
  const padT = 18;
  const padB = 34;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const slotW = chartW / months.length;
  const barW = Math.min(44, slotW * 0.56);

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map(frac => {
      const y = padT + chartH - frac * chartH;
      const val = Math.round(yMax * frac);
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#E5E7EB" stroke-width="0.8" />
        <text x="${padL - 5}" y="${y + 3}" text-anchor="end" font-size="8.5" fill="#64748B" font-weight="700">${val}</text>
      `;
    })
    .join('');

  const bars = months
    .map((m, idx) => {
      const cx = padL + idx * slotW + slotW / 2;
      const x = cx - barW / 2;
      let accH = 0;
      const segs = series
        .map(sr => {
          const val = Number(sr.data?.[m.key]) || 0;
          if (val <= 0) return '';
          const h = (val / yMax) * chartH;
          const y = padT + chartH - accH - h;
          accH += h;
          return `
            <rect x="${x}" y="${y}" width="${barW}" height="${h}" fill="${sr.color}" rx="1.5" />
            ${h >= 12 ? `<text x="${cx}" y="${y + h / 2 + 3}" text-anchor="middle" font-size="7.5" fill="#fff" font-weight="800">${val}</text>` : ''}
          `;
        })
        .join('');
      const total = totals[idx];
      const topY = padT + chartH - accH - 4;
      return `
        ${segs}
        <text x="${cx}" y="${topY}" text-anchor="middle" font-size="8.5" fill="#0F2044" font-weight="900">${total}</text>
        <text x="${cx}" y="${padT + chartH + 14}" text-anchor="middle" font-size="9" fill="#334155" font-weight="800">${esc(m.label)}</text>
      `;
    })
    .join('');

  const legend = series
    .map(
      sr =>
        `<span style="display:inline-flex;align-items:center;gap:4px;font-size:8px;font-weight:700;color:#475569;">
          <span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${sr.color};"></span>${sr.label}
        </span>`
    )
    .join('');

  return `
    <div style="text-align:center;">
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:340px;height:auto;display:block;margin:0 auto;" dir="ltr">
        ${gridLines}
        ${bars}
      </svg>
      <div style="display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:4px;direction:rtl;">${legend}</div>
    </div>
  `;
}

function buildDonutSvg(report: SemesterReportData): string {
  const sk = report.semesterKey;
  const items = [
    { label: 'المعلمون المستجدون', value: sumMonthlyRow(report.newTeachersDev.monthlyHours, sk), color: '#7A1E3A' },
    { label: 'المعلمون', value: sumMonthlyRow(report.staffDev.teacherMonthlyHours, sk), color: '#B04A67' },
    { label: 'الإداريون', value: sumMonthlyRow(report.staffDev.adminMonthlyHours, sk), color: '#C59B27' },
    { label: 'الطلبة', value: sumMonthlyRow(report.studentsDev.monthlyHours, sk), color: '#1F6E8C' },
    { label: 'أولياء الأمور', value: sumMonthlyRow(report.parentsDev.monthlyHours, sk), color: '#2E8B57' },
  ];
  const total = items.reduce((s, x) => s + x.value, 0);
  const r = 54;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const slices =
    total > 0
      ? items
          .filter(x => x.value > 0)
          .map(x => {
            const dash = (x.value / total) * circ;
            const seg = `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${x.color}" stroke-width="24" stroke-dasharray="${dash} ${circ}" stroke-dashoffset="${-offset}" transform="rotate(-90 70 70)" />`;
            offset += dash;
            return seg;
          })
          .join('')
      : `<circle cx="70" cy="70" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="24" />`;

  const legendRows = items
    .map(x => {
      const pct = total > 0 ? Math.round((x.value / total) * 100) : 0;
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:3px 0;font-size:8.5px;border-bottom:1px dashed #F1F5F9;">
          <span style="display:inline-flex;align-items:center;gap:5px;color:#334155;font-weight:700;">
            <span style="width:9px;height:9px;border-radius:2px;background:${x.color};display:inline-block;"></span>
            ${x.label}
          </span>
          <span style="font-weight:900;color:#7A1E3A;direction:ltr;">${x.value}h · ${pct}%</span>
        </div>
      `;
    })
    .join('');

  return `
    <div style="display:flex;align-items:center;justify-content:center;gap:14px;padding:4px 0;">
      <svg viewBox="0 0 140 140" style="width:136px;height:136px;flex-shrink:0;">
        ${slices}
        <text x="70" y="68" text-anchor="middle" font-size="22" font-weight="900" fill="#7A1E3A">${total}</text>
        <text x="70" y="84" text-anchor="middle" font-size="8.5" font-weight="700" fill="#64748B">ساعة تدريبية</text>
      </svg>
      <div style="flex:1;min-width:130px;">${legendRows}</div>
    </div>
  `;
}

function renderSectionHeader(num: string, title: string, subtitle: string): string {
  return `
    <div class="sec-hdr avoid-break">
      <div class="sec-num">${esc(num)}</div>
      <div class="sec-titles">
        <div class="sec-title">${esc(title)}</div>
        <div class="sec-sub">${esc(subtitle)}</div>
      </div>
    </div>
  `;
}

function renderBullets(items?: string[], heading = 'تفاصيل وشواهد', icon = '◆'): string {
  if (!items || items.length === 0) return '';
  return `
    <div class="details-box avoid-break">
      <div class="details-head"><span class="dot-gold">●</span> ${esc(heading)}</div>
      <ul class="details-list">
        ${items.map(item => `<li><span class="bul-ic">${icon}</span><span>${esc(item)}</span></li>`).join('')}
      </ul>
    </div>
  `;
}

function renderWorkshopRows(
  rows: ReportWorkshopRow[],
  summaryLabel: string,
  periodLabel: string,
  totalHours: number,
  totalAtt: number | string
): string {
  if (rows.length === 0) {
    return `<tr><td colspan="6" style="text-align:center;color:#64748B;padding:10px;font-weight:700;">لا توجد ورش مسجلة لهذا الفصل الدراسي حتى الآن</td></tr>`;
  }
  const body = rows
    .map(
      (w, idx) => `
      <tr>
        <td class="tc bold">${idx + 1}</td>
        <td style="font-weight:800;color:#0F2044;text-align:${/^[\x00-\x7F]/.test(w.name) ? 'left' : 'right'};direction:${/^[\x00-\x7F]/.test(w.name) ? 'ltr' : 'rtl'};">${esc(w.name)}</td>
        <td class="tc" dir="ltr">${esc(w.date)}</td>
        <td class="tc"><span class="cat-badge">${esc(w.category)}</span></td>
        <td class="tc bold maroon">${esc(w.hours)}</td>
        <td class="tc bold">${esc(w.attendees)}</td>
      </tr>`
    )
    .join('');

  return `
    ${body}
    <tr class="summary-row">
      <td colspan="2">${esc(summaryLabel)}</td>
      <td class="tc">${esc(periodLabel)}</td>
      <td class="tc">—</td>
      <td class="tc">${totalHours}</td>
      <td class="tc">${totalAtt}</td>
    </tr>
  `;
}

export function printSemesterReport(report: SemesterReportData): void {
  if (typeof window === 'undefined') return;

  const semKey = report.semesterKey;
  const semCfg = SEMESTER_CONFIG[semKey];
  const months = semCfg.months;

  const selfDevHours = report.basicInfo.selfDevTopics.reduce((s, x) => s + (Number(x.hours) || 0), 0);
  const newTeacherHours = sumMonthlyRow(report.newTeachersDev.monthlyHours, semKey);
  const teacherHours = sumMonthlyRow(report.staffDev.teacherMonthlyHours, semKey);
  const adminHours = sumMonthlyRow(report.staffDev.adminMonthlyHours, semKey);
  const studentHours = sumMonthlyRow(report.studentsDev.monthlyHours, semKey);
  const parentHours = sumMonthlyRow(report.parentsDev.monthlyHours, semKey);
  const totalTrainingHours = newTeacherHours + teacherHours + adminHours + studentHours + parentHours;

  const teacherWsCount = report.staffDev.teacherWorkshops.length;
  const adminWsCount = report.staffDev.adminWorkshops.length;
  const studentWsCount = report.studentsDev.workshops.length;
  const parentWsCount = report.parentsDev.workshops.length;
  const totalWorkshops = teacherWsCount + adminWsCount + studentWsCount + parentWsCount;
  const teacherSpecCount = report.staffDev.teacherWorkshops.filter(w => w.category === 'تخصصية').length;
  const teacherGenCount = teacherWsCount - teacherSpecCount;
  const teacherAttSum = report.staffDev.teacherWorkshops.reduce((s, w) => s + (Number(w.attendees) || 0), 0);
  const studentAttSum = sumMonthlyRow(report.studentsDev.monthlyBeneficiaries, semKey);
  const parentAttSum = sumMonthlyRow(report.parentsDev.monthlyBeneficiaries, semKey);
  const totalLabLessons = sumMonthlyRow(report.staffDev.labTabletLessonsCount, semKey);
  const modelLessonsCount =
    report.modelLessonsByMonth?.reduce((s, r) => s + (Number(r.count) || 0), 0) ??
    report.executiveSummary?.modelLessonsCount ??
    0;

  const maxNewT = Math.max(0, ...months.map(m => Number(report.newTeachersDev.monthlyBeneficiaries?.[m.key]) || 0));
  const maxTeach = Math.max(0, ...months.map(m => Number(report.staffDev.teacherMonthlyBeneficiaries?.[m.key]) || 0));
  const maxAdmin = Math.max(0, ...months.map(m => Number(report.staffDev.adminMonthlyBeneficiaries?.[m.key]) || 0));

  const monthHeaders = months.map(m => `<th class="tc">${esc(m.label)}</th>`).join('');

  const impactHtml = report.impactMeasurement?.rows?.length
    ? `
      <div class="impact-card avoid-break">
        <div class="impact-title">${esc(report.impactMeasurement.title)}</div>
        <div class="impact-sub">${esc(report.impactMeasurement.subtitle)}</div>
        ${report.impactMeasurement.rows
          .map(
            r => `
            <div class="imp-row">
              <div class="imp-label">${esc(r.groupLabel)}</div>
              <div class="imp-track">
                <div class="imp-bar-pre" style="width:${Math.min(100, r.prePercent)}%;"></div>
                <span class="imp-val-pre">${r.prePercent.toFixed(1)}%</span>
              </div>
              <div class="imp-track">
                <div class="imp-bar-post" style="width:${Math.min(100, r.postPercent)}%;"></div>
                <span class="imp-val-post">${r.postPercent.toFixed(1)}%</span>
              </div>
              <div class="imp-delta">+${r.deltaPoints.toFixed(1)}</div>
            </div>`
          )
          .join('')}
        <div class="imp-legend">
          <span><i style="background:#94A3B8;"></i> قبل التدريب</span>
          <span><i style="background:#1F6E8C;"></i> بعد التدريب</span>
          <span>الرقم الأخير = مقدار التحسن (نقطة مئوية)</span>
        </div>
      </div>`
    : '';

  const modelLessonsHtml = report.modelLessonsByMonth?.length
    ? `
      <div class="details-box avoid-break" style="margin-top:8px;">
        <div class="details-head"><span class="dot-gold">●</span> تفاصيل وشواهد: ${modelLessonsCount} حصة تعليم إلكتروني نموذجية</div>
        <table class="data-tbl">
          <thead>
            <tr>
              <th style="width:72px;">الشهر</th>
              <th style="width:72px;">عدد الحصص</th>
              <th>المعلمون المنفذون</th>
            </tr>
          </thead>
          <tbody>
            ${report.modelLessonsByMonth
              .map(
                row => `
                <tr>
                  <td class="tc bold maroon">${esc(row.month)}</td>
                  <td class="tc bold">${row.count}</td>
                  <td style="text-align:left;direction:ltr;font-weight:700;color:#0F2044;font-size:8.2pt;">${esc(row.teachers)}</td>
                </tr>`
              )
              .join('')}
            <tr class="summary-row">
              <td class="tc">المجموع</td>
              <td class="tc">${modelLessonsCount}</td>
              <td>موثّقة باستمارات متابعة وفيديو وصور</td>
            </tr>
          </tbody>
        </table>
      </div>`
    : '';

  const classDojoHtml = report.classDojoStats
    ? `
      <div class="details-box avoid-break" style="margin-top:8px;">
        <div class="details-head"><span class="dot-gold">●</span> مؤشرات ClassDojo حتى ${esc(report.classDojoStats.asOfDate)} (${esc(report.classDojoStats.sectionsLabel)})</div>
        <table class="data-tbl">
          <thead>
            <tr>
              <th>الطلبة المتابَعون</th>
              <th>النقاط الإيجابية</th>
              <th>نقاط تحتاج تحسيناً</th>
              <th>نسبة السلوك الإيجابي</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="tc bold">${report.classDojoStats.trackedStudents} طالباً</td>
              <td class="tc bold" style="color:#065F46;">${report.classDojoStats.positivePoints.toLocaleString('en-US')}</td>
              <td class="tc bold" style="color:#B45309;">${report.classDojoStats.needsWorkPoints.toLocaleString('en-US')}</td>
              <td class="tc bold maroon" style="font-size:10.5pt;">${esc(report.classDojoStats.positiveRate)}</td>
            </tr>
          </tbody>
        </table>
        <div style="font-size:8pt;color:#475569;margin-top:4px;line-height:1.5;">
          <strong style="color:#7A1E3A;">المهارات المرصودة:</strong> ${esc(report.classDojoStats.observedSkills)}
        </div>
      </div>`
    : '';

  const qesMetricsHtml = report.qesSemesterMetrics
    ? `
      <div class="details-box avoid-break" style="margin-top:8px;">
        <div class="details-head"><span class="dot-gold">●</span> مؤشرات التقرير الشامل الفصلي لنظام قطر للتعليم</div>
        <table class="data-tbl">
          <thead>
            <tr>
              <th>المواد المفعّلة</th>
              <th>التقييمات المسندة</th>
              <th>التسليمات</th>
              <th>نسبة الحل</th>
              <th>نسبة التصحيح</th>
              <th>مشاركة الطلبة في لوحة الصدارة</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="tc bold">${esc(report.qesSemesterMetrics.activeSubjectsAndTeachers)}</td>
              <td class="tc bold">${esc(report.qesSemesterMetrics.assignedAssessments)}</td>
              <td class="tc bold">${esc(report.qesSemesterMetrics.submissions)}</td>
              <td class="tc bold" style="color:#0284C7;">${esc(report.qesSemesterMetrics.completionRate)}</td>
              <td class="tc bold" style="color:#059669;">${esc(report.qesSemesterMetrics.gradingRate)}</td>
              <td class="tc bold maroon">${esc(report.qesSemesterMetrics.leaderboardParticipation)}</td>
            </tr>
          </tbody>
        </table>
      </div>`
    : '';

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية — ${esc(semCfg.label)} ${esc(report.academicYear)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      font-family: 'Cairo', 'Segoe UI', Arial, sans-serif;
      color: #1E293B;
      direction: rtl;
      margin: 0;
      font-size: 8.6pt;
      line-height: 1.5;
    }
    .avoid-break { page-break-inside: avoid; break-inside: avoid; }
    .page-break { page-break-before: always; break-before: page; }
    .tc { text-align: center !important; }
    .bold { font-weight: 800; }
    .maroon { color: #7A1E3A !important; }

    /* Cover Page */
    .cover-wrap {
      padding: 22mm 6mm 6mm;
      text-align: center;
    }
    .cover-school {
      font-size: 13pt;
      font-weight: 900;
      color: #1F6E8C;
      margin-bottom: 6px;
    }
    .cover-title {
      font-size: 29pt;
      font-weight: 900;
      color: #7A1E3A;
      line-height: 1.18;
      margin: 0;
    }
    .cover-subtitle {
      font-size: 20pt;
      font-weight: 900;
      color: #7A1E3A;
      margin: 4px 0 6px;
    }
    .cover-year {
      font-size: 13pt;
      font-weight: 800;
      color: #B8860B;
      margin-bottom: 12px;
    }
    .gold-rule {
      width: 90px;
      height: 3.5px;
      background: #C59B27;
      border-radius: 2px;
      margin: 0 auto 20px;
    }
    .cover-kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin: 18px 0 24px;
    }
    .cover-kpi {
      background: #F9F2F4;
      border: 1px solid #EED6DD;
      border-top: 3px solid #7A1E3A;
      border-radius: 10px;
      padding: 12px 10px;
      text-align: center;
    }
    .cover-kpi.alt { background: #FDF9EE; border-color: #EFE2BD; border-top-color: #C59B27; }
    .cover-kpi-val { font-size: 22pt; font-weight: 900; color: #7A1E3A; line-height: 1.1; }
    .cover-kpi.alt .cover-kpi-val { color: #8A6914; }
    .cover-kpi-lbl { font-size: 9pt; font-weight: 800; color: #0F2044; margin-top: 3px; }
    .cover-kpi-sub { font-size: 7.4pt; color: #64748B; font-weight: 600; margin-top: 2px; }

    .cover-meta {
      width: 100%;
      border-collapse: collapse;
      margin-top: 14px;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      overflow: hidden;
    }
    .cover-meta td { padding: 9px 12px; font-size: 9.2pt; border-bottom: 1px solid #E2E8F0; }
    .cover-meta td.k { width: 32%; background: #7A1E3A; color: #fff; font-weight: 800; text-align: right; }
    .cover-meta td.v { background: #F8FAFC; color: #0F2044; font-weight: 700; text-align: right; }

    /* Section Headers */
    .sec-hdr {
      display: flex;
      align-items: center;
      gap: 10px;
      background: #F9F2F4;
      border-right: 5px solid #7A1E3A;
      border-radius: 8px;
      padding: 7px 12px;
      margin: 14px 0 9px;
    }
    .sec-num {
      background: #7A1E3A;
      color: #fff;
      font-size: 13pt;
      font-weight: 900;
      width: 38px;
      height: 36px;
      border-radius: 7px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .sec-title { font-size: 12.2pt; font-weight: 900; color: #7A1E3A; line-height: 1.2; }
    .sec-sub { font-size: 7.8pt; font-weight: 700; color: #64748B; }

    .q-title {
      font-size: 9.2pt;
      font-weight: 900;
      color: #0F2044;
      margin: 9px 0 4px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .q-badge {
      display: inline-block;
      background: #7A1E3A;
      color: #fff;
      font-size: 7.2pt;
      font-weight: 900;
      padding: 1px 6px;
      border-radius: 4px;
      direction: ltr;
      flex-shrink: 0;
    }
    .ans-pill {
      display: inline-block;
      background: #FDF9EE;
      border: 1px solid #E5D19B;
      border-right: 3px solid #C59B27;
      color: #0F2044;
      font-weight: 800;
      font-size: 8.6pt;
      padding: 4px 10px;
      border-radius: 6px;
      margin-bottom: 5px;
    }

    /* Tables */
    table.data-tbl {
      width: 100%;
      border-collapse: collapse;
      margin: 4px 0 8px;
      font-size: 8pt;
    }
    table.data-tbl th {
      background: #7A1E3A !important;
      color: #fff !important;
      padding: 6px 7px;
      border: 1px solid #65172F;
      font-weight: 800;
      text-align: center;
    }
    table.data-tbl td {
      padding: 5px 7px;
      border: 1px solid #CBD5E1;
      vertical-align: middle;
    }
    table.data-tbl tr:nth-child(even) td { background: #FAF7F8; }
    table.data-tbl tr.summary-row td {
      background: #F4E6EA !important;
      color: #7A1E3A !important;
      font-weight: 900;
      border-top: 2px solid #7A1E3A;
    }
    .cat-badge {
      display: inline-block;
      background: #EFF6FF;
      color: #1E40AF;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 7pt;
      font-weight: 800;
    }

    /* Details / Evidence */
    .details-box {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-right: 3px solid #1F6E8C;
      border-radius: 7px;
      padding: 7px 10px;
      margin: 6px 0 8px;
    }
    .details-head {
      font-size: 8.1pt;
      font-weight: 900;
      color: #7A1E3A;
      margin-bottom: 4px;
    }
    .dot-gold { color: #C59B27; margin-left: 3px; }
    .details-list { list-style: none; padding: 0; margin: 0; }
    .details-list li {
      display: flex;
      gap: 6px;
      align-items: flex-start;
      font-size: 7.9pt;
      color: #334155;
      font-weight: 600;
      padding: 2px 0;
      line-height: 1.5;
    }
    .bul-ic { color: #7A1E3A; font-size: 7pt; margin-top: 3px; flex-shrink: 0; }

    /* Numbered Initiatives */
    .init-list { margin: 4px 0 0; padding: 0 18px 0 0; }
    .init-list li { font-size: 8pt; font-weight: 600; color: #1E293B; padding: 2px 0; line-height: 1.55; }

    /* Exec summary grid */
    .exec-paragraph {
      background: #FAF7F8;
      border-right: 4px solid #C59B27;
      border-radius: 7px;
      padding: 9px 12px;
      font-size: 8.6pt;
      font-weight: 600;
      color: #0F2044;
      line-height: 1.75;
      margin-bottom: 10px;
    }
    .exec-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 10px; }
    .exec-kpi {
      background: #F9F2F4;
      border: 1px solid #EED6DD;
      border-radius: 8px;
      padding: 8px;
      text-align: center;
    }
    .exec-kpi-v { font-size: 16pt; font-weight: 900; color: #7A1E3A; line-height: 1.1; }
    .exec-kpi-l { font-size: 7.7pt; font-weight: 800; color: #0F2044; margin-top: 2px; }
    .exec-kpi-s { font-size: 6.9pt; color: #64748B; font-weight: 600; }

    .charts-row {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 10px;
      margin: 8px 0 10px;
    }
    .chart-card {
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 8px;
      background: #fff;
    }
    .chart-card-title { font-size: 8.5pt; font-weight: 900; color: #7A1E3A; text-align: center; margin-bottom: 4px; }

    /* Impact measurement bars */
    .impact-card {
      background: #FAF7F8;
      border: 1px solid #EED6DD;
      border-radius: 9px;
      padding: 9px 11px;
      margin: 8px 0 10px;
    }
    .impact-title { font-size: 8.8pt; font-weight: 900; color: #7A1E3A; margin-bottom: 2px; }
    .impact-sub { font-size: 7.1pt; color: #64748B; font-weight: 600; margin-bottom: 7px; }
    .imp-row {
      display: grid;
      grid-template-columns: 120px 1fr 1fr 48px;
      gap: 8px;
      align-items: center;
      margin-bottom: 5px;
    }
    .imp-label { font-size: 7.8pt; font-weight: 800; color: #0F2044; }
    .imp-track { position: relative; height: 15px; background: #E5E7EB; border-radius: 4px; overflow: hidden; }
    .imp-bar-pre { height: 100%; background: #94A3B8; }
    .imp-bar-post { height: 100%; background: #1F6E8C; }
    .imp-val-pre, .imp-val-post {
      position: absolute;
      top: 0;
      right: 4px;
      line-height: 15px;
      font-size: 6.9pt;
      font-weight: 900;
      color: #fff;
      text-shadow: 0 1px 2px rgba(0,0,0,0.45);
    }
    .imp-delta { font-size: 8.2pt; font-weight: 900; color: #059669; text-align: center; direction: ltr; }
    .imp-legend { display: flex; gap: 14px; justify-content: center; font-size: 7.1pt; color: #64748B; margin-top: 5px; font-weight: 700; }
    .imp-legend i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-left: 4px; vertical-align: middle; }

    /* Signature Table */
    .sig-tbl { width: 100%; border-collapse: collapse; margin-top: 18px; }
    .sig-tbl th { background: #7A1E3A !important; color: #fff !important; padding: 7px; font-size: 9pt; border: 1px solid #65172F; }
    .sig-tbl td { border: 1px solid #CBD5E1; padding: 10px 8px; text-align: center; background: #FAF7F8; }
    .sig-name { font-size: 10.5pt; font-weight: 900; color: #7A1E3A; margin-bottom: 3px; }
    .sig-role { font-size: 8pt; font-weight: 700; color: #64748B; margin-bottom: 14px; }
    .sig-line { font-size: 8pt; color: #475569; font-weight: 700; }
  </style>
</head>
<body>

  <!-- ══════ COVER PAGE ══════ -->
  <div class="cover-wrap">
    <div class="cover-school">قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين – أم السنيم</div>
    <h1 class="cover-title">التقرير الفصلي</h1>
    <div class="cover-subtitle">للتعليم الإلكتروني والحلول الرقمية</div>
    <div class="cover-year">${esc(semCfg.label)} · العام الأكاديمي ${esc(report.academicYear)}م</div>
    <div class="gold-rule"></div>

    <div class="cover-kpi-grid">
      <div class="cover-kpi">
        <div class="cover-kpi-val">${report.basicInfo.totalStudents}</div>
        <div class="cover-kpi-lbl">طالباً</div>
        <div class="cover-kpi-sub">الصفوف 7–12</div>
      </div>
      <div class="cover-kpi alt">
        <div class="cover-kpi-val">${report.staffDev.totalTeachers}</div>
        <div class="cover-kpi-lbl">معلماً</div>
        <div class="cover-kpi-sub">منهم ${report.newTeachersDev.newTeachersCount} مستجدون</div>
      </div>
      <div class="cover-kpi">
        <div class="cover-kpi-val">${totalWorkshops}</div>
        <div class="cover-kpi-lbl">ورشة تدريبية</div>
        <div class="cover-kpi-sub">لجميع الفئات المستهدفة</div>
      </div>
      <div class="cover-kpi alt">
        <div class="cover-kpi-val">${totalTrainingHours}</div>
        <div class="cover-kpi-lbl">ساعة تدريبية</div>
        <div class="cover-kpi-sub">${esc(semCfg.periodLabel)}</div>
      </div>
      <div class="cover-kpi">
        <div class="cover-kpi-val">${modelLessonsCount}</div>
        <div class="cover-kpi-lbl">حصة تعليم إلكتروني نموذجية</div>
        <div class="cover-kpi-sub">موثّقة بالمتابعة والفيديو</div>
      </div>
      <div class="cover-kpi alt">
        <div class="cover-kpi-val">${totalLabLessons}</div>
        <div class="cover-kpi-lbl">حصة تفعيل للأجهزة والمعامل</div>
        <div class="cover-kpi-sub">معامل الحاسب والأجهزة اللوحية</div>
      </div>
    </div>

    <table class="cover-meta">
      <tr>
        <td class="k">إعداد</td>
        <td class="v">م. ${esc(report.basicInfo.coordinatorName)} – منسق المشاريع الإلكترونية</td>
      </tr>
      <tr>
        <td class="k">أخصائي التعليم الإلكتروني</td>
        <td class="v">أ. ${esc(report.basicInfo.specialistName)}</td>
      </tr>
      <tr>
        <td class="k">الجهة</td>
        <td class="v">${esc(report.targetEntity || 'وزارة التربية والتعليم والتعليم العالي – إدارة التعليم الإلكتروني والحلول الرقمية')}</td>
      </tr>
      <tr>
        <td class="k">تاريخ التقديم</td>
        <td class="v">${esc(report.submittedDateDisplay || report.submittedDate)}</td>
      </tr>
    </table>
  </div>

  <!-- ══════ SECTION 00: EXECUTIVE SUMMARY ══════ -->
  <div class="page-break"></div>
  ${renderSectionHeader('00', 'الملخص التنفيذي', report.executiveSummary?.subtitle || `صورة شاملة لأداء التعليم الإلكتروني والحلول الرقمية في ${semCfg.label}`)}

  ${report.executiveSummary?.overviewParagraph ? `<div class="exec-paragraph">${esc(report.executiveSummary.overviewParagraph)}</div>` : ''}

  <div class="exec-kpis avoid-break">
    <div class="exec-kpi">
      <div class="exec-kpi-v">${selfDevHours}</div>
      <div class="exec-kpi-l">ساعة تطوير ذاتي للمنسق</div>
      <div class="exec-kpi-s">${report.basicInfo.selfDevTopics.length} برامج وشهادات دولية</div>
    </div>
    <div class="exec-kpi">
      <div class="exec-kpi-v">${report.executiveSummary?.classPointCertifiedCount || 0}</div>
      <div class="exec-kpi-l">معلماً حاصلاً على شهادة</div>
      <div class="exec-kpi-s">ClassPoint Certified Educator</div>
    </div>
    <div class="exec-kpi">
      <div class="exec-kpi-v">${report.executiveSummary?.meeeCertifiedCount || 0}</div>
      <div class="exec-kpi-l">معلماً حاصلاً على شهادة</div>
      <div class="exec-kpi-s">Microsoft Educator Expert</div>
    </div>
    <div class="exec-kpi">
      <div class="exec-kpi-v">${studentAttSum}</div>
      <div class="exec-kpi-l">حضوراً طلابياً في الورش</div>
      <div class="exec-kpi-s">${studentWsCount} ورش إثرائية</div>
    </div>
    <div class="exec-kpi">
      <div class="exec-kpi-v">${parentAttSum}</div>
      <div class="exec-kpi-l">ولي أمر مستفيد</div>
      <div class="exec-kpi-s">${parentWsCount} ورشة توعوية</div>
    </div>
    <div class="exec-kpi">
      <div class="exec-kpi-v">${teacherAttSum}</div>
      <div class="exec-kpi-l">حضوراً للمعلمين</div>
      <div class="exec-kpi-s">${teacherWsCount} ورش × ${report.staffDev.totalTeachers} معلماً</div>
    </div>
  </div>

  <div class="charts-row avoid-break">
    <div class="chart-card">
      <div class="chart-card-title">الساعات التدريبية الشهرية حسب الفئة</div>
      ${buildMonthlyStackedBarSvg(report)}
    </div>
    <div class="chart-card">
      <div class="chart-card-title">توزيع الساعات التدريبية على الفئات</div>
      ${buildDonutSvg(report)}
    </div>
  </div>

  ${report.executiveSummary?.highlights?.length ? renderBullets(report.executiveSummary.highlights, 'أبرز الإنجازات', '★') : ''}

  <!-- ══════ SECTION 01: BASIC INFO & SELF-DEV ══════ -->
  <div class="page-break"></div>
  ${renderSectionHeader('01', 'المعلومات الأساسية والتطوير الذاتي', 'الأسئلة Q1 – Q13')}

  <table class="data-tbl avoid-break">
    <thead>
      <tr>
        <th style="width:48px;">رقم</th>
        <th style="width:45%;">السؤال</th>
        <th>الإجابة المعتمدة</th>
      </tr>
    </thead>
    <tbody>
      <tr><td class="tc bold maroon">Q1</td><td class="bold">اسم المدرسة؟</td><td class="tc bold maroon">${esc(report.basicInfo.schoolName)}</td></tr>
      <tr><td class="tc bold maroon">Q2</td><td class="bold">اسم منسق المشاريع الإلكترونية (ثلاثي باللغة العربية)؟</td><td class="tc bold">${esc(report.basicInfo.coordinatorName)}</td></tr>
      <tr><td class="tc bold maroon">Q3</td><td class="bold">اسم أخصائي التعليم الإلكتروني للمدرسة؟</td><td class="tc bold">${esc(report.basicInfo.specialistName)}</td></tr>
      <tr><td class="tc bold maroon">Q4</td><td class="bold">المرحلة الدراسية؟</td><td class="tc bold">${esc(report.basicInfo.educationStage)}</td></tr>
      <tr><td class="tc bold maroon">Q5</td><td class="bold">نوع الطلبة؟</td><td class="tc bold">${esc(report.basicInfo.studentGender)}</td></tr>
      <tr><td class="tc bold maroon">Q6</td><td class="bold">نمط المدرسة؟</td><td class="tc bold">${esc(report.basicInfo.schoolType)}</td></tr>
      <tr><td class="tc bold maroon">Q9</td><td class="bold">عدد الطلبة الكلي؟</td><td class="tc bold maroon">${report.basicInfo.totalStudents} طالباً</td></tr>
      <tr><td class="tc bold maroon">Q10</td><td class="bold">عدد منسقي المشاريع الإلكترونية في المدرسة؟</td><td class="tc bold">${report.basicInfo.coordinatorsCount}</td></tr>
      <tr><td class="tc bold maroon">Q13</td><td class="bold">هل يوجد معلمين مستجدين؟</td><td class="tc bold">${report.basicInfo.hasNewTeachers ? 'نعم' : 'لا'}</td></tr>
    </tbody>
  </table>

  ${renderBullets(report.narratives?.basicInfoDetails, 'تفاصيل وشواهد')}

  <div class="q-title"><span class="q-badge">Q12</span> عدد ساعات التطوير الذاتي والمواضيع التي تم التطوير بها</div>
  <table class="data-tbl avoid-break">
    <thead>
      <tr>
        <th style="width:42px;">#</th>
        <th>موضوع التطوير</th>
        <th style="width:90px;">عدد الساعات</th>
      </tr>
    </thead>
    <tbody>
      ${report.basicInfo.selfDevTopics.length
        ? report.basicInfo.selfDevTopics
            .map(
              (t, i) => `
              <tr>
                <td class="tc bold">${i + 1}</td>
                <td style="direction:ltr;text-align:left;font-weight:800;color:#0F2044;">${esc(t.topic)}</td>
                <td class="tc bold maroon">${t.hours}</td>
              </tr>`
            )
            .join('') +
          `<tr class="summary-row"><td colspan="2" style="text-align:center;">المجموع</td><td class="tc">${selfDevHours} ساعة</td></tr>`
        : `<tr><td colspan="3" class="tc" style="color:#64748B;">لا توجد موضوعات مسجلة</td></tr>`}
    </tbody>
  </table>
  ${renderBullets(report.narratives?.selfDevDetails, 'تفاصيل وشواهد')}

  <!-- ══════ SECTION 02: NEW TEACHERS ══════ -->
  ${renderSectionHeader('02', 'تطوير المهارات الرقمية للمعلمين المستجدين', 'الأسئلة Q14 – Q15')}
  <div class="q-title"><span class="q-badge">Q14</span> عدد المعلمين المستجدين؟</div>
  <div class="ans-pill">${report.newTeachersDev.newTeachersCount} معلمين مستجدين</div>

  <div class="q-title"><span class="q-badge">Q15</span> التطوير المهني للمعلمين المستجدين؟</div>
  <table class="data-tbl avoid-break">
    <thead>
      <tr>
        <th style="text-align:right;">البند</th>
        ${monthHeaders}
        <th>المجموع</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="bold">عدد ساعات الجلسات المقدمة للمعلمين المستجدين</td>
        ${months.map(m => `<td class="tc bold maroon">${report.newTeachersDev.monthlyHours?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold maroon" style="background:#F4E6EA;">${newTeacherHours}</td>
      </tr>
      <tr>
        <td class="bold">عدد المعلمين المستجدين المستفيدين من التدريب</td>
        ${months.map(m => `<td class="tc bold">${report.newTeachersDev.monthlyBeneficiaries?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold" style="background:#F4E6EA;">${maxNewT}</td>
      </tr>
    </tbody>
  </table>
  ${renderBullets(report.narratives?.newTeachersDetails, 'تفاصيل وشواهد')}

  <!-- ══════ SECTION 03: TEACHERS & ADMINS ══════ -->
  <div class="page-break"></div>
  ${renderSectionHeader('03', 'تطوير المهارات الرقمية للمعلمين والإداريين', 'الأسئلة Q16 – Q25')}

  <div class="q-title"><span class="q-badge">Q16</span> العدد الكلي للمعلمين؟</div>
  <div class="ans-pill">${report.staffDev.totalTeachers} معلماً</div>

  <div class="q-title"><span class="q-badge">Q17</span> تم تنفيذ برامج التطوير المهني للتعليم الإلكتروني وفقاً للخطة المعتمدة؟</div>
  <table class="data-tbl avoid-break">
    <thead>
      <tr>
        <th style="width:120px;">الشهر</th>
        ${monthHeaders}
      </tr>
    </thead>
    <tbody>
      <tr>
        <td class="tc bold">التنفيذ</td>
        ${months
          .map(m => {
            const ok = Boolean(report.staffDev.planExecution?.[m.key]);
            return `<td class="tc bold" style="color:${ok ? '#059669' : '#B91C1C'};">${ok ? 'نعم ✓' : 'لا ✗'}</td>`;
          })
          .join('')}
      </tr>
    </tbody>
  </table>
  ${report.narratives?.planExecutionNote ? `<div class="details-box avoid-break"><div class="details-head"><span class="dot-gold">●</span> تفاصيل وشواهد</div><div style="font-size:8pt;color:#334155;font-weight:600;">${esc(report.narratives.planExecutionNote)}</div></div>` : ''}

  <div class="q-title"><span class="q-badge">Q18</span> مجالات الورش التي تم تقديمها للمعلمين؟</div>
  <div class="details-box avoid-break">
    <div style="font-size:8.2pt;font-weight:800;color:#065F46;margin-bottom:4px;">
      ${report.staffDev.teacherWorkshopDomains.map(d => `✓ ${esc(d)}`).join(' &nbsp;&nbsp;|&nbsp;&nbsp; ')}
    </div>
    ${report.staffDev.teacherWorkshopOtherDomains.length
      ? `<div style="font-size:7.6pt;color:#475569;font-weight:700;direction:ltr;text-align:left;"><strong>أخرى:</strong> ${report.staffDev.teacherWorkshopOtherDomains.map(esc).join(' · ')}</div>`
      : ''}
  </div>

  <div class="q-title"><span class="q-badge">Q19</span> التطوير المهني للمعلمين؟</div>
  <table class="data-tbl avoid-break">
    <thead><tr><th style="text-align:right;">البند</th>${monthHeaders}<th>المجموع</th></tr></thead>
    <tbody>
      <tr>
        <td class="bold">عدد الساعات التدريبية المقدمة للمعلمين وفقاً لخطة التطوير المعتمدة</td>
        ${months.map(m => `<td class="tc bold maroon">${report.staffDev.teacherMonthlyHours?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold maroon" style="background:#F4E6EA;">${teacherHours}</td>
      </tr>
      <tr>
        <td class="bold">عدد المعلمين المستفيدين من ورش التطوير المهني</td>
        ${months.map(m => `<td class="tc bold">${report.staffDev.teacherMonthlyBeneficiaries?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold" style="background:#F4E6EA;">${maxTeach}</td>
      </tr>
    </tbody>
  </table>

  <div class="q-title"><span class="q-badge">Q20</span> التطوير المهني للإداريين؟</div>
  <table class="data-tbl avoid-break">
    <thead><tr><th style="text-align:right;">البند</th>${monthHeaders}<th>المجموع</th></tr></thead>
    <tbody>
      <tr>
        <td class="bold">عدد الساعات التدريبية المقدمة للإداريين وفقاً لخطة التطوير المعتمدة</td>
        ${months.map(m => `<td class="tc bold maroon">${report.staffDev.adminMonthlyHours?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold maroon" style="background:#F4E6EA;">${adminHours}</td>
      </tr>
      <tr>
        <td class="bold">عدد الإداريين المستفيدين من ورش التطوير المهني</td>
        ${months.map(m => `<td class="tc bold">${report.staffDev.adminMonthlyBeneficiaries?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold" style="background:#F4E6EA;">${maxAdmin}</td>
      </tr>
    </tbody>
  </table>

  <div class="q-title"><span class="q-badge">Q21</span> بيانات ورش التطوير المهني للمعلمين</div>
  <table class="data-tbl">
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>اسم الورشة</th>
        <th style="width:82px;">تاريخ التقديم</th>
        <th style="width:74px;">فئة الورشة</th>
        <th style="width:55px;">الساعات</th>
        <th style="width:62px;">الحضور</th>
      </tr>
    </thead>
    <tbody>
      ${renderWorkshopRows(
        report.staffDev.teacherWorkshops,
        `الإجمالي: ${teacherWsCount} ورش (${teacherSpecCount} تخصصية · ${teacherGenCount} عامة)`,
        semCfg.periodLabel,
        teacherHours,
        teacherAttSum
      )}
    </tbody>
  </table>
  ${renderBullets(report.narratives?.teacherWorkshopsDetails, 'تفاصيل وشواهد')}

  <div class="q-title"><span class="q-badge">Q22</span> بيانات ورش التطوير المهني للإداريين؟</div>
  <table class="data-tbl">
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>اسم الورشة</th>
        <th style="width:82px;">تاريخ التقديم</th>
        <th style="width:74px;">فئة الورشة</th>
        <th style="width:55px;">الساعات</th>
        <th style="width:62px;">الحضور</th>
      </tr>
    </thead>
    <tbody>
      ${renderWorkshopRows(
        report.staffDev.adminWorkshops,
        `الإجمالي: ${adminWsCount} ورش`,
        'تخصصية',
        adminHours,
        maxAdmin
      )}
    </tbody>
  </table>
  ${report.narratives?.adminWorkshopsNote ? `<div class="details-box avoid-break"><div class="details-head"><span class="dot-gold">●</span> تفاصيل وشواهد</div><div style="font-size:7.9pt;color:#334155;font-weight:600;">${esc(report.narratives.adminWorkshopsNote)}</div></div>` : ''}

  ${impactHtml}

  <div class="q-title"><span class="q-badge">Q23</span> نسبة المعلمين الذين قدموا حصص التعليم الإلكتروني</div>
  <table class="data-tbl avoid-break">
    <thead><tr><th style="width:120px;">الشهر</th>${monthHeaders}<th>النسبة الكلية</th></tr></thead>
    <tbody>
      <tr>
        <td class="tc bold">النسبة</td>
        ${months.map(m => `<td class="tc bold">${esc(report.staffDev.eLearningLessonTeachersPercent?.[m.key] ?? '0')}</td>`).join('')}
        <td class="tc bold maroon" style="background:#F4E6EA;font-size:9.5pt;">${esc(report.staffDev.eLearningLessonTeachersPercent?.total || '0%')}</td>
      </tr>
    </tbody>
  </table>
  ${modelLessonsHtml}

  <div class="q-title"><span class="q-badge">Q24</span> عدد الحصص التي تم فيها تفعيل الأجهزة اللوحية أو أجهزة معمل الحاسب الآلي؟</div>
  <table class="data-tbl avoid-break">
    <thead><tr><th style="width:120px;">البند</th>${monthHeaders}<th>المجموع</th></tr></thead>
    <tbody>
      <tr>
        <td class="tc bold">عدد الحصص</td>
        ${months.map(m => `<td class="tc bold">${report.staffDev.labTabletLessonsCount?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold maroon" style="background:#F4E6EA;">${totalLabLessons}</td>
      </tr>
    </tbody>
  </table>
  ${report.narratives?.labLessonsNote ? `<div class="details-box avoid-break"><div style="font-size:7.9pt;color:#334155;font-weight:600;">${esc(report.narratives.labLessonsNote)}</div></div>` : ''}

  <div class="q-title"><span class="q-badge">Q25</span> مبادرات أو أنشطة من منسق المشاريع الإلكترونية لتعزيز المهارات الرقمية للمعلمين؟</div>
  <div class="details-box avoid-break">
    <ol class="init-list">
      ${report.staffDev.teacherInitiatives.map(i => `<li>${esc(i)}</li>`).join('') || '<li>لا توجد مبادرات مسجلة</li>'}
    </ol>
  </div>
  ${renderBullets(report.narratives?.teacherSupportingInitiatives, 'مبادرات داعمة إضافية')}

  <!-- ══════ SECTION 04: STUDENTS ══════ -->
  <div class="page-break"></div>
  ${renderSectionHeader('04', 'تطوير المهارات الرقمية للطلبة', 'الأسئلة Q26 – Q29')}

  <div class="q-title"><span class="q-badge">Q26</span> مجالات الورش المقدمة للطلبة؟</div>
  <div class="ans-pill">${report.studentsDev.domains.map(d => `✓ ${esc(d)}`).join(' &nbsp;|&nbsp; ')}</div>

  <div class="q-title"><span class="q-badge">Q27</span> التطوير المهني للطلبة؟</div>
  <table class="data-tbl avoid-break">
    <thead><tr><th style="text-align:right;">البند</th>${monthHeaders}<th>المجموع</th></tr></thead>
    <tbody>
      <tr>
        <td class="bold">عدد الساعات التدريبية لتمكين المهارات الرقمية للطلبة</td>
        ${months.map(m => `<td class="tc bold maroon">${report.studentsDev.monthlyHours?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold maroon" style="background:#F4E6EA;">${studentHours}</td>
      </tr>
      <tr>
        <td class="bold">عدد الطلبة المستفيدين من الورش المقدمة</td>
        ${months.map(m => `<td class="tc bold">${report.studentsDev.monthlyBeneficiaries?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold" style="background:#F4E6EA;">${studentAttSum}</td>
      </tr>
    </tbody>
  </table>

  <div class="q-title"><span class="q-badge">Q28</span> بيانات ورش التطوير المهني للطلبة؟</div>
  <table class="data-tbl">
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>اسم الورشة</th>
        <th style="width:82px;">تاريخ التقديم</th>
        <th style="width:74px;">فئة الورشة</th>
        <th style="width:55px;">الساعات</th>
        <th style="width:62px;">الحضور</th>
      </tr>
    </thead>
    <tbody>
      ${renderWorkshopRows(report.studentsDev.workshops, `الإجمالي: ${studentWsCount} ورش`, semCfg.periodLabel, studentHours, studentAttSum)}
    </tbody>
  </table>

  <div class="q-title"><span class="q-badge">Q29</span> مبادرات أو أنشطة من منسق المشاريع الإلكترونية لتعزيز المهارات الرقمية للطلبة؟</div>
  <div class="details-box avoid-break">
    <ol class="init-list">
      ${report.studentsDev.initiatives.map(i => `<li>${esc(i)}</li>`).join('') || '<li>لا توجد مبادرات مسجلة</li>'}
    </ol>
  </div>
  ${classDojoHtml}

  <!-- ══════ SECTION 05: PARENTS ══════ -->
  ${renderSectionHeader('05', 'تطوير المهارات الرقمية لأولياء الأمور', 'الأسئلة Q30 – Q33')}

  <div class="q-title"><span class="q-badge">Q30</span> مجالات الورش المقدمة لأولياء الأمور؟</div>
  <div class="ans-pill">
    ${[...report.parentsDev.domains, ...report.parentsDev.otherDomains.map(x => `أخرى: ${x}`)].map(d => `✓ ${esc(d)}`).join(' &nbsp;|&nbsp; ')}
  </div>
  ${report.narratives?.parentsIntroNote ? `<div class="details-box avoid-break"><div style="font-size:7.9pt;color:#334155;font-weight:600;">${esc(report.narratives.parentsIntroNote)}</div></div>` : ''}

  <div class="q-title"><span class="q-badge">Q31</span> التطوير المهني لأولياء الأمور؟</div>
  <table class="data-tbl avoid-break">
    <thead><tr><th style="text-align:right;">البند</th>${monthHeaders}<th>العدد الكلي</th></tr></thead>
    <tbody>
      <tr>
        <td class="bold">عدد الساعات التدريبية لتمكين المهارات الرقمية لأولياء الأمور</td>
        ${months.map(m => `<td class="tc bold maroon">${report.parentsDev.monthlyHours?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold maroon" style="background:#F4E6EA;">${parentHours}</td>
      </tr>
      <tr>
        <td class="bold">عدد أولياء الأمور المستفيدين من الورش المقدمة</td>
        ${months.map(m => `<td class="tc bold">${report.parentsDev.monthlyBeneficiaries?.[m.key] ?? 0}</td>`).join('')}
        <td class="tc bold" style="background:#F4E6EA;">${parentAttSum}</td>
      </tr>
    </tbody>
  </table>

  <div class="q-title"><span class="q-badge">Q32</span> بيانات ورش التطوير المهني لأولياء الأمور؟</div>
  <table class="data-tbl avoid-break">
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>اسم الورشة</th>
        <th style="width:82px;">تاريخ التقديم</th>
        <th style="width:74px;">فئة الورشة</th>
        <th style="width:55px;">الساعات</th>
        <th style="width:62px;">الحضور</th>
      </tr>
    </thead>
    <tbody>
      ${renderWorkshopRows(report.parentsDev.workshops, `الإجمالي: ${parentWsCount} ورشة`, semCfg.periodLabel, parentHours, parentAttSum)}
    </tbody>
  </table>

  <div class="q-title"><span class="q-badge">Q33</span> هل لديك ممارسة تعليمية رقمية رائدة في المدارس في مجال التعليم الإلكتروني؟</div>
  <div class="ans-pill">${report.parentsDev.hasLeadingPractice ? 'نعم' : 'لا'}</div>
  ${(report.parentsDev.leadingPracticeNote || report.narratives?.leadingPracticeCandidate)
    ? `<div class="details-box avoid-break"><div class="details-head"><span class="dot-gold">●</span> تفاصيل وشواهد</div><div style="font-size:8pt;color:#334155;font-weight:700;">${esc(report.parentsDev.leadingPracticeNote || report.narratives?.leadingPracticeCandidate)}</div></div>`
    : ''}

  <!-- ══════ SECTION 06: ADDITIONAL INFO ══════ -->
  <div class="page-break"></div>
  ${renderSectionHeader('06', 'معلومات إضافية: التحديات والمهام والتحفيز', 'الأسئلة Q37 – Q40')}

  <div class="q-title"><span class="q-badge">Q37</span> التحديات التي تواجه تنفيذ مشاريع التعليم الإلكتروني بالمدرسة؟</div>
  <table class="data-tbl avoid-break">
    <thead>
      <tr>
        <th style="width:36px;">#</th>
        <th>التحديات</th>
        <th>حلول ومقترحات لحل التحديات</th>
        <th style="width:92px;">هل تم التنفيذ؟</th>
      </tr>
    </thead>
    <tbody>
      ${report.additionalInfo.challenges.length
        ? report.additionalInfo.challenges
            .map(
              (c, i) => `
              <tr>
                <td class="tc bold">${i + 1}</td>
                <td class="bold">${esc(c.challenge)}</td>
                <td>${esc(c.solution)}</td>
                <td class="tc bold" style="color:${c.implemented ? '#059669' : '#B91C1C'};">${c.implemented ? 'نعم ✓' : 'لا ✗'}</td>
              </tr>`
            )
            .join('')
        : `<tr><td colspan="4" class="tc" style="color:#64748B;">لا توجد تحديات مسجلة</td></tr>`}
    </tbody>
  </table>
  ${report.narratives?.challengesSummaryNote ? `<div class="details-box avoid-break"><div style="font-size:7.9pt;color:#334155;font-weight:600;">${esc(report.narratives.challengesSummaryNote)}</div></div>` : ''}

  <div class="q-title"><span class="q-badge">Q38</span> المهام الإضافية الموكلة لمنسق المشاريع؟</div>
  <div class="details-box avoid-break">
    <ol class="init-list">
      ${report.additionalInfo.extraTasks.map(t => `<li>${esc(t)}</li>`).join('') || '<li>لا توجد مهام إضافية مسجلة</li>'}
    </ol>
  </div>

  <div class="q-title"><span class="q-badge">Q39</span> تحفيز أطراف العملية التعليمية؟</div>
  <div class="ans-pill">${report.additionalInfo.motivations.map(m => `✓ ${esc(m)}`).join(' &nbsp;&nbsp;|&nbsp;&nbsp; ')}</div>
  ${renderBullets(report.narratives?.recognitionDetails, 'تفاصيل وشواهد')}

  <div class="q-title"><span class="q-badge">Q40</span> تم إصدار تقرير نهاية ${esc(semCfg.label)} لنظام قطر للتعليم؟</div>
  <div class="ans-pill">${report.additionalInfo.qesEndOfSemesterReportIssued ? 'نعم' : 'لا'}</div>
  ${qesMetricsHtml}

  <!-- ══════ SECTION 07: RECOMMENDATIONS & APPROVALS ══════ -->
  <div class="page-break"></div>
  ${renderSectionHeader('07', 'التوصيات وخطة الفصل القادم', `أولويات مقترحة بناءً على نتائج ${semCfg.label}`)}

  <div class="details-box avoid-break">
    <ol class="init-list" style="font-size:9pt;">
      ${(report.recommendations || []).length
        ? (report.recommendations || []).map(r => `<li style="padding:5px 0;font-weight:700;color:#0F2044;">${esc(r)}</li>`).join('')
        : '<li>استكمال متابعة مؤشرات التفعيل الرقمي وتطوير المهارات في الفصل القادم.</li>'}
    </ol>
  </div>

  <table class="sig-tbl avoid-break">
    <thead>
      <tr>
        <th style="width:33.3%;">إعداد</th>
        <th style="width:33.3%;">متابعة</th>
        <th style="width:33.3%;">اعتماد</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <div class="sig-name">م. ${esc(report.basicInfo.coordinatorName)}</div>
          <div class="sig-role">منسق المشاريع الإلكترونية</div>
          <div class="sig-line">التوقيع: ..........................</div>
        </td>
        <td>
          <div class="sig-name">أ. ${esc(report.basicInfo.specialistName)}</div>
          <div class="sig-role">أخصائي التعليم الإلكتروني</div>
          <div class="sig-line">التوقيع: ..........................</div>
        </td>
        <td>
          <div class="sig-name">إدارة المدرسة</div>
          <div class="sig-role">${esc(report.basicInfo.schoolName)}</div>
          <div class="sig-line">التوقيع: ..........................</div>
        </td>
      </tr>
    </tbody>
  </table>

  <script>
    window.onload = function() { setTimeout(function() { window.print(); }, 450); };
  </script>
</body>
</html>`;

  openLetterheadPrintWindow(html, {
    orientation: 'portrait',
    paperSize: 'A4',
    hideInlineLogos: true,
  });
}
