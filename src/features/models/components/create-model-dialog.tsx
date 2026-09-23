import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';

import { CreateDetectionModelDTO, MODEL_NAMES } from '../types';

const createModelSchema = z.object({
  model_name: z.enum(MODEL_NAMES, {
    required_error: 'Model name is required',
  }),
  confidence_threshold: z.coerce
    .number()
    .min(0.01, 'Must be at least 0.01')
    .max(1, 'Cannot exceed 1.0'),
});

type CreateModelDialogProps = {
  open: boolean;
  onClose: () => void;
  onSave: (values: CreateDetectionModelDTO) => void;
};

export const CreateModelDialog = ({
  open,
  onClose,
  onSave,
}: CreateModelDialogProps) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateDetectionModelDTO>({
    resolver: zodResolver(createModelSchema),
    defaultValues: {
      model_name: 'Person',
      confidence_threshold: 0.5,
    },
  });

  useEffect(() => {
    if (!open) return;
    reset();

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

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-slate-900/40"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900">
              Add Detection Model
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Register a new detection model with a threshold.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="size-4" />
          </button>
        </header>

        <form
          id="create-model-form"
          onSubmit={handleSubmit(onSave)}
          className="p-5 sm:px-6"
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="model_name"
                className="block text-sm font-medium text-slate-700"
              >
                Model Name
              </label>
              <select
                id="model_name"
                {...register('model_name')}
                className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              >
                <option value="Person">Person</option>
                <option value="Fire">Fire</option>
                <option value="Face detection + recognition">
                  Face detection + recognition
                </option>
                <option value="Safety">Safety</option>
              </select>
              {errors.model_name && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.model_name.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="confidence_threshold"
                className="block text-sm font-medium text-slate-700"
              >
                Confidence Threshold (0.01 - 1.0)
              </label>
              <input
                id="confidence_threshold"
                type="number"
                step="0.01"
                {...register('confidence_threshold')}
                className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
              />
              {errors.confidence_threshold && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.confidence_threshold.message}
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              Add Model
            </Button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
};
