import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  Clock3,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import type { DetectionEventDto } from '@/features/cameras/history/api/detection-types';
import { useDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { DetectionEventDetailModal } from '@/features/cameras/history/components/detection-event-detail-modal';
import { api } from '@/lib/api-client';

interface PersonRecentEventsProps {
  cameraId?: string;
  zoneId?: string;
  hiddenCameraIds?: string[];
  onViewAll?: () => void;
}

interface AlertRuleCondition {
  field: string;
  operator: string;
  value: string;
}

interface AlertRuleSummary {
  alert_rule_id: string;
  name: string;
  event_type: string;
  severity?: string;
  enabled: boolean;
  conditions?: {
    all?: AlertRuleCondition[];
    any?: AlertRuleCondition[];
  };
}

interface AlertRuleListSummary {
  items?: AlertRuleSummary[];
}

const formatTime = (value?: string): string => {
  if (!value) return '—';
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return value;
  return new Date(parsed).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatEventTitle = (eventType?: string): string => {
  if (!eventType) return 'Person Detected';
  return eventType
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

const getEventCount = (event: DetectionEventDto): number | null => {
  if (typeof event.count === 'number' && Number.isFinite(event.count)) {
    return event.count;
  }
  const attrCount = event.attributes?.count;
  if (
    attrCount !== undefined &&
    attrCount !== null &&
    Number.isFinite(Number(attrCount))
  ) {
    return Number(attrCount);
  }
  const detectionsCount = event.result?.detections?.filter(
    (d) => d.class_name?.toLowerCase() === 'person',
  ).length;
  if (typeof detectionsCount === 'number' && detectionsCount > 0) {
    return detectionsCount;
  }
  return null;
};

const formatCountBadge = (event: DetectionEventDto): string => {
  const count = getEventCount(event);
  if (count !== null) {
    return `${count} ${count === 1 ? 'person' : 'people'}`;
  }
  return 'Detected';
};

const getWatchlistLabel = (event: DetectionEventDto): string | null => {
  const attrs = event.attributes;
  if (!attrs || typeof attrs !== 'object') return null;

  if (typeof attrs.watchlist_name === 'string' && attrs.watchlist_name.trim()) {
    return `Watchlist: ${attrs.watchlist_name.trim()}`;
  }
  if (typeof attrs.watchlist === 'string' && attrs.watchlist.trim()) {
    return `Watchlist: ${attrs.watchlist.trim()}`;
  }
  if (attrs.watchlist === true || attrs.is_watchlist === true) {
    return 'Watchlist';
  }
  if (attrs.known === true) {
    const identity =
      typeof attrs.name === 'string' && attrs.name.trim()
        ? `: ${attrs.name.trim()}`
        : '';
    return `Watchlist${identity}`;
  }
  if (attrs.authorized === false) {
    return 'Unauthorized';
  }
  return null;
};

const matchesNumericCondition = (
  actual: number,
  operator: string,
  expected: number,
): boolean => {
  switch (operator) {
    case '>':
      return actual > expected;
    case '>=':
      return actual >= expected;
    case '<':
      return actual < expected;
    case '<=':
      return actual <= expected;
    case '==':
      return actual === expected;
    case '!=':
      return actual !== expected;
    default:
      return true;
  }
};

const matchesRuleForEvent = (
  rule: AlertRuleSummary,
  event: DetectionEventDto,
): boolean => {
  if (!rule.enabled) return false;
  const eventType = String(event.event_type || 'person_detected').toLowerCase();
  const ruleEventType = String(rule.event_type || '').toLowerCase();
  if (ruleEventType !== eventType) {
    return false;
  }

  const count = getEventCount(event);
  const allConditions = rule.conditions?.all ?? [];
  for (const cond of allConditions) {
    if (cond.field === 'count' && count !== null) {
      const target = Number(cond.value);
      if (
        Number.isFinite(target) &&
        !matchesNumericCondition(count, cond.operator, target)
      ) {
        return false;
      }
    }
  }
  return true;
};

export const PersonRecentEvents: React.FC<PersonRecentEventsProps> = ({
  cameraId,
  zoneId,
  hiddenCameraIds = [],
  onViewAll,
}) => {
  const [selectedEvent, setSelectedEvent] = useState<DetectionEventDto | null>(
    null,
  );
  const hiddenCameraIdSet = useMemo(
    () => new Set(hiddenCameraIds),
    [hiddenCameraIds],
  );
  const hasHiddenCameras = hiddenCameraIdSet.size > 0 && !cameraId;

  const eventsQuery = useDetectionEvents({
    filters: {
      class_name: 'person',
      camera_id: cameraId || undefined,
      zone_id: zoneId || undefined,
      page: 1,
      page_size: hasHiddenCameras ? 20 : 4,
      sort_by: 'created_at',
      sort_order: 'desc',
    },
    queryConfig: {
      staleTime: 0,
      refetchOnMount: true,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchInterval: 5000,
      refetchIntervalInBackground: false,
    },
  });

  const alertRulesQuery = useQuery({
    queryKey: ['alert-rules', 'person-recent'],
    queryFn: async () =>
      api.get<never, AlertRuleListSummary>(
        '/alert-rules?page=1&page_size=50&enabled=true',
        { headers: { 'X-Mute-Error-Toast': 'true' } },
      ),
    staleTime: 60_000,
    retry: false,
  });

  const alertRules = useMemo(
    () => alertRulesQuery.data?.items ?? [],
    [alertRulesQuery.data?.items],
  );

  const items = useMemo(() => {
    const rawItems = eventsQuery.data?.items ?? [];
    if (!hasHiddenCameras) return rawItems;
    return rawItems
      .filter(
        (event) => !event.camera_id || !hiddenCameraIdSet.has(event.camera_id),
      )
      .slice(0, 4);
  }, [eventsQuery.data?.items, hasHiddenCameras, hiddenCameraIdSet]);

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="size-4 text-[#1b55f5]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Recent Person Events
          </h3>
        </div>

        {onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b55f5] transition hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="size-3.5" />
          </button>
        ) : null}
      </div>

      {eventsQuery.isPending ? (
        <div className="flex flex-1 items-center justify-center py-8 text-xs text-slate-400">
          Loading recent person events…
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400 dark:border-white/10">
          No recent person detection events found.
        </div>
      ) : (
        <div className="flex-1 divide-y divide-slate-100 dark:divide-white/10">
          {items.map((event) => {
            const titleParts = [
              formatEventTitle(event.event_type),
              event.camera_name,
              event.zone_name,
            ].filter(Boolean);

            const watchlistLabel = getWatchlistLabel(event);
            const attrAlertName =
              typeof event.attributes?.alert_rule_name === 'string' &&
              event.attributes.alert_rule_name.trim()
                ? event.attributes.alert_rule_name.trim()
                : null;
            const matchedRule = alertRules.find((rule) =>
              matchesRuleForEvent(rule, event),
            );
            const alertLabel = attrAlertName || matchedRule?.name || null;

            return (
              <button
                key={event.event_id}
                type="button"
                onClick={() => setSelectedEvent(event)}
                className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition hover:bg-slate-50/80 dark:hover:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <UserCheck className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {titleParts.join(' · ')}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{event.model_name || 'Person'}</span>
                      {event.branch_name ? (
                        <span>· {event.branch_name}</span>
                      ) : null}
                      {watchlistLabel ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
                          <ShieldAlert className="size-2.5" />
                          {watchlistLabel}
                        </span>
                      ) : null}
                      {alertLabel ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                          <ShieldAlert className="size-2.5" />
                          Alert: {alertLabel}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <Clock3 className="size-3" />
                    {formatTime(event.occurred_at || event.created_at)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#1b55f5] dark:border-blue-800/40 dark:bg-blue-950/40 dark:text-blue-300">
                    <Users className="size-3" />
                    {formatCountBadge(event)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <DetectionEventDetailModal
        eventId={selectedEvent?.event_id ?? null}
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
};
