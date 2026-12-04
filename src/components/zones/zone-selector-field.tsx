import { AlertCircle, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FieldError, UseFormRegisterReturn } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import { QuickCreateZoneDialog } from '@/components/zones/quick-create-zone-dialog';
import { type NormalizedZone, useZones } from '@/services/zones.service';

type ZoneSelectorFieldProps = {
  companyId: string;
  branchId: string;
  value?: string;
  initialZoneId?: string | null;
  initialZoneName?: string | null;
  error?: FieldError;
  registration: UseFormRegisterReturn;
  onSelectZoneId: (zoneId: string) => void;
};

export const ZoneSelectorField = ({
  companyId,
  branchId,
  value,
  initialZoneId,
  initialZoneName,
  error,
  registration,
  onSelectZoneId,
}: ZoneSelectorFieldProps) => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createdZone, setCreatedZone] = useState<NormalizedZone | null>(null);
  const [pendingZoneId, setPendingZoneId] = useState<string | null>(null);
  const didSyncNameRef = useRef(false);

  const { data: zones = [], isLoading } = useZones({
    companyId,
    branchId,
  });

  useEffect(() => {
    if (didSyncNameRef.current) return;
    if (zones.length === 0) return;

    const trimmedInitialId = initialZoneId?.trim();
    const trimmedInitialName = initialZoneName?.trim();

    if (trimmedInitialId) {
      if (value !== trimmedInitialId) {
        onSelectZoneId(trimmedInitialId);
      }
      didSyncNameRef.current = true;
      return;
    }

    if (trimmedInitialName && !value) {
      const matched = zones.find(
        (z) =>
          z.zone_id === trimmedInitialName ||
          z.name.toLowerCase() === trimmedInitialName.toLowerCase(),
      );
      if (matched) {
        onSelectZoneId(matched.zone_id);
      }
      didSyncNameRef.current = true;
    }
  }, [zones, initialZoneId, initialZoneName, value, onSelectZoneId]);

  const zoneOptions = useMemo(() => {
    const list = zones.map((z) => ({
      label: z.name,
      value: z.zone_id,
    }));

    if (createdZone && !list.some((opt) => opt.value === createdZone.zone_id)) {
      list.push({
        label: createdZone.name,
        value: createdZone.zone_id,
      });
    }

    const activeId = (pendingZoneId || value || initialZoneId || '').trim();
    if (activeId && !list.some((opt) => opt.value === activeId)) {
      list.unshift({
        label:
          initialZoneName?.trim() || `Assigned zone (${activeId.slice(0, 8)}…)`,
        value: activeId,
      });
    }

    return [{ label: 'None (No Zone)', value: '' }, ...list];
  }, [
    zones,
    createdZone,
    pendingZoneId,
    value,
    initialZoneId,
    initialZoneName,
  ]);

  useEffect(() => {
    if (!pendingZoneId) return;
    if (zoneOptions.some((opt) => opt.value === pendingZoneId)) {
      onSelectZoneId(pendingZoneId);
      setPendingZoneId(null);
    }
  }, [pendingZoneId, zoneOptions, onSelectZoneId]);

  const canCreateZone = Boolean(companyId && branchId);

  return (
    <div className="space-y-1.5">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Select
            label="Zone"
            error={error}
            disabled={isLoading && zoneOptions.length <= 1}
            registration={registration}
            options={zoneOptions}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canCreateZone}
          onClick={() => setIsCreateOpen(true)}
          title={
            canCreateZone
              ? 'Create a new zone in this branch'
              : 'Select a device linked to a branch first'
          }
          className="h-9 shrink-0 px-2.5 text-xs font-semibold"
        >
          <Plus className="mr-1 size-3.5" aria-hidden="true" />
          Create Zone
        </Button>
      </div>

      {!value?.trim() ? (
        <p className="flex items-center gap-1.5 text-xs text-amber-700">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          <span>Zone is required for slave AI job dispatch.</span>
        </p>
      ) : null}

      <QuickCreateZoneDialog
        open={isCreateOpen}
        companyId={companyId}
        branchId={branchId}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={(created) => {
          setCreatedZone(created);
          setPendingZoneId(created.zone_id);
        }}
      />
    </div>
  );
};
