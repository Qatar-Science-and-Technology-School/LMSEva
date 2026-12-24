// =============================================================================
// Cloud Scope Synchronization Helper (Firebase Firestore Online Sync)
// يضمن مزامنة كافة وحدات الفصل الدراسي النشط (الأول أو الثاني) أونلاين
// عبر جميع الأجهزة والمتصفحات مباشرة من سحابة Firebase Firestore
// =============================================================================
import { COLLECTIONS, getCollectionForScope, invalidateCache } from './firestoreDb';
import {
  getActiveAcademicYear,
  getActiveSemester,
  getScopedStorageKey,
  isPrimarySemester1,
  resolveScopedCollectionName,
  type SemesterId,
} from './semesterContext';
import { getEventsStorageKey, enrichEventMeetingSafe } from './cloudScopeAdapters';
import type { EventMeetingItem } from './eventsMeetingsData';
import type { DistanceLearningRecord } from './distanceLearningData';
import type { SelfDevelopmentRecord } from './selfDevelopmentData';
import { sortSelfDevRecordsNewestFirst } from './selfDevelopmentData';

const OP_STORAGE_KEY_V2 = 'qstss_operational_plan_v2';

function hasPendingLocalWrite(colName: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(`qstss_pending_${colName}`) === '1';
  } catch {
    return false;
  }
}

/**
 * Pulls live online data from Firebase Firestore for the specified (academicYear, semester)
 * across Events/Meetings, Distance Learning, Self-Development, and Operational Plan,
 * updates scoped localStorage caches safely (never clobbering pending local writes),
 * and notifies all listening pages (including AnalyticsPage & OperationalPlanPage).
 */
export async function syncScopedModulesFromFirestore(
  academicYear?: string,
  semester?: SemesterId,
  forceRefresh = false
): Promise<void> {
  if (typeof window === 'undefined') return;
  const year = academicYear || getActiveAcademicYear();
  const sem: SemesterId = semester || getActiveSemester();
  const isPrim = isPrimarySemester1(year, sem);

  if (forceRefresh) {
    invalidateCache();
  }

  const eventsCol = resolveScopedCollectionName(COLLECTIONS.eventsMeetings, year, sem);
  const dlCol = resolveScopedCollectionName(COLLECTIONS.distanceLearning, year, sem);
  const sdCol = resolveScopedCollectionName(COLLECTIONS.selfDevelopment, year, sem);
  const opCol = resolveScopedCollectionName(COLLECTIONS.operationalPlan, year, sem);

  const [cloudEvents, cloudDl, cloudSd, cloudOp] = await Promise.all([
    getCollectionForScope<EventMeetingItem>(COLLECTIONS.eventsMeetings, year, sem).catch(() => null),
    getCollectionForScope<DistanceLearningRecord>(COLLECTIONS.distanceLearning, year, sem).catch(() => null),
    getCollectionForScope<SelfDevelopmentRecord>(COLLECTIONS.selfDevelopment, year, sem).catch(() => null),
    getCollectionForScope<any>(COLLECTIONS.operationalPlan, year, sem).catch(() => null),
  ]);

  let updatedAny = false;

  if (Array.isArray(cloudEvents) && !hasPendingLocalWrite(eventsCol)) {
    if (cloudEvents.length > 0 || !isPrim) {
      try {
        const enriched = cloudEvents.map(enrichEventMeetingSafe);
        localStorage.setItem(getEventsStorageKey(year, sem), JSON.stringify(enriched));
        window.dispatchEvent(
          new CustomEvent('qstss_events_meetings_updated', {
            detail: { academicYear: year, semester: sem, count: enriched.length, source: 'cloud' },
          })
        );
        updatedAny = true;
      } catch (err) {
        console.warn('[cloudScopeSync] Failed updating events localStorage:', err);
      }
    }
  }

  if (Array.isArray(cloudDl) && !hasPendingLocalWrite(dlCol)) {
    if (cloudDl.length > 0 || !isPrim) {
      try {
        const dlKey = getScopedStorageKey(`qstss_distance_learning_records_${year}`, year, sem);
        localStorage.setItem(dlKey, JSON.stringify(cloudDl));
        window.dispatchEvent(
          new CustomEvent('qstss_distance_learning_updated', {
            detail: { academicYear: year, semester: sem, count: cloudDl.length, source: 'cloud' },
          })
        );
        updatedAny = true;
      } catch (err) {
        console.warn('[cloudScopeSync] Failed updating distance learning localStorage:', err);
      }
    }
  }

  if (Array.isArray(cloudSd) && !hasPendingLocalWrite(sdCol)) {
    if (cloudSd.length > 0 || !isPrim) {
      try {
        const sdKey = getScopedStorageKey(`qstss_self_development_records_v1_${year}`, year, sem);
        const sorted = sortSelfDevRecordsNewestFirst(cloudSd);
        localStorage.setItem(sdKey, JSON.stringify(sorted));
        window.dispatchEvent(
          new CustomEvent('qstss_self_development_updated', {
            detail: { academicYear: year, semester: sem, count: sorted.length, source: 'cloud' },
          })
        );
        updatedAny = true;
      } catch (err) {
        console.warn('[cloudScopeSync] Failed updating self development localStorage:', err);
      }
    }
  }

  if (Array.isArray(cloudOp) && cloudOp.length > 0 && !hasPendingLocalWrite(opCol)) {
    const docState = cloudOp.find(d => d.id === 'current_state' || d.academicYear === year) || cloudOp[0];
    if (docState && Array.isArray(docState.objectives) && Array.isArray(docState.actions)) {
      try {
        const opKey = getScopedStorageKey(OP_STORAGE_KEY_V2, year, sem);
        const normalizedState = {
          objectives: docState.objectives,
          actions: docState.actions,
          excludedSourceIds: docState.excludedSourceIds || [],
          deletedObjectiveIds: docState.deletedObjectiveIds || [],
          lastSyncedAt: docState.lastSyncedAt || new Date().toISOString(),
          syncStatus: 'success',
          academicYear: docState.academicYear || year,
        };
        localStorage.setItem(opKey, JSON.stringify(normalizedState));
        window.dispatchEvent(
          new CustomEvent('qstss_operational_plan_updated', {
            detail: { academicYear: year, semester: sem, source: 'cloud' },
          })
        );
        updatedAny = true;
      } catch (err) {
        console.warn('[cloudScopeSync] Failed updating operational plan localStorage:', err);
      }
    }
  }

  if (updatedAny) {
    window.dispatchEvent(
      new CustomEvent('qstss_data_updated', {
        detail: { collection: `cloud_sync_${sem}_${year}`, timestamp: Date.now(), source: 'cloud' },
      })
    );
  }
}
