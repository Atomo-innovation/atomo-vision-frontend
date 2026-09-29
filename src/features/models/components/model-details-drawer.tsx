import { zodResolver } from '@hookform/resolvers/zod';
import { X, LayoutGrid, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

import { DetectionModel, UpdateDetectionModelDTO } from '../types';
import { getModelIcon } from '../utils/icons';

type DrawerTab = 'overview' | 'settings';

type ModelDetailsDrawerProps = {
  model: DetectionModel | null;
  open: boolean;
  canMutate: boolean;
  onClose: () => void;
  onUpdate: (id: string, data: UpdateDetectionModelDTO) => void;
  onDelete: (id: string) => void;
  isUpdating?: boolean;
  isDeleting?: boolean;
};

const updateModelSchema = z.object({
  confidence_threshold: z.coerce
    .number()
    .min(0.01, 'Must be at least 0.01')
    .max(1, 'Cannot exceed 1.0'),
});

const formatDate = (value: string) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
};

export const ModelDetailsDrawer = ({
  model,
  open,
  canMutate,
  onClose,
  onUpdate,
  onDelete,
  isUpdating,
  isDeleting,
}: ModelDetailsDrawerProps) => {
  const [tab, setTab] = useState<DrawerTab>('overview');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateDetectionModelDTO>({
    resolver: zodResolver(updateModelSchema),
  });

  useEffect(() => {
    if (!open || !model) return;
    setTab('overview');
    reset({
      confidence_threshold: model.confidence_threshold,
    });
  }, [open, model, reset]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !model) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close drawer"
        className="absolute inset-0 bg-background/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <section
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex w-full max-w-md flex-col border-l border-border bg-card shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border bg-card/80 px-6 py-5 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground shadow-sm">
              {(() => {
                const Icon = getModelIcon(model.model_name);
                return <Icon className="size-5" />;
              })()}
            </div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {model.model_name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground active:scale-95"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="flex shrink-0 border-b border-border px-6">
          <div className="relative flex gap-6">
            {(['overview', 'settings'] as DrawerTab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  'flex items-center gap-2 border-b-2 py-4 text-sm font-medium transition-colors relative',
                  tab === t
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
                )}
              >
                {t === 'overview' ? (
                  <LayoutGrid className="size-4" />
                ) : (
                  <Settings className="size-4" />
                )}
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-background/30 p-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Model ID
                </h3>
                <p className="mt-1 inline-block rounded-md border border-border/50 bg-muted/30 px-2.5 py-1 font-mono text-sm text-foreground">
                  {model.model_id}
                </p>
              </div>

              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Confidence Threshold
                </h3>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {(model.confidence_threshold * 100).toFixed(0)}%
                </p>
              </div>

              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Created At
                </h3>
                <p className="mt-1 text-sm text-foreground">
                  {formatDate(model.created_at)}
                </p>
              </div>

              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Updated At
                </h3>
                <p className="mt-1 text-sm text-foreground">
                  {formatDate(model.updated_at)}
                </p>
              </div>

              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Uploaded By
                </h3>
                <p className="mt-1 font-mono text-sm text-foreground">
                  {model.uploaded_by ? model.uploaded_by : 'System'}
                </p>
              </div>

              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Status
                </h3>
                <div className="mt-1.5">
                  {model.is_deleted ? (
                    <span className="inline-flex items-center rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive ring-1 ring-inset ring-destructive/20">
                      Deleted
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-live/10 px-2.5 py-1 text-xs font-semibold text-live ring-1 ring-inset ring-live/20">
                      Active
                    </span>
                  )}
                </div>
              </div>

              {canMutate && (
                <div className="mt-8 border-t border-border pt-6">
                  <Button
                    variant="outline"
                    disabled={isDeleting}
                    className="w-full text-destructive transition-all hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive active:scale-[0.98] disabled:opacity-50"
                    onClick={() => onDelete(model.model_id)}
                  >
                    Delete Model
                  </Button>
                </div>
              )}
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={handleSubmit((data) => onUpdate(model.model_id, data))}
              className="space-y-6"
            >
              <div>
                <label
                  htmlFor="settings_confidence_threshold"
                  className="mb-1.5 block text-[13px] font-medium text-foreground"
                >
                  Confidence Threshold (0.01 - 1.0)
                </label>
                <input
                  id="settings_confidence_threshold"
                  type="number"
                  step="0.01"
                  disabled={!canMutate}
                  {...register('confidence_threshold')}
                  className="block w-full rounded-md border-border bg-background px-3 py-2 shadow-sm transition-colors focus:border-primary focus:ring-primary disabled:bg-muted/50 disabled:text-muted-foreground sm:text-sm"
                />
                {errors.confidence_threshold && (
                  <p className="mt-1.5 text-xs font-medium text-destructive">
                    {errors.confidence_threshold.message}
                  </p>
                )}
              </div>

              {canMutate && (
                <div className="mt-8 flex justify-end border-t border-border pt-6">
                  <Button
                    type="submit"
                    disabled={isUpdating}
                    className="transition-all active:scale-[0.97]"
                  >
                    Save Changes
                  </Button>
                </div>
              )}

              {!canMutate && (
                <p className="pt-4 text-sm text-muted-foreground">
                  You do not have permission to modify settings.
                </p>
              )}
            </form>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
};
