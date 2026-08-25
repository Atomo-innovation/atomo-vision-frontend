/**
 * Event type → color mapping shared by the history feed.
 * Fire: red · Person: green · Safety: orange · Face: violet · unknown: slate
 */

interface EventColorSet {
  /** Icon chip classes */
  chip: string;
  /** Right-side badge classes */
  badge: string;
}

const COLORS: Record<string, EventColorSet> = {
  fire: {
    chip: 'bg-red-50 text-red-600 ring-red-200',
    badge: 'bg-red-50 text-red-700 ring-red-200',
  },
  person: {
    chip: 'bg-emerald-50 text-emerald-600 ring-emerald-200',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  safety: {
    chip: 'bg-orange-50 text-orange-600 ring-orange-200',
    badge: 'bg-orange-50 text-orange-700 ring-orange-200',
  },
  face: {
    chip: 'bg-violet-50 text-violet-600 ring-violet-200',
    badge: 'bg-violet-50 text-violet-700 ring-violet-200',
  },
};

const DEFAULT_COLOR: EventColorSet = {
  chip: 'bg-slate-100 text-slate-500 ring-slate-200',
  badge: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function getEventTypeColor(eventType: string): EventColorSet {
  const normalized = eventType.toLowerCase().trim();
  if (normalized.includes('face')) return COLORS.face;
  return COLORS[normalized] || DEFAULT_COLOR;
}
