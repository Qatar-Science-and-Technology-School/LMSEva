// =============================================================================
// Unified Official School Letterhead Engine (Portrait & Landscape)
// قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين - أم السنيم
// Ensures EVERY PDF/Print report renders cleanly within the approved letterhead
// on every printed page without overlapping top logos or bottom footer bar.
// =============================================================================

export type LetterheadOrientation = 'portrait' | 'landscape';
export type LetterheadPaperSize = 'A4' | 'A3';

export const LETTERHEAD_ASSETS: Record<LetterheadOrientation, string> = {
  portrait: '/letterhead-portrait.png',
  landscape: '/letterhead-landscape.png',
};

export interface SafeMargins {
  pageWidthMm: number;
  pageHeightMm: number;
  topMm: number;
  bottomMm: number;
  sideMm: number;
}

/**
 * Measured directly from the official high-resolution DOCX letterhead assets:
 * - Portrait (1654×2339, exact A4): header ends at 8.9% (~26.4mm), footer starts at 91.3% (25.9mm from bottom).
 * - Landscape (2339×1654, exact A4): header ends at 13.7% (~28.8mm), footer starts at 90.7% (19.4mm from bottom).
 */
export function getLetterheadSafeMargins(
  orientation: LetterheadOrientation,
  paperSize: LetterheadPaperSize = 'A4'
): SafeMargins {
  const scale = paperSize === 'A3' ? Math.SQRT2 : 1;
  if (orientation === 'portrait') {
    return {
      pageWidthMm: Math.round(210 * scale),
      pageHeightMm: Math.round(297 * scale),
      topMm: Math.round(31 * scale),
      bottomMm: Math.round(29 * scale),
      sideMm: Math.round(11 * scale),
    };
  }
  return {
    pageWidthMm: Math.round(297 * scale),
    pageHeightMm: Math.round(210 * scale),
    topMm: Math.round(31.5 * scale),
    bottomMm: Math.round(22.5 * scale),
    sideMm: Math.round(10 * scale),
  };
}

export function getLetterheadAbsoluteUrl(orientation: LetterheadOrientation): string {
  const rel = LETTERHEAD_ASSETS[orientation];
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
 * Generates CSS rules for repeating official school letterhead across all printed pages.
 */
export function buildLetterheadCss(options: LetterheadInjectOptions): string {
  const paperSize = options.paperSize || 'A4';
  const base = getLetterheadSafeMargins(options.orientation, paperSize);
  const topMm = options.topMm ?? base.topMm;
  const bottomMm = options.bottomMm ?? base.bottomMm;
  const sideMm = options.sideMm ?? base.sideMm;
  const isSingle = Boolean(options.singlePage);

  const hideLogoCss = options.hideInlineLogos === false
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
    .header-side:has(img[src*="school-logo"]) > img {
      display: none !important;
    }
    .header-logos { display: none !important; }
    .official-header, .hdr, .header-bar, .header {
      justify-content: center !important;
      text-align: center !important;
      border-bottom: 2px solid #7A1E3A !important;
      padding-bottom: 6px !important;
      margin-bottom: 8px !important;
    }
    .official-header .header-center,
    .hdr .hdr-center,
    .header-bar .header-center,
    .header > div {
      text-align: center !important;
      width: 100% !important;
      max-width: 100% !important;
    }
    .official-header .header-side {
      display: none !important;
    }
    .official-header .header-center {
      width: 100% !important;
    }
    .header-bar > div:first-child:has(img[src*="ministry-logo"]),
    .header-bar > div:last-child:has(img[src*="school-logo"]) {
      display: none !important;
    }
    .official-header .country-title,
    .header-center .country,
    .header-center .ministry,
    .header-center .school,
    .hdr-center .country,
    .hdr-center .school {
      display: none !important;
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
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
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
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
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
          background: #e2e8f0 !important;
          display: flex !important;
          justify-content: center !important;
          padding: 16px 0 !important;
        }
        .qstss-lh-bg {
          display: none !important;
        }
        .qstss-single-sheet {
          background-color: #ffffff !important;
          background-image: url('${getLetterheadAbsoluteUrl(options.orientation)}') !important;
          background-size: 100% 100% !important;
          background-repeat: no-repeat !important;
          box-shadow: 0 10px 30px rgba(15, 32, 68, 0.18) !important;
          border-radius: 4px !important;
        }
      }
      @media print {
        .no-print { display: none !important; }
        .qstss-lh-bg { display: block !important; }
        .qstss-single-sheet { background: transparent !important; box-shadow: none !important; }
      }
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
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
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
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    table.qstss-lh-frame {
      position: relative;
      z-index: 1;
      width: 100% !important;
      border-collapse: collapse !important;
      border: none !important;
      margin: 0 !important;
      padding: 0 !important;
      background: transparent !important;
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
      line-height: 0 !important;
      font-size: 0 !important;
    }
    table.qstss-lh-frame > tfoot > tr > td.qstss-lh-spacer-bottom {
      height: ${bottomMm}mm !important;
      border: none !important;
      padding: 0 !important;
      margin: 0 !important;
      background: transparent !important;
      line-height: 0 !important;
      font-size: 0 !important;
    }
    table.qstss-lh-frame > tbody > tr > td.qstss-lh-body {
      border: none !important;
      padding: 0 ${sideMm}mm !important;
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
      html { background: #e2e8f0 !important; }
      body {
        width: ${base.pageWidthMm}mm !important;
        max-width: 100% !important;
        min-height: ${base.pageHeightMm}mm !important;
        margin: 14px auto !important;
        background-color: #ffffff !important;
        background-image: url('${getLetterheadAbsoluteUrl(options.orientation)}') !important;
        background-size: ${base.pageWidthMm}mm ${base.pageHeightMm}mm !important;
        background-repeat: repeat-y !important;
        background-position: top center !important;
        box-shadow: 0 10px 30px rgba(15, 32, 68, 0.16) !important;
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
        background-image: none !important;
        box-shadow: none !important;
      }
      .qstss-lh-bg {
        display: block !important;
      }
      .no-print {
        display: none !important;
      }
    }
    ${hideLogoCss}
  </style>`;
}

/**
 * Post-processes any standalone print HTML document so it ALWAYS renders
 * inside the approved QSTSS/MOEH official letterhead (Portrait or Landscape),
 * resolves relative assets cleanly via `<base>`, removes redundant top logos,
 * and waits for the letterhead image to finish loading before printing.
 */
export function injectOfficialLetterhead(
  rawHtml: string,
  options: LetterheadInjectOptions
): string {
  const lhUrl = getLetterheadAbsoluteUrl(options.orientation);
  const baseHref = getAppBaseHref();
  const css = buildLetterheadCss(options);
  const isSingle = Boolean(options.singlePage);

  // Strip conflicting old print triggers inside inline scripts so our image-aware loader triggers print once
  let html = rawHtml;

  // Ensure <base href> & letterhead CSS are injected right before </head>
  const baseTag = html.includes('<base ') ? '' : `<base href="${baseHref}" />`;
  const headInjection = `${baseTag}\n${css}\n`;
  if (html.includes('</head>')) {
    html = html.replace('</head>', `${headInjection}</head>`);
  } else {
    html = `${headInjection}${html}`;
  }

  // Wrap body contents with repeating fixed letterhead image + spacer frame table
  const bodyOpenMatch = html.match(/<body[^>]*>/i);
  const bodyCloseIdx = html.lastIndexOf('</body>');
  if (bodyOpenMatch && bodyCloseIdx !== -1) {
    const openTag = bodyOpenMatch[0];
    const startIdx = (bodyOpenMatch.index ?? 0) + openTag.length;
    const innerBody = html.slice(startIdx, bodyCloseIdx);

    // Separate trailing <script> tags so they stay outside the table layout
    const scriptMatches: string[] = [];
    const cleanedInner = innerBody.replace(/<script[\s\S]*?<\/script>/gi, m => {
      scriptMatches.push(m);
      return '';
    });

    const lhImgTag = `<img class="qstss-lh-bg" src="${lhUrl}" alt="" />`;
    const wrappedContent = isSingle
      ? `${lhImgTag}\n<div class="qstss-single-sheet">${cleanedInner}</div>`
      : `${lhImgTag}\n<table class="qstss-lh-frame" role="presentation"><thead><tr><td class="qstss-lh-spacer-top"></td></tr></thead><tbody><tr><td class="qstss-lh-body">${cleanedInner}</td></tr></tbody><tfoot><tr><td class="qstss-lh-spacer-bottom"></td></tr></tfoot></table>`;

    // Replace existing scripts' automatic window.print with a unified image-aware print trigger
    const hasAutoPrint = scriptMatches.some(s => s.includes('window.print'));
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
            }, 350);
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
            setTimeout(doPrint, 2800);
          }
          if (document.readyState === 'complete') {
            waitImages();
          } else {
            window.addEventListener('load', waitImages);
          }
        })();
      </script>`
      : scriptMatches.join('\n');

    // Keep any non-print scripts
    const extraScripts = hasAutoPrint
      ? scriptMatches.filter(s => !s.includes('window.onload') && !s.includes('setTimeout')).join('\n')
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
    options.windowFeatures || (options.orientation === 'landscape' ? 'width=1350,height=900' : 'width=980,height=920')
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

/**
 * Updates the active orientation class on <body> / <html> so global in-page
 * `window.print()` pages (Dashboard, Analytics, Evaluation, PD, Takreem, etc.)
 * automatically print on the matching approved official letterhead.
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
