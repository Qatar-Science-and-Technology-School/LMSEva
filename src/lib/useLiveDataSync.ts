'use client';
import { useEffect, useRef } from 'react';

export interface LiveSyncEventDetail {
  collection?: string;
  timestamp?: number;
}

const ALL_SYNC_EVENTS = [
  'qstss_data_updated',
  'qstss_self_development_updated',
  'qstss_events_meetings_updated',
  'qstss_distance_learning_updated',
  'qstss_operational_plan_updated',
  'qstss_pd_plan_updated',
  'qstss_semester_report_updated',
] as const;

let sharedChannel: BroadcastChannel | null = null;
function getSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel('qstss_live_sync');
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

export function broadcastSystemSync(collection?: string): void {
  if (typeof window === 'undefined') return;
  try {
    getSyncChannel()?.postMessage({ collection, timestamp: Date.now() });
  } catch {
    // ignore
  }
}

export interface UseLiveDataSyncOptions {
  /** Only trigger when one of these collections changes (omit to react to all). */
  collections?: readonly string[];
  /** Ignore changes originating from these collections (prevents self-sync loops). */
  ignoreCollections?: readonly string[];
  /** Debounce delay in ms (default 350). */
  debounceMs?: number;
  /** Disable subscription temporarily (e.g. while user is actively editing inline). */
  enabled?: boolean;
}

/**
 * Unified real-time cross-page & cross-tab synchronization hook.
 * Keeps all pages, plans, dashboards, and reports connected automatically.
 */
export function useLiveDataSync(
  onSync: (collection?: string) => void,
  options: UseLiveDataSyncOptions = {}
): void {
  const { collections, ignoreCollections, debounceMs = 350, enabled = true } = options;
  const callbackRef = useRef(onSync);
  const colsRef = useRef(collections);
  const ignoreRef = useRef(ignoreCollections);

  useEffect(() => {
    callbackRef.current = onSync;
  }, [onSync]);
  useEffect(() => {
    colsRef.current = collections;
  }, [collections]);
  useEffect(() => {
    ignoreRef.current = ignoreCollections;
  }, [ignoreCollections]);

  useEffect(() => {
    if (typeof window === 'undefined' || !enabled) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const shouldHandle = (col?: string): boolean => {
      if (col && ignoreRef.current?.includes(col)) return false;
      if (colsRef.current && colsRef.current.length > 0) {
        // When event carries no explicit collection (e.g. legacy storage event), refresh safely
        if (!col) return true;
        return colsRef.current.includes(col);
      }
      return true;
    };

    const schedule = (col?: string) => {
      if (!shouldHandle(col)) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        callbackRef.current(col);
      }, debounceMs);
    };

    const handleCustomEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<LiveSyncEventDetail> | undefined)?.detail;
      let col = detail?.collection;
      if (!col) {
        if (evt.type === 'qstss_self_development_updated') col = 'self_development';
        else if (evt.type === 'qstss_events_meetings_updated') col = 'events_meetings';
        else if (evt.type === 'qstss_distance_learning_updated') col = 'distance_learning';
        else if (evt.type === 'qstss_operational_plan_updated') col = 'operational_plan';
        else if (evt.type === 'qstss_pd_plan_updated') col = 'pd_plan';
        else if (evt.type === 'qstss_semester_report_updated') col = 'semester_reports';
      }
      schedule(col);
    };

    const handleStorage = (evt: StorageEvent) => {
      if (!evt.key || !evt.key.startsWith('qstss_')) return;
      schedule(undefined);
    };

    const handleBroadcast = (evt: MessageEvent<LiveSyncEventDetail>) => {
      schedule(evt.data?.collection);
    };

    ALL_SYNC_EVENTS.forEach(ev => window.addEventListener(ev, handleCustomEvent));
    window.addEventListener('storage', handleStorage);
    const channel = getSyncChannel();
    channel?.addEventListener('message', handleBroadcast);

    return () => {
      if (timer) clearTimeout(timer);
      ALL_SYNC_EVENTS.forEach(ev => window.removeEventListener(ev, handleCustomEvent));
      window.removeEventListener('storage', handleStorage);
      channel?.removeEventListener('message', handleBroadcast);
    };
  }, [debounceMs, enabled]);
}
