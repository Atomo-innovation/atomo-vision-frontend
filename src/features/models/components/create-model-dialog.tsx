import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';

import { modelFormSchema, ModelFormValues, toModelPayload } from '../schemas';
import { CreateDetectionModelDTO } from '../types';

import { ModelFormFields } from './model-form-fields';

type CreateModelDialogProps = {
  open: boolean;
  isSaving?: boolean;
  onClose: () => void;
  onSave: (values: CreateDetectionModelDTO) => void;
};

export const CreateModelDialog = ({
  open,
  isSaving = false,
  onClose,
  onSave,
}: CreateModelDialogProps) => {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ModelFormValues>({
    resolver: zodResolver(modelFormSchema),
    defaultValues: {
      model_name: 'Person',
      model_type: 'person',
      model_file: '',
      confidence_threshold: 0.5,
    },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      model_name: 'Person',
      model_type: 'person',
      model_file: '',
      confidence_threshold: 0.5,
    });

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, reset]);

  if (!open) return null;

  const busy = isSaving || isSubmitting;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-background/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-model-dialog-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-2xl"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2
              id="create-model-dialog-title"
              className="text-base font-semibold tracking-tight text-foreground"
            >
              Add Detection Model
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Register a detection model with type, file reference, and
              confidence threshold.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </header>

        <form
          id="create-model-form"
          onSubmit={handleSubmit((values) => onSave(toModelPayload(values)))}
          className="overflow-y-auto p-5 sm:px-6"
        >
          <ModelFormFields
            register={register}
            watch={watch}
            setValue={setValue}
            errors={errors}
            disabled={busy}
            idPrefix="create"
            autoSuggestTypeOnPreset
          />

          <div className="mt-6 flex justify-end gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Adding...' : 'Add Model'}
            </Button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
};
