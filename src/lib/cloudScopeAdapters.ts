import { getScopedStorageKey, type SemesterId } from './semesterContext';
import { enrichEventMeeting } from './pdEventsEnrichment';
import type { EventMeetingItem } from './eventsMeetingsData';

const EVENTS_BASE_KEY = 'qstss_events_meetings_september_2026_v5';

export function getEventsStorageKey(academicYear?: string, semester?: SemesterId): string {
  return getScopedStorageKey(EVENTS_BASE_KEY, academicYear, semester);
}

export function enrichEventMeetingSafe(item: EventMeetingItem): EventMeetingItem {
  try {
    return enrichEventMeeting(item);
  } catch {
    return item;
  }
}
