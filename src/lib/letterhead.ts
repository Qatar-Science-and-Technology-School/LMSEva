// =============================================================================
// Unified Official School Letterhead Engine (Portrait & Landscape, A4 & A3)
// مدرسة قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين - أم السنيم
// Ensures EVERY PDF / Print report displays ALL official logos at the TOP
// AND BOTTOM on EVERY printed page cleanly — even when browser "Background
// graphics" is disabled — with zero clipping and zero overlap.
// =============================================================================

export type LetterheadOrientation = 'portrait' | 'landscape';
export type LetterheadPaperSize = 'A4' | 'A3';

export const LETTERHEAD_ASSETS: Record<LetterheadOrientation, string> = {
  portrait: '/letterhead-portrait.png',
  landscape: '/letterhead-landscape.png',
};

export interface LetterheadBandInfo {
  topUrl: string;
  bottomUrl: string;
  topAspectRatio: number; // height / width
  bottomAspectRatio: number; // height / width
}

/**
 * Exact cropped high-resolution header & footer bands taken directly from the
 * official Ministry/School DOCX letterheads (zero logos clipped).
 * - portrait (1654x2339): top 0..225, bottom 2117..2339
 * - landscape (2339x1654): top 0..232, bottom 1496..1654
 */
export const LETTERHEAD_BANDS: Record<LetterheadOrientation, LetterheadBandInfo> = {
  portrait: {
    topUrl: '/lh-portrait-top.png',
    bottomUrl: '/lh-portrait-bottom.png',
    topAspectRatio: 225 / 1654, // ~0.13603 -> 28.57mm on A4 (210mm wide)
    bottomAspectRatio: 222 / 1654, // ~0.13422 -> 28.19mm on A4 (210mm wide)
  },
  landscape: {
    topUrl: '/lh-landscape-top.png',
    bottomUrl: '/lh-landscape-bottom.png',
    topAspectRatio: 232 / 2339, // ~0.09919 -> 29.46mm on A4 (297mm wide)
    bottomAspectRatio: 158 / 2339, // ~0.06755 -> 20.06mm on A4 (297mm wide)
  },
};

export interface SafeMargins {
  pageWidthMm: number;
  pageHeightMm: number;
  topBandMm: number;
  bottomBandMm: number;
  topMm: number;
  bottomMm: number;
  sideMm: number;
}

export function getLetterheadSafeMargins(
  orientation: LetterheadOrientation,
  paperSize: LetterheadPaperSize = 'A4'
): SafeMargins {
  const pageWidthMm =
    orientation === 'portrait'
      ? paperSize === 'A3'
        ? 297
        : 210
      : paperSize === 'A3'
      ? 420
      : 297;
  const pageHeightMm =
    orientation === 'portrait'
      ? paperSize === 'A3'
        ? 420
        : 297
      : paperSize === 'A3'
      ? 297
      : 210;

  const band = LETTERHEAD_BANDS[orientation];
  const topBandMm = Number((pageWidthMm * band.topAspectRatio).toFixed(2));
  const bottomBandMm = Number((pageWidthMm * band.bottomAspectRatio).toFixed(2));
  const padGapMm = paperSize === 'A3' ? 3.0 : 2.2;
  const sideMm = orientation === 'portrait' ? (paperSize === 'A3' ? 12 : 9) : paperSize === 'A3' ? 12 : 8;

  return {
    pageWidthMm,
    pageHeightMm,
    topBandMm,
    bottomBandMm,
    topMm: Number((topBandMm + padGapMm).toFixed(2)),
    bottomMm: Number((bottomBandMm + padGapMm).toFixed(2)),
    sideMm,
  };
}

export function getLetterheadAbsoluteUrl(orientation: LetterheadOrientation): string {
  const rel = LETTERHEAD_ASSETS[orientation];
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${rel}`;
  }
  return rel;
}

export function getBandAbsoluteUrl(
  orientation: LetterheadOrientation,
  edge: 'top' | 'bottom'
): string {
  const rel = edge === 'top' ? LETTERHEAD_BANDS[orientation].topUrl : LETTERHEAD_BANDS[orientation].bottomUrl;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${rel}`;
  }
  return rel;
}

export function getAppBaseHref(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/`;
  }
  return '/';
}

export interface LetterheadInjectOptions {
  orientation: LetterheadOrientation;
  paperSize?: LetterheadPaperSize;
  /** Keep content strictly on one single page (e.g. certificates, 1-page Distance Learning matrix). */
  singlePage?: boolean;
  /** Hide duplicate inline ministry/school logos because the official letterhead already includes them. */
  hideInlineLogos?: boolean;
  /** Optional custom top/bottom/side margin overrides (in mm). */
  topMm?: number;
  bottomMm?: number;
  sideMm?: number;
}

/**
 * Generates CSS rules that render BOTH top and bottom official logo bands
 * crisply on every single printed page in both Portrait and Landscape.
 */
export function buildLetterheadCss(options: LetterheadInjectOptions): string {
  const paperSize = options.paperSize || 'A4';
  const base = getLetterheadSafeMargins(options.orientation, paperSize);
  const topMm = Math.max(options.topMm ?? base.topMm, base.topBandMm + 1.5);
  const bottomMm = Math.max(options.bottomMm ?? base.bottomMm, base.bottomBandMm + 1.5);
  const sideMm = options.sideMm ?? base.sideMm;
  const isSingle = Boolean(options.singlePage);

  const hideLogoCss =
    options.hideInlineLogos === false
      ? ''
      : `
    img[src*="ministry-logo"],
    img[src*="school-logo"],
    .header-logos-divider,
    .header-logo-box:has(img[src*="ministry-logo"]),
    .header-logo-box:has(img[src*="school-logo"]),
    .hdr-logo-box:has(img[src*="ministry-logo"]),
    .hdr-logo-box:has(img[src*="school-logo"]),
    .header-side:has(img[src*="ministry-logo"]) > img,
    .header-side:has(img[src*="school-logo"]) > img,
    .header-logos,
    .official-header .header-side,
    .header-bar > div:first-child:has(img[src*="ministry-logo"]),
    .header-bar > div:last-child:has(img[src*="school-logo"]),
    .official-header .country-title,
    .header-center .country,
    .header-center .ministry,
    .header-center .school,
    .hdr-center .country,
    .hdr-center .school {
      display: none !important;
    }
    .official-header, .hdr, .header-bar, .header {
      justify-content: center !important;
      text-align: center !important;
      border-bottom: 2px solid #7A1E3A !important;
      padding-bottom: 5px !important;
      margin-bottom: 8px !important;
      background: transparent !important;
    }
    .official-header .header-center,
    .hdr .hdr-center,
    .header-bar .header-center,
    .header > div {
      text-align: center !important;
      width: 100% !important;
      max-width: 100% !important;
    }
  `;

  const commonPolishCss = `
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .qstss-lh-toolbar {
      position: sticky;
      top: 0;
      z-index: 10000;
      background: linear-gradient(135deg, #0F2044 0%, #7A1E3A 100%);
      color: #ffffff;
      padding: 8px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: 'IBM Plex Sans Arabic', 'Tajawal', 'Segoe UI', Arial, sans-serif;
      font-size: 13px;
      box-shadow: 0 3px 12px rgba(15, 32, 68, 0.25);
      direction: rtl;
    }
    .qstss-lh-toolbar-btn {
      background: #ffffff;
      color: #0F2044;
      border: none;
      border-radius: 6px;
      padding: 6px 14px;
      font-weight: 800;
      font-size: 12.5px;
      cursor: pointer;
      font-family: inherit;
    }
    .qstss-lh-toolbar-btn:hover { background: #F1F5F9; }
    .qstss-lh-body table {
      max-width: 100% !important;
      border-collapse: collapse;
    }
    .qstss-lh-body tr {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .qstss-lh-body thead {
      display: table-header-group;
    }
    .qstss-lh-body img {
      max-width: 100%;
    }
    @media print {
      .qstss-lh-toolbar,
      .no-print {
        display: none !important;
      }
    }
  `;

  if (isSingle) {
    return `
    <style id="qstss-official-letterhead-style">
      @page {
        size: ${paperSize} ${options.orientation};
        margin: 0 !important;
      }
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: ${base.pageWidthMm}mm !important;
        height: ${base.pageHeightMm}mm !important;
        overflow: hidden !important;
        background: #ffffff !important;
      }
      .qstss-lh-bg {
        position: fixed;
        top: 0;
        left: 0;
        width: ${base.pageWidthMm}mm;
        height: ${base.pageHeightMm}mm;
        object-fit: fill;
        z-index: 0;
        pointer-events: none;
      }
      .qstss-lh-band-fixed-top {
        position: fixed;
        top: 0;
        left: 0;
        width: ${base.pageWidthMm}mm;
        height: ${base.topBandMm}mm;
        object-fit: contain;
        object-position: top center;
        background: #ffffff;
        z-index: 9998;
        pointer-events: none;
        display: block;
      }
      .qstss-lh-band-fixed-bottom {
        position: fixed;
        bottom: 0;
        left: 0;
        width: ${base.pageWidthMm}mm;
        height: ${base.bottomBandMm}mm;
        object-fit: contain;
        object-position: bottom center;
        background: #ffffff;
        z-index: 9998;
        pointer-events: none;
        display: block;
      }
      .qstss-single-sheet {
        position: relative;
        z-index: 1;
        width: ${base.pageWidthMm}mm;
        height: ${base.pageHeightMm}mm;
        padding: ${topMm}mm ${sideMm}mm ${bottomMm}mm ${sideMm}mm !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
        background: transparent !important;
      }
      .qstss-single-sheet > .single-page-wrapper {
        padding: 0 !important;
        margin: 0 !important;
        width: 100% !important;
        height: 100% !important;
        background: transparent !important;
      }
      @media screen {
        html, body {
          width: auto !important;
          height: auto !important;
          min-height: 100vh !important;
          overflow: auto !important;
          background: #cbd5e1 !important;
          padding: 0 0 24px 0 !important;
        }
        .qstss-lh-bg {
          display: none !important;
        }
        .qstss-lh-band-fixed-top,
        .qstss-lh-band-fixed-bottom {
          position: absolute !important;
          z-index: 2 !important;
        }
        .qstss-single-sheet {
          position: relative !important;
          margin: 16px auto !important;
          background-color: #ffffff !important;
          background-image: url('${getLetterheadAbsoluteUrl(options.orientation)}') !important;
          background-size: 100% 100% !important;
          background-repeat: no-repeat !important;
          box-shadow: 0 12px 34px rgba(15, 32, 68, 0.22) !important;
          border-radius: 4px !important;
        }
      }
      @media print {
        .qstss-lh-bg,
        .qstss-lh-band-fixed-top,
        .qstss-lh-band-fixed-bottom {
          display: block !important;
        }
        .qstss-single-sheet {
          background: transparent !important;
          box-shadow: none !important;
          margin: 0 !important;
        }
      }
      ${commonPolishCss}
      ${hideLogoCss}
    </style>`;
  }

  return `
  <style id="qstss-official-letterhead-style">
    @page {
      size: ${paperSize} ${options.orientation};
      margin: 0 !important;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      background: #ffffff !important;
    }
    /* Subtle watermark background behind content */
    .qstss-lh-bg {
      position: fixed;
      top: 0;
      left: 0;
      width: ${base.pageWidthMm}mm;
      height: ${base.pageHeightMm}mm;
      object-fit: fill;
      z-index: 0;
      pointer-events: none;
      opacity: 0.92;
    }
    /* Repeating real foreground <img> header & footer bands on EVERY printed page */
    table.qstss-lh-frame {
      position: relative;
      z-index: 1;
      width: ${base.pageWidthMm}mm !important;
      max-width: 100% !important;
      border-collapse: collapse !important;
      border: none !important;
      margin: 0 auto !important;
      padding: 0 !important;
      background: transparent !important;
      table-layout: fixed !important;
    }
    table.qstss-lh-frame > thead {
      display: table-header-group !important;
    }
    table.qstss-lh-frame > tfoot {
      display: table-footer-group !important;
    }
    table.qstss-lh-frame > tbody {
      display: table-row-group !important;
    }
    table.qstss-lh-frame > thead > tr > td.qstss-lh-spacer-top {
      height: ${topMm}mm !important;
      border: none !important;
      padding: 0 !important;
      margin: 0 !important;
      background: transparent !important;
      vertical-align: top !important;
      line-height: 0 !important;
      font-size: 0 !important;
    }
    table.qstss-lh-frame > tfoot > tr > td.qstss-lh-spacer-bottom {
      height: ${bottomMm}mm !important;
      border: none !important;
      padding: 0 !important;
      margin: 0 !important;
      background: transparent !important;
      vertical-align: bottom !important;
      line-height: 0 !important;
      font-size: 0 !important;
    }
    img.qstss-lh-band-top {
      display: block !important;
      width: 100% !important;
      height: ${base.topBandMm}mm !important;
      object-fit: contain !important;
      object-position: top center !important;
      background: #ffffff !important;
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
    }
    img.qstss-lh-band-bottom {
      display: block !important;
      width: 100% !important;
      height: ${base.bottomBandMm}mm !important;
      object-fit: contain !important;
      object-position: bottom center !important;
      background: #ffffff !important;
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
    }
    table.qstss-lh-frame > tbody > tr > td.qstss-lh-body {
      border: none !important;
      padding: 1mm ${sideMm}mm 1mm ${sideMm}mm !important;
      margin: 0 !important;
      background: transparent !important;
      vertical-align: top !important;
    }
    /* Prevent inner page containers from double-padding over the letterhead */
    .qstss-lh-body > .page-container,
    .qstss-lh-body > .report-container,
    .qstss-lh-body > .pw {
      padding: 0 !important;
      margin: 0 !important;
      width: 100% !important;
      max-width: 100% !important;
      background: transparent !important;
      min-height: auto !important;
    }
    @media screen {
      html { background: #cbd5e1 !important; }
      body {
        width: 100% !important;
        min-height: 100vh !important;
        margin: 0 !important;
        background: #cbd5e1 !important;
      }
      table.qstss-lh-frame {
        margin: 16px auto 24px auto !important;
        background-color: #ffffff !important;
        box-shadow: 0 12px 34px rgba(15, 32, 68, 0.2) !important;
        border-radius: 4px !important;
      }
      .qstss-lh-bg {
        display: none !important;
      }
    }
    @media print {
      html, body {
        width: ${base.pageWidthMm}mm !important;
        margin: 0 !important;
        background: #ffffff !important;
        box-shadow: none !important;
      }
      table.qstss-lh-frame {
        width: ${base.pageWidthMm}mm !important;
        margin: 0 !important;
        box-shadow: none !important;
        border-radius: 0 !important;
      }
      .qstss-lh-bg {
        display: block !important;
      }
    }
    ${commonPolishCss}
    ${hideLogoCss}
  </style>`;
}

/**
 * Post-processes any standalone print HTML document so ALL top AND bottom
 * official QSTSS/MOEH & accreditation/partner logos appear sharply on EVERY
 * printed page in both Portrait and Landscape (A4 or A3).
 */
export function injectOfficialLetterhead(
  rawHtml: string,
  options: LetterheadInjectOptions
): string {
  const paperSize = options.paperSize || 'A4';
  const lhUrl = getLetterheadAbsoluteUrl(options.orientation);
  const topBandUrl = getBandAbsoluteUrl(options.orientation, 'top');
  const bottomBandUrl = getBandAbsoluteUrl(options.orientation, 'bottom');
  const baseHref = getAppBaseHref();
  const css = buildLetterheadCss(options);
  const isSingle = Boolean(options.singlePage);

  let html = rawHtml;
  const baseTag = html.includes('<base ') ? '' : `<base href="${baseHref}" />`;
  const headInjection = `${baseTag}\n${css}\n`;
  if (html.includes('</head>')) {
    html = html.replace('</head>', `${headInjection}</head>`);
  } else {
    html = `${headInjection}${html}`;
  }

  const bodyOpenMatch = html.match(/<body[^>]*>/i);
  const bodyCloseIdx = html.lastIndexOf('</body>');
  if (bodyOpenMatch && bodyCloseIdx !== -1) {
    const openTag = bodyOpenMatch[0];
    const startIdx = (bodyOpenMatch.index ?? 0) + openTag.length;
    const innerBody = html.slice(startIdx, bodyCloseIdx);

    const scriptMatches: string[] = [];
    const cleanedInner = innerBody.replace(/<script[\s\S]*?<\/script>/gi, (m) => {
      scriptMatches.push(m);
      return '';
    });

    const orientLabel = options.orientation === 'landscape' ? `أفقي (Landscape ${paperSize})` : `عمودي (Portrait ${paperSize})`;
    const toolbar = `<div class="qstss-lh-toolbar no-print">
      <div style="font-weight:800;">📄 معاينة التقرير الرسمي بالترويسة المعتمدة الكاملة — ${orientLabel}</div>
      <div style="display:flex;gap:8px;align-items:center;">
        <span style="font-size:11px;opacity:0.9;">جميع شعارات الوزارة والمدرسة والشركاء مدمجة أعلى وأسفل كل صفحة</span>
        <button class="qstss-lh-toolbar-btn" onclick="window.print()">🖨️ طباعة / حفظ PDF</button>
      </div>
    </div>`;

    const lhBgTag = `<img class="qstss-lh-bg" src="${lhUrl}" alt="" />`;
    const wrappedContent = isSingle
      ? `${toolbar}\n${lhBgTag}\n<div class="qstss-single-sheet"><img class="qstss-lh-band-fixed-top" src="${topBandUrl}" alt="ترويسة المدرسة والوزارة" />${cleanedInner}<img class="qstss-lh-band-fixed-bottom" src="${bottomBandUrl}" alt="شعارات الاعتماد والشركاء والرؤية والرسالة" /></div>`
      : `${toolbar}\n${lhBgTag}\n<table class="qstss-lh-frame" role="presentation"><thead><tr><td class="qstss-lh-spacer-top"><img class="qstss-lh-band-top" src="${topBandUrl}" alt="ترويسة المدرسة والوزارة" /></td></tr></thead><tbody><tr><td class="qstss-lh-body">${cleanedInner}</td></tr></tbody><tfoot><tr><td class="qstss-lh-spacer-bottom"><img class="qstss-lh-band-bottom" src="${bottomBandUrl}" alt="شعارات الاعتماد والشركاء والرؤية والرسالة" /></td></tr></tfoot></table>`;

    const hasAutoPrint = scriptMatches.some((s) => s.includes('window.print'));
    const unifiedPrintScript = hasAutoPrint
      ? `<script>
        (function() {
          var printed = false;
          function doPrint() {
            if (printed) return;
            printed = true;
            setTimeout(function() {
              try { window.focus(); } catch (e) {}
              window.print();
            }, 400);
          }
          function waitImages() {
            var imgs = Array.prototype.slice.call(document.images || []);
            if (imgs.length === 0) { doPrint(); return; }
            var remaining = imgs.length;
            imgs.forEach(function(img) {
              if (img.complete) {
                remaining--;
                if (remaining <= 0) doPrint();
              } else {
                img.addEventListener('load', function() { remaining--; if (remaining <= 0) doPrint(); });
                img.addEventListener('error', function() { remaining--; if (remaining <= 0) doPrint(); });
              }
            });
            if (remaining <= 0) doPrint();
            setTimeout(doPrint, 3200);
          }
          if (document.readyState === 'complete') {
            waitImages();
          } else {
            window.addEventListener('load', waitImages);
          }
        })();
      </script>`
      : scriptMatches.join('\n');

    const extraScripts = hasAutoPrint
      ? scriptMatches.filter((s) => !s.includes('window.onload') && !s.includes('setTimeout')).join('\n')
      : '';

    html = `${html.slice(0, startIdx)}\n${wrappedContent}\n${extraScripts}\n${unifiedPrintScript}\n${html.slice(bodyCloseIdx)}`;
  }

  return html;
}

/**
 * Helper to open a print popup window wrapped in the official school letterhead.
 */
export function openLetterheadPrintWindow(
  rawHtml: string,
  options: LetterheadInjectOptions & { windowFeatures?: string }
): Window | null {
  const win = window.open(
    '',
    '_blank',
    options.windowFeatures ||
      (options.orientation === 'landscape' ? 'width=1360,height=920' : 'width=980,height=920')
  );
  if (!win) {
    alert('يرجى السماح بالنوافذ المنبثقة (Pop-ups) لعرض وطباعة التقرير بالترويسة الرسمية.');
    return null;
  }
  const finalHtml = injectOfficialLetterhead(rawHtml, options);
  win.document.open();
  win.document.write(finalHtml);
  win.document.close();
  try {
    win.focus();
  } catch {
    // ignore
  }
  return win;
}

// ─── jsPDF Official Letterhead Stamping Utility ───────────────────────────────
const imageDataUrlCache = new Map<string, string>();

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  if (imageDataUrlCache.has(url)) return imageDataUrlCache.get(url)!;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        imageDataUrlCache.set(url, result);
        resolve(result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export interface JsPdfSafeBox {
  pageWidthMm: number;
  pageHeightMm: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  topBandMm: number;
  bottomBandMm: number;
}

export function getJsPdfSafeContentBox(
  orientation: LetterheadOrientation,
  paperSize: LetterheadPaperSize = 'A4'
): JsPdfSafeBox {
  const m = getLetterheadSafeMargins(orientation, paperSize);
  return {
    pageWidthMm: m.pageWidthMm,
    pageHeightMm: m.pageHeightMm,
    xMm: m.sideMm,
    yMm: m.topMm,
    widthMm: Number((m.pageWidthMm - m.sideMm * 2).toFixed(2)),
    heightMm: Number((m.pageHeightMm - m.topMm - m.bottomMm).toFixed(2)),
    topBandMm: m.topBandMm,
    bottomBandMm: m.bottomBandMm,
  };
}

/**
 * Stamps BOTH the official top (QSTSS + MOEH) and bottom (all accreditation,
 * partner logos, Vision & Mission) bands cleanly onto EVERY page of a jsPDF doc.
 */
export async function stampLetterheadOnJsPdf(
  pdf: any,
  orientation: LetterheadOrientation,
  paperSize: LetterheadPaperSize = 'A4'
): Promise<void> {
  const box = getJsPdfSafeContentBox(orientation, paperSize);
  const topUrl = getBandAbsoluteUrl(orientation, 'top');
  const bottomUrl = getBandAbsoluteUrl(orientation, 'bottom');
  const [topData, bottomData] = await Promise.all([
    loadImageAsDataUrl(topUrl),
    loadImageAsDataUrl(bottomUrl),
  ]);

  const totalPages = typeof pdf.getNumberOfPages === 'function' ? pdf.getNumberOfPages() : 1;
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    // Clean white masks so no rendered chart/canvas bleeds behind logos
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, box.pageWidthMm, box.topBandMm + 0.5, 'F');
    pdf.rect(0, box.pageHeightMm - box.bottomBandMm - 0.5, box.pageWidthMm, box.bottomBandMm + 0.5, 'F');
    if (topData) {
      pdf.addImage(topData, 'PNG', 0, 0, box.pageWidthMm, box.topBandMm, undefined, 'FAST');
    }
    if (bottomData) {
      pdf.addImage(
        bottomData,
        'PNG',
        0,
        box.pageHeightMm - box.bottomBandMm,
        box.pageWidthMm,
        box.bottomBandMm,
        undefined,
        'FAST'
      );
    }
  }
}

/**
 * Updates the active orientation attributes and @page rule on <html> so global
 * in-page `window.print()` pages automatically render the matching official
 * Portrait or Landscape letterhead bands on every printed page.
 */
export function setGlobalPrintOrientation(
  orientation: LetterheadOrientation,
  paperSize: LetterheadPaperSize = 'A4'
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-print-orientation', orientation);
  root.setAttribute('data-print-paper', paperSize);
  let styleEl = document.getElementById('qstss-dynamic-page-orientation') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'qstss-dynamic-page-orientation';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent = `@media print { @page { size: ${paperSize} ${orientation}; margin: 0 !important; } }`;
}
