import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { Incident } from '../types';

type IncidentDetailsDialogProps = {
  incident: Incident | null;
  onClose: () => void;
};

export const IncidentDetailsDialog: React.FC<IncidentDetailsDialogProps> = ({ incident, onClose }) => {
  if (!incident) return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <section className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#182030]">
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Incident Details</h2>
          <button type="button" onClick={onClose} className="rounded-md p-2 hover:bg-slate-100 dark:hover:bg-white/10">
            <X className="size-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Incident ID</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 font-mono text-xs break-all">{incident.incident_id}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Title</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 font-medium">{incident.title}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Event Type</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 capitalize">{incident.event_type.replace(/_/g, ' ')}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Status</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100">{incident.status}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Severity</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 capitalize">{incident.severity}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Event Count</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100">{incident.event_count}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Branch ID</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 font-mono text-xs">{incident.branch_id}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Zone ID</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 font-mono text-xs">{incident.zone_id}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Camera ID</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 font-mono text-xs">{incident.camera_id}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Alert Rule ID</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 font-mono text-xs">{incident.alert_rule_id}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Started At</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100">{new Date(incident.started_at).toLocaleString()}</p>
            </div>
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400">Last Event At</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100">{new Date(incident.last_event_at).toLocaleString()}</p>
            </div>
          </div>
          
          {incident.description && (
            <div>
              <p className="font-medium text-slate-500 dark:text-slate-400 text-sm">Description</p>
              <p className="mt-1 text-slate-900 dark:text-slate-100 text-sm">{incident.description}</p>
            </div>
          )}
        </div>
      </section>
    </div>,
    document.body
  );
};
