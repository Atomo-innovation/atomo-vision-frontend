import { zodResolver } from '@hookform/resolvers/zod';
import { LayoutGrid, Settings, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

import { modelFormSchema, ModelFormValues, toModelPayload } from '../schemas';
import { DetectionModel, UpdateDetectionModelDTO } from '../types';
import { getModelIcon } from '../utils/icons';

import { ModelFormFields } from './model-form-fields';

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
    watch,
    setValue,
    formState: { errors },
  } = useForm<ModelFormValues>({
    resolver: zodResolver(modelFormSchema),
  });

  useEffect(() => {
    if (!open || !model) return;
    setTab('overview');
    reset({
      model_name: model.model_name,
      model_type: model.model_type ?? '',
      model_file: model.model_file ?? '',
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

  const Icon = getModelIcon(model.model_name);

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
        aria-labelledby="model-details-drawer-title"
        className="relative z-10 flex w-full max-w-md flex-col border-l border-border bg-card shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-border bg-card/80 px-6 py-5 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-foreground shadow-sm">
              <Icon className="size-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="model-details-drawer-title"
                className="truncate text-base font-semibold tracking-tight text-foreground"
              >
                {model.model_name}
              </h2>
              {model.model_type && (
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {model.model_type}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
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
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  'relative flex items-center gap-2 border-b-2 py-4 text-sm font-medium transition-colors',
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
            <div className="space-y-5">
              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Model ID
                </h3>
                <p className="mt-1 inline-block break-all rounded-md border border-border/50 bg-muted/30 px-2.5 py-1 font-mono text-xs text-foreground">
                  {model.model_id}
                </p>
              </div>

              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Model Name
                </h3>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {model.model_name}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="text-[13px] font-medium text-muted-foreground">
                    Model Type
                  </h3>
                  <p className="mt-1 font-mono text-sm text-foreground">
                    {model.model_type || '—'}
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
              </div>

              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Model File
                </h3>
                <p className="mt-1 break-all font-mono text-sm text-foreground">
                  {model.model_file || '—'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
              </div>

              <div>
                <h3 className="text-[13px] font-medium text-muted-foreground">
                  Uploaded By
                </h3>
                <p className="mt-1 break-all font-mono text-sm text-foreground">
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
                    type="button"
                    variant="outline"
                    disabled={isDeleting}
                    className="w-full text-destructive transition-all hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive active:scale-[0.98] disabled:opacity-50"
                    onClick={() => onDelete(model.model_id)}
                  >
                    {isDeleting ? 'Deleting...' : 'Delete Model'}
                  </Button>
                </div>
              )}
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={handleSubmit((data) =>
                onUpdate(model.model_id, toModelPayload(data)),
              )}
              className="space-y-6"
            >
              <ModelFormFields
                register={register}
                watch={watch}
                setValue={setValue}
                errors={errors}
                disabled={!canMutate || Boolean(isUpdating)}
                idPrefix="settings"
              />

              {canMutate && (
                <div className="mt-8 flex justify-end border-t border-border pt-6">
                  <Button
                    type="submit"
                    disabled={isUpdating}
                    className="transition-all active:scale-[0.97]"
                  >
                    {isUpdating ? 'Saving...' : 'Save Changes'}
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
