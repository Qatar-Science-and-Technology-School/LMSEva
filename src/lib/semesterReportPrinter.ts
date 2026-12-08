import { SemesterReportData, sumMonthlyRow } from './semesterReportData';

function esc(str: string | number | undefined | null): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printSemesterReport(report: SemesterReportData): void {
  const win = window.open('', '_blank', 'width=1100,height=850');
  if (!win) {
    alert('يرجى السماح بفتح النوافذ المنبثقة (Pop-ups) لطباعة التقرير الفصلي.');
    return;
  }

  const selfDevTotalHours = report.basicInfo.selfDevTopics.reduce((s, i) => s + (Number(i.hours) || 0), 0);
  const newTeacherTotalHours = sumMonthlyRow(report.newTeachersDev.monthlyHours);
  const teacherTotalHours = sumMonthlyRow(report.staffDev.teacherMonthlyHours);
  const adminTotalHours = sumMonthlyRow(report.staffDev.adminMonthlyHours);
  const studentTotalHours = sumMonthlyRow(report.studentsDev.monthlyHours);
  const parentTotalHours = sumMonthlyRow(report.parentsDev.monthlyHours);
  const totalLabLessons = sumMonthlyRow(report.staffDev.labTabletLessonsCount);
  const totalWorkshops =
    report.staffDev.teacherWorkshops.length +
    report.staffDev.adminWorkshops.length +
    report.studentsDev.workshops.length +
    report.parentsDev.workshops.length;

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>${esc(report.title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 11mm 12mm; }
    * { box-sizing: border-box; font-family: 'Cairo', sans-serif; }
    body { margin: 0; color: #0F2044; background: #fff; font-size: 9.5pt; line-height: 1.5; }
    .official-header {
      display: flex; justify-content: space-between; align-items: center;
      border-bottom: 3px solid #0F2044; padding-bottom: 10px; margin-bottom: 14px;
    }
    .header-side { width: 28%; display: flex; flex-direction: column; gap: 2px; }
    .header-logo { height: 48px; width: auto; object-fit: contain; margin-bottom: 3px; }
    .header-center { width: 44%; text-align: center; }
    .header-center h1 { margin: 0; font-size: 13pt; font-weight: 900; color: #0F2044; }
    .header-center h2 { margin: 3px 0 5px; font-size: 10.5pt; font-weight: 800; color: #0284C7; }
    .meta-tag {
      display: inline-block; background: #EFF6FF; color: #1E40AF; border: 1px solid #BFDBFE;
      padding: 1px 8px; border-radius: 999px; font-size: 7.5pt; font-weight: 800; margin: 1px;
    }
    .kpi-grid {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px;
    }
    .kpi-card {
      border: 1px solid #CBD5E1; border-top: 3px solid #0284C7; border-radius: 8px;
      padding: 7px 8px; text-align: center; background: #F8FAFC;
    }
    .kpi-label { font-size: 7.5pt; color: #475569; font-weight: 700; }
    .kpi-val { font-size: 14pt; font-weight: 900; color: #0F2044; line-height: 1.25; }
    .kpi-sub { font-size: 7pt; color: #64748B; }
    .sec-title {
      background: linear-gradient(90deg, #0F2044 0%, #1a3a6b 100%);
      color: #fff; padding: 6px 12px; border-radius: 7px; font-size: 10.5pt;
      font-weight: 900; margin: 14px 0 8px; page-break-after: avoid;
    }
    .q-title {
      font-size: 9pt; font-weight: 800; color: #0369A1; margin: 8px 0 4px;
      background: #F0F9FF; border-right: 3px solid #0284C7; padding: 3px 8px;
      page-break-after: avoid;
    }
    .info-grid {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 8px;
    }
    .info-cell {
      border: 1px solid #E2E8F0; border-radius: 6px; padding: 5px 8px; background: #F8FAFC;
    }
    .info-cell .lbl { font-size: 7.5pt; color: #64748B; font-weight: 700; }
    .info-cell .val { font-size: 9pt; color: #0F2044; font-weight: 800; }
    table {
      width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 8.3pt;
      page-break-inside: auto;
    }
    tr { page-break-inside: avoid; }
    th {
      background: #0F2044; color: #fff; padding: 5px 6px; font-weight: 800;
      border: 1px solid #0F2044; text-align: center;
    }
    td {
      padding: 4.5px 6px; border: 1px solid #CBD5E1; text-align: center;
    }
    tbody tr:nth-child(even) { background: #F8FAFC; }
    .text-right { text-align: right; }
    .ltr-list {
      direction: ltr; text-align: left; border: 1px solid #E2E8F0; border-radius: 7px;
      padding: 8px 14px 8px 24px; background: #FAFAFA; margin: 4px 0 8px; font-size: 8.3pt;
    }
    .ltr-list li { margin-bottom: 4px; }
    .rtl-list {
      border: 1px solid #E2E8F0; border-radius: 7px; padding: 7px 22px 7px 12px;
      background: #FAFAFA; margin: 4px 0 8px; font-size: 8.5pt;
    }
    .rtl-list li { margin-bottom: 3px; }
    .badge-yes {
      display: inline-block; background: #DCFCE7; color: #166534; font-weight: 800;
      padding: 1px 8px; border-radius: 999px; font-size: 7.8pt;
    }
    .badge-no {
      display: inline-block; background: #FEE2E2; color: #991B1B; font-weight: 800;
      padding: 1px 8px; border-radius: 999px; font-size: 7.8pt;
    }
    .pill {
      display: inline-block; background: #EFF6FF; color: #1E3A8A; border: 1px solid #BFDBFE;
      padding: 2px 7px; border-radius: 999px; font-size: 7.6pt; font-weight: 700; margin: 2px;
    }
    .signatures {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 18px;
      padding-top: 10px; border-top: 2px solid #0F2044; text-align: center; page-break-inside: avoid;
    }
    .sig-role { font-size: 8pt; color: #64748B; font-weight: 700; }
    .sig-name { font-size: 9.5pt; color: #0F2044; font-weight: 900; margin-top: 4px; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="official-header">
    <div class="header-side" style="align-items:flex-start; text-align:right;">
      <img class="header-logo" src="/ministry-logo.png" alt="وزارة التربية والتعليم" />
      <div style="font-size:8.5pt; font-weight:900;">دولة قطر — وزارة التربية والتعليم والتعليم العالي</div>
      <div style="font-size:7.5pt; color:#64748B;">إدارة التعليم الإلكتروني والحلول الرقمية</div>
    </div>
    <div class="header-center">
      <h1>التقرير الفصلي للتعليم الإلكتروني والحلول الرقمية</h1>
      <h2>${esc(report.semester)} — العام الأكاديمي ${esc(report.academicYear)}</h2>
      <div>
        <span class="meta-tag">${esc(report.basicInfo.schoolName)}</span>
        <span class="meta-tag" style="background:#DCFCE7; color:#166534; border-color:#86EFAC;">✓ تقرير فصلي معتمد</span>
      </div>
    </div>
    <div class="header-side" style="align-items:flex-end; text-align:left;">
      <img class="header-logo" src="/school-logo.png" alt="شعار المدرسة" />
      <div style="font-size:8pt; font-weight:800;">قسم المشاريع والحلول الرقمية</div>
      <div style="font-size:7.2pt; color:#64748B;">تاريخ الإصدار: ${esc(report.submittedDate)}</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-card" style="border-top-color:#0F2044;">
      <div class="kpi-label">إجمالي الطلبة / المعلمين</div>
      <div class="kpi-val">${report.basicInfo.totalStudents} / ${report.staffDev.totalTeachers}</div>
      <div class="kpi-sub">منهم ${report.newTeachersDev.newTeachersCount} معلمين مستجدين</div>
    </div>
    <div class="kpi-card" style="border-top-color:#0284C7;">
      <div class="kpi-label">ساعات التطوير الذاتي للمنسق</div>
      <div class="kpi-val">${selfDevTotalHours} ساعة</div>
      <div class="kpi-sub">${report.basicInfo.selfDevTopics.length} برامج وشهادات دولية</div>
    </div>
    <div class="kpi-card" style="border-top-color:#059669;">
      <div class="kpi-label">إجمالي الورش التدريبية المنفذة</div>
      <div class="kpi-val">${totalWorkshops} ورشة</div>
      <div class="kpi-sub">${newTeacherTotalHours + teacherTotalHours + adminTotalHours + studentTotalHours + parentTotalHours} ساعة تدريبية إجمالية</div>
    </div>
    <div class="kpi-card" style="border-top-color:#D97706;">
      <div class="kpi-label">حصص تفعيل الأجهزة والمعامل</div>
      <div class="kpi-val">${totalLabLessons} حصة</div>
      <div class="kpi-sub">نسبة مقدمي حصص التعليم الإلكتروني: ${esc(report.staffDev.eLearningLessonTeachersPercent.total)}</div>
    </div>
  </div>

  <!-- Section 1 -->
  <div class="sec-title">أولاً: المعلومات الأساسية والتطوير الذاتي (Q1 – Q13)</div>
  <div class="info-grid">
    <div class="info-cell"><div class="lbl">Q1. اسم المدرسة</div><div class="val">${esc(report.basicInfo.schoolName)}</div></div>
    <div class="info-cell"><div class="lbl">Q2. منسق المشاريع الإلكترونية</div><div class="val">${esc(report.basicInfo.coordinatorName)}</div></div>
    <div class="info-cell"><div class="lbl">Q3. أخصائي التعليم الإلكتروني</div><div class="val">${esc(report.basicInfo.specialistName)}</div></div>
    <div class="info-cell"><div class="lbl">Q4-Q6. المرحلة / النوع / النمط</div><div class="val">${esc(report.basicInfo.educationStage)} · ${esc(report.basicInfo.studentGender)} · ${esc(report.basicInfo.schoolType)}</div></div>
    <div class="info-cell"><div class="lbl">Q9. عدد الطلبة الكلي</div><div class="val">${report.basicInfo.totalStudents} طالباً</div></div>
    <div class="info-cell"><div class="lbl">Q10 & Q13. عدد المنسقين / معلمون مستجدون</div><div class="val">${report.basicInfo.coordinatorsCount} منسق · المستجدون: ${report.basicInfo.hasNewTeachers ? 'نعم' : 'لا'}</div></div>
  </div>

  <div class="q-title">Q12. عدد ساعات التطوير الذاتي والمواضيع التي تم التطوير بها (الإجمالي: ${selfDevTotalHours} ساعة)</div>
  <table>
    <thead>
      <tr><th style="width:40px;">#</th><th style="width:90px;">عدد الساعات</th><th class="text-right">موضوع التطوير</th></tr>
    </thead>
    <tbody>
      ${report.basicInfo.selfDevTopics
        .map(
          (item, i) => `<tr><td>${i + 1}</td><td><strong>${item.hours}</strong></td><td class="text-right" dir="ltr" style="text-align:left; font-weight:700;">${esc(item.topic)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <!-- Section 2 -->
  <div class="sec-title">ثانياً: تطوير المهارات الرقمية للمعلمين المستجدين (Q14 – Q15)</div>
  <div class="q-title">Q14–Q15. عدد المعلمين المستجدين: ${report.newTeachersDev.newTeachersCount} معلمين — ساعات التطوير والمستفيدون شهرياً</div>
  <table>
    <thead>
      <tr><th class="text-right">البيان</th><th>سبتمبر</th><th>أكتوبر</th><th>نوفمبر</th><th>ديسمبر</th><th>المجموع</th></tr>
    </thead>
    <tbody>
      <tr>
        <td class="text-right" style="font-weight:700;">عدد ساعات الجلسات المقدمة للمعلمين المستجدين</td>
        <td>${report.newTeachersDev.monthlyHours.september}</td>
        <td>${report.newTeachersDev.monthlyHours.october}</td>
        <td>${report.newTeachersDev.monthlyHours.november}</td>
        <td>${report.newTeachersDev.monthlyHours.december}</td>
        <td><strong>${newTeacherTotalHours}</strong></td>
      </tr>
      <tr>
        <td class="text-right" style="font-weight:700;">عدد المعلمين المستجدين المستفيدين من التدريب</td>
        <td>${report.newTeachersDev.monthlyBeneficiaries.september}</td>
        <td>${report.newTeachersDev.monthlyBeneficiaries.october}</td>
        <td>${report.newTeachersDev.monthlyBeneficiaries.november}</td>
        <td>${report.newTeachersDev.monthlyBeneficiaries.december}</td>
        <td><strong>${report.newTeachersDev.newTeachersCount}</strong></td>
      </tr>
    </tbody>
  </table>

  <!-- Section 3 -->
  <div class="sec-title">ثالثاً: تطوير المهارات الرقمية للمعلمين والإداريين (Q16 – Q25)</div>
  <div class="info-grid">
    <div class="info-cell"><div class="lbl">Q16. العدد الكلي للمعلمين</div><div class="val">${report.staffDev.totalTeachers} معلماً</div></div>
    <div class="info-cell"><div class="lbl">Q17. تنفيذ الخطة المعتمدة</div><div class="val">سبتمبر ✓ | أكتوبر ✓ | نوفمبر ✓ | ديسمبر ${report.staffDev.planExecution.december ? '✓' : '✗'}</div></div>
    <div class="info-cell"><div class="lbl">Q23. نسبة مقدمي حصص التعليم الإلكتروني</div><div class="val">سبتمبر ${esc(report.staffDev.eLearningLessonTeachersPercent.september)} | أكتوبر ${esc(report.staffDev.eLearningLessonTeachersPercent.october)} | نوفمبر ${esc(report.staffDev.eLearningLessonTeachersPercent.november)} | الكلية: ${esc(report.staffDev.eLearningLessonTeachersPercent.total)}</div></div>
  </div>

  <div class="q-title">Q18. مجالات الورش التي تم تقديمها للمعلمين</div>
  <div style="margin-bottom:6px;">
    ${report.staffDev.teacherWorkshopDomains.map(d => `<span class="pill" style="background:#DCFCE7; color:#166534; border-color:#86EFAC;">✓ ${esc(d)}</span>`).join('')}
    ${report.staffDev.teacherWorkshopOtherDomains.map(d => `<span class="pill">${esc(d)}</span>`).join('')}
  </div>

  <div class="q-title">Q19–Q20 & Q24. إحصائيات التدريب الشهري للمعلمين والإداريين وتفعيل الأجهزة اللوحية والمعامل</div>
  <table>
    <thead>
      <tr><th class="text-right">المؤشر</th><th>سبتمبر</th><th>أكتوبر</th><th>نوفمبر</th><th>ديسمبر</th><th>الإجمالي</th></tr>
    </thead>
    <tbody>
      <tr>
        <td class="text-right" style="font-weight:700;">ساعات التدريب المقدمة للمعلمين (Q19)</td>
        <td>${report.staffDev.teacherMonthlyHours.september}</td><td>${report.staffDev.teacherMonthlyHours.october}</td><td>${report.staffDev.teacherMonthlyHours.november}</td><td>${report.staffDev.teacherMonthlyHours.december}</td><td><strong>${teacherTotalHours}</strong></td>
      </tr>
      <tr>
        <td class="text-right" style="font-weight:700;">المعلمون المستفيدون من ورش التطوير المهني (Q19)</td>
        <td>${report.staffDev.teacherMonthlyBeneficiaries.september}</td><td>${report.staffDev.teacherMonthlyBeneficiaries.october}</td><td>${report.staffDev.teacherMonthlyBeneficiaries.november}</td><td>${report.staffDev.teacherMonthlyBeneficiaries.december}</td><td><strong>${report.staffDev.totalTeachers}</strong></td>
      </tr>
      <tr>
        <td class="text-right" style="font-weight:700;">ساعات التدريب المقدمة للإداريين (Q20)</td>
        <td>${report.staffDev.adminMonthlyHours.september}</td><td>${report.staffDev.adminMonthlyHours.october}</td><td>${report.staffDev.adminMonthlyHours.november}</td><td>${report.staffDev.adminMonthlyHours.december}</td><td><strong>${adminTotalHours}</strong></td>
      </tr>
      <tr>
        <td class="text-right" style="font-weight:700;">الإداريون المستفيدون من ورش التطوير المهني (Q20)</td>
        <td>${report.staffDev.adminMonthlyBeneficiaries.september}</td><td>${report.staffDev.adminMonthlyBeneficiaries.october}</td><td>${report.staffDev.adminMonthlyBeneficiaries.november}</td><td>${report.staffDev.adminMonthlyBeneficiaries.december}</td><td><strong>20</strong></td>
      </tr>
      <tr>
        <td class="text-right" style="font-weight:700;">الحصص التي تم فيها تفعيل الأجهزة اللوحية أو معامل الحاسب (Q24)</td>
        <td>${report.staffDev.labTabletLessonsCount.september}</td><td>${report.staffDev.labTabletLessonsCount.october}</td><td>${report.staffDev.labTabletLessonsCount.november}</td><td>${report.staffDev.labTabletLessonsCount.december}</td><td><strong>${totalLabLessons}</strong></td>
      </tr>
    </tbody>
  </table>

  <div class="q-title">Q21. بيانات ورش التطوير المهني للمعلمين (${report.staffDev.teacherWorkshops.length} ورش)</div>
  <table>
    <thead>
      <tr><th style="width:32px;">#</th><th class="text-right">اسم الورشة</th><th style="width:85px;">تاريخ التقديم</th><th style="width:75px;">الفئة</th><th style="width:65px;">الساعات</th><th style="width:65px;">الحضور</th></tr>
    </thead>
    <tbody>
      ${report.staffDev.teacherWorkshops
        .map(
          (w, i) => `<tr><td>${i + 1}</td><td class="text-right" style="font-weight:700;">${esc(w.name)}</td><td>${esc(w.date)}</td><td>${esc(w.category)}</td><td>${w.hours}</td><td>${w.attendees}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <div class="q-title">Q22. بيانات ورش التطوير المهني للإداريين (${report.staffDev.adminWorkshops.length} ورش)</div>
  <table>
    <thead>
      <tr><th style="width:32px;">#</th><th class="text-right">اسم الورشة</th><th style="width:85px;">تاريخ التقديم</th><th style="width:75px;">الفئة</th><th style="width:65px;">الساعات</th><th style="width:65px;">الحضور</th></tr>
    </thead>
    <tbody>
      ${report.staffDev.adminWorkshops
        .map(
          (w, i) => `<tr><td>${i + 1}</td><td class="text-right" style="font-weight:700;">${esc(w.name)}</td><td>${esc(w.date)}</td><td>${esc(w.category)}</td><td>${w.hours}</td><td>${w.attendees}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <div class="q-title">Q25. مبادرات أو أنشطة من منسق المشاريع الإلكترونية ساعدت في تعزيز المهارات الرقمية للمعلمين</div>
  <ul class="ltr-list">
    ${report.staffDev.teacherInitiatives.map(item => `<li>${esc(item)}</li>`).join('')}
  </ul>

  <!-- Section 4 -->
  <div class="sec-title">رابعاً: تطوير المهارات الرقمية للطلبة (Q26 – Q29)</div>
  <div class="q-title">Q26–Q28. مجالات الورش وبيانات التطوير المهني للطلبة (${studentTotalHours} ساعات تدريبية)</div>
  <div style="margin-bottom:5px;">
    ${report.studentsDev.domains.map(d => `<span class="pill" style="background:#EFF6FF; color:#1E40AF;">🎓 ${esc(d)}</span>`).join('')}
  </div>
  <table>
    <thead>
      <tr><th style="width:32px;">#</th><th class="text-right">اسم الورشة</th><th style="width:85px;">تاريخ التقديم</th><th style="width:75px;">الفئة</th><th style="width:65px;">الساعات</th><th style="width:65px;">الحضور</th></tr>
    </thead>
    <tbody>
      ${report.studentsDev.workshops
        .map(
          (w, i) => `<tr><td>${i + 1}</td><td class="text-right" style="font-weight:700;">${esc(w.name)}</td><td>${esc(w.date)}</td><td>${esc(w.category)}</td><td>${w.hours}</td><td>${w.attendees}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <div class="q-title">Q29. مبادرات أو أنشطة من منسق المشاريع الإلكترونية ساعدت في تعزيز المهارات الرقمية للطلبة</div>
  <ol class="ltr-list">
    ${report.studentsDev.initiatives.map(item => `<li>${esc(item)}</li>`).join('')}
  </ol>

  <!-- Section 5 -->
  <div class="sec-title">خامساً: تطوير المهارات الرقمية لأولياء الأمور (Q30 – Q33)</div>
  <div class="q-title">Q30–Q33. بيانات ورش أولياء الأمور (${parentTotalHours} ساعة | ${report.parentsDev.totalBeneficiaries} ولي أمر) — ممارسة رقمية رائدة: ${report.parentsDev.hasLeadingPractice ? 'نعم' : 'لا'}</div>
  <table>
    <thead>
      <tr><th style="width:32px;">#</th><th class="text-right">اسم الورشة</th><th style="width:85px;">تاريخ التقديم</th><th style="width:75px;">الفئة</th><th style="width:65px;">الساعات</th><th style="width:65px;">الحضور</th></tr>
    </thead>
    <tbody>
      ${report.parentsDev.workshops
        .map(
          (w, i) => `<tr><td>${i + 1}</td><td class="text-right" style="font-weight:700;">${esc(w.name)}</td><td>${esc(w.date)}</td><td>${esc(w.category)}</td><td>${w.hours}</td><td>${w.attendees}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <!-- Section 6 -->
  <div class="sec-title">سادساً: التحديات والمهام الإضافية والتحفيز (Q37 – Q40)</div>
  <div class="q-title">Q37. التحديات التي تواجه تنفيذ مشاريع التعليم الإلكتروني بالمدرسة والحلول المقترحة</div>
  <table>
    <thead>
      <tr><th style="width:32px;">#</th><th class="text-right">التحدي</th><th class="text-right">الحلول والمقترحات</th><th style="width:85px;">تم التنفيذ؟</th></tr>
    </thead>
    <tbody>
      ${report.additionalInfo.challenges
        .map(
          (c, i) => `<tr><td>${i + 1}</td><td class="text-right" style="font-weight:700;">${esc(c.challenge)}</td><td class="text-right">${esc(c.solution)}</td><td><span class="${c.implemented ? 'badge-yes' : 'badge-no'}">${c.implemented ? 'نعم' : 'لا'}</span></td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <div class="info-grid" style="grid-template-columns: 1fr 1fr;">
    <div class="info-cell">
      <div class="lbl">Q38. المهام الإضافية الموكلة لمنسق المشاريع</div>
      <ul class="rtl-list" style="border:none; background:transparent; margin:4px 0 0; padding:0 16px 0 0;">
        ${report.additionalInfo.extraTasks.map(t => `<li>${esc(t)}</li>`).join('')}
      </ul>
    </div>
    <div class="info-cell">
      <div class="lbl">Q39–Q40. تحفيز أطراف العملية التعليمية وتقرير نهاية الفصل</div>
      <ul class="rtl-list" style="border:none; background:transparent; margin:4px 0 4px; padding:0 16px 0 0;">
        ${report.additionalInfo.motivations.map(m => `<li>${esc(m)}</li>`).join('')}
      </ul>
      <div style="margin-top:4px; font-weight:800; color:#065F46;">
        تقرير نهاية الفصل الدراسي الأول لنظام قطر للتعليم (Q40): <span class="${report.additionalInfo.qesEndOfSemesterReportIssued ? 'badge-yes' : 'badge-no'}">${report.additionalInfo.qesEndOfSemesterReportIssued ? 'نعم — تم الإصدار' : 'لا'}</span>
      </div>
    </div>
  </div>

  <div class="signatures">
    <div>
      <div class="sig-role">إعداد: منسق المشاريع الإلكترونية</div>
      <div class="sig-name">م. ${esc(report.basicInfo.coordinatorName)}</div>
    </div>
    <div>
      <div class="sig-role">متابعة: أخصائي التعليم الإلكتروني</div>
      <div class="sig-name">أ. ${esc(report.basicInfo.specialistName)}</div>
    </div>
    <div>
      <div class="sig-role">اعتماد: إدارة المدرسة</div>
      <div class="sig-name">${esc(report.basicInfo.schoolName)}</div>
    </div>
  </div>

  <script>
    window.onload = function() { setTimeout(function() { window.print(); }, 450); };
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
