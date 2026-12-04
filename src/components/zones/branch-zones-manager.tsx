import { Check, Edit2, MapPin, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import {
  type NormalizedZone,
  useCreateZone,
  useDeleteZone,
  useUpdateZone,
  useZones,
} from '@/services/zones.service';

type BranchZonesManagerProps = {
  companyId: string;
  branchId: string;
};

export const BranchZonesManager = ({
  companyId,
  branchId,
}: BranchZonesManagerProps) => {
  const { addNotification } = useNotifications();
  const zonesQuery = useZones({ companyId, branchId });
  const createZone = useCreateZone();
  const updateZone = useUpdateZone();
  const deleteZone = useDeleteZone();

  const [newZoneName, setNewZoneName] = useState('');
  const [newParentId, setNewParentId] = useState('');
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const zones = zonesQuery.data ?? [];
  const zoneNameById = new Map(zones.map((z) => [z.zone_id, z.name]));

  const handleAddZone = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newZoneName.trim();
    if (!trimmed) return;

    createZone.mutate(
      {
        companyId,
        branchId,
        name: trimmed,
        parentId: newParentId.trim() || null,
      },
      {
        onSuccess: (created) => {
          setNewZoneName('');
          setNewParentId('');
          addNotification({
            type: 'success',
            title: 'Zone added',
            message: `${created.name} was created.`,
          });
        },
        onError: (err: any) => {
          addNotification({
            type: 'error',
            title: 'Failed to create zone',
            message:
              err?.response?.data?.detail ||
              err?.message ||
              'Could not create zone.',
          });
        },
      },
    );
  };

  const handleStartEdit = (zone: NormalizedZone) => {
    setEditingZoneId(zone.zone_id);
    setEditingName(zone.name);
  };

  const handleSaveEdit = (zoneId: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    updateZone.mutate(
      { zoneId, name: trimmed },
      {
        onSuccess: () => {
          setEditingZoneId(null);
          setEditingName('');
          addNotification({
            type: 'success',
            title: 'Zone renamed',
            message: `Updated zone to ${trimmed}.`,
          });
        },
        onError: (err: any) => {
          addNotification({
            type: 'error',
            title: 'Failed to rename zone',
            message:
              err?.response?.data?.detail ||
              err?.message ||
              'Could not update zone.',
          });
        },
      },
    );
  };

  const handleDelete = (zone: NormalizedZone) => {
    if (!window.confirm(`Delete zone "${zone.name}"?`)) {
      return;
    }
    deleteZone.mutate(zone.zone_id, {
      onSuccess: () => {
        addNotification({
          type: 'success',
          title: 'Zone deleted',
          message: `${zone.name} was deleted.`,
        });
      },
      onError: (err: any) => {
        addNotification({
          type: 'error',
          title: 'Failed to delete zone',
          message:
            err?.response?.data?.detail ||
            err?.message ||
            'Could not delete zone.',
        });
      },
    });
  };

  return (
    <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <MapPin className="size-3.5 text-slate-500" aria-hidden="true" />
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Zones ({zones.length})
          </h3>
        </div>
        <span className="text-[11px] text-slate-500">
          Required for camera AI job dispatch
        </span>
      </div>

      {zonesQuery.isLoading ? (
        <p className="mt-2 text-xs text-slate-500">Loading zones…</p>
      ) : zones.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">
          No zones yet for this branch.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-200/70 rounded-md border border-slate-200/70 bg-white">
          {zones.map((zone) => {
            const isEditing = editingZoneId === zone.zone_id;
            const parentName = zone.parent_id
              ? zoneNameById.get(zone.parent_id)
              : null;

            return (
              <li
                key={zone.zone_id}
                className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 text-xs"
              >
                {isEditing ? (
                  <div className="flex flex-1 items-center gap-1.5">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      aria-label={`Rename zone ${zone.name}`}
                      className="h-7 flex-1 rounded border border-slate-300 px-2 text-xs text-slate-900"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleSaveEdit(zone.zone_id)}
                      disabled={updateZone.isPending}
                      aria-label={`Save zone ${zone.name}`}
                      className="h-7 px-2 text-xs"
                    >
                      <Check className="size-3" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingZoneId(null);
                        setEditingName('');
                      }}
                      aria-label="Cancel rename zone"
                      className="h-7 px-2 text-xs"
                    >
                      <X className="size-3" />
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <span className="font-medium text-slate-800">
                        {zone.name}
                      </span>
                      {parentName ? (
                        <span className="ml-1.5 text-[11px] text-slate-500">
                          in {parentName}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleStartEdit(zone)}
                        aria-label={`Rename ${zone.name}`}
                        className="h-7 px-2 text-[11px]"
                      >
                        <Edit2 className="mr-1 size-3" />
                        Rename
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDelete(zone)}
                        disabled={deleteZone.isPending}
                        aria-label={`Delete ${zone.name}`}
                        className="h-7 px-2 text-[11px]"
                      >
                        <Trash2 className="mr-1 size-3" />
                        Delete
                      </Button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <form
        onSubmit={handleAddZone}
        className="mt-2.5 flex flex-wrap items-center gap-2"
      >
        <input
          type="text"
          value={newZoneName}
          onChange={(e) => setNewZoneName(e.target.value)}
          placeholder="New zone name (e.g. Lobby)"
          aria-label="New zone name"
          className="h-8 min-w-[160px] flex-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
        />
        {zones.length > 0 ? (
          <select
            value={newParentId}
            onChange={(e) => setNewParentId(e.target.value)}
            aria-label="Parent zone"
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
          >
            <option value="">No parent</option>
            {zones.map((zone) => (
              <option key={zone.zone_id} value={zone.zone_id}>
                Parent: {zone.name}
              </option>
            ))}
          </select>
        ) : null}
        <Button
          type="submit"
          size="sm"
          isLoading={createZone.isPending}
          className="h-8 px-2.5 text-xs"
        >
          <Plus className="mr-1 size-3" />
          Add zone
        </Button>
      </form>
    </div>
  );
};
