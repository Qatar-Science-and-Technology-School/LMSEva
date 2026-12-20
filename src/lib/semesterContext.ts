// =============================================================================
// Global Academic Year & Semester Context (Strict S1 vs S2 Data Isolation)
// مدرسة قطر للعلوم والتكنولوجيا الإعدادية الثانوية للبنين - أم السنيم
//
// - Primary Semester (all existing legacy Firestore docs & seed data):
//   Academic Year: '2026-2027' | Semester: 's1' (1 Sep – 18 Dec 2026)
// - Every OTHER (Academic Year, Semester) pair — including '2026-2027 / s2'
//   (1 Jan – 27 Jun 2027) and '2027-2028 / s1|s2' — starts COMPLETELY EMPTY
//   except core school metadata (school name, departments, teachers roster, users).
// =============================================================================

import type { SemesterId } from './schoolCalendar';

export type { SemesterId };

export const PRIMARY_DATA_YEAR = '2026-2027';
export const PRIMARY_DATA_SEMESTER: SemesterId = 's1';

const YEAR_KEY = 'qstss_active_academic_year';
const SEM_KEY = 'qstss_active_semester';

let activeYearMem: string = PRIMARY_DATA_YEAR;
let activeSemMem: SemesterId = PRIMARY_DATA_SEMESTER;

function readInitialFromStorage() {
  if (typeof window === 'undefined') return;
  try {
    const savedY = localStorage.getItem(YEAR_KEY);
    if (savedY && /^\d{4}-\d{4}$/.test(savedY)) activeYearMem = savedY;
    const savedS = localStorage.getItem(SEM_KEY);
    if (savedS === 's1' || savedS === 's2') activeSemMem = savedS;
  } catch {
    // ignore storage errors
  }
}

readInitialFromStorage();

export function getActiveAcademicYear(): string {
  if (typeof window !== 'undefined') {
    try {
      const savedY = localStorage.getItem(YEAR_KEY);
      if (savedY && /^\d{4}-\d{4}$/.test(savedY)) activeYearMem = savedY;
    } catch {
      // ignore
    }
  }
  return activeYearMem;
}

export function getActiveSemester(): SemesterId {
  if (typeof window !== 'undefined') {
    try {
      const savedS = localStorage.getItem(SEM_KEY);
      if (savedS === 's1' || savedS === 's2') activeSemMem = savedS;
    } catch {
      // ignore
    }
  }
  return activeSemMem;
}

export function setActiveAcademicScope(year: string, semester: SemesterId): void {
  activeYearMem = year;
  activeSemMem = semester;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(YEAR_KEY, year);
      localStorage.setItem(SEM_KEY, semester);
    } catch {
      // ignore
    }
    window.dispatchEvent(
      new CustomEvent('qstss_semester_scope_changed', {
        detail: { academicYear: year, semester },
      })
    );
  }
}

/**
 * Returns true ONLY for 2026-2027 Semester 1 (where all existing historical
 * data, PDF imports, seed records, and QES reports reside).
 */
export function isPrimarySemester1(year?: string, semester?: SemesterId): boolean {
  const y = year || getActiveAcademicYear();
  const s = semester || getActiveSemester();
  return y === PRIMARY_DATA_YEAR && s === PRIMARY_DATA_SEMESTER;
}

export function getScopeKey(year?: string, semester?: SemesterId): string {
  const y = (year || getActiveAcademicYear()).replace(/[^0-9]/g, '_');
  const s = semester || getActiveSemester();
  return `${s}_${y}`;
}

/**
 * Core school collections that persist across ALL academic years and semesters.
 * Everything else (evaluations, workshops, events, distance learning, PD,
 * operational plan, SMS, achievements, etc.) is strictly isolated per (year, semester).
 */
export const GLOBAL_CORE_COLLECTIONS = new Set<string>([
  'teachers',
  'departments',
  'users',
]);

export function resolveScopedCollectionName(
  baseCollectionName: string,
  year?: string,
  semester?: SemesterId
): string {
  if (GLOBAL_CORE_COLLECTIONS.has(baseCollectionName)) return baseCollectionName;
  if (isPrimarySemester1(year, semester)) return baseCollectionName;
  return `${getScopeKey(year, semester)}__${baseCollectionName}`;
}

export function getScopedStorageKey(baseKey: string, year?: string, semester?: SemesterId): string {
  if (isPrimarySemester1(year, semester)) return baseKey;
  return `${baseKey}__${getScopeKey(year, semester)}`;
}

/**
 * Returns months valid for the active semester:
 * - s1: سبتمبر، أكتوبر، نوفمبر، ديسمبر (1 سبتمبر – 18 ديسمبر)
 * - s2: يناير، فبراير، مارس، أبريل، مايو، يونيو (1 يناير – 27 يونيو)
 */
export function getMonthsForSemester(semester?: SemesterId): string[] {
  const s = semester || getActiveSemester();
  if (s === 's2') {
    return ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو'];
  }
  return ['سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
}
