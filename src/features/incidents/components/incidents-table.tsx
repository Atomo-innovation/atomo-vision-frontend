import React, { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Incident } from '../types';
import { IncidentDetailsDialog } from './incident-details-dialog';

type IncidentsTableProps = {
  incidents: Incident[];
};

export const IncidentsTable: React.FC<IncidentsTableProps> = ({ incidents }) => {
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);

  if (incidents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/85 bg-white py-16 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-[#182030]">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          No incidents found.
        </p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Event Type</TableHead>
          <TableHead>Branch Name</TableHead>
          <TableHead>Zone Name</TableHead>
          <TableHead>Severity</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Event Count</TableHead>
          <TableHead>Last Event</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {incidents.map((incident) => (
          <TableRow key={incident.incident_id}>
            <TableCell>
              <p className="font-medium text-slate-900 dark:text-slate-100">
                {incident.title}
              </p>
            </TableCell>
            <TableCell>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-300">
                {incident.event_type}
              </span>
            </TableCell>
            <TableCell>
              <span className="font-mono text-xs text-slate-500">{incident.branch_name || "—"}</span>
            </TableCell>
            <TableCell>
              <span className="font-mono text-xs text-slate-500">{incident.zone_name || "—"}</span>
            </TableCell>
            <TableCell>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${incident.severity === 'critical' || incident.severity === 'high'
                  ? 'border-red-200/80 bg-red-50 text-red-700 dark:border-red-800/40 dark:bg-red-950/40 dark:text-red-300'
                  : incident.severity === 'medium'
                    ? 'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/40 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                  }`}
              >
                {incident.severity}
              </span>
            </TableCell>
            <TableCell>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${incident.status === 'NEW'
                ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                }`}>
                {incident.status}
              </span>
            </TableCell>
            <TableCell>
              <button
                type="button"
                onClick={() => setSelectedIncident(incident)}
                className="inline-flex items-center justify-center rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-900/50"
              >
                {incident.event_count}
              </button>
            </TableCell>
            <TableCell className="text-slate-500 text-xs">
              {new Date(incident.last_event_at).toLocaleString()}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <IncidentDetailsDialog
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
      />
    </Table>
  );
};
