import { Loader2, MapPin, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import {
  type NormalizedZone,
  useCreateZone,
  useZones,
} from '@/services/zones.service';

type QuickCreateZoneDialogProps = {
  open: boolean;
  companyId: string;
  branchId: string;
  onClose: () => void;
  onSuccess?: (zone: NormalizedZone) => void;
};

export const QuickCreateZoneDialog = ({
  open,
  companyId,
  branchId,
  onClose,
  onSuccess,
}: QuickCreateZoneDialogProps) => {
  const { addNotification } = useNotifications();
  const createZone = useCreateZone();
  const { data: existingZones = [] } = useZones({
    companyId,
    branchId,
    queryConfig: { enabled: open && Boolean(companyId && branchId) },
  });

  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setParentId('');
    setErrorMessage(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMessage('Zone name is required.');
      return;
    }
    if (!companyId || !branchId) {
      setErrorMessage('Select a device linked to a company and branch first.');
      return;
    }

    setErrorMessage(null);
    createZone.mutate(
      {
        companyId,
        branchId,
        name: trimmed,
        parentId: parentId.trim() || null,
      },
      {
        onSuccess: (created) => {
          addNotification({
            type: 'success',
            title: 'Zone created',
            message: `${created.name} was added to this branch.`,
          });
          onSuccess?.(created);
          onClose();
        },
        onError: (err: any) => {
          const detail =
            err?.response?.data?.detail ||
            err?.message ||
            'Could not create zone.';
          setErrorMessage(String(detail));
        },
      },
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close create zone dialog"
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-xs"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-create-zone-title"
        className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <MapPin className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="quick-create-zone-title"
                className="text-base font-semibold text-slate-900"
              >
                Create Zone
              </h2>
              <p className="text-xs text-slate-500">
                Zones are required to dispatch slave AI detection jobs.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="size-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-slate-700">Zone name *</span>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="e.g. Main Lobby, Gate 2, Warehouse A"
              className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </label>

          {existingZones.length > 0 ? (
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700">
                Parent zone (optional)
              </span>
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              >
                <option value="">None (top-level zone)</option>
                {existingZones.map((zone) => (
                  <option key={zone.zone_id} value={zone.zone_id}>
                    {zone.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {errorMessage ? (
            <p className="text-xs font-medium text-red-600">{errorMessage}</p>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={createZone.isPending}>
              {createZone.isPending ? (
                <>
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  Creating…
                </>
              ) : (
                'Create zone'
              )}
            </Button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
};
